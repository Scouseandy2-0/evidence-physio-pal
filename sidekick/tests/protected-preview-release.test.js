import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadRehearsal,checkReleaseObservation,rehearseTransitions,sha256} from '../scripts/protected-preview-release.mjs';

const {manifest,code,rollback}=await loadRehearsal();
const p={target:manifest.target,origin:manifest.origin,incumbent:manifest.rollback,candidate:manifest.accepted};
const now=Date.parse('2026-12-05T10:10:00Z');
const settings={accountMode:'multi',assetsBinding:'ASSETS',billingEnabled:false,cronCount:0,
 databaseId:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd',dbBinding:'DB',merchantReady:false,previewUrls:false,rateLimiterNamespace:'76030191'};
const observation=(phase='staged')=>{
 const a=phase==='after'?p.candidate:p.incumbent;
 return {worker:p.target,origin:p.origin,observedAt:new Date(now).toISOString(),
  active:[{version:a.version,percent:100,sourceSha256:a.sourceSha256}],settings:{...settings},
  savedVersion:['staged','after'].includes(phase)?{version:p.candidate.version,sourceSha256:p.candidate.sourceSha256,ready:true}:null,
  smokeChecksPassed:['after','rollback'].includes(phase)};
};
const check=(o,phase='staged',policy=p)=>checkReleaseObservation({policy,observation:o,phase,now});

test('rebuilds both known packages from the exact same approved authentication bytes',async()=>{
 const base=await readFile('qa/deploy/owner-transition-main.mjs');
 assert(code.subarray(0,base.length).equals(base));
 assert(rollback.subarray(0,base.length).equals(base));
 assert.equal(sha256(code),manifest.accepted.sourceSha256);
 assert.equal(sha256(rollback),manifest.rollback.sourceSha256);
 assert.deepEqual(rehearseTransitions(manifest),['before','staged','after','rollback']);
});
for(const [path,change,message] of [
 ['docs/preview-source-promotion.json',x=>x.replace('"sourceBuildAllowed": false','"sourceBuildAllowed": true'),'DEFAULT_SOURCE_GUARD_NOT_CLOSED'],
 ['wrangler.jsonc',x=>x+' ','WRANGLER_CONFIGURATION_DRIFT'],
 ['qa/deploy/owner-transition-main.mjs',x=>x+' ','APPROVED_OWNER_BACKEND_DRIFT'],
 ['release/usability/overlay.mjs',x=>x+' ','OVERLAY_TRANSFORMER_DRIFT'],
 ['release/usability/worker-appendix.txt',x=>x+' ','CURRENT_APPENDIX_DRIFT'],
 ['release/rehearsal/rollback-appendix.txt',x=>x+' ','ROLLBACK_APPENDIX_DRIFT'],
]){
 test('rejects drift in '+path,async()=>{
  await assert.rejects(loadRehearsal(async (name,enc)=>{
   const x=await readFile(name,enc);if(name!==path)return x;
   return typeof x==='string'?change(x):Buffer.from(change(x.toString()));
  }),new RegExp(message));
 });
}
for(const [name,mutate,message] of [
 ['wrong target',o=>o.worker='other-preview','WRONG_HOSTED_TARGET'],
 ['stale readback',o=>o.observedAt='2026-12-05T10:04:59Z','STALE_PROVIDER_OBSERVATION'],
 ['split traffic',o=>o.active.push({...o.active[0],percent:1}),'SPLIT_OR_UNKNOWN_TRAFFIC'],
 ['concurrent deploy',o=>o.active[0].version='1234aaaa','ACTIVE_VERSION_OR_SOURCE_DRIFT'],
 ['incorrect staged package',o=>o.savedVersion.sourceSha256=p.incumbent.sourceSha256,'STAGED_VERSION_OR_SOURCE_DRIFT'],
 ['wrong binding',o=>o.settings.databaseId='wrong-db','PREVIEW_SETTINGS_DRIFT'],
 ['billing enabled',o=>o.settings.billingEnabled=true,'PREVIEW_SETTINGS_DRIFT'],
 ['unexpected private fields',o=>o.unexpected='not allowed','OBSERVATION_NOT_SANITISED'],
]){
 test('staged check stops on '+name,()=>{const o=observation();mutate(o);assert.throws(()=>check(o),new RegExp(message));});
}
test('rollback must match exact prior bytes and pass hosted smoke separately',()=>{
 const a=observation('rollback');a.smokeChecksPassed=false;assert.throws(()=>check(a,'rollback'),/POST_CHANGE_SMOKE/);
 a.smokeChecksPassed=true;a.active[0].sourceSha256=p.candidate.sourceSha256;
 assert.throws(()=>check(a,'rollback'),/ACTIVE_VERSION_OR_SOURCE_DRIFT/);
 a.active[0].sourceSha256=p.incumbent.sourceSha256;assert.equal(check(a,'rollback').readbackMatchesPlan,true);
});
