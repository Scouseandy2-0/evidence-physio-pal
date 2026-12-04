import './passkey-prime.js';
import {closePasskeyAccount} from './passkey-close.js';
import {generateRegistrationOptions,generateAuthenticationOptions,verifyRegistrationResponse,verifyAuthenticationResponse} from '@simplewebauthn/server';
import {isoBase64URL} from '@simplewebauthn/server/helpers';
import {sameOrigin} from './request-origin.js';
import {passkeyCandidate,invalidPasskeyConfig,assistedEnrollmentCandidate} from './passkey-policy.js';
import {readCookie,normalizeEmail,cleanDisplayName} from './account-identifiers.js';
import {passkeyPage} from './passkey-page.js';
import {migrationProof,validMigrationCode} from './passkey-assistance.js';

const prefix='/api/account/passkeys', browserCookie='__Host-psk_ceremony';
const ttl=5*60000, recent=5*60000, sessionTTL=7*86400000;
const b64=isoBase64URL.fromBuffer, bytes=isoBase64URL.toBuffer;
const token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const digest=async value=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'cache-control':'no-store, private','x-robots-tag':'noindex, nofollow',...headers}});
const cookie=(name,value,maxAge)=>`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
class Denied extends Error { constructor(status=400){super('Passkey request refused');this.status=status;} }
const requireThat=(test,status=400)=>{if(!test)throw new Denied(status);};
function sameSiteClient(response) {
  let client;try{client=JSON.parse(new TextDecoder().decode(bytes(response?.response?.clientDataJSON)));}catch{throw new Denied();}
  requireThat((client.crossOrigin===undefined||client.crossOrigin===false)&&client.topOrigin===undefined);
}
async function verifyRegistration(options){
  try{return await verifyRegistrationResponse(options);}catch{throw new Denied(400);}
}
async function verifyAuthentication(options){
  try{return await verifyAuthenticationResponse(options);}catch{throw new Denied(401);}
}

function relyingParty(request,env){
  // Never derive the RP from an untrusted Host/header or accept parent domains.
  const origin=env.PASSKEY_ORIGIN,rpID=env.PASSKEY_RP_ID;
  let url;try{url=new URL(origin);}catch{throw new Denied(503);}
  requireThat(url.protocol==='https:'&&url.origin===origin&&url.hostname===rpID&&url.port===''&&new URL(request.url).origin===origin,503);
  return {origin,rpID};
}

async function body(request){
  requireThat((request.headers.get('content-type')||'').split(';')[0]==='application/json',415);
  const declared=request.headers.get('content-length');
  requireThat(declared===null||(/^\d+$/.test(declared)&&Number(declared)<=16384),413);
  const reader=request.body?.getReader();requireThat(reader);
  let chunks=[],size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();throw new Denied(413);}chunks.push(value);}}
  finally{reader.releaseLock();}
  const all=new Uint8Array(size);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length;}
  let value;try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));}catch{throw new Denied();}
  requireThat(value&&typeof value==='object'&&!Array.isArray(value));return value;
}

async function limit(request,env,scope){
  try{const key='psk-passkey:'+scope+':'+await digest(request.headers.get('cf-connecting-ip')||'unknown');
    const result=await env.PREVIEW_LOGIN_LIMITER?.limit({key});requireThat(result?.success===true,result?.success===false?429:503);
  }catch(error){if(error instanceof Denied)throw error;throw new Denied(503);}
}

async function context(request,env,now=Date.now()){
  const raw=readCookie(request);if(!raw)return null;
  const hash=await digest(raw);
  return env.DB.prepare(`SELECT s.token_hash,s.account_id,s.expires_at,a.email,a.display_name,a.password_hash,a.recovery_code_hash,
    p.mode,p.epoch,p.user_handle,p.recovery_hash,p.recovery_issued_at,k.level,k.authenticated_at,k.credential_id
    FROM account_sessions s JOIN accounts a ON a.id=s.account_id LEFT JOIN passkey_accounts p ON p.account_id=a.id
    LEFT JOIN passkey_sessions k ON k.token_hash=s.token_hash
    WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND a.disabled_at IS NULL
    AND (k.token_hash IS NULL OR (k.account_id=s.account_id AND k.epoch=p.epoch))
    AND (p.mode IS NULL OR p.mode='legacy' OR k.token_hash IS NOT NULL)`).bind(hash,now).first();
}
function requireRecent(ctx){requireThat(ctx?.level==='passkey'&&ctx.authenticated_at>Date.now()-recent,403);}

async function state(env,id){
  await env.DB.prepare('INSERT INTO passkey_accounts(account_id,user_handle,created_at) SELECT ?,?,? FROM accounts WHERE id=? AND disabled_at IS NULL ON CONFLICT(account_id) DO NOTHING').bind(id,token(),Date.now(),id).run();
  return env.DB.prepare('SELECT * FROM passkey_accounts WHERE account_id=?').bind(id).first();
}

async function issue(request,env,purpose,options,{ctx=null,payload=null,accountId=null,epoch=null}={}){
  const {origin,rpID}=relyingParty(request,env), previousBrowser=readCookie(request,browserCookie);
  const browser=/^[\w-]{43}$/.test(previousBrowser||'')?previousBrowser:token(),id=token(),now=Date.now();
  // Indexed bounded cleanup, plus a hard pending budget for this browser/IP.
  await env.DB.prepare('DELETE FROM passkey_challenges WHERE id IN (SELECT id FROM passkey_challenges WHERE expires_at<=? LIMIT 100)').bind(now).run();
  const browserHash=await digest(browser);
  await env.DB.prepare(`INSERT INTO passkey_challenges(id,challenge,purpose,account_id,session_hash,browser_hash,origin,rp_id,epoch,payload,expires_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(id,options.challenge,purpose,accountId||ctx?.account_id||null,ctx?.token_hash||null,browserHash,origin,rpID,epoch??ctx?.epoch??null,payload?JSON.stringify(payload):null,now+ttl).run();
  return json({ceremony:id,options},200,{'set-cookie':cookie(browserCookie,browser,ttl/1000)});
}

