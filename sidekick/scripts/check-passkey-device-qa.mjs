// Validate the exact pilot package with an ephemeral software authenticator.
// This is NOT evidence that a real device, Face ID or Touch ID was used.
import assert from 'node:assert/strict';
import {database} from '../tests/helpers/passkey-db.js';
import {authenticator} from '../qa/passkey-app-fixture.js';
import {randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const {default:pilot}=await import('../qa/deploy/passkey-device-qa.mjs');
const origin='https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev';
const env={DB:database(),QA_SECRET:randomBytes(32).toString('base64url'),PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:randomBytes(32).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url'),PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})}};
await pilot.scheduled({},env);await pilot.scheduled({},env);
const row=await env.DB.prepare('SELECT operator_code,account_id FROM passkey_device_pilots').first();assert.match(row.operator_code,/^[\w-]{43}$/);
assert.equal((await env.DB.prepare('SELECT count(*) n FROM passkey_device_pilots').first()).n,1);
const jar=new Map(),checks=[];
async function call(path,body,{form=false,headers={}}={}){
 const request=new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{origin,'cf-connecting-ip':'192.0.2.1',cookie:[...jar].map(x=>x.join('=')).join('; '),...(body===undefined?{}:{'content-type':form?'application/x-www-form-urlencoded':'application/json'}),...headers},...(body===undefined?{}:{body:form?new URLSearchParams(body):JSON.stringify(body)})});
 const response=await pilot.fetch(request,env,{});for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1));}
 let data;try{data=await response.clone().json();}catch{}return {status:response.status,data,response};
}
const api=(action,body)=>call('/api/account/passkeys/'+action,body);
assert.equal((await call('/__qa/device')).status,404);checks.push('Pilot entry requires a one-use operator code');
assert.equal((await call('/__qa/device-control',{code:row.operator_code},{form:true,headers:{origin:'https://hostile.invalid'}})).status,403);
assert.equal((await call('/__qa/device-control',{code:row.operator_code},{form:true})).status,303);
assert.equal((await call('/__qa/device-control',{code:row.operator_code},{form:true})).status,403);checks.push('Control code is origin-bound and cannot be reused');
assert.equal((await call('/__qa/device')).status,200);assert.match(await (await call('/__qa/device-client.js')).response.text(),/credentials|startAuthentication|navigator/);
assert.equal((await call('/api/account')).data.account,null);checks.push('Initial enrollment grant cannot read an account or workspace');
for(const path of ['/api/workspace','/api/account/accounts','/api/account/invites','/api/account/login','/__preview/account/recovery','/api/billing/checkout'])assert.equal((await call(path,{})).status,404);
checks.push('Pilot cannot access workspaces, other-account lists, invitations, passwords, recovery or billing');
assert.equal((await call('/__qa/device-complete',{realDeviceConfirmed:true})).status,400);
await env.DB.prepare('UPDATE account_sessions SET expires_at=0 WHERE account_id=?').bind(row.account_id).run();assert.equal((await call('/__qa/device-enrollment',{})).status,200);
const options=await api('register/options',{}),device=await authenticator({origin,rpID:new URL(origin).hostname,handle:options.data.options.user.id});
assert.equal((await api('register/finish',{ceremony:options.data.ceremony,response:await device.registration(options.data.options.challenge)})).status,201);checks.push('Packaged maintained verifier registers a synthetic pilot credential');
async function sign(purpose='login'){
 const opts=await api('auth/options',{purpose});return api('auth/finish',{purpose,ceremony:opts.data.ceremony,response:await device.assertion(opts.data.options.challenge,purpose==='reauth'?{handle:null}:{})});
}
assert.equal((await sign()).status,200);assert.equal((await call('/api/account')).data.account.id,row.account_id);
assert.equal((await call('/__qa/device-complete',{realDeviceConfirmed:true})).status,400);assert.equal((await sign('reauth')).status,200);
checks.push('Pilot account is verified through sign-in and a rotated reauthentication session');
assert.equal((await call('/__qa/device-complete',{realDeviceConfirmed:false})).status,400);
const done=await call('/__qa/device-complete',{realDeviceConfirmed:true});assert.equal(done.status,200);checks.push('User confirmation is required after both verification steps');
assert.equal((await call('/api/account')).status,404);
assert.equal((await env.DB.prepare('SELECT count(*) n FROM passkey_credentials WHERE account_id=?').bind(row.account_id).first()).n,0);
assert.equal((await env.DB.prepare('SELECT count(*) n FROM account_sessions WHERE account_id=? AND revoked_at IS NULL').bind(row.account_id).first()).n,0);
assert.equal((await env.DB.prepare('SELECT count(*) n FROM passkey_challenges').first()).n,0);checks.push('Completion clears operator access, test credentials, sessions and challenges');
const report={passed:true,checks,scope:'Local packaged pilot using SQLite and an ephemeral software authenticator only. Confirmation checkbox simulated in this isolated test; no real device enrollment, user confirmation or hosted access claimed.'};
await writeFile('docs/passkey-device-pilot-local-2026-12-03.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,checks:checks.length,realDeviceEnrollment:false}));
