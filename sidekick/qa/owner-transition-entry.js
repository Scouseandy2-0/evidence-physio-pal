// Separate owner-only transition candidate. Legacy auth remains the accepted
// immutable guard until explicit, personally verified passkey activation.
import guard from './deploy/preview-guard-candidate.mjs';
import {passkeyRouter} from '../worker/passkeys.js';
import {verifySession,readCookie as previewCookie} from '../preview/auth.js';
import {readCookie} from '../worker/accounts.js';
import {withSecurityHeaders} from '../worker/security.js';
const origin=OWNER_TRANSITION_ORIGIN,ownerId=OWNER_TRANSITION_OWNER;
const hash=async value=>btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const json=(data,status=200)=>withSecurityHeaders(Response.json(data,{status,headers:{'cache-control':'no-store, private','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer'}}));
function appEnv(env){const next=Object.create(env);Object.defineProperties(next,{PASSKEY_INTEGRATION:{value:'owner-pilot-v1'},PASSKEY_ORIGIN:{value:origin},PASSKEY_RP_ID:{value:new URL(origin).hostname},PASSKEY_ASSISTED_ENROLLMENT:{value:''}});return next;}
const branding=new Set(['/manifest.webmanifest','/icon.svg','/icon-180.png','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/apple-touch-icon-precomposed.png','/favicon.ico']);
const allowed=new Set(['bootstrap','register/options','register/finish','auth/options','auth/finish','recovery-code','activate','recover','remove']);
export default {async fetch(request,env,ctx){
 try{
  const path=new URL(request.url).pathname;
  if(new URL(request.url).origin!==origin||env.ACCOUNT_MODE!=='multi'||env.PLUS_BILLING_ENABLED!=='false'||env.PLUS_MERCHANT_READY!=='false'||env.PREVIEW_OWNER_ID!==ownerId)return json({error:'Transition configuration unavailable.'},503);
  if(branding.has(path))return guard.fetch(request,env,ctx);
  if(!await verifySession(env.PREVIEW_SESSION_SECRET,previewCookie(request)))return guard.fetch(request,env,ctx);
  const owner=await env.DB.prepare(`SELECT a.id,a.email,a.disabled_at,p.mode,p.epoch FROM accounts a LEFT JOIN passkey_accounts p ON p.account_id=a.id WHERE a.id=? AND a.role='owner'`).bind(ownerId).first();
  if(!owner||owner.disabled_at)return json({error:'Owner transition unavailable.'},503);
  const raw=readCookie(request),session=raw?await env.DB.prepare(`SELECT s.account_id,s.revoked_at,s.expires_at,k.level,k.epoch FROM account_sessions s LEFT JOIN passkey_sessions k ON k.token_hash=s.token_hash WHERE s.token_hash=?`).bind(await hash(raw)).first():null;
  const ownSession=session?.account_id===ownerId&&session.revoked_at===null&&session.expires_at>Date.now();
  const enrolled=ownSession&&['enroll','recover'].includes(session.level)&&session.epoch===owner.epoch;
  const verified=ownSession&&session.level==='passkey'&&session.epoch===owner.epoch;
  const action=path.startsWith('/api/account/passkeys/')?path.slice('/api/account/passkeys/'.length):'';
  const passkeyPage=path==='/__preview/passkeys'||path==='/__preview/passkeys.js';
  if(passkeyPage||path==='/api/account/passkeys'||action){
   if(action&&!allowed.has(action))return json({error:'Not available in the owner transition.'},404);
   if(!['auth/options','auth/finish','recover'].includes(action)&&!passkeyPage&&!ownSession)return json({error:'Sign in to the owner account first.'},401);
   if(action){
    // Body cloning preserves the app's own bounded JSON/type/origin checks.
    // Reject an over-size declared body before reading a bounded stream.
    const reader=request.clone().body?.getReader();if(!reader)return json({error:'Invalid request'},400);
    let parts=[],size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();return json({error:'Request too large'},413);}parts.push(value);}}finally{reader.releaseLock();}
    const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}let input;try{input=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(bytes));}catch{return json({error:'Invalid request'},400);}
    if(action==='recover'&&input?.email?.trim().toLowerCase()!==owner.email.toLowerCase())return json({error:'Recovery could not be verified.'},403);
    if(action==='auth/finish'&&(!input?.response?.id||!await env.DB.prepare('SELECT id FROM passkey_credentials WHERE id=? AND account_id=?').bind(input.response.id,ownerId).first()))return json({error:'Choose the owner passkey.'},401);
    if(['bootstrap','activate'].includes(action)){
     const inventory=await env.DB.prepare(OWNER_TRANSITION_INVENTORY_SQL).first();if(inventory.n!==1)return json({error:'Account continuity review required.'},409);
    }
   }
   let response=await passkeyRouter(request,appEnv(env));if(!response)return json({error:'Not found'},404);
   if(path==='/__preview/passkeys')response=new Response((await response.text()).replaceAll('Private QA only. Use fictional accounts. Passkeys added here will work only on this QA address.','Private owner transition. Passkeys added here work only at this address. Normal sign-in and recovery remain available until you explicitly enable passkey-only access.').replaceAll('private QA','private owner preview').replaceAll('this QA address','this address'),{status:response.status,headers:response.headers});
   const secure=withSecurityHeaders(response);secure.headers.set('referrer-policy','no-referrer');return secure;
  }
  // Freeze invitation/account creation during this narrowly scoped transition.
  if(path==='/api/account/register'||path==='/api/account/invites'||path.startsWith('/api/account/admin/')||path==='/__preview/account/register')return json({error:'Invitations and administration are paused during owner transition.'},409);
  const logout=path==='/__preview/logout'||path==='/__preview/account/logout'||path==='/api/account/logout';
  if(owner.mode==='passkey'&&!logout){
   if(path.startsWith('/__preview/account/'))return withSecurityHeaders(new Response(null,{status:303,headers:{location:'/__preview/passkeys','cache-control':'no-store'}}));
   if(path.startsWith('/api/account/')&&!(path==='/api/account/export'&&request.method==='GET'&&verified))return json({error:'Use passkey account controls.'},409);
   if(!verified)return json({error:'Sign in with the owner passkey.'},401);
  }
  if(enrolled&&!logout){if(path==='/api/account')return json({account:null,enrollmentOnly:true});return json({error:'Finish passkey verification before opening the workspace.'},401);}
  return guard.fetch(request,env,ctx);
 }catch{return json({error:'Owner transition temporarily unavailable.'},503);}
}};
