import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from './helpers/passkey-db.js';
import {authenticator} from '../qa/passkey-app-fixture.js';
import preview from '../preview/entry.js';
import {hashPassword,resolveAccount} from '../worker/accounts.js';
import {createSession} from '../preview/auth.js';
import {readFileSync} from 'node:fs';
import maintenance from '../qa/passkey-maintenance-entry.js';

const origin='https://passkey-app-fixture.invalid',rpID=new URL(origin).hostname;
const password='Fictional-account-password-Only-12345';
const emergencyCode='E'.repeat(43);
const digest=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('base64url');
async function setup(){
  const DB=database(),env={DB,ACCOUNT_MODE:'multi',PASSKEY_INTEGRATION:'disposable-v1',PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',
    PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PASSKEY_ORIGIN:origin,PASSKEY_RP_ID:rpID,
    PREVIEW_PASSWORD:'Fictional-preview-password-123456',PREVIEW_SESSION_SECRET:'Fictional-preview-session-secret-1234567890',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},ASSETS:{fetch:async()=>new Response('asset')}};
  const gate=await createSession(env.PREVIEW_SESSION_SECRET);
  const jar=new Map([['__Host-psk_preview',gate]]);
  const client=(initial=jar)=>{
    const cookies=new Map(initial);
    const request=(path,body,headers={})=>new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{origin,'cf-connecting-ip':'192.0.2.1',cookie:[...cookies].map(x=>x.join('=')).join('; '),...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
    return {cookies,request,async call(action,body,headers={}){const path=action.startsWith('/')?action:'/api/account/passkeys/'+action;const res=await preview.fetch(request(path,body,headers),env,{});
      for(const c of res.headers.getSetCookie()){const [name,value]=c.split(';')[0].split('=');cookies.set(name,value);}
      let data;try{data=await res.json();}catch{data=null;}return {status:res.status,data,res};}};
  };
  const hash=await hashPassword(password,100000),now=Date.now();
  await DB.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at,recovery_code_hash,email_reset_hash,email_reset_expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind('owner','owner@example.invalid','Fictional owner','owner',hash.hash,hash.salt,hash.iterations,now,now,await digest(emergencyCode),'existing-email-hash',now+600000).run();
  const raw=crypto.randomUUID();await DB.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES (?,?,?,?,?)').bind(await digest(raw),'owner',now,now+86400000,now).run();
  jar.set('__Host-psk_account',raw);return {env,DB,client,owner:client(),jar};
}
async function enroll(s){
  const boot=await s.owner.call('bootstrap',{emergencyCode});assert.equal(boot.status,200,JSON.stringify(boot.data));
  assert.equal((await s.owner.call('/api/account')).data.account,null,'Enrollment session cannot access account');
  const opts=await s.owner.call('register/options',{});assert.equal(opts.status,200,JSON.stringify(opts.data));
  const device=await authenticator({origin,rpID,handle:opts.data.options.user.id});
  const finish=await s.owner.call('register/finish',{ceremony:opts.data.ceremony,response:await device.registration(opts.data.options.challenge)});
  assert.equal(finish.status,201,JSON.stringify(finish.data));return device;
}
async function signin(client,device,overrides={},purpose='login'){
  const options=await client.call('auth/options',{purpose});assert.equal(options.status,200,JSON.stringify(options.data));
  return client.call('auth/finish',{purpose,ceremony:options.data.ceremony,response:await device.assertion(options.data.options.challenge,overrides)});
}

test('disabled candidate and malformed configuration cannot enable passkeys',async()=>{
  const s=await setup();delete s.env.PASSKEY_INTEGRATION;
  assert.equal((await s.owner.call('auth/options',{})).status,404);
  s.env.PASSKEY_INTEGRATION='disposable-v1';s.env.PHYSIOSIDEKICK_QA_ONLY='';
  assert.equal((await s.owner.call('auth/options',{})).status,503);
  assert.equal((await resolveAccount(s.owner.request('/api/account'),s.env)).account,null);
});