async function consume(request,env,input,purpose){
  const {origin,rpID}=relyingParty(request,env),browser=readCookie(request,browserCookie);
  requireThat(typeof input.ceremony==='string'&&/^[\w-]{43}$/.test(input.ceremony)&&typeof browser==='string'&&/^[\w-]{43}$/.test(browser));
  const session=readCookie(request);
  // Consume BEFORE verification. Wrong responses cannot be retried or raced.
  const row=await env.DB.prepare(`DELETE FROM passkey_challenges WHERE id=? AND purpose=? AND origin=? AND rp_id=? AND browser_hash=? AND expires_at>?
    AND (session_hash IS NULL OR session_hash=?) RETURNING *`).bind(input.ceremony,purpose,origin,rpID,await digest(browser),Date.now(),session?await digest(session):'').first();
  requireThat(row);return row;
}

async function newSession(request,env,{accountId,epoch,level='passkey',credentialId=null,oldHash=null,condition='1',args=[]}){
  const raw=token(),hash=await digest(raw),now=Date.now();
  // One D1 transaction rechecks authority after crypto, creates the session,
  // records its assurance, and rotates the previous token if still active.
  const statements=[env.DB.prepare(`INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at,user_agent)
    SELECT ?,a.id,?,?,?,? FROM accounts a JOIN passkey_accounts p ON p.account_id=a.id
    WHERE a.id=? AND a.disabled_at IS NULL AND p.epoch=? AND (${condition})`).bind(hash,now,now+(level==='passkey'?sessionTTL:ttl),now,(request.headers.get('user-agent')||'').slice(0,300),accountId,epoch,...args),
    env.DB.prepare(`INSERT INTO passkey_sessions(token_hash,account_id,epoch,level,authenticated_at,credential_id)
      SELECT token_hash,account_id,?,?,?,? FROM account_sessions WHERE token_hash=?`).bind(epoch,level,now,credentialId,hash)];
  if(oldHash)statements.push(env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE token_hash=? AND EXISTS(SELECT 1 FROM passkey_sessions WHERE token_hash=?)').bind(now,oldHash,hash));
  await env.DB.batch(statements);
  requireThat(await env.DB.prepare('SELECT token_hash FROM passkey_sessions WHERE token_hash=?').bind(hash).first(),409);
  return {raw,hash,now};
}

async function registerOptions(request,env,input){
  const ctx=await context(request,env);requireThat(ctx,401);
  if(!['enroll','recover'].includes(ctx.level))requireRecent(ctx);
  const st=await state(env,ctx.account_id);requireThat(st);
  const credentials=(await env.DB.prepare('SELECT id,transports FROM passkey_credentials WHERE account_id=?').bind(ctx.account_id).all()).results;
  requireThat(credentials.length<8,409);
  const {rpID}=relyingParty(request,env);
  const options=await generateRegistrationOptions({rpName:'PhysioSidekick private QA',rpID,userName:ctx.email,userDisplayName:ctx.display_name,userID:bytes(st.user_handle),
    attestationType:'none',supportedAlgorithmIDs:[-7],authenticatorSelection:{residentKey:'required',userVerification:'required'},
    excludeCredentials:credentials.map(c=>({id:c.id,transports:JSON.parse(c.transports)})),timeout:ttl});
  return issue(request,env,'register',options,{ctx:{...ctx,epoch:st.epoch}});
}

async function registerFinish(request,env,input){
  const ticket=await consume(request,env,input,'register'),ctx=await context(request,env);
  requireThat(ctx&&ctx.account_id===ticket.account_id&&ctx.token_hash===ticket.session_hash&&ctx.epoch===ticket.epoch,403);
  if(!['enroll','recover'].includes(ctx.level))requireRecent(ctx);
  sameSiteClient(input.response);
  const result=await verifyRegistration({response:input.response,expectedChallenge:ticket.challenge,expectedOrigin:ticket.origin,expectedRPID:ticket.rp_id,requireUserVerification:true,supportedAlgorithmIDs:[-7]});
  requireThat(result.verified&&result.registrationInfo?.userVerified);
  const {credential,credentialDeviceType,credentialBackedUp}=result.registrationInfo;
  requireThat(credential.id===input.response.id&&input.response.rawId===input.response.id);
  // Unique credential ID is global; no upsert can transfer ownership. Only
  // supported transports are retained, never client-supplied labels/HTML.
  const transports=(credential.transports||[]).filter(t=>['internal','hybrid','usb','nfc','ble','cable','smart-card'].includes(t));
  const inserted=await env.DB.prepare(`INSERT INTO passkey_credentials(id,account_id,public_key,counter,device_type,backed_up,transports,created_at)
    SELECT ?,?,?,?, ?,?,?,? FROM accounts a JOIN passkey_accounts p ON p.account_id=a.id JOIN account_sessions s ON s.account_id=a.id
    WHERE a.id=? AND a.disabled_at IS NULL AND p.epoch=? AND s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>?
    RETURNING id`).bind(credential.id,ctx.account_id,b64(credential.publicKey),credential.counter,credentialDeviceType,credentialBackedUp?1:0,JSON.stringify(transports),Date.now(),ctx.account_id,ticket.epoch,ctx.token_hash,Date.now()).first();
  requireThat(inserted,409);return json({registered:true,signInRequired:true},201);
}

async function authOptions(request,env,input){
  requireThat(input.purpose===undefined||['login','reauth'].includes(input.purpose));
  const purpose=input.purpose||'login',ctx=purpose==='reauth'?await context(request,env):null;
  if(purpose==='reauth')requireThat(ctx&&ctx.level==='passkey',401);
  const {rpID}=relyingParty(request,env);
  const credentials=ctx?(await env.DB.prepare('SELECT id FROM passkey_credentials WHERE account_id=?').bind(ctx.account_id).all()).results:[];
  const options=await generateAuthenticationOptions({rpID,userVerification:'required',timeout:ttl,...(ctx?{allowCredentials:credentials.map(c=>({id:c.id}))}:{})});
  return issue(request,env,purpose,options,{ctx});
}

async function authFinish(request,env,input){
  const purpose=input.purpose||'login';requireThat(['login','reauth'].includes(purpose));
  const ticket=await consume(request,env,input,purpose);
  requireThat(input.response?.id===input.response?.rawId&&/^[\w-]{1,2048}$/.test(input.response?.id||''));
  const credential=await env.DB.prepare(`SELECT c.*,p.epoch,p.user_handle FROM passkey_credentials c
    JOIN passkey_accounts p ON p.account_id=c.account_id JOIN accounts a ON a.id=c.account_id WHERE c.id=? AND a.disabled_at IS NULL`).bind(input.response.id).first();
  requireThat(credential,401);
  if(purpose==='reauth')requireThat(ticket.account_id===credential.account_id&&ticket.epoch===credential.epoch,403);
  // Discoverable login requires the opaque handle. A session-identified
  // reauthentication may omit it (WebAuthn 7.2 step 6); if present it must match.
  // Ticket/account/credential ownership remains mandatory in both cases.
  const handle=input.response.response?.userHandle;
  requireThat(handle===credential.user_handle||(purpose==='reauth'&&(handle===null||handle===undefined)),401);
  sameSiteClient(input.response);
  const result=await verifyAuthentication({response:input.response,expectedChallenge:ticket.challenge,expectedOrigin:ticket.origin,expectedRPID:ticket.rp_id,requireUserVerification:true,
    credential:{id:credential.id,publicKey:bytes(credential.public_key),counter:credential.counter,transports:JSON.parse(credential.transports)}});
  requireThat(result.verified&&result.authenticationInfo?.userVerified,401);
  requireThat(result.authenticationInfo.credentialDeviceType===credential.device_type,401);
  const current=purpose==='reauth'?await context(request,env):null;
  if(purpose==='reauth')requireThat(current?.token_hash===ticket.session_hash&&current.level==='passkey',403);
  const raw=token(),hash=await digest(raw),now=Date.now();
  const condition=purpose==='reauth'?'AND EXISTS(SELECT 1 FROM account_sessions WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?)':'';
  // Compare-and-swap with session insertion inside one transaction. Positive
  // counters cannot race backwards; zero/zero synced passkeys remain usable.
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at,user_agent)
      SELECT ?,c.account_id,?,?,?,? FROM passkey_credentials c JOIN passkey_accounts p ON p.account_id=c.account_id JOIN accounts a ON a.id=c.account_id
      WHERE c.id=? AND c.counter=? AND p.epoch=? AND a.disabled_at IS NULL ${condition}`)
      .bind(hash,now,now+sessionTTL,now,(request.headers.get('user-agent')||'').slice(0,300),credential.id,credential.counter,credential.epoch,...(purpose==='reauth'?[ticket.session_hash,now]:[])),
    env.DB.prepare('INSERT INTO passkey_sessions(token_hash,account_id,epoch,level,authenticated_at,credential_id) SELECT token_hash,account_id,?,\'passkey\',?,? FROM account_sessions WHERE token_hash=?').bind(credential.epoch,now,credential.id,hash),
    env.DB.prepare('UPDATE passkey_credentials SET counter=?,backed_up=?,last_used_at=? WHERE id=? AND EXISTS(SELECT 1 FROM passkey_sessions WHERE token_hash=?)').bind(result.authenticationInfo.newCounter,result.authenticationInfo.credentialBackedUp?1:0,now,credential.id,hash),
    env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE token_hash=? AND EXISTS(SELECT 1 FROM passkey_sessions WHERE token_hash=?)').bind(now,readCookie(request)?await digest(readCookie(request)):'',hash)
    ,env.DB.prepare('UPDATE passkey_accounts SET recovery_resume_hash=NULL,recovery_resume_until=NULL WHERE account_id=? AND EXISTS(SELECT 1 FROM passkey_sessions WHERE token_hash=?)').bind(credential.account_id,hash)
  ]);
  requireThat(await env.DB.prepare('SELECT token_hash FROM passkey_sessions WHERE token_hash=?').bind(hash).first(),409);
  return json({signedIn:true},200,{'set-cookie':cookie('__Host-psk_account',raw,sessionTTL/1000)});
}

async function bootstrap(request,env,input){
  const ctx=await context(request,env);requireThat(ctx&&(!ctx.mode||ctx.mode==='legacy')&&!ctx.level,403);
  // Existing session + separately saved 256-bit emergency recovery secret.
  // Legacy password verification exceeded Free CPU even without rehashing.
  // Preserve that credential/code in storage until a real passkey is verified;
  // this proof grants five-minute enrollment authority, never workspace access.
  requireThat(/^[\w-]{43}$/.test(input.emergencyCode||''),403);
  const recoveryHash=await digest(input.emergencyCode);
  requireThat(ctx.recovery_code_hash===recoveryHash,403);
  const st=await state(env,ctx.account_id);
  const s=await newSession(request,env,{accountId:ctx.account_id,epoch:st.epoch,level:'enroll',oldHash:ctx.token_hash,
    condition:"p.mode='legacy' AND a.password_hash=? AND a.recovery_code_hash=? AND EXISTS(SELECT 1 FROM account_sessions WHERE token_hash=? AND revoked_at IS NULL AND expires_at>?)",args:[ctx.password_hash,recoveryHash,ctx.token_hash,Date.now()]});
  return json({enrollmentOnly:true},200,{'set-cookie':cookie('__Host-psk_account',s.raw,ttl/1000)});
}

async function assistedEnrollment(request,env,input){
  requireThat(assistedEnrollmentCandidate(env),404);
  const email=normalizeEmail(input.email);
  requireThat(email&&validMigrationCode(input.firstCode)&&validMigrationCode(input.secondCode)&&input.firstCode!==input.secondCode,403);
  const proof=await migrationProof(input.firstCode,input.secondCode);
  const {origin}=relyingParty(request,env);
  const raw=token(),hash=await digest(raw),now=Date.now(),agent=(request.headers.get('user-agent')||'').slice(0,300);
  // One atomic batch. Only an existing active legacy account with no verified
  // credential may redeem. Old unverified sign-up attempts can be replaced.
  // A verified sign-in or passkey-only state cannot be reset by this path.
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO passkey_accounts(account_id,user_handle,created_at)
      SELECT a.id,?,? FROM accounts a JOIN passkey_migration_grants g ON g.account_id=a.id
      WHERE a.email=? AND a.disabled_at IS NULL AND g.proof_hash=? AND g.realm=? AND g.created_at<=? AND g.expires_at>?
      ON CONFLICT(account_id) DO NOTHING`).bind(token(),now,email,proof,origin,now,now),
    env.DB.prepare(`INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at,user_agent)
      SELECT ?,a.id,?,?,?,? FROM accounts a JOIN passkey_migration_grants g ON g.account_id=a.id
      JOIN passkey_accounts p ON p.account_id=a.id WHERE a.email=? AND a.disabled_at IS NULL AND p.mode='legacy'
      AND g.proof_hash=? AND g.realm=? AND g.created_at<=? AND g.expires_at>?
      AND NOT EXISTS(SELECT 1 FROM passkey_credentials c WHERE c.account_id=a.id AND c.last_used_at IS NOT NULL)`)
      .bind(hash,now,now+ttl,now,agent,email,proof,origin,now,now),
    env.DB.prepare(`INSERT INTO passkey_sessions(token_hash,account_id,epoch,level,authenticated_at)
      SELECT s.token_hash,s.account_id,p.epoch,'enroll',? FROM account_sessions s
      JOIN passkey_accounts p ON p.account_id=s.account_id WHERE s.token_hash=?`).bind(now,hash),
    env.DB.prepare(`DELETE FROM passkey_credentials WHERE last_used_at IS NULL AND
      account_id=(SELECT account_id FROM passkey_sessions WHERE token_hash=?)`).bind(hash),
    env.DB.prepare(`DELETE FROM passkey_challenges WHERE purpose='register' AND
      account_id=(SELECT account_id FROM passkey_sessions WHERE token_hash=?)`).bind(hash),
    env.DB.prepare(`UPDATE account_sessions SET revoked_at=? WHERE token_hash!=? AND revoked_at IS NULL
      AND token_hash IN(SELECT k.token_hash FROM passkey_sessions k WHERE k.level='enroll'
        AND k.account_id=(SELECT account_id FROM passkey_sessions WHERE token_hash=?))`).bind(now,hash,hash),
    env.DB.prepare(`DELETE FROM passkey_migration_grants WHERE proof_hash=? AND
      account_id=(SELECT account_id FROM passkey_sessions WHERE token_hash=?)`).bind(proof,hash)
  ]);
  requireThat(await env.DB.prepare("SELECT token_hash FROM passkey_sessions WHERE token_hash=? AND level='enroll'").bind(hash).first(),403);
  return json({enrollmentOnly:true},200,{'set-cookie':cookie('__Host-psk_account',raw,ttl/1000)});
}

