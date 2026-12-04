// Packaged workerd probe only: fictional bindings, intercepted network, no D1.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json'));
const {Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-mail-runtime-'));
let runtime,requests=0,deliveries=0;const keys=new Set();
try {
 const packaged=await readFile('qa/deploy/runtime-sender-probe.mjs','utf8');
 const marker='export default __PSKRuntimeExport;';assert.equal(packaged.split(marker).length,2);
 const source=packaged.replace(/(__PSKRuntimeMailProbe\.createRuntimeSenderProbe\(\{expiresAt:)\d+(\}\))/, `$1${Date.now()+60000}$2`)
  .replace(marker,'export default {async fetch(request,env,ctx){return Response.json(await __PSKRuntimeExport.scheduled({scheduledTime:Date.now()},env,ctx));}};');
 const scriptPath=join(directory,'probe.mjs');await writeFile(scriptPath,source);
 const bindings={ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
  EMAIL_RECOVERY_FROM:'PhysioSidekick <onboarding@resend.dev>',RESEND_API_KEY:'fictional-runtime-key'};
 const options={rootPath:directory,modules:true,scriptPath,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],bindings,
  outboundService:async request=>{
   assert.equal(request.url,'https://api.resend.com/emails');assert.equal(request.method,'POST');
   assert.equal(request.headers.get('authorization'),'Bearer fictional-runtime-key');
   const body=await request.json();assert.equal(body.from,'PhysioSidekick <notifications@mail.physiosidekick.com>');
   assert.deepEqual(body.to,['support@physiosidekick.com']);assert.equal(body.subject,'PhysioSidekick runtime sender check');
   assert(!JSON.stringify(body).includes('fictional-runtime-key'));
   requests++;const key=request.headers.get('Idempotency-Key');assert(key);if(!keys.has(key)){keys.add(key);deliveries++;}
   return Response.json({id:'fictional-provider-receipt'});
  }};
 const convert=o=>convertV4MiniflareOptions?convertV4MiniflareOptions(o):o;
 runtime=new Miniflare(convert(options));
 const first=await(await runtime.dispatchFetch('https://probe.example.invalid/')).json();
 assert.deepEqual(first,{status:'accepted',httpStatus:200,configuredSender:false});
 await runtime.setOptions(convert({...options,bindings:{...bindings,EMAIL_RECOVERY_FROM:'PhysioSidekick <notifications@mail.physiosidekick.com>'}}));
 const second=await(await runtime.dispatchFetch('https://probe.example.invalid/')).json();
 assert.deepEqual(second,{status:'accepted',httpStatus:200,configuredSender:true});
 assert.equal(requests,2);assert.equal(deliveries,1);
 await runtime.setOptions(convert({...options,bindings:{...bindings,PREVIEW_OWNER_ID:'different-fixture'}}));
 assert.equal((await(await runtime.dispatchFetch('https://probe.example.invalid/')).json()).status,'configuration_refused');
 assert.equal(requests,2);
 console.log(JSON.stringify({passed:true,checks:4,localWorkerdOnly:true,providerCallsIntercepted:true,
  databaseBound:false,realEmailSent:false,checksCovered:['fixed request with bound fictional credential',
   'new sender binding readback','stable idempotency across isolated runtimes','wrong context refuses before network']}));
} finally {await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