test('first enrollment preserves credentials and records; activation requires verified passkey and recovery',async()=>{
  const s=await setup(),before=await s.DB.prepare('SELECT * FROM accounts WHERE id=?').bind('owner').first();
  await s.DB.prepare('INSERT INTO workspaces VALUES (?,?,?,?)').bind('owner','{"fictional":"keep exact bytes"}',27,'fixture').run();
  const device=await enroll(s);
  assert.equal((await s.owner.call('activate',{recoveryAcknowledged:true})).status,403);
  assert.equal((await signin(s.owner,device)).status,200);
  assert.equal((await s.owner.call('/api/account')).data.account.id,'owner');
  assert.equal((await s.owner.call('activate',{recoveryAcknowledged:true})).status,409);
  const recovery=await s.owner.call('recovery-code',{});assert.match(recovery.data.recoveryCode,/^[\w-]{43}$/);
  assert.equal((await s.owner.call('activate',{recoveryAcknowledged:false})).status,400);
  const previous=new Map(s.owner.cookies);
  assert.equal((await s.owner.call('activate',{recoveryAcknowledged:true})).status,200);
  assert.equal((await s.client(previous).call('/api/account')).data.account,null,'Activation invalidates the old session');
  assert.equal((await signin(s.owner,device)).status,200);
  assert.deepEqual(await s.DB.prepare('SELECT * FROM accounts WHERE id=?').bind('owner').first(),before);
  assert.equal((await s.DB.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind('owner').first()).revision,27);
  for(const path of ['/api/account/login','/api/account/register','/api/account/password','/__preview/account/login','/__preview/account/register','/__preview/account/recovery','/__preview/account/recovery-email','/__preview/account/recovery-setup']){
    assert.equal((await s.owner.call(path,{email:before.email,password})).status,409,path);
  }
});

test('challenge is browser/session/purpose bound, expiring and consumed once under race',async()=>{
  const s=await setup(),device=await enroll(s),options=await s.owner.call('auth/options',{});
  const input={ceremony:options.data.ceremony,response:await device.assertion(options.data.options.challenge)};
  assert.equal((await s.client().call('auth/finish',input)).status,400,'Different browser binding rejected');
  assert.equal((await s.owner.call('auth/finish',{...input,purpose:'reauth'})).status,400);
  const cloned=s.client(s.owner.cookies);
  const race=await Promise.all([s.owner.call('auth/finish',input),cloned.call('auth/finish',input)]);
  assert.deepEqual(race.map(x=>x.status).sort(),[200,400]);
  assert.equal((await cloned.call('auth/finish',input)).status,400);
  const expired=await s.owner.call('auth/options',{});
  await s.DB.prepare('UPDATE passkey_challenges SET expires_at=0 WHERE id=?').bind(expired.data.ceremony).run();
  assert.equal((await s.owner.call('auth/finish',{ceremony:expired.data.ceremony,response:await device.assertion(expired.data.options.challenge)})).status,400);
});

test('cryptographic negatives fail closed and consume their challenges',async()=>{
  const s=await setup(),device=await enroll(s);
  for(const overrides of [{client:{origin:'https://hostile.invalid'}},{client:{challenge:'wrong'}},{rpID:'hostile.invalid'},{flags:0x19},{client:{type:'webauthn.create'}},{client:{crossOrigin:true}},{handle:'wrong-account-handle'}]){
    const options=await s.owner.call('auth/options',{}),input={ceremony:options.data.ceremony,response:await device.assertion(options.data.options.challenge,overrides)};
    assert.notEqual((await s.owner.call('auth/finish',input)).status,200,JSON.stringify(overrides));
    assert.equal((await s.owner.call('auth/finish',input)).status,400);
  }
  const options=await s.owner.call('auth/options',{}),response=await device.assertion(options.data.options.challenge);
  response.response.signature=response.response.signature.slice(0,-2)+'AA';
  assert.notEqual((await s.owner.call('auth/finish',{ceremony:options.data.ceremony,response})).status,200);
  assert.equal((await signin(s.owner,device)).status,200,'A valid attempt still works');
});

