// Operator-authorized fictional fixture for the owner's real-device acceptance.
// Existing QA resources only. No real account, main-preview access or email.
import preview from '../preview/entry.js';
import {createSession} from '../preview/auth.js';
import {readCookie} from '../worker/accounts.js';
import {withSecurityHeaders} from '../worker/security.js';
const origin='https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev';
const revision='passkey-real-device-pilot-v1';
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const hash=async value=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const valid=env=>env.PHYSIOSIDEKICK_QA_ONLY==='disposable-signin-v1'&&env.ACCOUNT_MODE==='multi'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&typeof env.QA_SECRET==='string'&&env.QA_SECRET.length>=43;
const cookie=(name,value,maxAge)=>`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
const json=(data,status=200)=>withSecurityHeaders(Response.json(data,{status,headers:{'cache-control':'no-store, private','x-robots-tag':'noindex, nofollow'}}));
const html=body=>{const response=withSecurityHeaders(new Response('<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PhysioSidekick device check</title><style>:root{font:1rem/1.6 system-ui;color:#173653;background:#f1f6fc}main{max-width:620px;margin:24px auto;padding:24px;background:white}input{font:inherit;max-width:100%}button{font:inherit;padding:12px;margin:8px 8px 8px 0}label{display:block}button:focus-visible,input:focus-visible{outline:3px solid #1767ad}#status{padding:12px;background:#eff6ff}</style><main>'+body+'</main></html>',{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store, private','x-robots-tag':'noindex, nofollow'}}));response.headers.set('referrer-policy','same-origin');return response;};
async function bounded(request,max=16384){
 const reader=request.body?.getReader();if(!reader)return '';
 let text='',size=0;const decoder=new TextDecoder('utf-8',{fatal:true});
 try{while(true){const {done,value}=await reader.read();if(done)return text+decoder.decode();size+=value.byteLength;if(size>max){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}}
 finally{reader.releaseLock();}
}
async function active(request,env){const raw=readCookie(request,'__Host-psk_device_pilot');if(!/^[\w-]{43}$/.test(raw||''))return null;
 return env.DB.prepare('SELECT * FROM passkey_device_pilots WHERE id=? AND browser_hash=? AND expires_at>? AND report IS NULL').bind(revision,await hash(raw),Date.now()).first();}
function appEnv(env){const next=Object.create(env);Object.defineProperties(next,{PASSKEY_INTEGRATION:{value:'disposable-v1'},PASSKEY_ORIGIN:{value:origin},PASSKEY_RP_ID:{value:new URL(origin).hostname}});return next;}
export default {
 async scheduled(event,env){
  if(!valid(env))throw Error('Disposable target refused');
  const columns=(await env.DB.prepare('PRAGMA table_info(passkey_accounts)').all()).results;
  if(!columns.some(c=>c.name==='recovery_resume_until'))throw Error('Accepted disposable schema required');
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS passkey_device_pilots(id TEXT PRIMARY KEY,account_id TEXT NOT NULL,operator_code TEXT,operator_hash TEXT,browser_hash TEXT,expires_at INTEGER NOT NULL,verified_signins INTEGER NOT NULL DEFAULT 0,verified_reauth INTEGER NOT NULL DEFAULT 0,report TEXT)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS passkey_device_challenges(id TEXT PRIMARY KEY,pilot_id TEXT NOT NULL)').run();
  if(await env.DB.prepare('SELECT id FROM passkey_device_pilots WHERE id=?').bind(revision).first())return;
  const id='device-fixture-'+crypto.randomUUID(),code=token(),now=Date.now();
  await env.DB.batch([
   env.DB.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,?,?,?,?,0,?,?)').bind(id,id+'@example.invalid','Fictional device acceptance','member','passkey-only-pilot:'+token(),token(),now,now),
   env.DB.prepare("INSERT INTO passkey_accounts(account_id,user_handle,mode,created_at) VALUES (?,?,'legacy',?)").bind(id,token(),now),
   env.DB.prepare('INSERT INTO passkey_device_pilots(id,account_id,operator_code,operator_hash,expires_at) VALUES (?,?,?,?,?)').bind(revision,id,code,await hash(code),now+30*60000)
  ]);
 },
 async fetch(request,env,ctx){
  if(!valid(env)||new URL(request.url).origin!==origin)return json({error:'Not found'},404);
  const path=new URL(request.url).pathname;
  try{
   if(path==='/__qa/device-control'&&request.method==='GET')return html('<h1>PhysioSidekick real-device check</h1><p>Use the one-time test code to open a fictional QA account. The test passkey belongs to this QA address; it will not sign you into your normal preview.</p><form method="post"><label for="code">One-time test code</label><input id="code" name="code" autocomplete="off" maxlength="43" required><button>Open device check</button></form>');
   if(path==='/__qa/device-control'&&request.method==='POST'){
    if(request.headers.get('origin')!==origin)return json({error:'Origin mismatch'},403);
    const text=await bounded(request,256),code=text===null?'':new URLSearchParams(text).get('code');if(!/^[\w-]{43}$/.test(code||''))return json({error:'Invalid code'},403);
    const browser=token(),raw=token(),sessionHash=await hash(raw),now=Date.now();
    const row=await env.DB.prepare('UPDATE passkey_device_pilots SET operator_code=NULL,operator_hash=NULL,browser_hash=?,expires_at=? WHERE id=? AND operator_hash=? AND expires_at>? AND report IS NULL RETURNING account_id').bind(await hash(browser),now+3600000,revision,await hash(code),now).first();
    if(!row)return json({error:'Test code expired or used'},403);
    await env.DB.batch([
     env.DB.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES (?,?,?,?,?)').bind(sessionHash,row.account_id,now,now+5*60000,now),
     env.DB.prepare("INSERT INTO passkey_sessions(token_hash,account_id,epoch,level,authenticated_at) SELECT ?,account_id,epoch,'enroll',? FROM passkey_accounts WHERE account_id=?").bind(sessionHash,now,row.account_id)
    ]);
    const response=new Response(null,{status:303,headers:{location:'/__qa/device','cache-control':'no-store'}});
    response.headers.append('set-cookie',cookie('__Host-psk_device_pilot',browser,3600));response.headers.append('set-cookie',cookie('__Host-psk_account',raw,300));
    response.headers.append('set-cookie',cookie('__Host-psk_preview',await createSession(env.PREVIEW_SESSION_SECRET),43200));return withSecurityHeaders(response);
   }
   const pilot=await active(request,env);if(!pilot)return json({error:'Open the device check with a fresh test code.'},404);
   if(path==='/__qa/device'&&request.method==='GET')return html('<h1>Check your real device</h1><p>This fictional test uses this QA address only. Add a test passkey, verify sign-in, then verify again. Complete Face ID, Touch ID or your device PIN yourself.</p><p id="status" role="status" aria-live="polite">Ready. Your initial enrollment session lasts five minutes.</p><button id="add" type="button">1. Add test passkey</button><button id="signin" type="button">2. Verify sign-in</button><button id="reauth" type="button">3. Verify again</button><label><input id="confirmed" type="checkbox"> I completed the device prompts myself.</label><button id="finish" type="button">4. Finish device check</button><script src="/__qa/device-client.js" defer></script>');
   if(path==='/__qa/device-client.js'&&request.method==='GET')return new Response(PHYSIOSIDEKICK_DEVICE_CLIENT,{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store, private'}});
   if(path==='/__qa/device-enrollment'&&request.method==='POST'){
    if(request.headers.get('origin')!==origin)return json({error:'Origin mismatch'},403);
    const limited=await env.PREVIEW_LOGIN_LIMITER?.limit({key:'device-pilot-enrollment:'+revision});if(limited?.success!==true)return json({error:'Retry enrollment shortly.'},limited?.success===false?429:503);
    const raw=token(),sessionHash=await hash(raw),now=Date.now();
    await env.DB.batch([
     env.DB.prepare(`INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at)
       SELECT ?,account_id,?,?,? FROM passkey_accounts WHERE account_id=? AND mode='legacy'
       AND NOT EXISTS(SELECT 1 FROM passkey_credentials WHERE account_id=?)`).bind(sessionHash,now,now+300000,now,pilot.account_id,pilot.account_id),
     env.DB.prepare("INSERT INTO passkey_sessions(token_hash,account_id,epoch,level,authenticated_at) SELECT s.token_hash,s.account_id,p.epoch,'enroll',? FROM account_sessions s JOIN passkey_accounts p ON p.account_id=s.account_id WHERE s.token_hash=?").bind(now,sessionHash),
     env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND token_hash!=? AND revoked_at IS NULL AND EXISTS(SELECT 1 FROM passkey_sessions WHERE token_hash=?)').bind(now,pilot.account_id,sessionHash,sessionHash)
    ]);
    if(!await env.DB.prepare('SELECT token_hash FROM passkey_sessions WHERE token_hash=?').bind(sessionHash).first())return json({error:'A test passkey already exists. Verify sign-in instead.'},409);
    const response=json({enrollmentOnly:true});response.headers.set('set-cookie',cookie('__Host-psk_account',raw,300));return response;
   }
   if(path==='/__qa/device-complete'&&request.method==='POST'){
    if(request.headers.get('origin')!==origin)return json({error:'Origin mismatch'},403);
    const text=await bounded(request,256);let body;try{body=JSON.parse(text);}catch{}
    if(body?.realDeviceConfirmed!==true||pilot.verified_signins<1||pilot.verified_reauth<1)return json({error:'Complete sign-in, reauthentication and the device confirmation first.'},400);
    const report={passed:true,scope:'Fictional QA real-device pilot only',userConfirmedDevicePrompts:true,verifiedSignIns:pilot.verified_signins,verifiedReauthentication:pilot.verified_reauth,mainPreviewChanged:false};
    await env.DB.batch([
     env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL').bind(Date.now(),pilot.account_id),
     env.DB.prepare('DELETE FROM passkey_challenges WHERE account_id=? OR id IN(SELECT id FROM passkey_device_challenges WHERE pilot_id=?)').bind(pilot.account_id,revision),
     env.DB.prepare('DELETE FROM passkey_credentials WHERE account_id=?').bind(pilot.account_id),
     env.DB.prepare('UPDATE passkey_device_pilots SET browser_hash=NULL,operator_hash=NULL,operator_code=NULL,report=?,expires_at=? WHERE id=?').bind(JSON.stringify(report),Date.now(),revision)
    ]);return json(report);
   }
   // This pilot cannot enumerate or mutate another QA account, invite anyone,
   // use legacy recovery, enable billing, or access any workspace/research API.
   const allowed=new Set(['/api/account/passkeys','/api/account','/api/account/passkeys/register/options','/api/account/passkeys/register/finish','/api/account/passkeys/auth/options','/api/account/passkeys/auth/finish']);
   if(!allowed.has(path))return json({error:'Not found'},404);
   const accountToken=readCookie(request);if(accountToken){const session=await env.DB.prepare('SELECT account_id FROM account_sessions WHERE token_hash=?').bind(await hash(accountToken)).first();if(session&&session.account_id!==pilot.account_id)return json({error:'Wrong fictional test account'},403);}
   let input;
   if(path.endsWith('/auth/finish')){
    const text=await bounded(request.clone());try{input=JSON.parse(text);}catch{}
    if(!input?.response?.id||!await env.DB.prepare('SELECT id FROM passkey_credentials WHERE id=? AND account_id=?').bind(input.response.id,pilot.account_id).first())return json({error:'Choose the passkey created for this test.'},401);
   }
   const response=await preview.fetch(request,appEnv(env),ctx);
   if(path.endsWith('/options')&&response.status===200){const data=await response.clone().json();if(data.ceremony)await env.DB.prepare('INSERT INTO passkey_device_challenges(id,pilot_id) VALUES (?,?)').bind(data.ceremony,revision).run();}
   if(path.endsWith('/auth/finish')&&response.status===200)await env.DB.prepare('UPDATE passkey_device_pilots SET verified_signins=verified_signins+?,verified_reauth=verified_reauth+? WHERE id=?').bind(input.purpose==='reauth'?0:1,input.purpose==='reauth'?1:0,revision).run();
   return response;
  }catch{return json({error:'Device test temporarily unavailable. Keep this page open and retry.'},503);}
 }
};
