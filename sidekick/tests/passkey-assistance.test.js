import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from './helpers/passkey-db.js';
import {createSession} from '../preview/auth.js';
import {authenticator} from '../qa/passkey-app-fixture.js';
import {issueFictionalMigrationGrant} from '../qa/passkey-assistance-issuer.js';
import preview from '../preview/entry.js';

const origin='https://passkey-app-fixture.invalid',rpID=new URL(origin).hostname;
const base='/api/account/passkeys/';
const seed=async t=>{
 const DB=database({assistedMigration:true});t.after(()=>DB.sql.close());
 const env={DB,ACCOUNT_MODE:'multi',PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',PASSKEY_INTEGRATION:'disposable-v1',
   PASSKEY_ASSISTED_ENROLLMENT:'qa-v1',PASSKEY_ORIGIN:origin,PASSKEY_RP_ID:rpID,PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
   PREVIEW_PASSWORD:'fictional-preview-password-only',PREVIEW_SESSION_SECRET:'fictional-session-secret-long-enough-only',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})}};
 const now=Date.now();
 for(const id of ['owner','member','unrelated']){
  DB.sql.prepare(`INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,
    created_at,updated_at,email_reset_hash) VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .run(id,id+'@example.invalid','Fictional '+id,id==='owner'?'owner':'member','fixture-hash','fixture-salt',100000,now,now,'preserve-email-hash');
  DB.sql.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run(id,'{"fixture":"keep"}',3,'unchanged');
 }
 const cookie=await createSession(env.PREVIEW_SESSION_SECRET);
 const client=(gated=true)=>{
  const cookies=new Map(gated?[['__Host-psk_preview',cookie]]:[]);
  return async(path,body,headers={})=>{
    const r=await preview.fetch(new Request(origin+(path.startsWith('/')?path:base+path),{
      method:body===undefined?'GET':'POST',
      headers:{origin,'cf-connecting-ip':'192.0.2.1',cookie:[...cookies].map(([k,v])=>k+'='+v).join('; '),
        ...(body===undefined?{}:{'content-type':'application/json'}),...headers},
      ...(body===undefined?{}:{body:JSON.stringify(body)})
    }),env,{});
    for(const c of r.headers.getSetCookie()){const [n,v]=c.split(';')[0].split('=');cookies.set(n,v);}
    return {status:r.status,headers:r.headers,data:r.headers.get('content-type')?.includes('json')?await r.json():await r.text()};
  };
 };
 const issue=(id,overrides={})=>issueFictionalMigrationGrant(DB,{accountId:id,email:id+'@example.invalid',realm:origin,...overrides});
 const accountRows=()=>DB.sql.prepare('SELECT * FROM accounts ORDER BY id').all();
 const workspaceRows=()=>DB.sql.prepare('SELECT * FROM workspaces ORDER BY owner_id').all();
 const grantCount=()=>DB.sql.prepare('SELECT count(*) n FROM passkey_migration_grants').get().n;
 return {DB,env,client,issue,accountRows,workspaceRows,grantCount};
};

async function register(client){
 const opts=await client('register/options',{});assert.equal(opts.status,200);
 const device=await authenticator({origin,rpID,handle:opts.data.options.user.id});
 assert.equal((await client('register/finish',{ceremony:opts.data.ceremony,response:await device.registration(opts.data.options.challenge)})).status,201);
 return device;
}
async function finishSignIn(client,device){
 const opts=await client('auth/options',{});assert.equal(opts.status,200);
 assert.equal((await client('auth/finish',{ceremony:opts.data.ceremony,response:await device.assertion(opts.data.options.challenge)})).status,200);
}

test('signed-out owner and member with no emergency code can enroll and retain their records',async t=>{
 const s=await seed(t),accounts=s.accountRows(),workspaces=s.workspaceRows();
 for(const id of ['owner','member']){
  const client=s.client(),codes=await s.issue(id);
  assert.equal((await client('/api/account')).data.account,null);
  assert.equal((await client('bootstrap',{emergencyCode:'E'.repeat(43)})).status,403);
  assert.equal((await client('assist',codes)).status,200);
  assert.equal(s.grantCount(),0);
  assert.equal((await client('/api/account')).data.account,null);
  assert.notEqual((await client('/api/workspace')).status,200);
  assert.equal((await client('recover',{})).status,400);
  const device=await register(client);await finishSignIn(client,device);
  assert.equal((await client('/api/account')).data.account.id,id);
  assert.equal((await client('recovery-code',{})).status,200);
  assert.equal((await client('activate',{recoveryAcknowledged:true})).status,200);
  await finishSignIn(client,device);
  assert.equal((await client('/api/account')).data.account.id,id);
 }
 assert.deepEqual(s.accountRows(),accounts);assert.deepEqual(s.workspaceRows(),workspaces);
 assert.equal(s.DB.sql.prepare("SELECT count(*) n FROM passkey_accounts WHERE account_id='unrelated'").get().n,0);
});

test('preview gate, same origin, limiter, flag, realm, expiry and both account-bound proofs are mandatory',async t=>{
 const s=await seed(t),c=s.client(),codes=await s.issue('owner');
 assert.equal((await c('/__preview/passkeys')).data.includes('id="assist"'),true);
 assert.equal((await s.client(false)('assist',codes)).status,401);
 assert.equal((await c('assist',codes,{origin:'https://other.invalid'})).status,403);
 assert.equal((await c('assist',{email:codes.email,firstCode:codes.firstCode})).status,403);
 assert.equal((await c('assist',{...codes,secondCode:codes.firstCode})).status,403);
 assert.equal((await c('assist',{...codes,email:'member@example.invalid'})).status,403);
 assert.equal((await c('assist',{...codes,firstCode:'A'.repeat(43)})).status,403);
 s.env.PASSKEY_ASSISTED_ENROLLMENT='';assert.equal((await c('assist',codes)).status,404);
 assert.equal((await c('/__preview/passkeys')).data.includes('id="assist"'),false);
 s.env.PASSKEY_ASSISTED_ENROLLMENT='qa-v1';s.env.PREVIEW_LOGIN_LIMITER={limit:async()=>({success:false})};
 assert.equal((await c('assist',codes)).status,429);
 s.env.PREVIEW_LOGIN_LIMITER={limit:async()=>({success:true})};
 s.DB.sql.exec("UPDATE passkey_migration_grants SET realm='https://other.invalid'");
 assert.equal((await c('assist',codes)).status,403);
 const old=await s.issue('owner',{now:Date.now()-901000});
 assert.equal((await c('assist',old)).status,403);
 assert.equal(s.grantCount(),1);
 assert.equal(s.DB.sql.prepare('SELECT count(*) n FROM account_sessions').get().n,0);
 assert.equal(s.DB.sql.prepare('SELECT count(*) n FROM passkey_accounts').get().n,0);
});

test('a simultaneous redemption consumes once; only unverified setup can be reissued',async t=>{
 const s=await seed(t),a=s.client(),b=s.client(),codes=await s.issue('member');
 const r=await Promise.all([a('assist',codes),b('assist',codes)]);
 assert.deepEqual(r.map(x=>x.status).sort(),[200,403]);
 const winner=r[0].status===200?a:b;
 await register(winner); // An interrupted enrollment never completed sign-in.
 const oldGrant=await s.issue('member'),newGrant=await s.issue('member');
 assert.equal((await s.client()('assist',oldGrant)).status,403);
 const replacement=s.client();assert.equal((await replacement('assist',newGrant)).status,200);
 assert.equal((await winner('register/options',{})).status,401);
 assert.equal(s.DB.sql.prepare('SELECT count(*) n FROM passkey_credentials').get().n,0);
 const device=await register(replacement);
 const held=await s.issue('member');await finishSignIn(replacement,device);
 assert.equal((await s.client()('assist',held)).status,403,'An older unused grant cannot reset verified access');
 await assert.rejects(s.issue('member'),/No eligible fictional account/);
 assert.equal((await replacement('/api/account')).data.account.id,'member');
});

test('security changes invalidate unused grants; a transactional error does not consume proof',async t=>{
 const s=await seed(t),c=s.client(),invalid=await s.issue('member');
 s.DB.sql.exec("UPDATE accounts SET disabled_at=1 WHERE id='member'; UPDATE accounts SET disabled_at=NULL WHERE id='member';");
 assert.equal(s.grantCount(),0);assert.equal((await c('assist',invalid)).status,403);
 const codes=await s.issue('member');
 s.DB.sql.exec("CREATE TRIGGER fictional_failure BEFORE INSERT ON passkey_sessions BEGIN SELECT RAISE(ABORT,'fictional fault'); END;");
 assert.equal((await c('assist',codes)).status,503);
 assert.equal(s.grantCount(),1);assert.equal(s.DB.sql.prepare('SELECT count(*) n FROM account_sessions').get().n,0);
 s.DB.sql.exec('DROP TRIGGER fictional_failure');
 assert.equal((await c('assist',codes)).status,200);assert.equal(s.grantCount(),0);
 await assert.rejects(s.issue('owner',{realm:'https://physiosidekick-preview.theconfidentphysio.workers.dev'}),/Only fictional/);
 await assert.rejects(s.issue('owner',{email:'real@personal.test'}),/Only fictional/);
});

test('successful redemption cannot replace an already activated passkey-only account',async t=>{
 const s=await seed(t),c=s.client(),codes=await s.issue('owner');
 assert.equal((await c('assist',codes)).status,200);
 const device=await register(c),held=await s.issue('owner');
 await finishSignIn(c,device);
 assert.equal((await c('recovery-code',{})).status,200);
 assert.equal((await c('activate',{recoveryAcknowledged:true})).status,200);
 assert.equal((await s.client()('assist',held)).status,403);
 await finishSignIn(c,device);
 assert.equal((await c('/api/account')).data.account.id,'owner');
});