test('recovery consumes once, revokes old keys/sessions and grants enrollment only',async()=>{
  const s=await setup(),device=await enroll(s);assert.equal((await signin(s.owner,device)).status,200);
  const code=(await s.owner.call('recovery-code',{})).data.recoveryCode;
  assert.equal((await s.owner.call('activate',{recoveryAcknowledged:true})).status,200);
  assert.equal((await signin(s.owner,device)).status,200);
  const previous=new Map(s.owner.cookies),recovery=s.client(),duplicate=s.client();
  const race=await Promise.all([recovery.call('recover',{email:'owner@example.invalid',code,requestId:crypto.randomUUID()}),duplicate.call('recover',{email:'owner@example.invalid',code,requestId:crypto.randomUUID()})]);
  assert.deepEqual(race.map(x=>x.status).sort(),[200,403]);
  const winner=race[0].status===200?recovery:duplicate;
  assert.equal((await s.client(previous).call('/api/account')).data.account,null);
  assert.equal((await winner.call('/api/account')).data.account,null);
  assert.equal((await signin(s.owner,device)).status,401,'Old passkey removed');
  const opts=await winner.call('register/options',{});assert.equal(opts.status,200);
  const replacement=await authenticator({origin,rpID,handle:opts.data.options.user.id});
  assert.equal((await winner.call('register/finish',{ceremony:opts.data.ceremony,response:await replacement.registration(opts.data.options.challenge)})).status,201);
  assert.equal((await signin(winner,replacement)).status,200);
  assert.equal((await winner.call('/api/account')).data.account.id,'owner');
  assert.equal((await s.DB.prepare('SELECT recovery_hash FROM passkey_accounts WHERE account_id=?').bind('owner').first()).recovery_hash,null);
});

test('recent reauthentication rotates session; last credential cannot be removed',async()=>{
  const s=await setup(),device=await enroll(s);assert.equal((await signin(s.owner,device)).status,200);
  assert.equal((await s.owner.call('remove',{credentialId:device.id})).status,409);
  const before=new Map(s.owner.cookies);
  await s.DB.prepare('UPDATE passkey_sessions SET authenticated_at=0').run();
  assert.equal((await s.owner.call('register/options',{})).status,403);
  assert.equal((await s.owner.call('recovery-code',{})).status,403);
  assert.equal((await signin(s.owner,device,{},'reauth')).status,200);
  assert.equal((await s.client(before).call('/api/account')).data.account,null);
  const options=await s.owner.call('register/options',{}),second=await authenticator({origin,rpID,handle:options.data.options.user.id});
  assert.equal((await s.owner.call('register/finish',{ceremony:options.data.ceremony,response:await second.registration(options.data.options.challenge)})).status,201);
  assert.equal((await s.owner.call('remove',{credentialId:device.id})).status,200);
  assert.equal((await s.owner.call('/api/account')).data.account,null);
  assert.equal((await signin(s.owner,device)).status,401);
  assert.equal((await signin(s.owner,second)).status,200);
});

test('positive counters cannot replay while synced zero counters allow concurrent independent challenges',async()=>{
  const s=await setup(),device=await enroll(s);
  assert.equal((await signin(s.owner,device,{counter:1})).status,200);
  assert.notEqual((await signin(s.owner,device,{counter:1})).status,200);
  assert.equal((await signin(s.owner,device,{counter:2})).status,200);
  const opts=await s.owner.call('register/options',{}),synced=await authenticator({origin,rpID,handle:opts.data.options.user.id});
  assert.equal((await s.owner.call('register/finish',{ceremony:opts.data.ceremony,response:await synced.registration(opts.data.options.challenge)})).status,201);
  const clients=Array.from({length:8},()=>s.client(new Map([['__Host-psk_preview',s.jar.get('__Host-psk_preview')]])));
  const options=await Promise.all(clients.map(c=>c.call('auth/options',{})));
  const assertions=await Promise.all(options.map(o=>synced.assertion(o.data.options.challenge)));
  const results=await Promise.all(clients.map((c,i)=>c.call('auth/finish',{ceremony:options[i].data.ceremony,response:assertions[i]})));
  assert.equal(results.filter(r=>r.status===200).length,8,JSON.stringify(results.map(x=>x.data)));
  assert.equal((await signin(s.owner,synced)).status,200);
});

