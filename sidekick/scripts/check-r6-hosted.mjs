// Targeted changed-release HTTP checks. No main write, live data or provider call.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {sha} from './prepare-r6-hosted-fixture.mjs';
import {bounded} from './r6-operational-io.mjs';
import {makeR6HttpBudget} from './r6-fixture-http-budget.mjs';
export async function checkR6Hosted(folder,{snapshot,switchToFloor,switchToCandidate,onCheckpoint=async()=>{},onInvocation=async()=>{},fetcher=fetch}={}){
 const client=JSON.parse(await readFile(join(folder,'client.json'))),record=JSON.parse(await readFile(join(folder,'release.json')));
 if(client.isolatedScope){const {validateIsolatedScope}=await import('./r6-isolated-contract.mjs');validateIsolatedScope(client.isolatedScope);assert.equal(client.host,client.isolatedScope.host);}
 else assert.match(client.host,/^https:\/\/physiosidekick-r6-qa-[a-f0-9]{16}\.theconfidentphysio\.workers\.dev$/);
 const requestHTTP=makeR6HttpBudget(fetcher);
 const jars=client.accounts.map(()=>new Map()),checks=[];
 const send=async(i,path,method='GET',data,extra={})=>{
  const headers=new Headers({origin:client.host,'sec-fetch-site':'same-origin',cookie:[...jars[i]].map(([k,v])=>k+'='+v).join(';'),...extra});
  headers.delete('x-sidekick-qa');headers.set('x-sidekick-qa-token',client.token);
  if(data)headers.set('content-type',typeof data==='string'?'application/x-www-form-urlencoded':'application/json');
  const response=await requestHTTP(client.host+path,{method,headers,body:data?(typeof data==='string'?data:JSON.stringify(data)):undefined});
  await bounded(onInvocation({method,path,status:response.status,rayId:response.headers.get('cf-ray'),phase:response.headers.get('x-sidekick-qa-phase')}),15000);
  for(const cookie of response.headers.getSetCookie()){const pair=cookie.split(';')[0],at=pair.indexOf('=');jars[i].set(pair.slice(0,at),pair.slice(at+1));}
  return response;
 };
 const checkpoint=async value=>{checks.push(value);await bounded(onCheckpoint({checks:[...checks],completed:false}),15000);};
 const get=async(i,path)=>{const r=await send(i,path);assert.equal(r.status,200);return r.json();};
 for(const [i,a]of client.accounts.entries()){
  assert.equal((await send(i,'/__preview/login','POST',new URLSearchParams({password:client.gate,next:'/'}).toString())).status,303);
  assert.equal((await send(i,'/__preview/account/login','POST',new URLSearchParams({email:a.email,password:a.password,next:'/'}).toString())).status,303);
 }
 for(const path of ['/app.js','/references.js','/installation.html','/api/workspace']){
  const denied=await send(0,path,'GET',undefined,{cookie:'','oai-authenticated-user-id':'preview-owner','oai-authenticated-user-email':client.accounts[0].email});assert.equal(denied.status,401);
 }
 await checkpoint('Both ordinary fictional sign-ins; anonymous/forged-identity resource denials.');
 // Complete new manifest attachment once; do not repeat closed historical pilots.
 for(const [path,spec]of Object.entries(record.backing)){
  const head=await send(1,'/__qa/r6-baseline'+path,'HEAD');assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);if(head.headers.has('content-length'))assert.equal(Number(head.headers.get('content-length')),spec.bytes);
  const r=await send(1,'/__qa/r6-baseline'+path);assert.equal(r.status,200);assert.equal(r.headers.get('x-sidekick-qa-phase'),'candidate');const bytes=Buffer.from(await r.arrayBuffer());assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);
 }
 for(const [path,spec]of Object.entries(record.overlays)){
  const head=await send(1,path,'HEAD');assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
  const r=await send(1,path);assert.equal(r.status,200);assert.equal(r.headers.get('x-sidekick-core-module'),record.variants.candidate.modules['protected-core.mjs'].sha256);
  const bytes=Buffer.from(await r.arrayBuffer());
  if(path==='/index.html'){
   // The wrapper copies only pinned modules/backing. Decode the pinned embedded
   // index instead of trusting an independently rebuilt source file.
   const stored=await readFile(join(folder,'candidate/protected-core.mjs'),'utf8');
   const marker='const b=Object.freeze(',start=stored.lastIndexOf(marker)+marker.length,end=stored.indexOf(');\n const direct=',start);
   const map=JSON.parse(stored.slice(start,end));const {gunzipSync}=await import('node:zlib');const html=gunzipSync(Buffer.from(map[path][1],'base64')).toString();
   assert.equal(sha(Buffer.from(html)),spec.sha256);assert.deepEqual(bytes,Buffer.from(html.replace('</body>','<script defer src="/owner-account.js"></script></body>')));
  }else{assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);}
 }
 await checkpoint('All 68 backing assets and 41 protected overlays match R6; exact existing index script insertion accounted for.');
 const before=await bounded(snapshot(),15000);assert.deepEqual(before.optionalTables,[]);
 const optionalOff=async()=>{for(const provider of ['openalex','crossref-doi-status'])assert.equal((await send(1,'/api/research','POST',{provider,term:provider==='openalex'?'shoulder':'10.1234/fictional'})).status,503);
 assert.equal((await send(1,'/api/career-preference')).status,503);};await optionalOff();
 const baseline=await get(1,'/api/workspace'),workspace=structuredClone(baseline.workspace);
 workspace.saved.push({id:'MED:9876543',pmid:'9876543',title:'Fictional R6 continuity source'});
 const payload=revision=>({accountId:client.accounts[1].id,workspace,revision,doiWorkspaceVersion:1,learningSourceVersion:1});
 assert.equal((await send(1,'/api/workspace','PUT',payload(baseline.revision))).status,200);
 const saved=await get(1,'/api/workspace');assert.deepEqual((await get(1,'/api/account/export')).workspace,saved.workspace);
 assert.equal((await send(0,'/api/workspace','PUT',payload(saved.revision))).status,409);
 assert.equal((await send(1,'/api/workspace','PUT',payload(baseline.revision))).status,409);
 assert.equal((await get(0,'/api/workspace')).workspace.saved.length,0);
 await checkpoint('Hostile optional flags stay off; one fictional write/export; foreign-account and stale writes denied.');
 const priorFloor=await bounded(snapshot(),15000);await bounded(switchToFloor(),15000);assert.deepEqual(await bounded(snapshot(),15000),priorFloor);await optionalOff();
 const floor=await send(1,'/app.js');assert.equal(floor.status,200);assert.equal(floor.headers.get('x-sidekick-core-module'),record.variants.rollback.modules['protected-core.mjs'].sha256);
 assert.deepEqual(await get(1,'/api/workspace'),saved);assert.deepEqual((await get(1,'/api/account/export')).workspace,saved.workspace);
 assert.deepEqual((await bounded(snapshot(),15000)).optionalTables,[]);
 await checkpoint('Exact existing floor serves and preserves the same temporary D1 records/export without optional tables.');
 assert.equal(typeof switchToCandidate,'function');await bounded(switchToCandidate(),15000);assert.deepEqual(await bounded(snapshot(),15000),priorFloor);assert.deepEqual(await get(1,'/api/workspace'),saved);assert.deepEqual((await get(1,'/api/account/export')).workspace,saved.workspace);await optionalOff();await checkpoint('Exact candidate returns on the same fictional database with prior records/export intact.');
 return {completed:true,checks,backingPaths:68,overlays:41,physicalDevice:false,nativeBrowserAcceptance:false,providerActivation:false,scope:'Protected HTTP/module/continuity delta; not hosted UI rendering or native-device acceptance'};
}
