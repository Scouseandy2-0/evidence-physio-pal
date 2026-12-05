import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {constants as sqlite} from 'node:sqlite';
import preview from '../preview/entry.js';
import {checkHostedPreview} from '../scripts/check-hosted-preview.mjs';
import {authorizeD1Restore,parseBackupOptions} from '../scripts/verify-d1-export.mjs';

const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const fakeRelease='fictional-protected-release';
function fixtureFetcher(mutate){
 const calls=[];
 const env={PREVIEW_PASSWORD:'fictional-gate-password',PREVIEW_SESSION_SECRET:'fictional-preview-session-secret-long-enough',
  ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'fictional-owner',ASSETS:{async fetch(request){
   assert.equal(new URL(request.url).pathname,'/manifest.webmanifest');
   return Response.json({name:'PhysioSidekick',start_url:'/'});
  }}};
 const fetcher=async(url,options)=>{
  calls.push({url,options});
  const response=await preview.fetch(new Request(url,options),env,{});
  response.headers.set('x-physiosidekick-release',fakeRelease);
  return mutate?.(response,new URL(url).pathname)??response;
 };
 return {calls,fetcher};
}

test('protected smoke uses only anonymous GETs and covers protected sync and billing routes',async()=>{
 const {calls,fetcher}=fixtureFetcher();
 const result=await checkHostedPreview({origin:origin+'/',expectedRelease:fakeRelease,fetcher});
 assert.equal(result.release,fakeRelease);
 assert.equal(calls.length,23);assert.equal(result.checks.length,calls.length);
 for(const {url,options} of calls){
  assert.equal(new URL(url).origin,origin);
  assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');assert.equal(options.credentials,'omit');
  assert.equal(new Headers(options.headers).has('cookie'),false);
  assert.equal(new Headers(options.headers).has('authorization'),false);
  assert.equal(options.body,undefined);
 }
 for(const path of ['/sync.js','/styles.css','/portfolio-exports.js','/api/billing/portal'])
  assert.ok(result.checks.some(([pathname,status])=>pathname===path&&status===401));
});
test('a non-preview origin is rejected before any fetch',async()=>{
 for(const invalid of ['https://example.invalid',origin+'/hidden-path',origin+'?unexpected=1'])
  await assert.rejects(checkHostedPreview({origin:invalid,fetcher:()=>assert.fail('Never probe outside the protected origin')}),/protected preview origin/);
});
test('receipt never passes a wrong return path, altered policy, stale cache or mixed release',async()=>{
 const scenarios=[
  ['/',r=>r.headers.set('location','/__preview/login?next=/wrong'),/return path/],
  ['/sync.js',r=>r.headers.set('cache-control','private, other=no-store'),/no-store/],
  ['/app.js',r=>r.headers.set('x-physiosidekick-release','fictional-other-release'),/mixed release/],
  ['/api/account',r=>r.headers.set('content-security-policy',"default-src 'none'; default-src 'self'; script-src 'self'"),/duplicate CSP/],
  ['/manifest.webmanifest',r=>r.headers.set('strict-transport-security','max-age=315360000'),/HSTS/],
  ['/__preview/logout',r=>r.headers.set('set-cookie','fictional-not-for-receipt'),/unexpected set-cookie/]
 ];
 for(const [route,change,error] of scenarios){
  const {fetcher}=fixtureFetcher((r,path)=>{if(path===route)change(r);});
  await assert.rejects(checkHostedPreview({fetcher}),error);
 }
});
test('fixed-form body checks fail before leaking raw response content',async()=>{
 const {fetcher}=fixtureFetcher((r,path)=>path==='/__preview/login'?
  new Response('private-fixture-text '.repeat(10000),{headers:r.headers,status:r.status}):r);
 await assert.rejects(checkHostedPreview({fetcher}),error=>{
  assert.match(error.message,/Unexpectedly|unexpectedly large/);
  assert.doesNotMatch(error.message,/private-fixture-text/);
  return true;
 });
});

