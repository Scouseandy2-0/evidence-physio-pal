import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {database} from './helpers/passkey-db.js';
import {authenticator} from '../qa/passkey-app-fixture.js';
import {issueFictionalMigrationGrant} from '../qa/passkey-assistance-issuer.js';
import recipient from '../qa/deploy/passkey-recipient-qa.mjs';
import {RECIPIENT_ORIGIN as origin,RECIPIENT_REVISION as revision} from '../qa/passkey-recipient-config.js';
const key=()=>randomBytes(32).toString('base64url');
async function setup(t){
 const DB=database({assistedMigration:true});t.after(()=>DB.sql.close());
 const env={DB,QA_SECRET:key(),PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})}};
 await recipient.scheduled({},env);await recipient.scheduled({},env);
 const row=await DB.prepare('SELECT * FROM passkey_recipient_handoffs WHERE id=?').bind(revision).first();
 function browser(){const jar=new Map();return {jar,async call(action,body,headers={}){
  const path=action.startsWith('/')?action:'/__qa/setup'+(action?'/'+action:'');
  const response=await recipient.fetch(new Request(origin+path,{method:body===undefined?'GET':'POST',headers:{origin,'cf-connecting-ip':'192.0.2.13',cookie:[...jar].map(x=>x.join('=')).join('; '),...(body===undefined?{}:{'content-type':'application/json'}),...headers},...(body===undefined?{}:{body:typeof body==='string'?body:JSON.stringify(body)})}),env);
  for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1));}
  const data=response.headers.get('content-type')?.includes('json')?await response.json():await response.text();
  return {status:response.status,data,headers:response.headers};
 }};}
 const open=async()=>{
  const account=await DB.prepare('SELECT email FROM accounts WHERE id=?').bind(row.account_id).first();
  const codes=await issueFictionalMigrationGrant(DB,{accountId:row.account_id,email:account.email,realm:origin});
  await DB.prepare('UPDATE passkey_recipient_handoffs SET ready_at=?,ready_until=? WHERE id=?').bind(Date.now()-1,Date.now()+900000,revision).run();
  return {firstCode:codes.firstCode,secondCode:codes.secondCode};
 };
 return {DB,env,row,browser,open};
}
test('scheduled initialization has no codes, grants or access; exact QA configuration only',async t=>{
 const {DB,env,browser}=await setup(t);
 assert.equal((await DB.prepare('SELECT count(*) n FROM accounts').first()).n,1);
 for(const table of ['account_sessions','passkey_migration_grants','passkey_credentials'])assert.equal((await DB.prepare('SELECT count(*) n FROM '+table).first()).n,0);
 assert.deepEqual((await browser().call('state')).data,{deliveryReady:false,level:null,mode:null});
 assert.equal((await browser().call('assist',{firstCode:key(),secondCode:key()})).status,403);
 const response=await recipient.fetch(new Request('https://main.invalid/__qa/setup'),env);assert.equal(response.status,404);
 assert.equal((await recipient.fetch(new Request(origin+'/__qa/setup'),{...env,PLUS_BILLING_ENABLED:'true'})).status,404);
});
test('recipient page is separate from runner, private, self-hosted and has no account selector or native secret submission',async t=>{
 const {browser}=await setup(t),client=browser(),page=await client.call('');
 assert.equal(page.status,200);assert.match(page.data,/Email setup code/);assert.match(page.data,/Separate-channel setup code/);assert.doesNotMatch(page.data,/name="email"|execution code/i);
 assert.match(page.headers.get('content-security-policy'),/form-action 'none'/);assert.match(page.headers.get('cache-control'),/no-store/);assert.equal(page.headers.get('referrer-policy'),'no-referrer');
 const script=await client.call('client.js');assert.equal(script.status,200);assert.ok(script.data.length>1000);assert.doesNotMatch(script.data,/localStorage|sessionStorage/);
 for(const action of ['/','/api/account','/api/workspace','/api/account/passkeys/assist','/__qa/passkey-app-control','/api/billing/checkout','/__preview/login'])assert.equal((await client.call(action)).status,404);
});
test('wrong origin, malformed/oversized bodies, unsupported methods and caller account selection are refused',async t=>{
 const {browser,open}=await setup(t),client=browser(),codes=await open();
 assert.equal((await client.call('assist',codes,{origin:'https://hostile.invalid'})).status,403);
 assert.equal((await client.call('assist',codes,{'sec-fetch-site':'cross-site'})).status,403);
 assert.equal((await client.call('assist','[')).status,400);
 assert.equal((await client.call('assist',' '.repeat(17000))).status,400);
 assert.equal((await client.call('assist',{...codes,email:'someone@example.invalid'})).status,404);
 assert.equal((await client.call('assist')).status,404);
});
test('new handoff redeems once, restricts enrollment, completes and clears only its fictional fixture',async t=>{
 const {DB,env,row,browser,open}=await setup(t),client=browser();
 DB.sql.exec("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES ('other','other@example.invalid','Other','owner','old-hash','old-salt',100000,1,1); INSERT INTO workspaces VALUES('other','{\"untouched\":true}',42,'before');");
 const baseline={account:await DB.prepare('SELECT * FROM accounts WHERE id=?').bind('other').first(),workspace:await DB.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind('other').first(),fixture:await DB.prepare('SELECT * FROM accounts WHERE id=?').bind(row.account_id).first()};
 const codes=await open();
 assert.equal((await client.call('assist',codes)).status,200);
 assert.equal((await browser().call('assist',codes)).status,403);
 assert.equal((await client.call('state')).data.level,'enroll');
 assert.equal((await client.call('recovery-code',{})).status,403);
 assert.equal((await client.call('complete',{confirmed:true})).status,403);
 const options=await client.call('register/options',{}),device=await authenticator({origin,rpID:new URL(origin).hostname,handle:options.data.options.user.id});
 assert.equal((await client.call('register/finish',{ceremony:options.data.ceremony,response:await device.registration(options.data.options.challenge)})).status,201);
 const sign=async()=>{const opts=await client.call('auth/options',{});assert.equal((await client.call('auth/finish',{ceremony:opts.data.ceremony,response:await device.assertion(opts.data.options.challenge)})).status,200);};
 await sign();assert.equal((await client.call('recovery-code',{})).status,200);
 assert.equal((await client.call('activate',{recoveryAcknowledged:true})).status,200);
 assert.equal((await client.call('complete',{confirmed:true})).status,401);
 await sign();assert.equal((await client.call('complete',{confirmed:false})).status,403);
 // Pending anonymous ceremony in a second browser must be cleaned too.
 assert.equal((await browser().call('auth/options',{})).status,200);
 const done=await client.call('complete',{confirmed:true});assert.equal(done.status,200);assert.equal(done.data.outcome,'completed');
 for(const table of ['passkey_credentials','passkey_challenges','passkey_migration_grants','passkey_recipient_challenges'])assert.equal((await DB.prepare('SELECT count(*) n FROM '+table).first()).n,0);
 assert.equal((await DB.prepare('SELECT count(*) n FROM account_sessions WHERE account_id=? AND revoked_at IS NULL').bind(row.account_id).first()).n,0);
 assert.equal((await DB.prepare('SELECT recovery_hash FROM passkey_accounts WHERE account_id=?').bind(row.account_id).first()).recovery_hash,null);
 assert.deepEqual(await DB.prepare('SELECT * FROM accounts WHERE id=?').bind('other').first(),baseline.account);
 assert.deepEqual(await DB.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind('other').first(),baseline.workspace);
 assert.deepEqual(await DB.prepare('SELECT * FROM accounts WHERE id=?').bind(row.account_id).first(),baseline.fixture);
 await recipient.scheduled({},env);assert.equal((await DB.prepare('SELECT count(*) n FROM accounts').first()).n,2);
 assert.equal((await client.call('state')).status,410);
});
test('auth completion rejects a credential outside the fixed fixture without invoking verifier',async t=>{
 const {DB,browser}=await setup(t);
 assert.equal((await browser().call('auth/finish',{response:{id:'another-account-key'}})).status,401);
 assert.equal((await DB.prepare('SELECT count(*) n FROM passkey_challenges').first()).n,0);
});
test('cancellation and scheduled expiry clear fixture authority and cannot silently reopen it',async t=>{
 const {DB,env,row,browser,open}=await setup(t),client=browser();
 assert.equal((await client.call('cancel',{})).status,401);
 assert.equal((await client.call('assist',await open())).status,200);
 assert.equal((await client.call('cancel',{})).status,200);await recipient.scheduled({},env);
 assert.equal((await client.call('state')).status,410);
 assert.equal((await DB.prepare('SELECT count(*) n FROM passkey_migration_grants').first()).n,0);
 assert.equal((await DB.prepare('SELECT count(*) n FROM account_sessions WHERE revoked_at IS NULL').first()).n,0);
 // Separate fresh local fixture for expiry path.
 const next=await setup(t);await next.open();await next.DB.prepare('UPDATE passkey_recipient_handoffs SET expires_at=0 WHERE id=?').bind(revision).run();
 assert.equal((await next.browser().call('state')).status,410);await recipient.scheduled({},next.env);
 assert.equal(JSON.parse((await next.DB.prepare('SELECT report FROM passkey_recipient_handoffs').first()).report).outcome,'expired');
 assert.equal((await next.DB.prepare('SELECT count(*) n FROM passkey_migration_grants').first()).n,0);
});
test('a challenge finishing after closure is removed and never returned to the browser',async t=>{
 const {DB,env,row,browser}=await setup(t),original=DB.prepare;
 let raced=false;
 DB.prepare=sql=>{
  if(!raced&&sql.startsWith('INSERT INTO passkey_recipient_challenges')){raced=true;DB.sql.prepare("UPDATE passkey_recipient_handoffs SET report='closed' WHERE id=?").run(revision);}
  return original(sql);
 };
 assert.equal((await browser().call('auth/options',{})).status,410);assert.equal(raced,true);
 assert.equal((await DB.prepare('SELECT count(*) n FROM passkey_challenges').first()).n,0);
});