test('invitation onboarding is atomic, email-bound and cannot transfer credential ownership',async()=>{
  const s=await setup(),code=crypto.randomUUID(),now=Date.now(),c=s.client();
  await s.DB.prepare('INSERT INTO account_invites(id,code_hash,email,role,created_by,created_at,expires_at) VALUES (?,?,?,?,?,?,?)').bind('invite',await digest(code),'member@example.invalid','member','owner',now,now+600000).run();
  assert.equal((await c.call('invite/options',{code,email:'other@example.invalid',name:'Other'})).status,403);
  const options=await c.call('invite/options',{code,email:'member@example.invalid',name:'Fictional member'});assert.equal(options.status,200);
  const device=await authenticator({origin,rpID,handle:options.data.options.user.id});
  const input={ceremony:options.data.ceremony,response:await device.registration(options.data.options.challenge)};
  const race=await Promise.all([c.call('invite/finish',input),s.client(c.cookies).call('invite/finish',input)]);
  assert.deepEqual(race.map(x=>x.status).sort(),[201,400]);
  assert.equal((await signin(c,device)).status,200);
  assert.equal((await c.call('/api/account')).data.account.email,'member@example.invalid');
  assert.equal((await c.call('invite/options',{code,email:'member@example.invalid',name:'Again'})).status,403);
  assert.equal((await s.DB.prepare('SELECT count(*) n FROM accounts').first()).n,2);
});

test('origin, body, limiter and preview gate fail closed; schema preserves owner and blocks unsafe downgrade',async()=>{
  const s=await setup();
  assert.equal((await s.owner.call('auth/options',{}, {origin:'https://hostile.invalid'})).status,403);
  assert.equal((await s.client(new Map()).call('auth/options',{})).status,401);
  assert.equal((await s.owner.call('auth/options',{padding:'a'.repeat(17000)})).status,413);
  s.env.PREVIEW_LOGIN_LIMITER={limit:async()=>({success:false})};assert.equal((await s.owner.call('auth/options',{})).status,429);
  s.env.PREVIEW_LOGIN_LIMITER=null;assert.equal((await s.owner.call('auth/options',{})).status,503);
  s.env.PREVIEW_LOGIN_LIMITER={limit:async()=>({success:true})};const device=await enroll(s);await signin(s.owner,device);
  const code=(await s.owner.call('recovery-code',{})).data.recoveryCode;assert.ok(code);
  await s.owner.call('activate',{recoveryAcknowledged:true});
  assert.throws(()=>s.DB.sql.exec("UPDATE passkey_accounts SET mode='legacy'"),/PSK_NO_PASSWORD_DOWNGRADE/);
  assert.equal((await s.DB.prepare('SELECT password_iterations,recovery_code_hash,email_reset_hash FROM accounts WHERE id=?').bind('owner').first()).password_iterations,100000);
});

test('additive migration preserves existing account/recovery/session/workspace bytes without 0009',async()=>{
  const DB=database({passkeyMigration:false}),now=Date.now();
  DB.sql.exec("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at,recovery_code_hash,email_reset_hash,email_reset_expires_at) VALUES ('owner','owner@example.invalid','Owner','owner','hash','salt',100000,1,1,'emergency','email',9999999999999)");
  await DB.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES (?,?,?,?,?)').bind('session','owner',now,now+600000,now).run();
  DB.sql.exec("INSERT INTO workspaces VALUES ('owner','{\"fictional\":true}',39,'unchanged')");
  const tables=['accounts','account_sessions','workspaces'],snapshot=()=>tables.map(t=>DB.sql.prepare('SELECT * FROM '+t).all());const before=snapshot();
  DB.sql.exec(readFileSync('drizzle/0010_passkey_candidate.sql','utf8'));DB.sql.exec(readFileSync('drizzle/0011_passkey_recovery_resume.sql','utf8'));assert.deepEqual(snapshot(),before);
  assert.equal(DB.sql.prepare('PRAGMA table_info(accounts)').all().some(c=>c.name==='password_rehash_only'),false);
  assert.equal(DB.sql.prepare('SELECT count(*) n FROM passkey_accounts').get().n,0);
});

