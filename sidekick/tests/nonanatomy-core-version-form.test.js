import test from 'node:test';
import assert from 'node:assert/strict';
import {sha} from '../scripts/prepare-career-sync-hosted.mjs';
import {nonAnatomyCoreVersionForm} from '../scripts/nonanatomy-core-version-form.mjs';
function fixture(){
 const modules=Object.fromEntries(['index.mjs','protected-core.mjs','career-api.mjs'].map(name=>[name,Buffer.from('// Fictional '+name+'\nexport default {};\n')]));
 const manifestRequest={manifest:Object.fromEntries(Array.from({length:64},(_,i)=>['/fictional-'+i+'.js',{hash:'a'.repeat(32),size:3}]))};
 const spec={mainModule:'index.mjs',modules:Object.fromEntries(Object.entries(modules).map(([p,b])=>[p,{bytes:b.length,sha256:sha(b)}]))};
 return {record:{kind:'protected-nonanatomy-core-release',careerSyncForcedOff:true,rejectedRawAuthIncluded:false,schemaApplied:false,manifestSHA256:sha(JSON.stringify(manifestRequest)),variants:{candidate:spec,rollback:spec}},role:'candidate',modules,manifestRequest,
  configuration:{compatibility_date:'2026-11-30',compatibility_flags:[],assets:{run_worker_first:true,base_path:'/'}},completionToken:'fictional.payload.signature',bindings:[
   {name:'ASSETS',type:'assets'},{name:'DB',type:'d1',id:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd'},{name:'PREVIEW_LOGIN_LIMITER',type:'ratelimit'},
   {name:'PREVIEW_PASSWORD',type:'secret_text'},{name:'PREVIEW_SESSION_SECRET',type:'secret_text'},
   {name:'ACCOUNT_MODE',type:'plain_text',text:'multi'},{name:'PLUS_BILLING_ENABLED',type:'plain_text',text:'false'},{name:'PLUS_MERCHANT_READY',type:'plain_text',text:'false'}]};
}
test('offline core form carries all three exact modules, explicit asset completion and inherited protected bindings',async()=>{
 for(const role of ['candidate','rollback']){
  const f=fixture(),form=nonAnatomyCoreVersionForm({...f,role});assert.equal([...form].length,4);
  const metadata=JSON.parse(await form.get('metadata').text());assert.equal(metadata.main_module,'index.mjs');assert.equal(metadata.assets.jwt,f.completionToken);assert.equal(metadata.keep_assets,undefined);
  assert.deepEqual(metadata.bindings.filter(b=>b.name!=='ASSETS').map(b=>b.type),Array(7).fill('inherit'));
  for(const [name,bytes]of Object.entries(f.modules))assert.equal(sha(Buffer.from(await form.get(name).arrayBuffer())),sha(bytes));
 }
});
test('offline core form rejects altered modules, manifest drift, disposable credentials and optional activation',()=>{
 for(const mutate of [
  f=>{f.modules['career-api.mjs']=Buffer.from('changed');},
  f=>{f.manifestRequest.manifest['/extra.js']={hash:'a'.repeat(32),size:3};},
  f=>{f.bindings.push({name:'QA_RUN_TOKEN',type:'secret_text'});},
  f=>{f.bindings.push({name:'CAREER_PREFERENCE_SYNC',type:'plain_text',text:'true'});},
  f=>{f.bindings.find(b=>b.name==='DB').id='11111111-1111-4111-8111-111111111111';},
  f=>{f.configuration.assets.run_worker_first=false;}
 ]){const f=fixture();mutate(f);assert.throws(()=>nonAnatomyCoreVersionForm(f));}
});
