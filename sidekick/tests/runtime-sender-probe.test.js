import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRuntimeSenderProbe,RUNTIME_SENDER,RUNTIME_RECIPIENT,RUNTIME_IDEMPOTENCY_KEY} from '../qa/runtime-sender-probe.js';
const stamp=1000000, env={ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',
 PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',RESEND_API_KEY:'fictional-credential',
 EMAIL_RECOVERY_FROM:'PhysioSidekick <onboarding@resend.dev>',
 DB:new Proxy({}, {get(){throw Error('Database must not be accessed');}})};
const event={scheduledTime:stamp};
function setup(overrides={}) {
 const requests=[],reports=[];
 const run=createRuntimeSenderProbe({expiresAt:stamp+60000,now:()=>stamp,
  fetchImpl:async(url,options)=>{requests.push({url,options});return new Response('{}',{status:200});},
  report:r=>reports.push(r),...overrides});
 return {run,requests,reports};
}
test('uses bound credential only for the fixed non-secret provider request',async()=>{
 const {run,requests,reports}=setup();
 assert.deepEqual(await run(event,env),{status:'accepted',httpStatus:200,configuredSender:false});
 const [{url,options}]=requests;
 assert.equal(url,'https://api.resend.com/emails');assert.equal(options.method,'POST');
 assert.equal(options.redirect,'manual');assert.equal(options.headers.authorization,'Bearer fictional-credential');
 assert.equal(options.headers['Idempotency-Key'],RUNTIME_IDEMPOTENCY_KEY);
 const body=JSON.parse(options.body);assert.equal(body.from,RUNTIME_SENDER);
 assert.deepEqual(body.to,[RUNTIME_RECIPIENT]);assert.deepEqual(body.reply_to,[RUNTIME_RECIPIENT]);
 assert(!JSON.stringify(reports).includes('fictional-credential'));
});
test('configured sender readback uses the same payload and idempotency key',async()=>{
 const {run,requests}=setup();await run(event,env);
 assert.equal((await run(event,{...env,EMAIL_RECOVERY_FROM:RUNTIME_SENDER})).configuredSender,true);
 assert.equal(requests[0].options.body,requests[1].options.body);
 assert.equal(requests[0].options.headers['Idempotency-Key'],requests[1].options.headers['Idempotency-Key']);
});
test('expired, overlong and stale events refuse before transport',async()=>{
 for(const overrides of [{expiresAt:stamp},{expiresAt:stamp+7200001}]){
  const {run,requests}=setup(overrides);assert.equal((await run(event,env)).status,'outside_window');assert.equal(requests.length,0);
 }
 const {run,requests}=setup();assert.equal((await run({scheduledTime:stamp-60001},env)).status,'stale_event');assert.equal(requests.length,0);
});
test('wrong realm policy, billing state, sender and missing credential fail closed',async()=>{
 for(const change of [{PREVIEW_OWNER_ID:'other'},{ACCOUNT_MODE:'single'},{PLUS_BILLING_ENABLED:'true'},
  {PLUS_MERCHANT_READY:'true'},{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1'},
  {RESEND_API_KEY:''},{EMAIL_RECOVERY_FROM:'other@example.invalid'}]){
  const {run,requests}=setup();assert.notEqual((await run(event,{...env,...change})).status,'accepted');assert.equal(requests.length,0);
 }
});
test('provider refusal and thrown secrets are never echoed or retried',async()=>{
 let calls=0;const {run,reports}=setup({fetchImpl:async()=>{calls++;throw Error('fictional-credential private-provider-body');}});
 assert.equal((await run(event,env)).status,'transport_failed');assert.equal(calls,1);
 assert(!JSON.stringify(reports).includes('fictional-credential'));assert(!JSON.stringify(reports).includes('private-provider-body'));
 const denied=setup({fetchImpl:async()=>new Response('private-provider-body',{status:403})});
 assert.equal((await denied.run(event,env)).status,'provider_refused');
 assert(!JSON.stringify(denied.reports).includes('private-provider-body'));
});
test('temporary package preserves the entire accepted fetch source and has no public diagnostic route',async()=>{
 const base=await readFile('qa/deploy/owner-transition-main.mjs','utf8');
 const artifact=await readFile('qa/deploy/runtime-sender-probe.mjs','utf8');
 const manifest=JSON.parse(await readFile('qa/deploy/runtime-sender-probe-manifest.json','utf8'));
 const unchanged=base.replace(manifest.baseExportStatement,'');
 assert(artifact.startsWith(unchanged+'\n'));
 assert.equal(createHash('sha256').update(artifact).digest('hex'),manifest.artifactSha256);
 assert.equal(manifest.publicDiagnosticRoute,false);assert.equal(manifest.databaseAccess,false);
 assert.equal(manifest.cronConfigured,false);assert.equal(manifest.sourcePromotionAllowed,false);
});