test('recovery failure rolls back code consumption, key revocation and epoch together',async()=>{
  const s=await setup(),device=await enroll(s);await signin(s.owner,device);
  const code=(await s.owner.call('recovery-code',{})).data.recoveryCode;await s.owner.call('activate',{recoveryAcknowledged:true});await signin(s.owner,device);
  const before=await s.DB.prepare('SELECT * FROM passkey_accounts').first(),batch=s.DB.batch;
  s.DB.batch=async statements=>batch([...statements.slice(0,1),s.DB.prepare('SELECT * FROM deliberate_missing_table'),...statements.slice(1)]);
  assert.equal((await s.owner.call('recover',{email:'owner@example.invalid',code,requestId:crypto.randomUUID()})).status,503);
  s.DB.batch=batch;
  assert.deepEqual(await s.DB.prepare('SELECT * FROM passkey_accounts').first(),before);
  assert.equal((await s.owner.call('/api/account')).data.account.id,'owner');
  assert.equal((await signin(s.owner,device)).status,200);
  assert.equal((await s.owner.call('recover',{email:'owner@example.invalid',code,requestId:crypto.randomUUID()})).status,200);
});

test('independent positive-counter challenges cannot both create a session at the same count',async()=>{
  const s=await setup(),device=await enroll(s),a=s.client(s.owner.cookies),b=s.client(s.owner.cookies);
  // Prime the browser binding once, then keep it stable across independent options.
  await a.call('auth/options',{});b.cookies.set('__Host-psk_ceremony',a.cookies.get('__Host-psk_ceremony'));
  const options=await Promise.all([a.call('auth/options',{}),b.call('auth/options',{})]);
  const responses=await Promise.all(options.map(o=>device.assertion(o.data.options.challenge,{counter:1})));
  const results=await Promise.all([a.call('auth/finish',{ceremony:options[0].data.ceremony,response:responses[0]}),b.call('auth/finish',{ceremony:options[1].data.ceremony,response:responses[1]})]);
  assert.equal(results.filter(r=>r.status===200).length,1);assert.ok(results.some(r=>[401,409].includes(r.status)));
  assert.equal((await s.DB.prepare('SELECT count(*) n FROM passkey_sessions WHERE level=\'passkey\'').first()).n,1);
});

test('disabled account invalidates outstanding enrollment and assertion authority',async()=>{
  const s=await setup(),device=await enroll(s);await signin(s.owner,device);
  const options=await s.owner.call('auth/options',{});
  // Add another owner so the database's last-owner invariant permits disabling.
  s.DB.sql.exec("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES ('second-owner','second@example.invalid','Second','owner','x','y',100000,1,1)");
  await s.DB.prepare('UPDATE accounts SET disabled_at=?,updated_at=? WHERE id=?').bind(Date.now(),Date.now(),'owner').run();
  assert.equal((await s.owner.call('/api/account')).data.account,null);
  assert.equal((await s.owner.call('auth/finish',{ceremony:options.data.ceremony,response:await device.assertion(options.data.options.challenge)})).status,401);
  assert.equal((await s.owner.call('register/options',{})).status,401);
});

