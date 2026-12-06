import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {checkInactivePair} from '../scripts/verify-main-inactive-scoped-pair.mjs';

const baseline='49165ebf-543b-4a10-be51-1a5bab44eb19';
const floorId='10000000-0000-4000-8000-000000000001',candidateId='20000000-0000-4000-8000-000000000002';
const digest=b=>createHash('sha256').update(b).digest('hex');
const version=(id,content)=>({id,urls:[],compatibility_date:'2026-11-30',compatibility_flags:[],main_module:'index.mjs',
  assets:{config:{base_path:'/',run_worker_first:true,html_handling:'auto-trailing-slash'}},
  bindings:[{type:'assets',name:'ASSETS'},{type:'secret_text',name:'PREVIEW_PASSWORD',text:'fictional-secret'}],
  modules:[{name:'index.mjs',content_type:'application/javascript+module',content:Buffer.from(content).toString('base64')}]
});
const eligible=archived=>{
 const deployment={deployments:[{versions:[{version_id:baseline,percentage:100}]}]};
 return {before:deployment,after:structuredClone(deployment),route:{enabled:true,previews_enabled:false},
  base:version(baseline,archived),floor:version(floorId,'fictional floor'),candidate:version(candidateId,'fictional candidate'),floorId,candidateId};
};
const pins={rollbackSHA:digest('fictional floor'),workerSHA:digest('fictional candidate')};
test('readback rejects public URLs or a changed active deployment before comparing stage',()=>{
 for(const edit of [d=>{d.route.previews_enabled=true;},d=>{d.after.deployments[0].versions[0].version_id=candidateId;},d=>{d.floorId=candidateId;}]){
  const d=eligible('intentionally-not-archived');edit(d);
  assert.throws(()=>checkInactivePair(d,pins));
 }
});
test('a non-archived baseline can never attest preservation',()=>{
 assert.throws(()=>checkInactivePair(eligible('not the main module'),pins));
});

test('matched fictional configuration still does not prove a full asset manifest or allow traffic',()=>{
 const d=eligible('archived stand-in');
 const fixturePins={...pins,incumbentSHA:digest('archived stand-in')};
 const r=checkInactivePair(d,fixturePins);
 assert.equal(r.codeBytesAndVersionConfigurationMatched,true);
 assert.equal(r.deploymentAllowed,false);
 assert.equal(r.assetManifestInheritanceIndependentlyConfirmed,false);
 assert.doesNotMatch(JSON.stringify(r),/fictional-secret/);
 for(const edit of [
  d=>{d.candidate.assets.config.run_worker_first=false;},
  d=>{d.candidate.urls.push('https://unexpected.invalid');},
  d=>{d.floor.bindings[0].type='kv_namespace';},
  d=>{d.floor.modules[0].content='YnJva2Vu';}
 ]){
  const changed=structuredClone(d);edit(changed);assert.throws(()=>checkInactivePair(changed,fixturePins));
 }
});
