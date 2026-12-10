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

test('confirmed edge 1042 on a read is retried, but a protected 404 is never recast as a pass',async()=>{
 const {checkedFixtureRequest}=await import('../scripts/full-baseline-rollback-guard.mjs');
 let calls=0;
 const req=new Request('https://fictional.invalid/terms.html');
 const cf=()=>new Response('error code: 1042',{status:404,headers:{server:'cloudflare'}});
 const protected404=()=>new Response(null,{status:404,headers:{'x-sidekick-qa-phase':'candidate'}});
 const r=await checkedFixtureRequest(req,'candidate',{send:async()=>++calls===1?cf():protected404(),wait:async()=>{}});
 assert.equal(calls,2);
 assert.equal(r.status,404);
 calls=0;
 await assert.rejects(checkedFixtureRequest(req,'candidate',{send:async()=>{
  calls++;return new Response('other 404',{status:404,headers:{server:'cloudflare'}});
 },wait:async()=>{}}),e=>e.qaFailure.reason==='unattributed-fixture-response'&&e.qaFailure.route==='/terms.html');
 assert.equal(calls,1);
 calls=0;
 await assert.rejects(checkedFixtureRequest(new Request('https://fictional.invalid/api/workspace',{method:'PUT',body:'{}'}),'candidate',
  {send:async()=>{calls++;return cf();},wait:async()=>{}}),e=>e.qaFailure.reason==='cloudflare-1042');
 assert.equal(calls,1);
});
test('legacy fixture assertions include the exact route in a redacted receipt',()=>{
 assert.deepEqual(safeFailedStep({code:'ERR_ASSERTION',message:'/support.html status\nprivate text',actual:404,expected:401}),
  {reason:'verification-mismatch',route:'/support.html',observedStatus:404,expectedStatus:401});
});

test('a marked application 404 fails the original expected-401 gate without retries',async()=>{
 const {checkedFixtureRequest}=await import('../scripts/full-baseline-rollback-guard.mjs');
 let calls=0,waits=0;
 const r=await checkedFixtureRequest(new Request('https://fictional.invalid/api/workspace'),'candidate',{
  send:async()=>{calls++;return new Response(null,{status:404,headers:{'x-sidekick-qa-phase':'candidate'}});},
  wait:async()=>{waits++;}
 });
 assert.throws(()=>assert.equal(r.status,401,'/api/workspace status'),e=>{
  assert.deepEqual(safeFailedStep(e),{reason:'verification-mismatch',route:'/api/workspace',observedStatus:404,expectedStatus:401});
  return true;
 });
 assert.equal(calls,1);assert.equal(waits,0);
});
test('rollback reads wait for the actual floor, while sign-in and save are never replayed',async()=>{
 const {checkedFixtureRequest}=await import('../scripts/full-baseline-rollback-guard.mjs');
 const phase=p=>new Response(null,{status:401,headers:{'x-sidekick-qa-phase':p}});
 for(const method of ['GET','HEAD']){
  let calls=0;
  const r=await checkedFixtureRequest(new Request('https://fictional.invalid/api/workspace',{method}),'rollback',{
   send:async()=>phase(++calls===1?'candidate':'rollback'),wait:async()=>{}
  });
  assert.equal(calls,2);assert.equal(r.headers.get('x-sidekick-qa-phase'),'rollback');
 }
 for(const [method,path] of [['POST','/__preview/login'],['PUT','/api/workspace']]){
  let calls=0;
  await assert.rejects(checkedFixtureRequest(new Request('https://fictional.invalid'+path,{method,body:'fictional'}),'rollback',{
   send:async()=>{calls++;return phase('candidate');},wait:async()=>{throw Error('must not wait');}
  }),e=>e.qaFailure.reason==='stale-candidate-phase');
  assert.equal(calls,1);
 }
});
