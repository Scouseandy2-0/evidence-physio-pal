// Anonymous live-origin checks. No login, account writes or provider calls.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const release='2026-12-03-account-quota-guards';
const results=[];
async function get(path,{status,html=false}={}){
 const response=await fetch(origin+path,{redirect:'manual',signal:AbortSignal.timeout(20000),headers:{accept:html?'text/html':'*/*'}});
 const body=await response.text();assert.ok(body.length<65536,'Unexpectedly large public response');
 assert.equal(response.status,status,path+' status');
 assert.equal(response.headers.get('x-physiosidekick-release'),release,path+' release');
 assert.equal(response.headers.get('x-content-type-options'),'nosniff',path+' MIME protection');
 assert.equal(response.headers.get('x-frame-options'),'DENY',path+' frame protection');
 assert.match(response.headers.get('cache-control')||'',/no-store/,path+' no-store');
 results.push({path,status:response.status,release,securityHeaders:true});return {response,body};
}
let result=await get('/icon.svg',{status:200});assert.match(result.body,/<svg/);
result=await get('/manifest.webmanifest',{status:200});assert.match(JSON.parse(result.body).name,/PhysioSidekick/);
result=await get('/',{status:302,html:true});assert.equal(new URL(result.response.headers.get('location'),origin).pathname,'/__preview/login');
result=await get('/api/workspace',{status:401});assert.match(JSON.parse(result.body).error,/Preview sign-in required/);
result=await get('/__preview/login',{status:200,html:true});assert.equal(result.response.headers.get('referrer-policy'),'same-origin');assert.match(result.body,/name="password"/);
result=await get('/__preview/logout',{status:200,html:true});assert.match(result.body,/form method="post"/);assert.equal(result.response.headers.get('referrer-policy'),'same-origin');
const report={passed:true,release,checkedAt:new Date().toISOString(),checks:results.length,results,scope:'Anonymous read-only live-origin checks; no fresh owner sign-in, account writes or provider calls'};
await writeFile(process.argv[2]||'guard-hosted-smoke.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
