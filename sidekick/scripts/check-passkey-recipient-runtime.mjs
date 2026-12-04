// New recipient transport boundary only. Completed app/device QA is not rerun.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm,copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json'));
const {Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const origin='https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev';
const directory=await mkdtemp(join(tmpdir(),'sidekick-recipient-')),key=()=>randomBytes(32).toString('base64url');
const manifest=JSON.parse(await readFile('qa/deploy/passkey-recipient-manifest.json','utf8'));
assert.equal(createHash('sha256').update(await readFile('qa/deploy/'+manifest.file)).digest('hex'),manifest.sha256);
let runtime;const checks=[];
try{
 await copyFile('qa/deploy/'+manifest.file,join(directory,'recipient.mjs'));
 const options={rootPath:directory,modules:true,scriptPath:join(directory,'recipient.mjs'),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'445566',simple:{limit:50,period:60}}},outboundService:()=>{throw Error('No provider access in recipient rehearsal');},bindings:{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',QA_SECRET:key()}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!x.startsWith('0009')).sort()){
  const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');
  for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 }
 const worker=await runtime.getWorker();await worker.scheduled();await worker.scheduled();
 assert.equal((await db.prepare('SELECT count(*) n FROM passkey_recipient_handoffs').first()).n,1);
 for(const table of ['passkey_migration_grants','account_sessions'])assert.equal((await db.prepare('SELECT count(*) n FROM '+table).first()).n,0);
 checks.push('Schedule initializes one closed fixture without grants or sessions');
 const call=(path,body,originHeader=origin)=>runtime.dispatchFetch(origin+path,{method:body===undefined?'GET':'POST',headers:{origin:originHeader,'cf-connecting-ip':'192.0.2.22',...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const page=await call('/__qa/setup');assert.equal(page.status,200);assert.match(await page.text(),/Verify both codes/);assert.match(page.headers.get('content-security-policy'),/form-action 'none'/);checks.push('Exact bundled recipient page is served with secret-safe response headers');
 const script=await call('/__qa/setup/client.js');assert.equal(script.status,200);assert.ok((await script.text()).length>1000);checks.push('Maintained self-hosted browser client is served');
 assert.deepEqual(await (await call('/__qa/setup/state')).json(),{deliveryReady:false,level:null,mode:null});checks.push('Delivery is visibly closed by default');
 assert.equal((await call('/__qa/setup/assist',{firstCode:key(),secondCode:key()})).status,403);checks.push('No setup redemption before private operator preflight');
 assert.equal((await call('/__qa/setup/assist',{},'https://hostile.invalid')).status,403);checks.push('Cross-origin submission refused');
 for(const path of ['/api/workspace','/api/account','/api/account/passkeys/assist','/__qa/passkey-app-control','/api/billing/checkout','/__preview/account/login'])assert.equal((await call(path)).status,404);checks.push('No direct API, legacy login, workspace, billing or runner forwarding');
 const response=await call('/__qa/setup/auth/finish',{response:{id:'unrelated-key'}});assert.equal(response.status,401);checks.push('Non-fixture assertion refused without account access');
 assert.equal((await db.prepare('SELECT count(*) n FROM passkey_migration_grants').first()).n,0);assert.equal((await db.prepare('SELECT count(*) n FROM account_sessions').first()).n,0);
 console.log(JSON.stringify({passed:true,checks:checks.length,details:checks,artifactSha256:manifest.sha256,scope:'New recipient wrapper in local workerd/D1 only; no live delivery, hosted CPU, real-device or main acceptance'}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
