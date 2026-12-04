import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash,pbkdf2Sync} from 'node:crypto';
import {database} from './helpers/passkey-db.js';
import {createSession} from '../preview/auth.js';
import {authenticator} from '../qa/passkey-app-fixture.js';
import qa from '../qa/deploy/owner-transition-qa.mjs';
import main from '../qa/deploy/owner-transition-main.mjs';
const sha=s=>createHash('sha256').update(s).digest('base64url');
async function setup(t,worker=qa,origin='https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev'){
 const ownerId=origin.includes('physiosidekick-preview.')?'preview-owner':'owner-transition-fixture-v2';const DB=database({assistedMigration:true});t.after(()=>DB.sql.close());const secret=randomBytes(32).toString('base64url'),emergency=randomBytes(32).toString('base64url'),raw=randomBytes(32).toString('base64url'),now=Date.now();
 DB.sql.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?,?)').run(ownerId,'owner@example.invalid','Fictional owner','owner','legacy-hash','legacy-salt',sha(emergency),now,now);
 DB.sql.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)').run(sha(raw),ownerId,now,now+3600000,now);
 DB.sql.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run(ownerId,'{"fixture":true}',17,'baseline');
 const baseline=DB.sql.prepare('SELECT * FROM accounts').get(),workspace=DB.sql.prepare('SELECT * FROM workspaces').get();
 const env={DB,PREVIEW_OWNER_ID:ownerId,ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_SESSION_SECRET:secret,PREVIEW_PASSWORD:'fictional-preview-gate',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},ASSETS:{fetch:async()=>new Response('Fictional app asset')}};
 const jar=new Map([['__Host-psk_preview',await createSession(secret)],['__Host-psk_account',raw]]);
 const call=async(path,body,{headers={},cookies=jar}={})=>{
  const response=await worker.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{origin,cookie:[...cookies].map(x=>x.join('=')).join('; '),...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})}),env,{});
  for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');cookies.set(pair.slice(0,i),pair.slice(i+1));}
  const data=response.headers.get('content-type')?.includes('json')?await response.json():await response.text();return {status:response.status,data};
 };
 const api=(action,body)=>call('/api/account/passkeys/'+action,body);
 return {DB,env,ownerId,jar,raw,origin,emergency,baseline,workspace,call,api};
}
test('owner transition preserves legacy access/recovery and applies protected gate before passkey routes',async t=>{
 const f=await setup(t);assert.equal((await f.call('/api/account')).data.account.id,f.ownerId);
 assert.equal((await f.call('/__preview/account/recovery')).status,200);
 const page=await f.call('/__preview/passkeys');assert.equal(page.status,200);assert.match(page.data,/Account security/);assert.doesNotMatch(page.data,/Use fictional accounts|Join with an invitation|Close this account/);
 f.env.ASSETS.fetch=async()=>new Response('<html><body>Fictional workspace</body></html>',{headers:{'content-type':'text/html'}});
 const asset=await f.call('/');assert.equal(asset.status,200);assert.match(asset.data,/src="\/owner-account.js"/);
 const controls=await f.call('/owner-account.js');assert.match(controls.data,/Passkeys & recovery/);
 const security=await f.call('/api/account/security-status');assert.deepEqual(security.data,{passkeys:0,recoveryReady:false,passkeyOnly:false});
 const summary=await f.call('/api/account/passkeys');assert.equal(summary.data.recoveryReady,false);assert.doesNotMatch(JSON.stringify(summary.data),/recovery_hash|user_handle|public_key/);
 assert.equal((await f.call('/api/account/passkeys/register/options',{}, {cookies:new Map()})).status,401);
 for(const action of ['assist','invite/options','invite/finish'])assert.equal((await f.api(action,{})).status,404);
 assert.equal((await f.call('/api/account/register',{})).status,409);
 assert.deepEqual(f.DB.sql.prepare('SELECT * FROM accounts').get(),f.baseline);
});
for(const [label,worker,origin] of [['QA',qa,'https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev'],['modeled main',main,'https://physiosidekick-preview.theconfidentphysio.workers.dev']])test(label+' packaged transition requires explicit verified activation and blocks legacy fallback afterwards',async t=>{
 const f=await setup(t,worker,origin);
 assert.equal((await f.api('bootstrap',{emergencyCode:f.emergency})).status,200);
 assert.equal((await f.call('/api/account')).data.account,null);assert.equal((await f.call('/api/workspace')).status,401);
 assert.equal((await f.call('/__preview/account/recovery')).status,401); // enrollment authority cannot read legacy surfaces
 const options=await f.api('register/options',{}),device=await authenticator({origin,rpID:new URL(origin).hostname,handle:options.data.options.user.id});
 assert.equal((await f.api('register/finish',{ceremony:options.data.ceremony,response:await device.registration(options.data.options.challenge)})).status,201);
 async function sign(){const opts=await f.api('auth/options',{});assert.equal((await f.api('auth/finish',{ceremony:opts.data.ceremony,response:await device.assertion(opts.data.options.challenge)})).status,200);}
 await sign();assert.equal((await f.call('/api/account')).data.account.id,f.ownerId);
 assert.equal((await f.call('/__preview/account/recovery')).status,200); // original recovery remains available before activation
 assert.equal((await f.api('activate',{recoveryAcknowledged:true})).status,409);
 assert.equal((await f.api('recovery-code',{})).status,200);assert.equal((await f.api('activate',{recoveryAcknowledged:false})).status,400);
 assert.equal((await f.api('activate',{recoveryAcknowledged:true})).status,200);
 assert.equal((await f.call('/api/workspace')).status,401);
 await sign();assert.equal((await f.call('/api/account')).data.account.id,f.ownerId);
 assert.equal((await f.call('/api/account/export')).status,200);
 assert.equal((await f.call('/api/account/login',{})).status,409);assert.equal((await f.call('/__preview/account/recovery')).status,303);
 const forged=new Map(f.jar);forged.set('__Host-psk_account',f.raw);
 assert.equal((await f.call('/api/workspace',undefined,{cookies:forged})).status,401);assert.equal((await f.call('/api/account/security-status',undefined,{cookies:forged})).status,401);
 assert.deepEqual(f.DB.sql.prepare('SELECT * FROM accounts').get(),f.baseline);assert.deepEqual(f.DB.sql.prepare('SELECT * FROM workspaces').get(),f.workspace);
});
test('unexpected additional account blocks bootstrap and exact main package refuses the QA realm',async t=>{
 const f=await setup(t,main,'https://physiosidekick-preview.theconfidentphysio.workers.dev');f.DB.sql.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,1,1)').run('owner-transition-fixture-other','other@example.invalid','Other','member','hash','salt');
 assert.equal((await f.api('bootstrap',{emergencyCode:f.emergency})).status,409);assert.equal((await f.call('/api/account')).data.account.id,f.ownerId);
 assert.equal((await main.fetch(new Request('https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev/__preview/passkeys'),f.env,{})).status,503);
});
test('compiled verifier scope rejects a valid other-account credential before it can create a session',async t=>{
 const f=await setup(t),handle=randomBytes(32).toString('base64url'),other=await authenticator({origin:f.origin,rpID:new URL(f.origin).hostname,handle}),now=Date.now();
 f.DB.sql.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?)').run('other','other@example.invalid','Other','member','hash','salt',now,now);
 f.DB.sql.prepare("INSERT INTO passkey_accounts(account_id,user_handle,mode,epoch,created_at) VALUES(?,?,'passkey',0,?)").run('other',handle,now);
 f.DB.sql.prepare("INSERT INTO passkey_credentials(id,account_id,public_key,counter,device_type,backed_up,transports,created_at,last_used_at) VALUES(?,?,?,0,'multiDevice',1,'[]',?,?)").run(other.id,'other',other.publicKey,now,now);
 const opts=await f.api('auth/options',{});assert.equal(opts.status,200);
 assert.equal((await f.api('auth/finish',{ceremony:opts.data.ceremony,response:await other.assertion(opts.data.options.challenge)})).status,401);
 assert.equal(f.DB.sql.prepare("SELECT count(*) n FROM account_sessions WHERE account_id='other'").get().n,0);
});
test('stable owner setup entry survives preview and account login without relaxing redirect protection',async t=>{
 const f=await setup(t),cookies=new Map();
 const navigate=async(path,body)=>{
  const response=await qa.fetch(new Request(f.origin+path,{method:body===undefined?'GET':'POST',headers:{origin:f.origin,accept:'text/html',cookie:[...cookies].map(x=>x.join('=')).join('; '),...(body===undefined?{}:{'content-type':'application/x-www-form-urlencoded'})},...(body===undefined?{}:{body:new URLSearchParams(body).toString()})}),f.env,{});
  for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');cookies.set(pair.slice(0,i),pair.slice(i+1));}
  return {status:response.status,location:response.headers.get('location'),text:await response.text()};
 };
 const first=await navigate('/owner-setup');assert.equal(first.status,302);assert.match(first.location,/next=%2Fowner-setup$/);
 const page=await navigate('/__preview/login?next=%2Fowner-setup');assert.match(page.text,/name="next" value="\/owner-setup"/);
 const preview=await navigate('/__preview/login',{password:f.env.PREVIEW_PASSWORD,next:'/owner-setup'});assert.equal(preview.status,303);assert.equal(preview.location,'/owner-setup');
 const account=await navigate('/owner-setup');assert.equal(account.status,303);assert.equal(account.location,'/__preview/account/login?next=%2Fowner-setup');
 const accountPage=await navigate(account.location);assert.match(accountPage.text,/name="next" value="\/owner-setup"/);
 const fictionalPassword='fictional-owner-navigation-only',salt=randomBytes(16);
 f.DB.sql.prepare('UPDATE accounts SET password_hash=?,password_salt=?,password_iterations=100000 WHERE id=?').run(pbkdf2Sync(fictionalPassword,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),f.ownerId);
 const signedIn=await navigate('/__preview/account/login',{email:'owner@example.invalid',password:fictionalPassword,next:'/owner-setup'});assert.equal(signedIn.status,303);assert.equal(signedIn.location,'/owner-setup');
 const ready=await navigate('/owner-setup?next=https://evil.example');assert.equal(ready.status,200);assert.match(ready.text,/Account security/);assert.match(ready.text,/Verify enrollment access/);
 assert.equal((await navigate('/owner-setup',{})).status,405);
 const unsafe=await navigate('/__preview/login?next=%2F__preview%2Fpasskeys');assert.match(unsafe.text,/name="next" value="\/"/);
 f.DB.sql.prepare("INSERT INTO passkey_accounts(account_id,user_handle,mode,epoch,created_at) VALUES(?,?,'passkey',0,1)").run(f.ownerId,'fictional-handle');cookies.delete('__Host-psk_account');
 const passkeyOnly=await navigate('/owner-setup');assert.equal(passkeyOnly.status,200);assert.match(passkeyOnly.text,/Sign in with passkey/); // no legacy login loop after activation
});
