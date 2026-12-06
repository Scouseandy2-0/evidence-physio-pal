import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {database} from './helpers/passkey-db.js';
import {passkeyRouter} from '../worker/passkeys.js';
import {closePasskeyAccount} from '../worker/passkey-close.js';
const origin='https://passkey-app-fixture.invalid',digest=s=>createHash('sha256').update(s).digest('base64url');
function setup(t){const DB=database({assistedMigration:true});t.after(()=>DB.sql.close());const env={DB,PASSKEY_INTEGRATION:'disposable-v1',PASSKEY_ASSISTED_ENROLLMENT:'qa-v1',PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',PASSKEY_ORIGIN:origin,PASSKEY_RP_ID:new URL(origin).hostname,ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})}};return {DB,env};}
function account(DB,id,{role='member',mode='passkey',level='passkey',age=0}={}){
 const now=Date.now(),raw=randomBytes(32).toString('base64url'),hash=digest(raw),credential='key-'+id;
 DB.sql.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?)').run(id,id+'@example.invalid',id,role,'legacy-hash','legacy-salt',now,now);
 DB.sql.prepare('INSERT INTO passkey_accounts(account_id,user_handle,mode,created_at,recovery_hash) VALUES(?,?,?,?,?)').run(id,'handle-'+id,mode,now,'old-recovery-digest');
 DB.sql.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)').run(hash,id,now,now+3600000,now);
 DB.sql.prepare('INSERT INTO passkey_credentials(id,account_id,public_key,counter,device_type,backed_up,transports,created_at,last_used_at) VALUES(?,?,?,0,?,1,?,?,?)').run(credential,id,'synthetic-state-only','multiDevice','[]',now,now);
 DB.sql.prepare('INSERT INTO passkey_sessions(token_hash,account_id,epoch,level,authenticated_at,credential_id) VALUES(?,?,0,?,?,?)').run(hash,id,level,now-age,credential);
 DB.sql.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run(id,'{"fictional":true}',17,'baseline');
 DB.sql.prepare('INSERT INTO memberships(owner_id) VALUES(?)').run(id);
 return {raw,hash,id,credential};
}
async function close(env,user,body={confirm:'DELETE'},headers={}){
 const response=await passkeyRouter(new Request(origin+'/api/account/passkeys/close',{method:'POST',headers:{origin,'content-type':'application/json',cookie:'__Host-psk_account='+user.raw,...headers},body:JSON.stringify(body)}),env);
 return {status:response.status,data:await response.json(),headers:response.headers};
}
const snapshot=DB=>Object.fromEntries(['accounts','account_sessions','workspaces','memberships','passkey_accounts','passkey_credentials','passkey_sessions','passkey_migration_grants','account_invites','privacy_requests'].map(table=>[table,DB.sql.prepare('SELECT * FROM '+table+' ORDER BY 1').all()]));
test('closure deletes the verified fixture atomically, minimizes retained audit and preserves another account',async t=>{
 const {DB,env}=setup(t),user=account(DB,'member'),other=account(DB,'owner',{role:'owner'}),otherBefore=snapshot(DB);
 DB.sql.exec("INSERT INTO privacy_requests VALUES('privacy-fictional','member','member@example.invalid','delete','received',1,1,NULL,'member:delete'); INSERT INTO account_invites VALUES('unused','invite-hash',NULL,'member','member',1,9999999999999,NULL,NULL); INSERT INTO account_invites VALUES('used','used-invite-hash','member@example.invalid','member','member',1,9999999999999,2,'member');");
 const response=await close(env,user);assert.equal(response.status,200);assert.equal(response.data.deleted,true);assert.equal(response.headers.getSetCookie().length,2);
 for(const table of ['accounts','account_sessions','workspaces','memberships','passkey_accounts','passkey_credentials','passkey_sessions']){
  const column=['workspaces','memberships'].includes(table)?'owner_id':table==='accounts'?'id':'account_id';assert.equal(DB.sql.prepare('SELECT count(*) n FROM '+table+' WHERE '+column+'=?').get('member').n,0);
  const actual=DB.sql.prepare('SELECT * FROM '+table+' WHERE '+column+'=? ORDER BY 1').all('owner'),expected=otherBefore[table].filter(r=>r[column]==='owner');assert.deepEqual(actual,expected);
 }
 const privacy=DB.sql.prepare('SELECT * FROM privacy_requests').get();assert.equal(privacy.contact_email,'');assert.equal(privacy.status,'closed');assert.match(privacy.owner_id,/^deleted:/);assert.equal(privacy.open_key,null);
 const invites=DB.sql.prepare('SELECT * FROM account_invites').all();assert.equal(invites.length,1);assert.equal(invites[0].email,null);assert.equal(invites[0].used_by,null);assert.match(invites[0].created_by,/^deleted:/);
 assert.equal((await close(env,user)).status,403);
});
test('closure refuses missing confirmation, cross-origin, expired verification, legacy and enrollment/recovery authority',async t=>{
 const {DB,env}=setup(t),users=[account(DB,'legacy',{mode:'legacy'}),account(DB,'enrollment',{level:'enroll'}),account(DB,'recovering',{level:'recover'}),account(DB,'old',{age:300001}),account(DB,'current')];
 const before=snapshot(DB);
 for(const user of users.slice(0,4))assert.equal((await close(env,user)).status,user.id==='legacy'?409:403);
 assert.equal((await close(env,users[4],{confirm:'delete'})).status,400);
 assert.equal((await close(env,users[4],undefined,{origin:'https://hostile.invalid'})).status,403);
 assert.deepEqual(snapshot(DB),before);
});
test('last-owner deletion is blocked at mutation time, including simultaneous owner closures',async t=>{
 const {DB,env}=setup(t),one=account(DB,'one',{role:'owner'}),before=snapshot(DB);
 assert.equal((await close(env,one)).status,409);assert.deepEqual(snapshot(DB),before);
 const two=account(DB,'two',{role:'owner'});
 assert.deepEqual((await Promise.all([close(env,one),close(env,two)])).map(r=>r.status).sort(),[200,409]);
 assert.equal(DB.sql.prepare("SELECT count(*) n FROM accounts WHERE role='owner' AND disabled_at IS NULL").get().n,1);
});
test('an authority change between request resolution and transaction refuses all cleanup',async t=>{
 const {DB,env}=setup(t),user=account(DB,'member'),original=DB.batch;
 DB.batch=async statements=>{DB.sql.prepare('UPDATE passkey_accounts SET epoch=epoch+1 WHERE account_id=?').run(user.id);return original(statements);};
 assert.equal((await close(env,user)).status,409);
 for(const table of ['accounts','workspaces','account_sessions','passkey_credentials'])assert.equal(DB.sql.prepare('SELECT count(*) n FROM '+table).get().n,1);
});
test('a cleanup fault rolls back account deletion and all passkey trigger changes',async t=>{
 const {DB,env}=setup(t),user=account(DB,'member'),before=snapshot(DB);
 DB.sql.exec("CREATE TRIGGER fail_close BEFORE DELETE ON memberships BEGIN SELECT RAISE(ABORT,'fictional-storage-fault'); END;");
 assert.equal((await close(env,user)).status,503);assert.deepEqual(snapshot(DB),before);
});
test('billing-linked accounts and missing transactional storage fail closed',async t=>{
 const {DB,env}=setup(t),user=account(DB,'member');DB.sql.prepare('UPDATE memberships SET stripe_customer_id=? WHERE owner_id=?').run('cus_fictional_only',user.id);const before=snapshot(DB);
 assert.equal((await close(env,user)).status,409);assert.deepEqual(snapshot(DB),before);
 await assert.rejects(closePasskeyAccount({DB:{prepare:DB.prepare}},{account_id:user.id,token_hash:user.hash,credential_id:user.credential,level:'passkey',mode:'passkey'}),/Transactional/);
});
test('closure endpoint cannot be enabled by ordinary main-preview configuration',async t=>{
 const {DB,env}=setup(t),user=account(DB,'member'),before=snapshot(DB);
 assert.equal((await close({...env,PHYSIOSIDEKICK_QA_ONLY:undefined},user)).status,503);
 assert.equal((await close({...env,PASSKEY_INTEGRATION:undefined},user)).status,404);assert.deepEqual(snapshot(DB),before);
});

test('disposable passkey closure also keeps accounts with pending checkout or paid entitlement',async t=>{
 const {DB,env}=setup(t),user=account(DB,'member');
 for(const [checkout,paid] of [['cs_test_fictional',0],[null,Date.now()+60000]]){
  DB.sql.prepare('UPDATE memberships SET checkout_session_id=?,paid_until=? WHERE owner_id=?').run(checkout,paid,user.id);
  const before=snapshot(DB);
  assert.equal((await close(env,user)).status,409);
  assert.deepEqual(snapshot(DB),before);
 }
});