async function manage(request,env,input,action){
  const ctx=await context(request,env);requireRecent(ctx);const now=Date.now();
  if(action==='close'){
    requireThat(input.confirm==='DELETE');
    requireThat(await closePasskeyAccount(env,ctx,now),409);
    const response=json({deleted:true});
    response.headers.append('set-cookie',cookie('__Host-psk_account','',0));
    response.headers.append('set-cookie',cookie(browserCookie,'',0));
    return response;
  }
  const authority=`account_id=? AND epoch=? AND EXISTS(SELECT 1 FROM account_sessions s JOIN passkey_sessions k ON k.token_hash=s.token_hash WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND k.level='passkey' AND k.authenticated_at>?)`;
  const args=[ctx.account_id,ctx.epoch,ctx.token_hash,now,now-recent];
  if(action==='recovery-code'){
    const code=token();const changed=await env.DB.prepare(`UPDATE passkey_accounts SET recovery_hash=?,recovery_issued_at=? WHERE ${authority} RETURNING account_id`).bind(await digest(code),now,...args).first();
    requireThat(changed,409);return json({recoveryCode:code,shownOnce:true});
  }
  if(action==='activate'){
    requireThat(input.recoveryAcknowledged===true);
    const changed=await env.DB.prepare(`UPDATE passkey_accounts SET mode='passkey',epoch=epoch+1 WHERE ${authority}
      AND mode='legacy' AND recovery_hash IS NOT NULL AND recovery_issued_at>?
      AND EXISTS(SELECT 1 FROM passkey_credentials WHERE id=? AND account_id=? AND last_used_at IS NOT NULL) RETURNING epoch`).bind(...args,now-recent,ctx.credential_id,ctx.account_id).first();
    requireThat(changed,409);
    // Epoch invalidates all sessions immediately, even if cleanup is interrupted.
    await env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL').bind(now,ctx.account_id).run();
    return json({passkeyOnly:true,signInRequired:true},200,{'set-cookie':cookie('__Host-psk_account','',0)});
  }
  if(action==='remove'){
    requireThat(typeof input.credentialId==='string');
    // Last credential can never be removed. Removal invalidates every session
    // and challenge in one transaction, with an operation-specific epoch CAS.
    const operation=token();
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM passkey_credentials WHERE id=? AND account_id=? AND (SELECT COUNT(*) FROM passkey_credentials WHERE account_id=?)>1
        AND EXISTS(SELECT 1 FROM passkey_accounts WHERE ${authority})`).bind(input.credentialId,ctx.account_id,ctx.account_id,...args),
      env.DB.prepare('UPDATE passkey_accounts SET epoch=epoch+1 WHERE account_id=? AND changes()=1').bind(ctx.account_id),
      env.DB.prepare('INSERT INTO passkey_challenges(id,challenge,purpose,account_id,browser_hash,origin,rp_id,expires_at) SELECT ?,?,\'login\',?,\'removed\',\'removed\',\'removed\',0 WHERE changes()=1').bind(operation,token(),ctx.account_id)
    ]);
    const removed=await env.DB.prepare('DELETE FROM passkey_challenges WHERE id=? RETURNING id').bind(operation).first();requireThat(removed,409);
    await env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL').bind(now,ctx.account_id).run();
    return json({removed:true,signInRequired:true},200,{'set-cookie':cookie('__Host-psk_account','',0)});
  }
  throw new Denied(404);
}

async function recover(request,env,input){
  const email=normalizeEmail(input.email);requireThat(email&&/^[\w-]{43}$/.test(input.code||'')&&/^[\w-]{36,64}$/.test(input.requestId||''));
  // Offline 256-bit secret, never an email code. Consume, remove old keys,
  // revoke sessions and create restricted enrollment authority atomically.
  // Idempotent response-loss recovery: the browser retains only a random
  // operation ID. The same offline secret + operation can retrieve the SAME
  // restricted session without revoking/re-enrolling twice. Proof can resume
  // its five-minute enrollment session for up to 24 hours, so a lost response
  // or timed-out device prompt does not consume the only recovery path.
  // A different operation, revoked grant or completed login cannot resume it.
  requireThat(typeof env.PREVIEW_SESSION_SECRET==='string'&&env.PREVIEW_SESSION_SECRET.length>=32,503);
  const hmac=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.PREVIEW_SESSION_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const raw=b64(await crypto.subtle.sign('HMAC',hmac,new TextEncoder().encode('psk-recovery-session:v1:'+input.code+':'+input.requestId)));
  const operation=token(),hash=await digest(raw),resumeHash=await digest('psk-recovery-resume:v1:'+input.code+':'+input.requestId),now=Date.now();
  await env.DB.batch([
   env.DB.prepare(`UPDATE passkey_accounts SET recovery_hash=NULL,recovery_issued_at=NULL,epoch=epoch+1,recovery_operation=?,recovery_resume_hash=?,recovery_resume_until=?
    WHERE recovery_hash=? AND mode='passkey' AND account_id IN(SELECT id FROM accounts WHERE email=? AND disabled_at IS NULL)
    `).bind(operation,resumeHash,now+86400000,await digest(input.code),email),
   env.DB.prepare('DELETE FROM passkey_credentials WHERE account_id IN(SELECT account_id FROM passkey_accounts WHERE recovery_operation=?)').bind(operation),
   env.DB.prepare('DELETE FROM passkey_challenges WHERE account_id IN(SELECT account_id FROM passkey_accounts WHERE recovery_operation=?)').bind(operation),
   env.DB.prepare('UPDATE account_sessions SET revoked_at=? WHERE account_id IN(SELECT account_id FROM passkey_accounts WHERE recovery_operation=?) AND revoked_at IS NULL').bind(now,operation),
   env.DB.prepare(`INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at,user_agent)
     SELECT ?,account_id,?,?,?,? FROM passkey_accounts WHERE recovery_operation=?`).bind(hash,now,now+ttl,now,(request.headers.get('user-agent')||'').slice(0,300),operation),
   env.DB.prepare(`INSERT INTO passkey_sessions(token_hash,account_id,epoch,level,authenticated_at)
     SELECT ?,account_id,epoch,'recover',? FROM passkey_accounts WHERE recovery_operation=?`).bind(hash,now,operation),
   env.DB.prepare('UPDATE passkey_accounts SET recovery_operation=NULL WHERE recovery_operation=?').bind(operation),
   env.DB.prepare(`UPDATE account_sessions SET expires_at=? WHERE token_hash=? AND revoked_at IS NULL
     AND EXISTS(SELECT 1 FROM passkey_sessions k JOIN passkey_accounts p ON p.account_id=k.account_id JOIN accounts a ON a.id=p.account_id
       WHERE k.token_hash=? AND k.level='recover' AND k.epoch=p.epoch AND p.recovery_resume_hash=? AND p.recovery_resume_until>? AND a.email=? AND a.disabled_at IS NULL)`).bind(now+ttl,hash,hash,resumeHash,now,email)
  ]);
  requireThat(await env.DB.prepare(`SELECT s.token_hash FROM account_sessions s JOIN passkey_sessions k ON k.token_hash=s.token_hash JOIN passkey_accounts p ON p.account_id=s.account_id
    JOIN accounts a ON a.id=p.account_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND k.level='recover' AND k.epoch=p.epoch
    AND p.recovery_resume_hash=? AND p.recovery_resume_until>? AND a.email=? AND a.disabled_at IS NULL`).bind(hash,now,resumeHash,now,email).first(),403);
  return json({enrollmentOnly:true,recoveryConsumed:true},200,{'set-cookie':cookie('__Host-psk_account',raw,ttl/1000)});
}

async function inviteOptions(request,env,input){
  const email=normalizeEmail(input.email),name=cleanDisplayName(input.name);
  requireThat(email&&name&&typeof input.code==='string'&&input.code.length>=16&&input.code.length<=128);
  const codeHash=await digest(input.code),now=Date.now();
  const invite=await env.DB.prepare('SELECT id,email FROM account_invites WHERE code_hash=? AND used_at IS NULL AND expires_at>?').bind(codeHash,now).first();
  requireThat(invite&&(!invite.email||invite.email===email),403);
  const {rpID}=relyingParty(request,env),handle=token();
  const options=await generateRegistrationOptions({rpName:'PhysioSidekick private QA',rpID,userName:email,userDisplayName:name,userID:bytes(handle),attestationType:'none',supportedAlgorithmIDs:[-7],authenticatorSelection:{residentKey:'required',userVerification:'required'},timeout:ttl});
  return issue(request,env,'invite',options,{payload:{inviteId:invite.id,codeHash,email,name,handle,id:'acct_'+crypto.randomUUID()}});
}

async function inviteFinish(request,env,input){
  const ticket=await consume(request,env,input,'invite'),data=JSON.parse(ticket.payload);sameSiteClient(input.response);
  const result=await verifyRegistration({response:input.response,expectedChallenge:ticket.challenge,expectedOrigin:ticket.origin,expectedRPID:ticket.rp_id,requireUserVerification:true,supportedAlgorithmIDs:[-7]});
  requireThat(result.verified&&result.registrationInfo?.userVerified);
  const {credential,credentialDeviceType,credentialBackedUp}=result.registrationInfo;
  requireThat(credential.id===input.response.id&&input.response.rawId===input.response.id);
  const now=Date.now();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at)
      SELECT ?,?,?,'member',?,?,0,?,? FROM account_invites WHERE id=? AND code_hash=? AND used_at IS NULL AND expires_at>? AND (email IS NULL OR email=?)
      ON CONFLICT(email) DO NOTHING`).bind(data.id,data.email,data.name,'passkey-only:'+token(),token(),now,now,data.inviteId,data.codeHash,now,data.email),
    env.DB.prepare("INSERT INTO passkey_accounts(account_id,user_handle,mode,created_at) SELECT id,?,'passkey',? FROM accounts WHERE id=?").bind(data.handle,now,data.id),
    env.DB.prepare(`INSERT INTO passkey_credentials(id,account_id,public_key,counter,device_type,backed_up,transports,created_at)
      SELECT ?,id,?,?,?,?,?,? FROM accounts WHERE id=?`).bind(credential.id,b64(credential.publicKey),credential.counter,credentialDeviceType,credentialBackedUp?1:0,'[]',now,data.id),
    env.DB.prepare('UPDATE account_invites SET used_at=?,used_by=? WHERE id=? AND EXISTS(SELECT 1 FROM passkey_credentials WHERE account_id=?)').bind(now,data.id,data.inviteId,data.id)
  ]);
  requireThat(await env.DB.prepare('SELECT id FROM passkey_credentials WHERE account_id=?').bind(data.id).first(),409);
  return json({registered:true,signInRequired:true},201);
}