const digest=x=>createHash('sha256').update(x).digest('hex');
const data='{"fictional":"do not print this value"}';
const sql=`PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE d1_migrations(name TEXT NOT NULL);
INSERT INTO d1_migrations VALUES ('0012_fixture.sql');
CREATE TABLE workspaces(owner_id TEXT PRIMARY KEY, data TEXT, revision INTEGER);
INSERT INTO workspaces VALUES('fictional-private-owner','${data}',4);`;
function sqlFixture(t,contents){
 const folder=mkdtempSync(join(tmpdir(),'psk-d1-local-proof-'));
 t.after(()=>rmSync(folder,{recursive:true,force:true}));
 const file=join(folder,'fictional-private-path.sql');
 writeFileSync(file,contents);
 return (...args)=>spawnSync(process.execPath,['scripts/verify-d1-export.mjs','--file',file,...args],{encoding:'utf8'});
}
test('local D1 restore pins exact source and workspace digests and emits only the redacted receipt',t=>{
 const run=sqlFixture(t,sql);
 const r=run('--expect-owner','fictional-private-owner','--expect-revision','4','--expect-row-count','workspaces=1',
  '--expect-migration','0012_fixture.sql','--expect-sha256',digest(sql),'--expect-workspace-sha256',digest(data));
 assert.equal(r.status,0,r.stderr);
 const out=JSON.parse(r.stdout);
 assert.deepEqual(out.workspace,{ownerMatches:true,revision:4,dataSha256:digest(data)});
 assert.equal(out.integrityChecked,true);assert.equal(out.counts.workspaces,1);
 assert.doesNotMatch(r.stdout+r.stderr,/fictional-private-owner|fictional-private-path|do not print this value/);
 const wrong=run('--expect-sha256','0'.repeat(64));
 assert.equal(wrong.status,1);assert.match(wrong.stderr,/export SHA-256 did not match/);
});
test('local verifier fails for incomplete assumptions, ambiguous owner, and misspelled options',t=>{
 assert.throws(()=>parseBackupOptions(['--file','local.sql','--expect-revison','0']),/Unknown option/);
 assert.throws(()=>parseBackupOptions(['--file','local.sql','--expect-row-count','workspaces=0=extra']),/Invalid/);
 assert.throws(()=>parseBackupOptions(['--file','local.sql','--expect-owner','first','--expect-owner','second']),/repeated/);
 assert.throws(()=>parseBackupOptions(['--file','local.sql','--expect-revision','1.0']),/integer/);
 const empty=sqlFixture(t,'CREATE TABLE fictional_items(n INTEGER);');
 const noWorkspace=empty('--expect-revision','0');
 assert.equal(noWorkspace.status,1);assert.match(noWorkspace.stderr,/workspace is absent/);
 const multiple=sqlFixture(t,sql+"INSERT INTO workspaces VALUES('other-owner','{}',4);");
 assert.equal(multiple('--expect-revision','4').status,1);
 assert.equal(multiple('--expect-revision','4','--expect-owner','other-owner').status,0);
 assert.equal(multiple('--expect-revision','4','--expect-owner','missing-owner').status,1);
});
test('intended SQLite restore boundary rejects filesystem-related categories and keeps database errors private',t=>{
 for(const action of [sqlite.SQLITE_ATTACH,sqlite.SQLITE_DETACH,sqlite.SQLITE_CREATE_VTABLE,sqlite.SQLITE_CREATE_TEMP_TABLE])
  assert.equal(authorizeD1Restore(action,null,null,'main'),sqlite.SQLITE_DENY);
 assert.equal(authorizeD1Restore(sqlite.SQLITE_INSERT,'workspaces',null,'main'),sqlite.SQLITE_OK);
 assert.equal(authorizeD1Restore(sqlite.SQLITE_INSERT,'workspaces',null,'unexpected-db'),sqlite.SQLITE_DENY);
 const disallowed=sqlFixture(t,sql+'\nPRAGMA user_version=1;')();
 assert.equal(disallowed.status,1);assert.match(disallowed.stderr,/permitted in-memory SQL scope/);
 const bad=sqlFixture(t,sql+"\nSELECT fictional-private-error-token;")();
 assert.equal(bad.status,1);assert.doesNotMatch(bad.stdout+bad.stderr,/fictional-private-error-token|fictional-private-path/);
});
