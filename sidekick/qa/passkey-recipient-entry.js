// Dedicated fictional recipient handoff. No live issuer, delivery or workspace.
import {passkeyRouter} from '../worker/passkeys.js';
import {readCookie} from '../worker/accounts.js';
import {withSecurityHeaders} from '../worker/security.js';
import {RECIPIENT_ORIGIN,RECIPIENT_REVISION} from './passkey-recipient-config.js';
const root='/__qa/setup';
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const hash=async value=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const valid=env=>env.PHYSIOSIDEKICK_QA_ONLY==='disposable-signin-v1'&&env.ACCOUNT_MODE==='multi'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&typeof env.QA_SECRET==='string'&&env.QA_SECRET.length>=43;
const json=(data,status=200)=>Response.json(data,{status});
function secure(response){
 const result=withSecurityHeaders(response);
 result.headers.set('cache-control','no-store, private');result.headers.set('referrer-policy','no-referrer');
 result.headers.set('x-robots-tag','noindex, nofollow');result.headers.set('x-physiosidekick-qa',RECIPIENT_REVISION);
 result.headers.set('content-security-policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'");
 return result;
}
function page(){return new Response(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PhysioSidekick private setup</title>
<style>:root{font:1rem/1.6 system-ui;color:#173653;background:#f1f6fc}body{margin:0;padding:20px}main{max-width:620px;margin:auto;padding:24px;background:white;border-radius:12px}h1{line-height:1.2}label{display:block;margin-top:12px}input:not([type=checkbox]){box-sizing:border-box;width:100%;padding:12px;font:inherit}button{font:inherit;padding:12px;margin:12px 8px 0 0;cursor:pointer}button:focus-visible,input:focus-visible{outline:3px solid #1767ad;outline-offset:3px}section{margin-top:24px;border-top:1px solid #dce6f1;padding-top:12px}#status{background:#eff6ff;padding:12px}#recovery-code{font-family:monospace}</style>
<script src="${root}/client.js" defer></script></head><body><main><h1>Private passkey setup</h1><p>This check uses one fictional account at this QA address. It cannot open or change your normal PhysioSidekick account.</p>
<p id="status" role="status" aria-live="polite">Checking setup availability…</p>
<section><h2>1. Enter your two setup codes</h2><p>Wait until your operator confirms both deliveries. Each code must arrive through a different, previously verified channel. Never send either code to support or put it in a screenshot.</p>
<form id="setup-form" method="post"><label for="first-code">Email setup code</label><input id="first-code" name="firstCode" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" minlength="43" maxlength="43" required>
<label for="second-code">Separate-channel setup code</label><input id="second-code" name="secondCode" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" minlength="43" maxlength="43" required><button id="verify" disabled>Verify both codes</button></form></section>
<section><h2>2. Add and verify a passkey</h2><p>Complete Face ID, Touch ID or your device PIN yourself. Add the passkey within five minutes of verifying the codes.</p><button id="enroll" disabled>Add test passkey</button><button id="signin" disabled>Verify passkey sign-in</button></section>
<section><h2>3. Save recovery and finish</h2><p>Save this QA recovery code privately in your password manager. It is shown once. Do not share it or take a screenshot.</p><button id="recovery" disabled>Generate QA recovery code</button><label for="recovery-code">QA recovery code, shown once</label><input id="recovery-code" type="password" readonly autocomplete="off" spellcheck="false">
<label><input id="saved" type="checkbox"> I saved the QA recovery code privately.</label><button id="show-recovery" type="button" disabled>Show QA recovery code</button><button id="activate" disabled>Enable QA passkey access</button><p>After enabling, verify passkey sign-in again, then finish. Finishing removes this fictional test's server credentials and sessions; your device may keep a QA passkey entry.</p><button id="finish" disabled>Finish and clean up QA setup</button></section>
<button id="refresh" disabled>Check progress</button><button id="cancel" disabled>Cancel and clear this QA setup</button><p>Your normal preview, records and recovery stay unchanged.</p></main></body></html>`,{headers:{'content-type':'text/html; charset=utf-8'}});}
async function readInput(request){
 if((request.headers.get('content-type')||'').split(';')[0]!=='application/json')return null;
 const reader=request.body?.getReader();if(!reader)return null;
 const chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();return null;}chunks.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 try{const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}
}
function appEnv(env){const next=Object.create(env);Object.defineProperties(next,{
 PASSKEY_INTEGRATION:{value:'disposable-v1'},PASSKEY_ASSISTED_ENROLLMENT:{value:'qa-v1'},
 PASSKEY_ORIGIN:{value:RECIPIENT_ORIGIN},PASSKEY_RP_ID:{value:new URL(RECIPIENT_ORIGIN).hostname}
});return next;}
async function fixture(env){return env.DB.prepare(`SELECT r.*,a.email,a.disabled_at FROM passkey_recipient_handoffs r JOIN accounts a ON a.id=r.account_id
 WHERE r.id=? AND a.id LIKE 'recipient-fixture-%' AND a.email=a.id||'@example.invalid' AND a.role='member'`).bind(RECIPIENT_REVISION).first();}
async function session(request,env,row){
 const raw=readCookie(request);if(!/^[\w-]{43}$/.test(raw||''))return null;
 const state=await env.DB.prepare(`SELECT s.account_id,k.level,k.authenticated_at,p.mode,p.recovery_hash FROM account_sessions s
 JOIN passkey_sessions k ON k.token_hash=s.token_hash JOIN passkey_accounts p ON p.account_id=s.account_id
 WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND k.epoch=p.epoch AND k.account_id=s.account_id`).bind(await hash(raw),Date.now()).first();
 if(state&&state.account_id!==row.account_id)throw Error('Wrong fixture session');return state;
}
async function clearFixture(env,row,outcome){
 const now=Date.now(),report={revision:RECIPIENT_REVISION,outcome,completedAt:now,scope:'One fictional recipient fixture only',mainPreviewChanged:false};
 // Batch is transactional. Clearing the handoff disables further requests.
 await env.DB.batch([
  env.DB.prepare('UPDATE passkey_recipient_handoffs SET report=?,ready_at=NULL,ready_until=NULL,expires_at=? WHERE id=? AND account_id=? AND report IS NULL').bind(JSON.stringify(report),now,RECIPIENT_REVISION,row.account_id),
  env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL').bind(now,row.account_id),
  env.DB.prepare('DELETE FROM passkey_migration_grants WHERE account_id=?').bind(row.account_id),
  env.DB.prepare('DELETE FROM passkey_challenges WHERE account_id=? OR id IN(SELECT challenge_id FROM passkey_recipient_challenges WHERE handoff_id=?)').bind(row.account_id,RECIPIENT_REVISION),
  env.DB.prepare('DELETE FROM passkey_recipient_challenges WHERE handoff_id=?').bind(RECIPIENT_REVISION),
  env.DB.prepare('DELETE FROM passkey_credentials WHERE account_id=?').bind(row.account_id),
  env.DB.prepare('UPDATE passkey_accounts SET epoch=epoch+1,recovery_hash=NULL,recovery_issued_at=NULL,recovery_resume_hash=NULL,recovery_resume_until=NULL WHERE account_id=?').bind(row.account_id)
 ]);
 return report;
}
async function handle(request,env){
 const url=new URL(request.url),path=url.pathname;
 if(!valid(env)||url.origin!==RECIPIENT_ORIGIN||url.search)return json({error:'Not found'},404);
 if(path===root&&request.method==='GET')return page();
 if(path===root+'/client.js'&&request.method==='GET')return new Response(typeof PHYSIOSIDEKICK_RECIPIENT_CLIENT==='undefined'?'':PHYSIOSIDEKICK_RECIPIENT_CLIENT,{headers:{'content-type':'text/javascript; charset=utf-8'}});
 const actions=new Set(['assist','register/options','register/finish','auth/options','auth/finish','recovery-code','activate','complete','cancel']);
 const action=path.startsWith(root+'/')?path.slice(root.length+1):'';
 if(!(path===root+'/state'&&request.method==='GET')&&(!actions.has(action)||request.method!=='POST'))return json({error:'Not found'},404);
 if(request.method==='POST'&&request.headers.get('origin')!==RECIPIENT_ORIGIN)return json({error:'Origin mismatch'},403);
 if(request.headers.get('sec-fetch-site')==='cross-site')return json({error:'Origin mismatch'},403);
 const row=await fixture(env);
 if(!row||row.report||row.disabled_at||row.expires_at<=Date.now())return json({error:'Setup is closed. Ask the operator to arrange a fresh attempt.'},410);
 const ctx=await session(request,env,row);
 const deliveryReady=Number.isSafeInteger(row.ready_at)&&row.ready_at<=Date.now()&&Number.isSafeInteger(row.ready_until)&&row.ready_until>Date.now();
 if(path===root+'/state')return json({deliveryReady,level:ctx?.level||null,mode:ctx?.mode||null});
 const input=await readInput(request);if(!input)return json({error:'Use a valid bounded request.'},400);
 // This wrapper never issues codes or grants enrollment itself. Only the actual
 // application's two-code handler may create enrollment authority.
 if(action==='assist'){
  if(!deliveryReady)return json({error:'The operator has not opened this setup attempt.'},403);
  if(Object.keys(input).some(k=>!['firstCode','secondCode'].includes(k)))return json({error:'Not found'},404);
  input.email=row.email;
 }else if(!['auth/options','auth/finish'].includes(action)&&!ctx)return json({error:'Verify setup or sign in first.'},401);
 if(action==='auth/finish'){
  if(!input.response?.id||!await env.DB.prepare('SELECT id FROM passkey_credentials WHERE id=? AND account_id=?').bind(input.response.id,row.account_id).first())return json({error:'Choose the passkey made for this QA setup.'},401);
 }
 if(action==='complete'||action==='cancel'){
  if(action==='complete'){
   if(input.confirmed!==true||ctx.level!=='passkey'||ctx.mode!=='passkey'||!ctx.recovery_hash||ctx.authenticated_at<Date.now()-300000)return json({error:'Save recovery, enable access and verify sign-in again before finishing.'},403);
   if(await env.DB.prepare('SELECT account_id FROM passkey_migration_grants WHERE account_id=?').bind(row.account_id).first())return json({error:'Operator reconciliation required.'},409);
  }
  const report=await clearFixture(env,row,action==='complete'?'completed':'cancelled');
  const response=json(report);for(const name of ['__Host-psk_account','__Host-psk_ceremony'])response.headers.append('set-cookie',`${name}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`);return response;
 }
 const forwarded=new Request(RECIPIENT_ORIGIN+'/api/account/passkeys/'+action,{method:'POST',headers:request.headers,body:JSON.stringify(input)});
 const response=await passkeyRouter(forwarded,appEnv(env));
 // Track anonymous login challenges as well as account-bound registration ones
 // so successful completion/cancellation can clear all of this workflow's state.
 if(action.endsWith('/options')&&response.status===200){
  const {ceremony}=await response.clone().json();
  if(ceremony){
   const tracked=await env.DB.prepare('INSERT INTO passkey_recipient_challenges(challenge_id,handoff_id) SELECT ?,id FROM passkey_recipient_handoffs WHERE id=? AND report IS NULL AND expires_at>? RETURNING challenge_id').bind(ceremony,RECIPIENT_REVISION,Date.now()).first();
   if(!tracked){await env.DB.prepare('DELETE FROM passkey_challenges WHERE id=?').bind(ceremony).run();return json({error:'Setup closed during this request.'},410);}
  }
 }
 return response;
}
export default {
 async fetch(request,env){try{return secure(await handle(request,env));}catch{return secure(json({error:'QA setup temporarily unavailable. Keep your codes private and ask the operator to check the receipt.'},503));}},
 async scheduled(event,env){
  if(!valid(env))throw Error('Disposable configuration required');
  const columns=(await env.DB.prepare('PRAGMA table_info(passkey_migration_grants)').all()).results;
  if(!columns.some(c=>c.name==='proof_hash'))throw Error('Accepted assistance schema required');
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS passkey_recipient_handoffs(id TEXT PRIMARY KEY,account_id TEXT NOT NULL,expires_at INTEGER NOT NULL,ready_at INTEGER,ready_until INTEGER,report TEXT)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS passkey_recipient_challenges(challenge_id TEXT PRIMARY KEY,handoff_id TEXT NOT NULL)').run();
  const existing=await fixture(env);
  if(existing){if(!existing.report&&existing.expires_at<=Date.now())await clearFixture(env,existing,'expired');return;}
  const id='recipient-fixture-'+crypto.randomUUID(),now=Date.now();
  await env.DB.batch([
   env.DB.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,?,?,?,?,0,?,?)').bind(id,id+'@example.invalid','Fictional recipient setup','member','no-password:'+token(),token(),now,now),
   env.DB.prepare('INSERT INTO passkey_recipient_handoffs(id,account_id,expires_at) VALUES (?,?,?)').bind(RECIPIENT_REVISION,id,now+24*3600000)
  ]);
  // Deliberately no operator code, migration grant, preview or account session.
 }
};
