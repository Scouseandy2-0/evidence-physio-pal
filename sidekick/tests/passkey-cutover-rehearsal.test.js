import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {database} from './helpers/passkey-db.js';
import {createSession} from '../preview/auth.js';
import candidate from '../preview/entry.js';
import guard from '../qa/deploy/preview-guard-candidate.mjs';
import maintenance from '../qa/deploy/passkey-safe-maintenance.mjs';
import {authenticator} from '../qa/passkey-app-fixture.js';

// Synthetic requests are passed directly to local handlers. Using the intended
// origin string models RP binding; it does not contact the real preview.
const origin = 'https://physiosidekick-preview.theconfidentphysio.workers.dev';
const rpID = new URL(origin).hostname;
const sha256 = value => createHash('sha256').update(value).digest('hex');
const digest = value => createHash('sha256').update(value).digest('base64url');
const migrationFiles = ['0010_passkey_candidate.sql', '0011_passkey_recovery_resume.sql'];
const accountPath = '/api/account';
const passkeyPath = '/api/account/passkeys';
const code = 'E'.repeat(43);
const policy = JSON.parse(readFileSync('docs/preview-source-promotion.json', 'utf8'));
const receipt = JSON.parse(readFileSync('docs/guard-release-deployed-2026-12-03.json', 'utf8'));
const maintenanceManifest = JSON.parse(readFileSync('qa/deploy/passkey-maintenance-manifest.json', 'utf8'));

