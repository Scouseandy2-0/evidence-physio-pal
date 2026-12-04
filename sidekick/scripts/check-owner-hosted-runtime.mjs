import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdtemp,readFile,readdir,copyFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {authenticator} from '../qa/passkey-app-fixture.js';
import {plan,origin,fixtureEmergencyCode,revision} from '../qa/owner-hosted-plan.js';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json')),{Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const dir=await mkdtemp(join(tmpdir(),'sidekick-owner-hosted-')),key=()=>randomBytes(32).toString('base64url');let runtime;
try{
 await copyFile('qa/deploy/owner-transition-hosted-qa.mjs',join(dir,'owner.mjs'));
 const runtimeOptions={rootPath:dir,modules:true,scriptPath:join(dir,'owner.mjs'),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},outboundService:()=>{throw Error('Provider access forbidden');},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'445566',simple:{limit:100,period:60}}},bindings:{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',QA_SECRET:key(),ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_SESSION_SECRET:key(),PREVIEW_PASSWORD:key()}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(runtimeOptions):runtimeOptions);const db=await runtime.getD1Database('DB');
 for(const f of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')&&!f.startsWith('0009')).sort())for(const m of (await readFile('drizzle/'+f,'utf8')).replace(/--[^\n]*/g,'').matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 const worker=await runtime.getWorker();await worker.scheduled();
 const job=await db.prepare('SELECT operator_code FROM passkey_app_qa_runs WHERE id=?').bind(revision).first();assert.ok(job?.operator_code);
 const jar=new Map(),call=async(path,body,headers={})=>{
  const response=await runtime.dispatchFetch(origin+path,{method:body===undefined?'GET':'POST',headers:{origin,'cf-connecting-ip':'192.0.2.32',cookie:[...jar].map(x=>x.join('=')).join('; '),...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})});
  for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1));}let data;try{data=await response.clone().json();}catch{data=await response.text();}return {status:response.status,data};
 };
 assert.equal((await call('/__qa/passkey-app-control',new URLSearchParams({code:job.operator_code}).toString(),{'content-type':'application/x-www-form-urlencoded'})).status,200);
 const stage=async(name,body)=>{const [path,expected,method='POST']=plan[name];const r=await call(path,method==='GET'?undefined:body||{}, {'x-psk-qa-stage':name});assert.equal(r.status,expected,'New owner stage: '+name);return r.data;};
 assert.ok((await stage('initial-account')).account);await stage('legacy-recovery');await stage('bootstrap',{emergencyCode:fixtureEmergencyCode});assert.equal((await stage('restricted-account')).account,null);
 const options=await stage('register-options'),device=await authenticator({origin,rpID:new URL(origin).hostname,handle:options.options.user.id});await stage('register-finish',{ceremony:options.ceremony,response:await device.registration(options.options.challenge)});
 async function sign(prefix){const opts=await stage(prefix+'-options');await stage(prefix+'-finish',{ceremony:opts.ceremony,response:await device.assertion(opts.options.challenge)});}
 await sign('login');await stage('legacy-still-available');await stage('activate-without-recovery',{recoveryAcknowledged:true});assert.ok((await stage('recovery-code')).recoveryCode);await stage('activate',{recoveryAcknowledged:true});await stage('activation-invalidates');await sign('login2');assert.ok((await stage('account')).account);await stage('export');await stage('legacy-refused');assert.equal((await stage('workspace')).revision,7);await stage('invitations-paused');
 const report=await call('/__qa/passkey-app-report',{clientPassed:true});assert.equal(report.data.passed,true);assert.equal(report.data.serverStages,20);
 const state=await db.prepare('SELECT operator_code,operator_hash,browser_hash FROM passkey_app_qa_runs WHERE id=?').bind(revision).first();assert.ok(Object.values(state).every(v=>v===null));
 assert.equal((await db.prepare('SELECT count(*) n FROM passkey_credentials WHERE account_id=?').bind('owner-transition-fixture-v1').first()).n,0);
 assert.equal((await db.prepare('SELECT count(*) n FROM account_sessions WHERE account_id=? AND revoked_at IS NULL').bind('owner-transition-fixture-v1').first()).n,0);
 console.log(JSON.stringify({passed:true,serverStages:20,cleanupPassed:true,scope:'New owner wrapper transport in local bundled workerd/D1 only. No hosted CPU, real-device, main deployment or sends.'}));
}finally{await runtime?.dispose();await rm(dir,{recursive:true,force:true});}
