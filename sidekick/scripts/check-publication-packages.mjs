// New quota integration only; actual built Workers, temporary SQLite, no provider
// requests, real accounts, deployment or completed Stripe/restore QA.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createSession} from '../preview/auth.js';
import {publicationSubject} from '../worker/publication-budget.js';
import {emptyWorkspace} from '../web/workspace-data.js';
const checks=[],origin='https://fictional-packaged-qa.invalid';
const original=globalThis.fetch;let providerCalls=0;
globalThis.fetch=async()=>{providerCalls++;throw Error('Unexpected external request in packaged QA');};
try {
 for(const file of ['dist/server/index.js','dist-preview/server/index.js']) {
  const source=readFileSync(file,'utf8');
  for(const marker of ['security-qa-r1','security_qa_result','fictional-runtime-probe-only','node:crypto'])assert.ok(!source.includes(marker),`${file} excludes QA crypto/recorder`);
  const sqlite=new DatabaseSync(':memory:');
  try {
   for(const migration of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync(`drizzle/${migration}`,'utf8'));
   const DB={prepare(sql){return {bind(...args){return {
    async first(){return sqlite.prepare(sql).get(...args)||null;},
    async run(){return {success:true,meta:{changes:sqlite.prepare(sql).run(...args).changes}};}
   };}};}};
   const owner='fictional-package-owner',email='fixture@example.invalid';
   const env={DB,ACCOUNT_MODE:'single',PREVIEW_OWNER_ID:owner,PREVIEW_OWNER_EMAIL:email,PREVIEW_OWNER_NAME:'Fictional QA',PREVIEW_PASSWORD:'fictional-gate-password',PREVIEW_SESSION_SECRET:'fictional-session-key-long-enough-12345',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'};
   const token=await createSession(env.PREVIEW_SESSION_SECRET);
   const headers={origin,'sec-fetch-site':'same-origin','content-type':'application/json','oai-authenticated-user-id':owner,'oai-authenticated-user-email':email,cookie:`__Host-psk_preview=${token}`};
   const now=Date.now();sqlite.prepare('INSERT INTO publication_budgets VALUES (?,?,30,?,30,?)').run(await publicationSubject(owner),now,now,now);
   const workspace={...emptyWorkspace(),savedSearches:[{id:'fictional-search',name:'Fictional search',term:'fictional',filters:{}}]};
   sqlite.prepare('INSERT INTO workspaces VALUES (?,?,?,?)').run(owner,JSON.stringify(workspace),1,new Date().toISOString());
   const {default:worker}=await import('../'+file);
   for(const path of ['/api/research','/api/paper?pmid=897']) {
    const request=()=>new Request(origin+path,{method:path.includes('research')?'POST':'GET',headers,...(path.includes('research')?{body:JSON.stringify({term:'fictional packaged search'})}:{})});
    let response=await worker.fetch(request(),env,{});
    assert.equal(response.status,429,`${file} ${path} receives DB binding`);
    assert.equal((await response.json()).code,'PUBLICATION_LIMIT_REACHED');
    assert.equal(response.headers.get('retry-after'),'60');
    checks.push(`${file}: ${path.split('?')[0]} shares quota and returns Retry-After`);
   }
   const saved=await worker.fetch(new Request(origin+'/api/workspace',{headers}),env,{});
   assert.equal(saved.status,200);assert.deepEqual((await saved.json()).workspace,workspace);
   checks.push(`${file}: exhausted research quota leaves workspace readable`);
   sqlite.exec('DROP TABLE publication_budgets');
   const unavailable=await worker.fetch(new Request(origin+'/api/research',{method:'POST',headers,body:JSON.stringify({term:'fictional packaged search'})}),env,{});
   assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).code,'PUBLICATION_LIMIT_UNAVAILABLE');
   checks.push(`${file}: missing migration fails closed before any provider call`);
   checks.push(`${file}: packaged app excludes QA recorder and crypto probe`);
  } finally {sqlite.close();}
 }
 assert.equal(providerCalls,0);checks.push('No external publication requests made');
 const report={passed:true,checkedAt:new Date().toISOString(),scope:'Actual production/preview packages with disposable local SQLite and fictional identities; no hosted preview, payments or anatomy operations',checks};
 writeFileSync('docs/publication-packages-local-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({passed:true,checks:checks.length,providerCalls}));
} finally {globalThis.fetch=original;}
