// One signed-in pass, exact assets and real local exports. No provider calls.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {unzipSync,strFromU8} from 'fflate';
import {sha256} from './protected-preview-release.mjs';
import {emptyWorkspace} from '../web/workspace-data.js';
import {expectAnonymousGate} from './hosted-qa-readiness.mjs';
import {setTimeout as wait} from 'node:timers/promises';

const [work,mode]=process.argv.slice(2);
assert.ok(mode===undefined||mode==='--local-rehearsal');
const read=async file=>JSON.parse(await readFile(join(work,file),'utf8'));
const f=await read('fixture-receipt.json'),auth=await read('credentials.json'),receipt=await read('release/receipt.json');
assert.match(f.worker,/^physiosidekick-research-qa-[a-f0-9]{16}$/);
assert.equal(f.origin,'https://'+f.worker+'.theconfidentphysio.workers.dev');
assert.equal(f.email,auth.email);
assert.match(auth.email,/^fictional-combined-[a-f0-9]{16}@example\.invalid$/);
assert.equal(f.sourceSha,receipt.bundles['research-flags-off.mjs'].sha256);
const cookies=new Map(), counters={positiveAssets:0,negativeAssets:0};
let step='signed-out requests';
function fail(code){console.error('STOP: Combined QA '+step+': '+code);process.exitCode=1;}
async function rq(path,{method='GET',body,form=false,cookie=true,headers={}}={}){
 const h={origin:f.origin,'sec-fetch-site':'same-origin',accept:form?'text/html,application/json':'application/json',...headers};
 if(cookie&&cookies.size)h.cookie=[...cookies].map(pair=>pair.join('=')).join('; ');
 if(body)h['content-type']=form?'application/x-www-form-urlencoded':'application/json';
 const res=await fetch(f.origin+path,{method,headers:h,redirect:'manual',signal:AbortSignal.timeout(12000),
   ...(body?{body:form?new URLSearchParams(body):JSON.stringify(body)}:{})});
 for(const raw of res.headers.getSetCookie()){
  const item=raw.split(';',1)[0],at=item.indexOf('=');
  if(cookie&&at>0)cookies.set(item.slice(0,at),item.slice(at+1));
 }
 return res;
}
async function expect(path,options,status){
 const r=await rq(path,options);
 if(r.status!==status)throw Object.assign(Error(),{qaCode:'HTTP '+r.status+' (expected '+status+')'});
 return r;
}
const get=async()=> (await expect('/api/workspace',{},200)).json();
async function put(workspace,revision,modern){
 return rq('/api/workspace',{method:'PUT',body:{revision,workspace,...(modern?{doiWorkspaceVersion:1}:{})}});
}
try{
 const assetNames=Object.keys(receipt.assets);
 assert.equal(assetNames.length,10);
 for(const name of assetNames){
  assert.match(name,/^[a-z-]+\.js$/);
  step='signed-out asset '+name;
  const {retries}=await expectAnonymousGate(()=>rq('/'+name,{cookie:false,headers:{'cache-control':'no-cache'}}),{wait});
  if(retries)console.log('QA anonymous gate ready after '+retries+' wait(s): '+name+'.');
  counters.negativeAssets++;
 }
 step='signed-out workspace and preview gate';
 await expect('/api/workspace',{cookie:false},401);
 step='fictional preview password';
 await expect('/__preview/login',{method:'POST',body:{password:auth.gate,next:'/'},form:true},303);
 await expect('/api/workspace',{},401);
 step='fictional existing password login';
 await expect('/__preview/account/login',{method:'POST',form:true,body:{email:auth.email,password:auth.pwd,next:'/'}},303);
 step='signed-in closed billing';
 await expect('/api/billing/checkout',{method:'POST',body:{}},503);
 step='OpenAlex remains off with no provider call';
 const provider=await expect('/api/research',{method:'POST',body:{provider:'openalex',term:'PMID:123'}},503);
 assert.equal((await provider.json()).code,'OPENALEX_DISABLED');
 step='existing DOI data and legacy denial';
 const before=await get();
 assert.equal(before.account.id,'preview-owner');
 assert.equal(before.workspace.saved[0].id,'DOI:10.1234/qa-only');
 const stale=await put(emptyWorkspace(),before.revision,false);
 assert.equal(stale.status,409);
 assert.equal((await stale.json()).code,'DOI_CLIENT_RELOAD');
 assert.deepEqual(await get(),before);
 step='compatible fictional edit';
 const edited=structuredClone(before.workspace);edited.reflections[0].outcome='Fictional hosted follow-up';
 const saved=await put(edited,before.revision,true);if(saved.status!==200)throw Object.assign(Error(),{qaCode:'HTTP '+saved.status+' (expected 200)'});
 const after=await get();assert.deepEqual(after.workspace.saved,before.workspace.saved);
 assert.equal(after.workspace.reflections[0].outcome,'Fictional hosted follow-up');
 let deliveredExport;
 for(const name of assetNames){
  step='signed-in asset '+name;
  const res=await expect('/'+name,{},200);
  assert.match(res.headers.get('content-type')||'',/\bjavascript\b/i);
  const bytes=Buffer.from(await res.arrayBuffer());
  const spec=receipt.assets[name];
  assert.equal(bytes.length,spec.afterBytes);
  assert.equal(sha256(bytes),spec.after);
  counters.positiveAssets++;
  if(name==='app.js'&&receipt.reviewScope==='non-anatomy-launch-review'){
   assert.match(bytes.toString(),/Interactive anatomy is not part of the planned paid launch/);
   assert.doesNotMatch(bytes.toString(),/with interactive anatomy and the current learning library/);
  }
  if(name==='portfolio-exports.js')deliveredExport=bytes;
 }
 step='actual PDF and Word from hosted-delivered bundle';
 const local=join(work,'hosted-export.mjs');await writeFile(local,deliveredExport,{mode:0o600,flag:'wx'});
 const exports=await import(pathToFileURL(local));
 const filters={from:'2026-01-01'},day=new Date('2026-12-06T12:00:00Z'),schema=after.workspace;
 const sections=exports.portfolioSections(schema,filters,day);
 assert.ok(sections.some(s=>s.url==='https://doi.org/10.1234/qa-only'));
 assert.ok(!sections.some(s=>String(s.text).includes('EXCLUDED-FICTIONAL-RECORD')));
 const pdf=Buffer.from(await exports.portfolioPDF(schema,filters,day)).toString('latin1');
 assert.match(pdf,/^%PDF-/);assert.ok(pdf.includes('https://doi.org/10.1234/qa-only'));
 const doc=unzipSync(await exports.portfolioWord(schema,filters,day));
 const body=strFromU8(doc['word/document.xml']);
 assert.match(body,/Fictional hosted follow-up/);assert.doesNotMatch(body,/EXCLUDED-FICTIONAL-RECORD/);
 assert.ok(strFromU8(doc['word/_rels/document.xml.rels']).includes('https://doi.org/10.1234/qa-only'));
 console.log((mode?'COMBINED LOCAL REHEARSAL PASSED: ':receipt.reviewScope==='non-anatomy-launch-review'?'LAUNCH REVIEW HOSTED QA PASSED: ':'COMBINED HOSTED QA PASSED: ')+'10 signed-in asset hashes, 10 denied anonymously, legacy login, DOI protection, PDF and Word.');
}catch(error){
 fail(error?.qaCode??'verified assertion failed');
}
