import assert from 'node:assert/strict';

const active='49165ebf-543b-4a10-be51-1a5bab44eb19';
const savedCandidate='514db973-a28c-4d36-9510-cc274fdb6743';
// Specific pass and cleanup already observed in the owner's pinned first-run transcript.
// Do not generalise an arbitrary failed receipt as a candidate pass.
export function checkPriorFullBaselineRun(r){
 assert.equal(r?.kind,'protected-full-asset-baseline');
 assert.equal(r.hostedVerified,false);
 assert.equal(r.candidate,savedCandidate);
 assert.equal(r.rollback,null);
 assert.equal(r.before,active);
 assert.equal(r.after,active);
 assert.equal(r.temporaryWorkerRemoved,true);
 assert.equal(r.temporaryDatabaseRemoved,true);
 assert.equal(r.mainWorkersDevPreviewURLsOff,true);
 return savedCandidate;
}
export function fixtureReadiness(status,observed,expected){
 if(status===404)return 'wait';
 assert.equal(status,401,'unexpected fixture gate HTTP status');
 if(observed===expected)return 'ready';
 assert.ok(observed==='candidate'||observed==='rollback','missing fixture phase marker');
 return 'wait'; // known previous fixture phase at this edge
}
export function safeFailedStep(error){
 if(error?.name==='TimeoutError'||error?.code==='ETIMEDOUT')return {reason:'timeout'};
 if(Number.isInteger(error?.status)&&error.status>0&&error.status<256)return {reason:'child-exit',exit:error.status};
 const message=typeof error?.message==='string'?error.message:'';
 const path=message.match(/^(?:outer gate|raw gate|app gate|bound asset|length|digest): (\/[a-z0-9_.-]+)(?:\n|$)/)?.[1];
 const apiStatus=message.match(/^Cloudflare API status ([1-5]\d\d)$/)?.[1];
 if(apiStatus)return {reason:'provider-http',http:Number(apiStatus)};
 if(error?.code==='ERR_ASSERTION')return {reason:'verification-mismatch',...(path?{asset:path}:{}),
  ...(Number.isInteger(error.actual)&&error.actual>=100&&error.actual<=599&&Number.isInteger(error.expected)&&error.expected>=100&&error.expected<=599?{observedStatus:error.actual,expectedStatus:error.expected}:{})};
 return {reason:'operation-failed'};
}
