// Detached D1-compatible candidate, not referenced by any application entry.
// SQL time is authoritative. Never use preview accounts or forwarded identity.
import {normalizeEmail} from './account-identifiers.js';
import {verifyScryptPassword,hashScryptPassword} from './password-kdf.js';
import {makePublicRecovery} from './public-recovery-proposal.js';

const clock="CAST(unixepoch('subsec')*1000 AS INTEGER)";
const verified=a=>`${a}.verified_email=${a}.email AND ${a}.verified_at<=${clock} AND EXISTS(
 SELECT 1 FROM public_email_verification_receipts v WHERE v.id=${a}.verification_reference AND v.account_id=${a}.id
 AND v.email=${a}.email AND v.verified_at=${a}.verified_at AND v.revoked_at IS NULL)`;
const eligible=`email=? AND ${verified('public_accounts')} AND role='member' AND active=1 AND password_allowed=1 AND passkey_required=0 AND password_hash IS NOT NULL`;
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const sha=async text=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
const random=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const hashValid=hash=>typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash);
const validNext=next=>next?.iterations===0&&/^scrypt-v1\$[A-Za-z0-9_-]{43}$/.test(next.hash||'')&&/^[A-Za-z0-9_-]{22}$/.test(next.salt||'');
const emailValid=email=>typeof email==='string'&&normalizeEmail(email)===email;
const first=(db,sql,args)=>db.prepare(sql).bind(...args).first();
const run=(db,sql,args=[])=>db.prepare(sql).bind(...args).run();
export function publicRecoveryRepository(db){
 if(!db?.prepare)throw new TypeError('Public identity database required');
 return {
  async issue({email,hash}){
   if(!emailValid(email)||!hashValid(hash))return null;
   return await first(db,`UPDATE public_accounts SET reset_hash=?,reset_expiry=${clock}+900000,last_request=${clock},
     reset_credential_revision=credential_revision,reset_passkey_epoch=passkey_epoch WHERE ${eligible}
     AND (reset_hash IS NULL OR reset_expiry<=${clock}) AND (last_request IS NULL OR last_request<=${clock}-300000) RETURNING id,email`,[hash,email])||null;
  },
  async cancel({accountId,hash}){
   if(typeof accountId!=='string'||!hashValid(hash))return;
   await run(db,'UPDATE public_accounts SET reset_hash=NULL,reset_expiry=NULL,reset_credential_revision=NULL,reset_passkey_epoch=NULL WHERE id=? AND reset_hash=?',[accountId,hash]);
  },
  async complete({email,hash,next}){
   if(!emailValid(email)||!hashValid(hash)||!validNext(next))return false;
   return !!(await first(db,`UPDATE public_accounts SET reset_hash=NULL,reset_expiry=NULL,reset_credential_revision=NULL,reset_passkey_epoch=NULL,
    password_hash=?,password_salt=?,password_iterations=0,credential_revision=credential_revision+1,passkey_epoch=passkey_epoch+1,changed_at=${clock}
    WHERE ${eligible} AND reset_hash=? AND reset_expiry>${clock} AND reset_credential_revision=credential_revision AND reset_passkey_epoch=passkey_epoch RETURNING id`,[next.hash,next.salt,email,hash]));
  },
  // Bounded retention operation for a separately approved scheduler. Never
  // runs at module load or as part of a public request.
  async purgeExpired(){
   await run(db,`UPDATE public_accounts SET reset_hash=NULL,reset_expiry=NULL,reset_credential_revision=NULL,reset_passkey_epoch=NULL WHERE reset_expiry<=${clock}`);
   await run(db,`DELETE FROM public_recovery_budgets WHERE window_started<=${clock}-86400000`);
   await run(db,`DELETE FROM public_account_sessions WHERE expires_at<=${clock}-2592000000 OR revoked_at<=${clock}-2592000000`);
  }
 };
}
// Session insertion must use the exact revision observed by verified auth.
// A reset, passkey change or account disable between auth and insertion loses.
export function publicSessionRepository(db){
 return {
  async passwordSnapshot(email){return emailValid(email)?await first(db,`SELECT id,password_hash,password_salt,password_iterations,credential_revision,passkey_epoch FROM public_accounts WHERE ${eligible}`,[email]):null;},
  async passwordLogin(email,password){
   const row=await this.passwordSnapshot(email);
   if(!row){await hashScryptPassword(typeof password==='string'&&password.length<=128&&password.length>0?password:'invalid-credential');return null;}
   if(!await verifyScryptPassword(password,row))return null;
   return this.createAfterVerifiedCredential(row,'password');
  },
  async createAfterVerifiedCredential(row,kind){
   // Trusted auth callers only, never accept these values from HTTP clients.
   if(!row?.id||!Number.isSafeInteger(row.credential_revision)||!Number.isSafeInteger(row.passkey_epoch)||!['password','passkey'].includes(kind))return null;
   const token=random(),tokenHash=await sha('psk-public-session.v1:'+token);
   const saved=await first(db,`INSERT INTO public_account_sessions(token_hash,account_id,kind,credential_revision,passkey_epoch,created_at,expires_at)
    SELECT ?,id,?,credential_revision,passkey_epoch,${clock},${clock}+604800000 FROM public_accounts
    WHERE id=? AND active=1 AND role='member' AND ${verified('public_accounts')}
    AND credential_revision=? AND passkey_epoch=? AND (?='passkey' OR (password_allowed=1 AND passkey_required=0 AND password_hash IS NOT NULL)) RETURNING account_id`,
     [tokenHash,kind,row.id,row.credential_revision,row.passkey_epoch,kind]);
   return saved?token:null;
  },
  async read(token){
   if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
   return await first(db,`SELECT a.id,s.kind FROM public_account_sessions s JOIN public_accounts a ON a.id=s.account_id
    WHERE s.token_hash=? AND s.expires_at>${clock} AND s.revoked_at IS NULL AND a.active=1 AND a.role='member' AND ${verified('a')}
    AND a.credential_revision=s.credential_revision AND a.passkey_epoch=s.passkey_epoch`,[await sha('psk-public-session.v1:'+token)])||null;
  }
 };
}
const policies=Object.freeze({global:[120,300000],network:[20,300000],request:[3,3600000],complete:[5,900000]});
function networkKey(address){
 if(typeof address!=='string'||address.length>64)return null;
 if(/^(?:\d{1,3}\.){3}\d{1,3}$/.test(address)){
  const bytes=address.split('.').map(Number);return bytes.every(x=>x>=0&&x<=255)?bytes.join('.'):null;
 }
 if(!/^[0-9a-f:]+$/i.test(address)||!address.includes(':'))return null;
 try{
  const canonical=new URL('https://['+address+']/').hostname.slice(1,-1);
  const halves=canonical.split('::'),left=halves[0].split(':').filter(Boolean),right=(halves[1]||'').split(':').filter(Boolean);
  const words=halves.length===2?[...left,...Array(8-left.length-right.length).fill('0'),...right]:left;
  // Aggregate IPv6 /64. IPv4-mapped addresses use the same IPv4 budget.
  if(words.length!==8)return null;
  if(words.slice(0,5).every(x=>parseInt(x,16)===0)&&parseInt(words[5],16)===65535){
   const [a,b]=words.slice(6).map(x=>parseInt(x,16));return [a>>8,a&255,b>>8,b&255].join('.');
  }
  return words.slice(0,4).map(x=>parseInt(x,16).toString(16)).join(':')+'::/64';
 }catch{return null;}
}
export function publicRecoveryLimiter({db,identitySecret,trustedIngress}){
 if(!(identitySecret instanceof Uint8Array)||identitySecret.length<32||typeof trustedIngress!=='function')throw new TypeError('Trusted ingress and a separately provisioned HMAC secret required');
 const key=crypto.subtle.importKey('raw',identitySecret,{name:'HMAC',hash:'SHA-256'},false,['sign']);
 async function consume(scope,subject){
  const [limit,duration]=policies[scope],k=hex(new Uint8Array(await crypto.subtle.sign('HMAC',await key,new TextEncoder().encode('psk-recovery.v1:'+scope+':'+subject))));
  const row=await first(db,`INSERT INTO public_recovery_budgets(budget_key,window_started,attempts) VALUES (?,${clock},1)
   ON CONFLICT(budget_key) DO UPDATE SET attempts=CASE WHEN window_started<=excluded.window_started-? THEN 1 ELSE attempts+1 END,
   window_started=CASE WHEN window_started<=excluded.window_started-? THEN excluded.window_started ELSE window_started END
   WHERE window_started<=excluded.window_started-? OR attempts<? RETURNING attempts`,[k,duration,duration,duration,limit]);
  return !!row;
 }
 return {async allow({request,kind,budget,email}){
  // Adapter is a trusted server-side signal, not a value from a forwarded
  // header. Deployment must independently prove edge ingress provenance.
  const address=networkKey(await trustedIngress(request));if(!address)return false;
  if(budget==='request')return await consume('global','all')&&await consume('network',address);
  if(budget==='identity'&&emailValid(email)&&['request','complete'].includes(kind))return consume(kind,email);
  return false;
 }};
}
export function publicRecoveryDelivery({transport,approvedSender}){
 if(typeof transport?.send!=='function'||!emailValid(approvedSender))throw new TypeError('Approved recovery sender and transport required');
 return {async send(message){
  if(!emailValid(message.recipient)||message.subject!=='PhysioSidekick password reset'||typeof message.text!=='string')return 'not-delivered';
  try{
   const result=await transport.send({from:approvedSender,to:message.recipient,subject:message.subject,text:message.text});
   return ['accepted','not-delivered'].includes(result)?result:'unknown';
  }catch{return 'unknown';}
 }};
}
export function makePublicRecoveryCandidate({enabled=false,origin,db,identitySecret,trustedIngress,transport,approvedSender}={}){
 // An incomplete or disabled candidate never creates a repository or sender.
 if(enabled!==true)return makePublicRecovery({origin,enabled:false});
 return makePublicRecovery({origin,enabled:true,sessionCookie:'__Host-psk_public_account',repository:publicRecoveryRepository(db),
  limiter:publicRecoveryLimiter({db,identitySecret,trustedIngress}),delivery:publicRecoveryDelivery({transport,approvedSender})});
}