// Returns null only for a route intentionally delegated to the existing app.
export async function passkeyRouter(request,env){
  const path=new URL(request.url).pathname;
  if(invalidPasskeyConfig(env))return json({error:'Authentication configuration unavailable.'},503);
  if(!passkeyCandidate(env))return path.startsWith(prefix)?json({error:'Not found'},404):null;
  try{
    relyingParty(request,env);
    if(path==='/__preview/passkeys'&&request.method==='GET')return passkeyPage({assisted:assistedEnrollmentCandidate(env),owner:typeof OWNER_ACCOUNT_UI!=='undefined'&&OWNER_ACCOUNT_UI});
    if(path==='/__preview/passkeys.js'&&request.method==='GET'){
      const client=typeof PHYSIOSIDEKICK_PASSKEY_CLIENT==='undefined'?'':PHYSIOSIDEKICK_PASSKEY_CLIENT;
      requireThat(client,503);return new Response(client,{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store, private'}});
    }
    if(!path.startsWith(prefix)){
      // Entire legacy mutation surface is blocked in this candidate, including
      // native forms and email recovery; no hidden weak password fallback.
      if((path.startsWith('/api/account/')&&['login','register','password','delete'].includes(path.split('/').at(-1)))||
        (path.startsWith('/__preview/account/')&&!path.endsWith('/logout')))return json({error:'Use the isolated passkey sign-in flow.'},409);
      if(path.startsWith('/api/account/')&&request.method==='POST'&&!path.endsWith('/logout'))requireRecent(await context(request,env));
      return null;
    }
    if(path===prefix&&request.method==='GET'){
      const ctx=await context(request,env);requireThat(ctx,401);
      const rows=(await env.DB.prepare('SELECT id,device_type,backed_up,created_at,last_used_at FROM passkey_credentials WHERE account_id=?').bind(ctx.account_id).all()).results;
      return json({mode:ctx.mode||'legacy',level:ctx.level||'legacy',recoveryReady:!!ctx.recovery_hash,credentials:rows});
    }
    requireThat(request.method==='POST',405);requireThat(sameOrigin(request),403);
    await limit(request,env,path.slice(prefix.length));const input=await body(request);
    const action=path.slice(prefix.length+1);
    if(action==='bootstrap')return await bootstrap(request,env,input);
    if(action==='assist')return await assistedEnrollment(request,env,input);
    if(action==='register/options')return await registerOptions(request,env,input);
    if(action==='register/finish')return await registerFinish(request,env,input);
    if(action==='auth/options')return await authOptions(request,env,input);
    if(action==='auth/finish')return await authFinish(request,env,input);
    if(['recovery-code','activate','remove','close'].includes(action))return await manage(request,env,input,action);
    if(action==='recover')return await recover(request,env,input);
    if(action==='invite/options')return await inviteOptions(request,env,input);
    if(action==='invite/finish')return await inviteFinish(request,env,input);
    throw new Denied(404);
  }catch(error){
    // No library exception, SQL, email, credential or request body in logs.
    const status=error instanceof Denied?error.status:503;
    return json({error:status===503?'Passkey service temporarily unavailable.':'Passkey request could not be verified. Start a fresh attempt.'},status,[429,503].includes(status)?{'retry-after':'60'}:{});
  }
}