test('bootstrap requires existing session plus the offline emergency code, never password or email proof',async()=>{
  const s=await setup();
  assert.equal((await s.owner.call('bootstrap',{password})).status,403);
  assert.equal((await s.owner.call('bootstrap',{emergencyCode:'wrong'})).status,403);
  assert.equal((await s.client(new Map([['__Host-psk_preview',s.jar.get('__Host-psk_preview')]])).call('bootstrap',{emergencyCode})).status,403);
  assert.equal((await s.owner.call('bootstrap',{emergencyCode})).status,200);
  assert.equal((await s.DB.prepare('SELECT recovery_code_hash FROM accounts WHERE id=?').bind('owner').first()).recovery_code_hash,await digest(emergencyCode));
});

test('recovery response loss and expired enrollment can resume only the same operation, then stop at successful login',async()=>{
  const s=await setup(),device=await enroll(s);await signin(s.owner,device);
  const code=(await s.owner.call('recovery-code',{})).data.recoveryCode;await s.owner.call('activate',{recoveryAcknowledged:true});
  const input={email:'owner@example.invalid',code,requestId:crypto.randomUUID()},first=s.client();
  assert.equal((await first.call('recover',input)).status,200);
  const epoch=(await s.DB.prepare('SELECT epoch FROM passkey_accounts').first()).epoch,raw=first.cookies.get('__Host-psk_account');
  await s.DB.prepare('UPDATE account_sessions SET expires_at=0 WHERE token_hash=?').bind(await digest(raw)).run();
  const retry=s.client();assert.equal((await retry.call('recover',input)).status,200,'Lost response/expired prompt can resume with same proof');
  assert.equal(retry.cookies.get('__Host-psk_account'),raw,'Same session, no repeated destructive recovery');
  assert.equal((await s.DB.prepare('SELECT epoch FROM passkey_accounts').first()).epoch,epoch);
  assert.equal((await s.client().call('recover',{...input,requestId:crypto.randomUUID()})).status,403);
  const options=await retry.call('register/options',{}),replacement=await authenticator({origin,rpID,handle:options.data.options.user.id});
  assert.equal((await retry.call('register/finish',{ceremony:options.data.ceremony,response:await replacement.registration(options.data.options.challenge)})).status,201);
  assert.equal((await signin(retry,replacement)).status,200);
  assert.equal((await s.client().call('recover',input)).status,403,'Successful replacement login ends resume authority');
  assert.equal((await s.DB.prepare('SELECT recovery_resume_hash FROM passkey_accounts').first()).recovery_resume_hash,null);
});

test('maintenance rollback cannot revive a password fallback and retains passkey state for compatible resumption',async()=>{
  const s=await setup(),device=await enroll(s);await signin(s.owner,device);
  await s.owner.call('recovery-code',{});await s.owner.call('activate',{recoveryAcknowledged:true});
  const before=s.DB.sql.prepare('SELECT * FROM passkey_accounts').all(),credentials=s.DB.sql.prepare('SELECT * FROM accounts').all();
  for(const path of ['/api/account/login','/__preview/account/login','/__preview/account/recovery','/api/account/passkeys/auth/options','/api/account']){
    const response=await maintenance.fetch(s.owner.request(path,{}),s.env,{});
    assert.equal(response.status,503);assert.equal(response.headers.get('set-cookie'),null);assert.equal(response.headers.get('retry-after'),'300');
  }
  assert.deepEqual(s.DB.sql.prepare('SELECT * FROM passkey_accounts').all(),before);
  assert.deepEqual(s.DB.sql.prepare('SELECT * FROM accounts').all(),credentials);
  assert.equal((await s.owner.call('/api/account/login',{email:'owner@example.invalid',password})).status,409);
  assert.equal((await signin(s.owner,device)).status,200,'Same origin/key remains usable when compatible candidate resumes');
});

test('session-bound reauthentication accepts a missing handle but discoverable login and mismatched handles do not',async()=>{
  const s=await setup(),device=await enroll(s);assert.equal((await signin(s.owner,device)).status,200);
  assert.equal((await signin(s.owner,device,{handle:null},'reauth')).status,200);
  assert.equal((await signin(s.owner,device,{handle:'different-account'},'reauth')).status,401);
  assert.equal((await signin(s.owner,device,{handle:null})).status,401);
});
