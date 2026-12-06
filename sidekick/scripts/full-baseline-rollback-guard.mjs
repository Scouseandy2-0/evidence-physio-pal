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
 const q=error?.qaFailure;
 if(q&&['cloudflare-1042','stale-candidate-phase','unattributed-fixture-response'].includes(q.reason)&&
  /^\/(?:[a-z0-9_.-]+\/)*[a-z0-9_.-]*$/.test(q.route)&&[q.observedStatus,q.attempts].every(Number.isInteger)){
  return {reason:q.reason,route:q.route,observedStatus:q.observedStatus,attempts:q.attempts};
 }
 const message=typeof error?.message==='string'?error.message:'';
 const path=message.match(/^(?:outer gate|raw gate|app gate|bound asset|length|digest): (\/[a-z0-9_.-]+)(?:\n|$)/)?.[1];
 const route=message.match(/^(\/(?:[a-z0-9_.-]+\/)*[a-z0-9_.-]*) status(?:\n|$)/)?.[1];
 const apiStatus=message.match(/^Cloudflare API status ([1-5]\d\d)$/)?.[1];
 if(apiStatus)return {reason:'provider-http',http:Number(apiStatus)};
 if(error?.code==='ERR_ASSERTION')return {reason:'verification-mismatch',...(path?{asset:path}:{}),...(route?{route}:{}),
  ...(Number.isInteger(error.actual)&&error.actual>=100&&error.actual<=599&&Number.isInteger(error.expected)&&error.expected>=100&&error.expected<=599?{observedStatus:error.actual,expectedStatus:error.expected}:{})};
 return {reason:'operation-failed'};
}

// Read the tiny known edge error signature only. Never log bodies, request
// headers, cookies or real origins. A normal 404 is not an edge retry.
export async function isUnroutedEdge(response){
 if(response.status!==404||response.headers.has('x-sidekick-qa-phase')||
    response.headers.get('server')?.toLowerCase()!=='cloudflare')return false;
 const reader=response.body?.getReader();
 if(!reader)return false;
 const chunks=[];let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.length;
   if(size>64)return false;
   chunks.push(value);
  }
  return /^error code: 1042\s*$/i.test(Buffer.concat(chunks).toString('utf8'));
 }finally{await reader.cancel().catch(()=>{});}
}
export async function checkedFixtureRequest(request,expected,{send,wait,tries=4}){
 assert.ok(expected==='candidate'||expected==='rollback');
 const path=new URL(request.url).pathname;
 const canRetry=request.method==='GET'||request.method==='HEAD';
 for(let attempt=1;attempt<=tries;attempt++){
  const response=await send(request);
  const mark=response.headers.get('x-sidekick-qa-phase');
  if(mark===expected)return response;
  const status=response.status;
  const prior=expected==='rollback'&&mark==='candidate'&&[401,404].includes(status);
  const unrouted=!mark&&await isUnroutedEdge(response);
  await response.body?.cancel().catch(()=>{});
  const reason=unrouted?'cloudflare-1042':prior?'stale-candidate-phase':'unattributed-fixture-response';
  if(canRetry&&(prior||unrouted)&&attempt<tries){await wait(1500);continue;}
  throw Object.assign(new Error('Fixture response identity not verified.'),
   {qaFailure:{reason,route:path,observedStatus:status,attempts:attempt}});
 }
 throw Error('Fixture reader exhausted.');
}
