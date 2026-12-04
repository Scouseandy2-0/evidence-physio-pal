// New owner bridge only: actual bundled HTTP on local workerd/D1. No providers.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,copyFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createSession} from '../preview/auth.js';
import {authenticator} from '../qa/passkey-app-fixture.js';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json')),{Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-owner-')),origin='https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev',id='owner-transition-fixture-v2';
const token=()=>randomBytes(32).toString('base64url'),digest=s=>createHash('sha256').update(s).digest('base64url');
let runtime;const checks=[];
try{
 const secret=token(),emergency=token(),legacy=token(),now=Date.now();
 await copyFile('qa/deploy/owner-transition-qa.mjs',join(directory,'owner.mjs'));
 const options={rootPath:directory,modules:true,scriptPath:join(directory,'owner.mjs'),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},d1Persist:join(directory,'d1'),ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'445566',simple:{limit:100,period:60}}},outboundService:()=>{throw Error('Provider access forbidden');},bindings:{PREVIEW_OWNER_ID:id,ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_SESSION_SECRET:secret,PREVIEW_PASSWORD:token()}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);const db=await runtime.getD1Database('DB');
 // Only accepted legacy schema plus 0010/0011. Demonstrate that 0009 and 0012
 // are not hidden requirements for this non-assisted owner path.
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!/^0009|^0012/.test(x)).sort()){
  const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 }
 await db.batch([
  db.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?,?)').bind(id,id+'@example.invalid','Fictional owner','owner','preserved-hash','preserved-salt',digest(emergency),now,now),
  db.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)').bind(digest(legacy),id,now,now+3600000,now),
  db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(id,'{"fixture":true}',17,'baseline')
 ]);
 const before=await db.prepare('SELECT * FROM accounts WHERE id=?').bind(id).first(),workspace=await db.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind(id).first();
 const jar=new Map([['__Host-psk_preview',await createSession(secret)],['__Host-psk_account',legacy]]);
 const call=async(path,body)=>{
  const response=await runtime.dispatchFetch(origin+path,{method:body===undefined?'GET':'POST',headers:{origin,'cf-connecting-ip':'192.0.2.31',cookie:[...jar].map(x=>x.join('=')).join('; '),...(body===undefined?{}:{'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1));}
  return {status:response.status,data:response.headers.get('content-type')?.includes('json')?await response.json():await response.text()};
 };
 const api=(action,body)=>call('/api/account/passkeys/'+action,body);
 assert.equal((await call('/api/account')).data.account.id,id);assert.equal((await call('/__preview/account/recovery')).status,200);checks.push('Existing guard session and native recovery remain functional before activation');
 assert.match((await call('/__preview/passkeys')).data,/Private owner transition/);assert.ok((await call('/__preview/passkeys.js')).data.length>1000);checks.push('Owner page and self-hosted client are bundled');
 assert.equal((await api('bootstrap',{emergencyCode:emergency})).status,200);assert.equal((await call('/api/workspace')).status,401);checks.push('Bootstrap is enrollment-only');
 const opts=await api('register/options',{}),device=await authenticator({origin,rpID:new URL(origin).hostname,handle:opts.data.options.user.id});assert.equal((await api('register/finish',{ceremony:opts.data.ceremony,response:await device.registration(opts.data.options.challenge)})).status,201);
 const sign=async()=>{const options=await api('auth/options',{});assert.equal((await api('auth/finish',{ceremony:options.data.ceremony,response:await device.assertion(options.data.options.challenge)})).status,200);};
 await sign();assert.equal((await call('/__preview/account/recovery')).status,200);checks.push('Verified passkey before activation does not silently disable legacy recovery');
 assert.equal((await api('activate',{recoveryAcknowledged:true})).status,409);await api('recovery-code',{});assert.equal((await api('activate',{recoveryAcknowledged:true})).status,200);checks.push('Explicit activation requires saved recovery and verified passkey authority');
 assert.equal((await call('/api/workspace')).status,401);await sign();assert.equal((await call('/api/account/export')).status,200);assert.equal((await call('/api/account/login',{})).status,409);checks.push('After activation only a verified session can access records; export retained and old login refused');
 assert.deepEqual(await db.prepare('SELECT * FROM accounts WHERE id=?').bind(id).first(),before);assert.deepEqual(await db.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind(id).first(),workspace);checks.push('Original credential/recovery/account and workspace bytes preserved');
 const stateBeforePause=await db.prepare('SELECT * FROM passkey_accounts WHERE account_id=?').bind(id).first();
 await copyFile('qa/deploy/passkey-safe-maintenance.mjs',join(directory,'maintenance.mjs'));
 await runtime.setOptions(convertV4MiniflareOptions?convertV4MiniflareOptions({...options,scriptPath:join(directory,'maintenance.mjs')}):{...options,scriptPath:join(directory,'maintenance.mjs')});
 const paused=await runtime.dispatchFetch(origin+'/api/account/passkeys/auth/options',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{}'});assert.equal(paused.status,503);assert.equal(paused.headers.getSetCookie().length,0);
 await runtime.setOptions(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const resumedDb=await runtime.getD1Database('DB');assert.deepEqual(await resumedDb.prepare('SELECT * FROM passkey_accounts WHERE account_id=?').bind(id).first(),stateBeforePause);
 await sign();assert.equal((await call('/api/account/export')).status,200);checks.push('Fail-closed maintenance and exact compatible wrapper resume preserve RP/key/recovery state and export');
 console.log(JSON.stringify({passed:true,checks:checks.length,details:checks,scope:'Local bundled owner-transition HTTP/workerd/D1. Synthetic authenticator only; no hosted CPU/main release or device acceptance.'}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