test('local cutover rehearsal using the deployed guard build and packaged maintenance', async t => {
  const DB = database({passkeyMigration:false});
  t.after(() => DB.sql.close());
  const guardEnv = {
    DB, ACCOUNT_MODE:'multi', PLUS_BILLING_ENABLED:'false', PLUS_MERCHANT_READY:'false',
    PREVIEW_PASSWORD:'synthetic-gate-only', PREVIEW_SESSION_SECRET:'synthetic-gate-session-secret-for-rehearsal',
    PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
    ASSETS:{fetch:async()=>new Response('Fictional app asset')},
  };
  const qaEnv = {...guardEnv, PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',
    PASSKEY_INTEGRATION:'disposable-v1', PASSKEY_ORIGIN:origin, PASSKEY_RP_ID:rpID};
  const gate = await createSession(guardEnv.PREVIEW_SESSION_SECRET);
  const now = Date.now();
  const ownerRaw = 'fictional-owner-session';
  const memberRaw = 'fictional-member-session';
  const accountRows = () => DB.sql.prepare('SELECT * FROM accounts ORDER BY id').all();
  const workspaceRows = () => DB.sql.prepare('SELECT * FROM workspaces ORDER BY owner_id').all();
  const sessionRows = () => DB.sql.prepare('SELECT * FROM account_sessions ORDER BY token_hash').all();
  const memberState = () => ({
    account:DB.sql.prepare("SELECT * FROM accounts WHERE id='member'").get(),
    workspace:DB.sql.prepare("SELECT * FROM workspaces WHERE owner_id='member'").get(),
    sessions:DB.sql.prepare("SELECT * FROM account_sessions WHERE account_id='member'").all(),
  });
  const snapshot = () => ({
    accounts:accountRows(), workspaces:workspaceRows(), sessions:sessionRows(),
    passkeyAccounts:DB.sql.prepare('SELECT * FROM passkey_accounts ORDER BY account_id').all(),
    credentials:DB.sql.prepare('SELECT * FROM passkey_credentials ORDER BY id').all(),
    passkeySessions:DB.sql.prepare('SELECT * FROM passkey_sessions ORDER BY token_hash').all(),
    challenges:DB.sql.prepare('SELECT * FROM passkey_challenges ORDER BY id').all(),
  });
  const jar = raw => new Map([['__Host-psk_preview',gate],...(raw?[['__Host-psk_account',raw]]:[])]);
  const owner = jar(ownerRaw);
  async function call(worker, env, cookies, path, body) {
    const req = new Request(origin + path,{
      method:body===undefined?'GET':'POST',
      headers:{origin,'cf-connecting-ip':'192.0.2.17',cookie:[...cookies].map(([k,v])=>k+'='+v).join('; '),
        ...(body===undefined?{}:{'content-type':'application/json'})},
      ...(body===undefined?{}:{body:JSON.stringify(body)}),
    });
    const r = await worker.fetch(req,env,{});
    for(const header of r.headers.getSetCookie()){
      const [key,val] = header.split(';')[0].split('=');
      cookies.set(key,val);
    }
    return {status:r.status,headers:r.headers,data:r.headers.get('content-type')?.includes('json')?await r.json():null};
  }
  const qa = (cookies,path,body) => call(candidate,qaEnv,cookies,path,body);
  const action = (cookies,path,body={}) => qa(cookies,passkeyPath+'/'+path,body);
  async function signIn(cookies, device) {
    const r=await action(cookies,'auth/options');
    assert.equal(r.status,200);
    assert.equal(r.data.options.rpId,rpID);
    return action(cookies,'auth/finish',{ceremony:r.data.ceremony,response:await device.assertion(r.data.options.challenge)});
  }
  for (const [id,raw] of [['owner',ownerRaw],['member',memberRaw]]) {
    DB.sql.prepare(`INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,
      created_at,updated_at,recovery_code_hash,email_reset_hash,email_reset_expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(id,id+'@example.invalid','Fictional '+id,id,'fixture-password-hash','fixture-salt',100000,now,now,
        id==='owner'?digest(code):null,id==='owner'?'fixture-email-hash':null,id==='owner'?now+600000:null);
    DB.sql.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)')
      .run(digest(raw),id,now,now+86400000,now);
    DB.sql.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run(id,JSON.stringify({fixture:id}),27,'fictional');
  }
  const legacyAccounts=accountRows(), legacyWorkspaces=workspaceRows(), legacySessions=sessionRows();
  await t.test('pinned guard and maintenance match their manifests; main gate stays blocked',async()=>{
    assert.equal(sha256(readFileSync('qa/deploy/preview-guard-candidate.mjs')),receipt.candidateSha256);
    assert.equal(sha256(readFileSync('qa/deploy/passkey-safe-maintenance.mjs')),maintenanceManifest.sha256);
    assert.equal(policy.sourceBuildAllowed,false);
    const r=await call(guard,guardEnv,jar(ownerRaw),accountPath);
    assert.equal(r.status,200); assert.equal(r.data.account.id,'owner');
    assert.equal(r.headers.get('x-physiosidekick-release'),receipt.release);
  });
  await t.test('only selected migrations preserve both legacy accounts, sessions and workspaces',async()=>{
    DB.sql.exec('BEGIN;\n'+migrationFiles.map(f=>readFileSync('drizzle/'+f,'utf8')).join('\n')+'\nCOMMIT;');
    assert.deepEqual(accountRows(),legacyAccounts); assert.deepEqual(workspaceRows(),legacyWorkspaces);
    assert.deepEqual(sessionRows(),legacySessions);
    assert.ok(!DB.sql.prepare('PRAGMA table_info(accounts)').all().some(x=>x.name==='password_rehash_only'));
    assert.equal(DB.sql.prepare('SELECT count(*) n FROM passkey_accounts').get().n,0);
    assert.equal((await call(guard,guardEnv,jar(ownerRaw),accountPath)).data.account.id,'owner');
    assert.equal((await call(guard,guardEnv,jar(memberRaw),accountPath)).data.account.id,'member');
  });
  await t.test('an interrupted local schema transaction leaves the legacy fixture intact',()=>{
    const isolated=database({passkeyMigration:false});
    try {
      const migration=readFileSync('drizzle/'+migrationFiles[0],'utf8');
      const second=readFileSync('drizzle/'+migrationFiles[1],'utf8');
      const schema=()=>isolated.sql.prepare('SELECT type,name,sql FROM sqlite_schema ORDER BY name').all();
      const before=schema();
      isolated.sql.exec('BEGIN');
      isolated.sql.exec(migration);
      // Simulate interruption after the first statement of the second migration.
      isolated.sql.exec(second.split(';',1)[0]+';');
      assert.equal(isolated.sql.prepare("SELECT count(*) n FROM pragma_table_info('passkey_accounts') WHERE name='recovery_resume_hash'").get().n,1);
      isolated.sql.exec('ROLLBACK');
      assert.deepEqual(schema(),before);
    } finally {isolated.sql.close();}
  });
  let device;
  const memberBefore = memberState();
  await t.test('owner enrolls at the exact modeled RP without allowing enrollment-only data access',async()=>{
    assert.equal((await action(owner,'bootstrap',{emergencyCode:code})).status,200);
    assert.equal((await qa(owner,accountPath)).data.account,null);
    const options=await action(owner,'register/options');
    assert.equal(options.status,200); assert.equal(options.data.options.rp.id,rpID);
    device=await authenticator({origin,rpID,handle:options.data.options.user.id});
    assert.equal((await action(owner,'register/finish',{ceremony:options.data.ceremony,
      response:await device.registration(options.data.options.challenge)})).status,201);
    assert.equal((await signIn(owner,device)).status,200);
    assert.equal((await qa(owner,accountPath)).data.account.id,'owner');
  });
  await t.test('activation preserves legacy fields and workspace but invalidates prior owner sessions',async()=>{
    assert.equal((await action(owner,'recovery-code')).status,200);
    const preActivation=new Map(owner);
    assert.equal((await action(owner,'activate',{recoveryAcknowledged:true})).status,200);
    assert.equal((await qa(preActivation,accountPath)).data.account,null);
    assert.equal((await signIn(owner,device)).status,200);
    assert.equal((await qa(owner,accountPath)).data.account.id,'owner');
    assert.deepEqual(accountRows(),legacyAccounts); assert.deepEqual(workspaceRows(),legacyWorkspaces);
    assert.deepEqual(memberState(),memberBefore);
  });
  await t.test('packaged maintenance does not touch state or cookies and compatible candidate resumes',async()=>{
    const before=snapshot(), cookieBefore=[...owner.entries()];
    const noBindingAccess=new Proxy({},{get(){assert.fail('Maintenance accessed a binding');}});
    for(const [path,body] of [[accountPath,undefined],['/api/account/login',{}],['/__preview/account/recovery',{}],
      [passkeyPath+'/auth/options',{}],['/',undefined]]){
      const r=await call(maintenance,noBindingAccess,owner,path,body);
      assert.equal(r.status,503); assert.equal(r.headers.get('retry-after'),'300');
      assert.equal(r.headers.get('set-cookie'),null);
    }
    assert.deepEqual([...owner.entries()],cookieBefore); assert.deepEqual(snapshot(),before);
    assert.equal((await qa(owner,accountPath)).data.account.id,'owner');
    assert.equal((await signIn(owner,device)).status,200);
    assert.equal((await action(owner,'recover',{email:'owner@example.invalid',code,requestId:crypto.randomUUID()})).status,403);
  });
  await t.test('documents current cutover stop conditions instead of silently locking out legacy accounts',async()=>{
    const unqualified={...qaEnv,PHYSIOSIDEKICK_QA_ONLY:undefined};
    assert.equal((await call(candidate,unqualified,jar(),passkeyPath+'/auth/options',{})).status,503);
    assert.equal((await action(jar(memberRaw),'bootstrap',{emergencyCode:code})).status,403,'Member has no offline code');
    assert.equal((await action(jar(),'bootstrap',{emergencyCode:code})).status,403,'Owner without a live legacy session cannot bootstrap');
    assert.equal((await qa(jar(),'/__preview/account/recovery',{})).status,409,'Current candidate blocks legacy recovery globally');
    assert.equal((await qa(jar(),'/api/account/login',{})).status,409,'Current candidate blocks legacy login globally');
    assert.deepEqual(memberState(),memberBefore);
  });
});
