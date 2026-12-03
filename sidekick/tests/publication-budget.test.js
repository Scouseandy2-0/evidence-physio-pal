import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync, readdirSync} from 'node:fs';
import {publicationBudget, publicationSubject} from '../worker/publication-budget.js';
import {researchAPI} from '../worker/research.js';
import {paperAPI} from '../worker/paper.js';
import preview from '../preview/entry.js';
import {createSession} from '../preview/auth.js';
const origin='https://qa.example';
function setup(t) {
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync(`drizzle/${file}`,'utf8'));
 const DB={prepare(sql){return {bind(...args){return {
  async first(){return sqlite.prepare(sql).get(...args)||null;},
  async run(){return {success:true,meta:{changes:sqlite.prepare(sql).run(...args).changes}};}
 };}};}};
 return {DB,sqlite};
}
function request(owner='fixture-account', path='/api/research', extras={}) {
 return new Request(origin+path,{method:path.startsWith('/api/research')?'POST':'GET',headers:{
  origin,'sec-fetch-site':'same-origin','content-type':'application/json',
  'oai-authenticated-user-id':owner,'oai-authenticated-user-email':`${owner}@example.invalid`,...extras
 },...(path.startsWith('/api/research')?{body:JSON.stringify({term:'fictional quota search'})}:{})});
}
const count=(sqlite)=>sqlite.prepare('SELECT * FROM publication_budgets').all();
test('parallel requests across module instances reserve exactly 30 slots and denied attempts do not extend windows',async t=>{
 const env=setup(t),now=100000;
 const {publicationBudget:otherIsolate}=await import('../worker/publication-budget.js?separate-isolate');
 const results=await Promise.all(Array.from({length:80},(_,i)=>(i%2?publicationBudget:otherIsolate)(request(),env,now)));
 assert.equal(results.filter(x=>x===null).length,30);assert.equal(results.filter(x=>x?.status===429).length,50);
 const before=count(env.sqlite);assert.equal(before[0].minute_requests,30);assert.equal(before[0].day_requests,30);
 const denied=await publicationBudget(request(),env,now+10000);assert.equal(denied.headers.get('retry-after'),'50');
 assert.deepEqual(count(env.sqlite),before);
 assert.equal(await publicationBudget(request(),env,now+60000),null);
 assert.equal(count(env.sqlite)[0].minute_requests,1);assert.equal(count(env.sqlite)[0].day_requests,31);
});
test('24-hour budget survives minute resets; blocked windows reset exactly at expiry',async t=>{
 const env=setup(t),now=100000;
 for(let minute=0;minute<10;minute++)for(let n=0;n<30;n++)assert.equal(await publicationBudget(request(),env,now+minute*60000),null);
 const denied=await publicationBudget(request(),env,now+600000);
 assert.equal(denied.status,429);assert.equal(denied.headers.get('retry-after'),'85800');
 assert.equal(count(env.sqlite)[0].day_requests,300);
 assert.equal(await publicationBudget(request(),env,now+86400000),null);
 assert.equal(count(env.sqlite)[0].day_requests,1);assert.equal(count(env.sqlite)[0].minute_requests,1);
});
test('identity is shared across IP, email, endpoint, plan and query changes; a different account keeps its allowance',async t=>{
 const env=setup(t),now=100000;
 for(let i=0;i<30;i++)assert.equal(await publicationBudget(request('member',i%2?`/api/paper?pmid=${i+1}`:'/api/research',{'cf-connecting-ip':`192.0.2.${i}`,'oai-authenticated-user-email':`variant-${i}@example.invalid`}),env,now),null);
 assert.equal((await publicationBudget(request('member'),env,now)).status,429);
 assert.equal(await publicationBudget(request('another-member'),env,now),null);
 const rows=count(env.sqlite);assert.equal(rows.length,2);
 assert.equal(rows[0].subject_hash.length,64);
 assert.doesNotMatch(JSON.stringify(rows),/member|example|192\.0\.2|fictional quota search/);
});
test('missing migrations, unavailable DB and invalid counter responses fail closed without leaking sensitive data',async t=>{
 const env=setup(t),logs=[],original=console.warn;console.warn=(...args)=>logs.push(args.join(' '));t.after(()=>{console.warn=original;});
 for(const bad of [{},{DB:{prepare(){throw Error('private database secret');}}},{DB:{prepare(){return {bind(){return {run:async()=>({}),first:async()=>({minute_requests:999,day_requests:1})};}};}}}]) {
  const response=await publicationBudget(request('private-fixture'),bad,100000);assert.equal(response.status,503);
  assert.equal(response.headers.get('cache-control'),'no-store, private');assert.doesNotMatch(await response.text(),/private-fixture|database secret/);
 }
 env.sqlite.exec('DROP TABLE publication_budgets');assert.equal((await publicationBudget(request(),env,100000)).status,503);
 assert.ok(logs.length>=4);assert.doesNotMatch(logs.join('\n'),/private-fixture|database secret|example.invalid|subject_hash/);
});
test('bounded housekeeping removes expired rows, preserves active rows and keeps a new allowance',async t=>{
 const env=setup(t),now=3*86400000;
 const insert=env.sqlite.prepare('INSERT INTO publication_budgets VALUES (?,0,1,0,1,?)');
 for(let i=0;i<101;i++)insert.run(`expired-${i}`,1);
 insert.run('active',now);
 assert.equal(await publicationBudget(request(),env,now),null);
 assert.equal(count(env.sqlite).length,3);assert.ok(count(env.sqlite).some(x=>x.subject_hash==='active'));
});
test('validated searches and abstracts share a quota even on cache hits; failures consume slots; blocked calls make no provider requests',async t=>{
 const env=setup(t),original=globalThis.fetch;let calls=0;
 globalThis.fetch=async url=>{calls++;return String(url).includes('efetch')?new Response('PMID- 897\nTI  - Fictional quota fixture\nAB  - Fictional test abstract.\n'):Response.json({hitCount:0,resultList:{result:[]}});};
 t.after(()=>{globalThis.fetch=original;});
 assert.equal((await researchAPI(request('cache-member'),env)).status,200);
 assert.equal((await researchAPI(request('cache-member'),env)).status,200);
 assert.equal((await paperAPI(request('cache-member','/api/paper?pmid=897'),env)).status,200);
 assert.equal((await paperAPI(request('cache-member','/api/paper?pmid=897'),env)).status,200);
 assert.equal(calls,2);assert.equal(count(env.sqlite)[0].minute_requests,4);
 globalThis.fetch=async()=>{calls++;throw Error('fixture provider outage');};
 assert.equal((await paperAPI(request('cache-member','/api/paper?pmid=898'),env)).status,503);
 assert.equal(count(env.sqlite)[0].minute_requests,5);
 const before=calls;
 env.sqlite.prepare('UPDATE publication_budgets SET minute_requests=30').run();
 assert.equal((await researchAPI(request('cache-member'),env)).status,429);
 assert.equal((await paperAPI(request('cache-member','/api/paper?pmid=897'),env)).status,429);
 assert.equal(calls,before);
 assert.equal((await researchAPI(request('other-member'),env)).status,200);
});
test('invalid inputs and cross-site requests consume no signed-in slots; missing storage blocks valid calls before cache/provider access',async t=>{
 const env=setup(t);
 const invalid=new Request(origin+'/api/research',{method:'POST',headers:{origin,'content-type':'application/json','oai-authenticated-user-id':'invalid','oai-authenticated-user-email':'invalid@example.invalid'},body:JSON.stringify({term:'https://untrusted.invalid'})});
 assert.equal((await researchAPI(invalid,env)).status,400);
 assert.equal((await paperAPI(request('invalid','/api/paper?pmid=bad'),env)).status,400);
 assert.equal((await researchAPI(request('invalid','/api/research',{origin:'https://hostile.invalid'}),env)).status,403);
 assert.equal(count(env.sqlite).length,0);
 assert.equal((await researchAPI(request(),{})).status,503);
 assert.equal((await paperAPI(request('fixture-account','/api/paper?pmid=897'),{})).status,503);
});
test('the preview forwards quota storage and strips spoofed client identity before counting',async t=>{
 const env={...setup(t),ACCOUNT_MODE:'single',PREVIEW_OWNER_ID:'server-fixture',PREVIEW_OWNER_EMAIL:'server@example.invalid',PREVIEW_PASSWORD:'fictional-gate-password',PREVIEW_SESSION_SECRET:'fictional-session-key-long-enough-12345'};
 for(let n=0;n<30;n++)assert.equal(await publicationBudget(request('server-fixture'),env),null);
 const token=await createSession(env.PREVIEW_SESSION_SECRET);
 const response=await preview.fetch(request('spoofed','/api/paper?pmid=897',{cookie:`__Host-psk_preview=${token}`}),env,{});
 assert.equal(response.status,429);
 assert.equal(count(env.sqlite).length,1);assert.equal(count(env.sqlite)[0].subject_hash,await publicationSubject('server-fixture'));
});

test('browser search does not bypass a quota denial or unavailable quota storage using its direct-provider fallback',async t=>{
 const {searchPapers}=await import('../web/research.js');const original=globalThis.fetch;t.after(()=>{globalThis.fetch=original;});
 for(const [status,code] of [[429,'PUBLICATION_LIMIT_REACHED'],[503,'PUBLICATION_LIMIT_UNAVAILABLE']]) {
  const calls=[];globalThis.fetch=async url=>{calls.push(String(url));return Response.json({code,error:'Fixture request limit unavailable'},{status});};
  await assert.rejects(searchPapers('fictional quota search',{}),/Fixture request limit unavailable/);
  assert.equal(calls.length,1);assert.equal(calls[0],'/api/research');
 }
});
