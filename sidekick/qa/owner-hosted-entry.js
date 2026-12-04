// Disposable app integration transport. Never imported by a production entry.
import preview from './deploy/owner-transition-qa.mjs';
import {createSession} from '../preview/auth.js';
import {readCookie} from '../worker/accounts.js';
import {plan,revision,origin,fixturePassword,fixtureEmergencyCode,recoveryResumeQA} from './owner-hosted-plan.js';
const assistedQA=false;
import {migrationProof,GRANT_TTL_MS} from '../worker/passkey-assistance.js';
import assistMigration from '../drizzle/0012_passkey_assistance.sql';
import migration from '../drizzle/0010_passkey_candidate.sql';
import recoveryMigration from '../drizzle/0011_passkey_recovery_resume.sql';
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const hash=async s=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const valid=env=>env.PHYSIOSIDEKICK_QA_ONLY==='disposable-signin-v1'&&env.ACCOUNT_MODE==='multi'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&typeof env.QA_SECRET==='string'&&env.QA_SECRET.length>=43;
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store, private','x-content-type-options':'nosniff'}});
const cookie=(name,value,maxAge)=>`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
const html=body=>new Response('<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Isolated passkey app QA</title><main>'+body+'</main></html>',{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store, private','referrer-policy':'same-origin','x-robots-tag':'noindex, nofollow','content-security-policy':"default-src 'none'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
function appEnv(env){
  const next=Object.create(env);Object.defineProperties(next,{
    PREVIEW_OWNER_ID:{value:'owner-transition-fixture-v2'},PASSKEY_INTEGRATION:{value:'disposable-v1'},PASSKEY_ASSISTED_ENROLLMENT:{value:assistedQA?'qa-v1':''},PASSKEY_ORIGIN:{value:origin},PASSKEY_RP_ID:{value:new URL(origin).hostname},
    PLUS_BILLING_ENABLED:{value:'false'},PLUS_MERCHANT_READY:{value:'false'}
  });return next;
}
async function fictionalGrant(env,id){
  const encoder=new TextEncoder();
  const hmac=await crypto.subtle.importKey('raw',encoder.encode(env.QA_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const part=async label=>b64(await crypto.subtle.sign('HMAC',hmac,encoder.encode('assisted-qa-v1:'+id+':'+label)));
  const [firstCode,secondCode]=await Promise.all([part('one'),part('two')]);
  return {email:id+'@example.invalid',firstCode,secondCode};
}
async function snapshot(env,except){
  const accounts=(await env.DB.prepare('SELECT * FROM accounts WHERE id!=? ORDER BY id').bind(except).all()).results;
  const sessions=(await env.DB.prepare('SELECT * FROM account_sessions WHERE account_id!=? ORDER BY token_hash').bind(except).all()).results;
  const workspaces=(await env.DB.prepare('SELECT * FROM workspaces WHERE owner_id!=? ORDER BY owner_id').bind(except).all()).results;
  const states=(await env.DB.prepare('SELECT * FROM passkey_accounts WHERE account_id!=? ORDER BY account_id').bind(except).all()).results;const keys=(await env.DB.prepare('SELECT * FROM passkey_credentials WHERE account_id!=? ORDER BY id').bind(except).all()).results;return hash(JSON.stringify({accounts,sessions,workspaces,states,keys}));
}
async function active(request,env){
  const code=readCookie(request,'__Host-psk_qa_run');if(!/^[\w-]{43}$/.test(code||''))return null;
  return env.DB.prepare('SELECT * FROM passkey_app_qa_runs WHERE id=? AND browser_hash=? AND expires_at>? AND report IS NULL').bind(revision,await hash(code),Date.now()).first();
}
async function start(request,env){
  if(request.headers.get('origin')!==origin)return json({error:'Origin mismatch'},403);
  const text=await request.text();if(text.length>256)return json({error:'Invalid request'},400);
  const code=new URLSearchParams(text).get('code');if(!/^[\w-]{43}$/.test(code||''))return json({error:'Invalid code'},403);
  const raw=token(),now=Date.now();
  const run=await env.DB.prepare('UPDATE passkey_app_qa_runs SET operator_code=NULL,operator_hash=NULL,browser_hash=? WHERE id=? AND operator_hash=? AND expires_at>? AND started_at IS NULL RETURNING account_id')
    .bind(await hash(raw),revision,await hash(code),now).first();
  if(!run)return json({error:'Code unavailable, expired or used'},403);
  const accountToken=assistedQA?null:token();
  await env.DB.batch([
    env.DB.prepare('UPDATE passkey_app_qa_runs SET started_at=? WHERE id=?').bind(now,revision),
    ...(assistedQA?[]:[env.DB.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES (?,?,?,?,?)').bind(await hash(accountToken),run.account_id,now,now+30*60000,now)])
  ]);
  const seed=assistedQA?`<pre hidden id="fictional-grant">${JSON.stringify(await fictionalGrant(env,run.account_id))}</pre>`:'';
  const response=html(`<h1>Isolated passkey application checks</h1><p>Synthetic authenticator and fictional account only. No real enrollment or preview records.</p><p id="status" role="status">Starting bounded checks…</p><p id="fixture-email">${run.account_id}@example.invalid</p>${seed}<pre id="result"></pre><script src="/__qa/passkey-app-client.js" defer></script>`);
  response.headers.append('set-cookie',cookie('__Host-psk_qa_run',raw,1800));
  response.headers.append('set-cookie',cookie('__Host-psk_account',accountToken||'',assistedQA?0:1800));
  response.headers.append('set-cookie',cookie('__Host-psk_preview',await createSession(env.PREVIEW_SESSION_SECRET),43200));
  return response;
}
async function report(request,env,run){
  // Body is bounded and fixed-key client result cannot fabricate server stages.
  const text=await request.text();if(text.length>16384)return json({error:'Report too large'},413);
  let client;try{client=JSON.parse(text);}catch{return json({error:'Invalid report'},400);}
  const events=(await env.DB.prepare('SELECT stage,status,started_at,completed_at FROM passkey_app_qa_events WHERE run_id=? ORDER BY started_at,stage').bind(revision).all()).results;
  const epochRows=recoveryResumeQA?(await env.DB.prepare('SELECT stage,epoch FROM passkey_qa_resume_epochs WHERE run_id=?').bind(revision).all()).results:[];
  const recoveryEpochStable=!recoveryResumeQA||(epochRows.length===2&&epochRows[0].epoch===epochRows[1].epoch);
  const eventsPassed=recoveryEpochStable&&Object.entries(plan).every(([stage,[,status]])=>events.some(e=>e.stage===stage&&(Array.isArray(status)?status.includes(e.status):e.status===status)));
  const unchanged=await snapshot(env,run.account_id)===run.before_hash;
  const account=await env.DB.prepare('SELECT password_hash,password_salt,password_iterations,recovery_code_hash,email_reset_hash FROM accounts WHERE id=?').bind(run.account_id).first();
  const workspace=await env.DB.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind(run.account_id).first();
  const legacyUnchanged=await hash(JSON.stringify({account,workspace}))===run.fixture_hash;
  const grantConsumed=!assistedQA||!(await env.DB.prepare('SELECT account_id FROM passkey_migration_grants WHERE account_id=?').bind(run.account_id).first());
  const result={revision,passed:eventsPassed&&client.clientPassed===true&&unchanged&&legacyUnchanged&&grantConsumed,serverStages:events.length,expectedStages:Object.keys(plan).length,
    allServerStagesPassed:eventsPassed,clientSemanticChecksPassed:client.clientPassed===true,
    ...(recoveryResumeQA?{recoveryEpochStable,responseCookieDeliberatelyDropped:true,originalEnrollmentSessionDeliberatelyExpired:true}:{}),
    existingQaAccountsSessionsAndWorkspacesUnchanged:unchanged,fixtureLegacyCredentialsAndRecoveryUnchanged:legacyUnchanged,
    stages:events.map(e=>({stage:e.stage,status:e.status,startedAt:e.started_at,completedAt:e.completed_at})),
    ...(assistedQA?{grantConsumed}:{}),
    concurrentHttp:{requests:0,accepted:events.filter(e=>/^burst-\d$/.test(e.stage)&&e.status===200).length,limited:events.filter(e=>/^burst-\d$/.test(e.stage)&&e.status===429).length},
    hostedCpuAccepted:false,realDeviceEnrollment:false,scope:'New owner transition bridge only on existing disposable QA. Synthetic device, not another full app/assistance/device acceptance run. Main unchanged; CPU requires separate traces.'};
  await env.DB.batch([
    env.DB.prepare('DELETE FROM passkey_credentials WHERE account_id=?').bind(run.account_id),
    env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL').bind(Date.now(),run.account_id),
    env.DB.prepare('DELETE FROM passkey_challenges WHERE account_id=? OR id IN(SELECT ceremony_id FROM passkey_app_qa_events WHERE run_id=?)').bind(run.account_id,revision),
    env.DB.prepare('UPDATE passkey_app_qa_runs SET report=?,browser_hash=NULL,operator_code=NULL,operator_hash=NULL,expires_at=? WHERE id=?').bind(JSON.stringify(result),Date.now(),revision)
  ]);
  return json(result);
}
export default {
 async scheduled(event,env){
  if(!valid(env))throw Error('Disposable target refused');
  let phase='result-schema';
  try {
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS passkey_app_qa_runs(id TEXT PRIMARY KEY,account_id TEXT NOT NULL,operator_code TEXT,operator_hash TEXT,browser_hash TEXT,expires_at INTEGER,started_at INTEGER,report TEXT,before_hash TEXT,fixture_hash TEXT)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS passkey_app_qa_events(run_id TEXT NOT NULL,stage TEXT NOT NULL,status INTEGER,started_at INTEGER,completed_at INTEGER,ceremony_id TEXT,PRIMARY KEY(run_id,stage))').run();
  if(recoveryResumeQA)await env.DB.prepare('CREATE TABLE IF NOT EXISTS passkey_qa_resume_epochs(run_id TEXT NOT NULL,stage TEXT NOT NULL,epoch INTEGER NOT NULL,PRIMARY KEY(run_id,stage))').run();
  if(await env.DB.prepare('SELECT id FROM passkey_app_qa_runs WHERE id=?').bind(revision).first())return;
  phase='passkey-schema';
  const tables=await env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN('passkey_accounts','passkey_credentials','passkey_challenges','passkey_sessions')").first();
  if(tables.n===0)await env.DB.batch(migration.replace(/^--.*$/gm,'').trim().split(/\n(?=CREATE )/).map(sql=>env.DB.prepare(sql)));
  else if(tables.n!==4)throw Error('Partial passkey schema refused');
  const columns=(await env.DB.prepare('PRAGMA table_info(passkey_accounts)').all()).results;
  if(!columns.some(c=>c.name==='recovery_resume_hash'))await env.DB.batch(recoveryMigration.replace(/^--.*$/gm,'').trim().match(/ALTER TABLE[^;]+;|DROP TRIGGER[^;]+;|CREATE TRIGGER[\s\S]*?END;/g).map(sql=>env.DB.prepare(sql)));
  else if(!columns.some(c=>c.name==='recovery_resume_until'))throw Error('Partial recovery schema refused');
  if(assistedQA){
    phase='assisted-schema';
    const installed=await env.DB.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name IN ('passkey_migration_grants','passkey_migration_grant_security_change','passkey_migration_grant_account_deleted','passkey_migration_grant_verified_key')").first();
    if(installed.n===0)await env.DB.batch(assistMigration.split('--> statement-breakpoint').map(sql=>env.DB.prepare(sql.replace(/^--.*$/gm,'').trim())));
    else if(installed.n!==4)throw Error('Partial assisted schema refused');
  }
  phase='fixture-preparation';
  const id='owner-transition-fixture-v2',before=await snapshot(env,id),now=Date.now(),password={hash:'fictional-owner-no-password:'+token(),salt:token(),iterations:0},code=token();
  if(await env.DB.prepare('SELECT id FROM accounts WHERE id=?').bind(id).first())throw Error('Existing owner fixture requires review');
  phase='fixture-account';
  await env.DB.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at,recovery_code_hash,email_reset_hash,email_reset_expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id,id+'@example.invalid','Fictional owner transition QA','owner',password.hash,password.salt,password.iterations,now,now,assistedQA?null:await hash(fixtureEmergencyCode),assistedQA?null:token(),assistedQA?null:now+600000).run();
  const fixture=await env.DB.prepare('SELECT password_hash,password_salt,password_iterations,recovery_code_hash,email_reset_hash FROM accounts WHERE id=?').bind(id).first();
  await env.DB.prepare('INSERT INTO workspaces VALUES(?,?,7,?)').bind(id,JSON.stringify({saved:[],reflections:[],searches:[],appraisals:[],teachingPlans:[],studySets:[]}),new Date(now).toISOString()).run();
  phase='fixture-ticket';
  if(assistedQA){
    const codes=await fictionalGrant(env,id);
    await env.DB.prepare('INSERT INTO passkey_migration_grants(account_id,proof_hash,realm,created_at,expires_at) VALUES(?,?,?,?,?)')
      .bind(id,await migrationProof(codes.firstCode,codes.secondCode),origin,now,now+GRANT_TTL_MS).run();
  }
  await env.DB.prepare('INSERT INTO passkey_app_qa_runs(id,account_id,operator_code,operator_hash,expires_at,before_hash,fixture_hash) VALUES (?,?,?,?,?,?,?)').bind(revision,id,code,await hash(code),now+30*60000,before,await hash(JSON.stringify({account:fixture,workspace:await env.DB.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind(id).first()}))).run();
  } catch(error) { console.error('passkey_app_qa_setup_failed',JSON.stringify({phase,errorName:error?.name||'Error'}));throw Error('Disposable passkey app setup failed: '+phase); }
 },
 async fetch(request,env,ctx){
  if(!valid(env)||new URL(request.url).origin!==origin)return json({error:'Not found'},404);
  const path=new URL(request.url).pathname;
  try{
   if(path==='/__qa/passkey-app-control'&&request.method==='GET')return html('<h1>Run owner transition bridge checks</h1><p>Existing disposable QA only. Synthetic keys, no real enrollment. The code works once.</p><form method="post"><label for="code">Execution code</label><input id="code" type="password" name="code" maxlength="43" required autocomplete="off"><button>Run app checks</button></form>');
   if(path==='/__qa/passkey-app-control'&&request.method==='POST')return await start(request,env);
   if(path==='/__qa/passkey-app-client.js'&&request.method==='GET')return new Response(PHYSIOSIDEKICK_QA_APP_CLIENT,{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store'}});
   const run=await active(request,env);if(!run)return json({error:'Not found'},404);
   if(path==='/__qa/passkey-app-report'&&request.method==='POST'&&request.headers.get('origin')===origin)return await report(request,env,run);
   const stage=request.headers.get('x-psk-qa-stage'),expected=plan[stage];
   if(!expected||expected[0]!==path||request.method!==(expected[2]||'POST'))return json({error:'Not found'},404);
   if(!await env.DB.prepare('INSERT INTO passkey_app_qa_events(run_id,stage,started_at) VALUES (?,?,?) ON CONFLICT DO NOTHING RETURNING stage').bind(revision,stage,Date.now()).first())return json({error:'Stage already used'},409);
   if(recoveryResumeQA&&stage==='resume')await env.DB.prepare("UPDATE account_sessions SET expires_at=0 WHERE account_id=? AND token_hash IN(SELECT token_hash FROM passkey_sessions WHERE account_id=? AND level='recover')").bind(run.account_id,run.account_id).run();
   const response=await preview.fetch(request,appEnv(env),ctx);
   if(recoveryResumeQA&&['recover','resume'].includes(stage))await env.DB.prepare('INSERT INTO passkey_qa_resume_epochs(run_id,stage,epoch) SELECT ?,?,epoch FROM passkey_accounts WHERE account_id=?').bind(revision,stage,run.account_id).run();
   // Store only the public ceremony identifier for bounded cleanup of anonymous
   // login challenges. No response bodies, recovery codes or cookies in D1 logs.
   let ceremony=null;if(stage.includes('options'))try{ceremony=(await response.clone().json()).ceremony||null;}catch{}
   await env.DB.prepare('UPDATE passkey_app_qa_events SET status=?,completed_at=?,ceremony_id=? WHERE run_id=? AND stage=?').bind(response.status,Date.now(),ceremony,revision,stage).run();
   if(recoveryResumeQA&&stage==='recover'){const headers=new Headers(response.headers);headers.delete('set-cookie');return new Response(response.body,{status:response.status,headers});}
   return response;
  }catch{return json({error:'Disposable app test unavailable'},503);}
 }
};
