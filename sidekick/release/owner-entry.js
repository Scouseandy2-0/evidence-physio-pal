// Separate owner-only transition candidate. Legacy auth remains the accepted
// immutable guard until explicit, personally verified passkey activation.
import guard from './baselines/guard.mjs';
import {passkeyRouter} from '../worker/passkeys.js';
import {verifySession,readCookie as previewCookie} from '../preview/session-verifier.js';
import {readCookie} from '../worker/account-identifiers.js';
import {withSecurityHeaders} from '../worker/security.js';
const origin=OWNER_TRANSITION_ORIGIN,ownerId=OWNER_TRANSITION_OWNER;
const hash=async value=>btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const json=(data,status=200)=>withSecurityHeaders(Response.json(data,{status,headers:{'cache-control':'no-store, private','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer'}}));
function appEnv(env){const next=Object.create(env);Object.defineProperties(next,{PASSKEY_INTEGRATION:{value:'owner-pilot-v1'},PASSKEY_ORIGIN:{value:origin},PASSKEY_RP_ID:{value:new URL(origin).hostname},PASSKEY_ASSISTED_ENROLLMENT:{value:''}});return next;}
const branding=new Set(['/manifest.webmanifest','/icon.svg','/icon-180.png','/icon-192.png','/icon-512.png','/apple-touch-icon.png','/apple-touch-icon-precomposed.png','/favicon.ico']);
const allowed=new Set(['bootstrap','register/options','register/finish','auth/options','auth/finish','recovery-code','activate','recover','remove']);
export default {async fetch(request,env,ctx){
 try{
  let path=new URL(request.url).pathname;
  if(new URL(request.url).origin!==origin||env.ACCOUNT_MODE!=='multi'||env.PLUS_BILLING_ENABLED!=='false'||env.PLUS_MERCHANT_READY!=='false'||env.PREVIEW_OWNER_ID!==ownerId)return json({error:'Transition configuration unavailable.'},503);
  if(branding.has(path))return guard.fetch(request,env,ctx);
  if(!await verifySession(env.PREVIEW_SESSION_SECRET,previewCookie(request)))return guard.fetch(request,env,ctx);
  const raw=readCookie(request),sessionHash=raw?await hash(raw):'';
  const owner=await env.DB.prepare(`SELECT a.id,a.email,a.disabled_at,p.mode,p.epoch,p.recovery_hash IS NOT NULL AS recovery_ready,
   s.account_id AS session_owner,s.revoked_at,s.expires_at,k.level,k.epoch AS session_epoch
   FROM accounts a LEFT JOIN passkey_accounts p ON p.account_id=a.id
   LEFT JOIN account_sessions s ON s.account_id=a.id AND s.token_hash=?
   LEFT JOIN passkey_sessions k ON k.token_hash=s.token_hash
   WHERE a.id=? AND a.role='owner'`).bind(sessionHash,ownerId).first();
  if(!owner||owner.disabled_at)return json({error:'Owner transition unavailable.'},503);
  const session=owner.session_owner?{account_id:owner.session_owner,revoked_at:owner.revoked_at,expires_at:owner.expires_at,level:owner.level,epoch:owner.session_epoch}:null;
  const ownSession=session?.account_id===ownerId&&session.revoked_at===null&&session.expires_at>Date.now();
  const enrolled=ownSession&&['enroll','recover'].includes(session.level)&&session.epoch===owner.epoch;
  const verified=ownSession&&session.level==='passkey'&&session.epoch===owner.epoch;
  // A public path name survives both immutable guards' safeNext checks.
  // The page remains gated; neither guard's /__preview redirect ban is relaxed.
  if(path==='/owner-setup'){
   if(!['GET','HEAD'].includes(request.method))return json({error:'Method not allowed.'},405);
   if(!ownSession&&owner.mode!=='passkey')return withSecurityHeaders(new Response(null,{status:303,headers:{location:'/__preview/account/login?next=%2Fowner-setup','cache-control':'no-store, private','referrer-policy':'no-referrer'}}));
   const target=new URL(request.url);target.pathname='/__preview/passkeys';target.search='';
   request=new Request(target,request);path=target.pathname;
  }
  if(path==='/api/account/security-status'){
   if(request.method!=='GET')return json({error:'Method not allowed.'},405);
   if(!ownSession||enrolled||(owner.mode==='passkey'&&!verified))return json({error:'Sign in to the owner account first.'},401);
   const counts=await env.DB.prepare('SELECT count(*) n FROM passkey_credentials WHERE account_id=?').bind(ownerId).first();
   return json({passkeys:counts.n,recoveryReady:!!owner.recovery_ready,passkeyOnly:owner.mode==='passkey'});
  }
  if(path==='/owner-account.js'&&request.method==='GET')return withSecurityHeaders(new Response(OWNER_ACCOUNT_ENHANCEMENT,{headers:{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store, private'}}));
  const action=path.startsWith('/api/account/passkeys/')?path.slice('/api/account/passkeys/'.length):'';
  const passkeyPage=path==='/__preview/passkeys'||path==='/__preview/passkeys.js';
  if(passkeyPage||path==='/api/account/passkeys'||action){
   if(action&&!allowed.has(action))return json({error:'Not available in the owner transition.'},404);
   if(!['auth/options','auth/finish','recover'].includes(action)&&!passkeyPage&&!ownSession)return json({error:'Sign in to the owner account first.'},401);
   if(action==='recover'){
    // Body cloning preserves the app's own bounded JSON/type/origin checks.
    // Reject an over-size declared body before reading a bounded stream.
    const reader=request.clone().body?.getReader();if(!reader)return json({error:'Invalid request'},400);
    let parts=[],size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();return json({error:'Request too large'},413);}parts.push(value);}}finally{reader.releaseLock();}
    const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}let input;try{input=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(bytes));}catch{return json({error:'Invalid request'},400);}
    if(action==='recover'&&input?.email?.trim().toLowerCase()!==owner.email.toLowerCase())return json({error:'Recovery could not be verified.'},403);
   }
   if(['bootstrap','activate'].includes(action)){
     const inventory=await env.DB.prepare(OWNER_TRANSITION_INVENTORY_SQL).first();if(inventory.n!==1)return json({error:'Account continuity review required.'},409);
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
  const response=await guard.fetch(request,env,ctx);
  if(['/', '/index.html'].includes(path)&&request.method==='GET'&&response.status===200&&response.headers.get('content-type')?.includes('text/html')){
   const html=await response.text(),script='<script defer src="/owner-account.js"></script>',headers=new Headers(response.headers);headers.delete('content-length');
   return new Response(html.includes('</body>')?html.replace('</body>',script+'</body>'):html+script,{status:200,headers});
  }
  return response;
 }catch{return json({error:'Owner transition temporarily unavailable.'},503);}
}};
