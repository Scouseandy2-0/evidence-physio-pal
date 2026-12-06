import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPriorFullBaselineRun,fixtureReadiness,safeFailedStep} from '../scripts/full-baseline-rollback-guard.mjs';
const before='49165ebf-543b-4a10-be51-1a5bab44eb19';
const candidate='514db973-a28c-4d36-9510-cc274fdb6743';
const prior={kind:'protected-full-asset-baseline',hostedVerified:false,before,after:before,candidate,rollback:null,
 temporaryWorkerRemoved:true,temporaryDatabaseRemoved:true,mainWorkersDevPreviewURLsOff:true};
test('retry credits only the exact earlier candidate and confirmed cleanup',()=>{
 assert.equal(checkPriorFullBaselineRun(prior),candidate);
 for(const wrong of [{candidate:'other'},{after:'different'},{temporaryWorkerRemoved:false},{temporaryDatabaseRemoved:false},{rollback:'unexpected'}])
  assert.throws(()=>checkPriorFullBaselineRun({...prior,...wrong}));
});
test('rollback edge cannot be proven by stale candidate, public content or anonymous 401',()=>{
 assert.equal(fixtureReadiness(404,null,'rollback'),'wait');
 assert.equal(fixtureReadiness(401,'candidate','rollback'),'wait');
 assert.equal(fixtureReadiness(401,'rollback','rollback'),'ready');
 for(const [s,h] of [[200,'rollback'],[401,null],[503,'rollback']])
  assert.throws(()=>fixtureReadiness(s,h,'rollback'));
});
test('stop diagnostics never echo provider payload, paths or credentials',()=>{
 assert.deepEqual(safeFailedStep({code:'ERR_ASSERTION',message:'bound asset: /app.js\nprivate text',actual:404,expected:200}),
  {reason:'verification-mismatch',asset:'/app.js',observedStatus:404,expectedStatus:200});
 assert.deepEqual(safeFailedStep({status:1,stderr:Buffer.from('private text'),message:'command with private details'}),{reason:'child-exit',exit:1});
 assert.deepEqual(safeFailedStep({message:'private text'}),{reason:'operation-failed'});
});
