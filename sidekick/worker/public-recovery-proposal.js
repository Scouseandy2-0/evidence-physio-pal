// Detached Phase 2 proposal. Not imported by any Worker entry or asset build.
// A separately reviewed public identity store, sender and limiter are required.
import {ACCOUNT_COOKIE,hashPassword,normalizeEmail,passwordProblem} from './accounts.js';
import {sameOrigin} from './request-origin.js';

export const publicRecoveryPaths=Object.freeze({request:'/account/recovery/request',complete:'/account/recovery/complete'});
const login='/account/login';
const notice='If this account can reset by email, a code will be sent. Check your inbox and spam folder.';
const invalid='The code could not be verified. Check your email and code, or request a new code.';
const headers={
 'cache-control':'no-store, private','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow',
 'x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
};
function page(kind,message='',status=200,extra={}){
 // Same-origin form POSTs must keep their real Origin. No token is in the URL.
 // Both templates use fixed text/routes only; never echo form data or adapter errors.
 const starting=kind==='request', title=starting?'Request a password reset':'Reset your password';
 return new Response(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head><body><main><h1>${title}</h1>${message?`<p role="${status>=400?'alert':'status'}">${message}</p>`:''}<form action="${publicRecoveryPaths[kind]}" method="post"><p><label for="email">Account email</label> <input id="email" name="email" type="email" autocomplete="email" maxlength="254" required></p>${starting?'':`<p><label for="code">Recovery code</label> <input id="code" name="code" autocomplete="one-time-code" spellcheck="false" maxlength="43" required></p><p><label for="password">New password (12 to 128 characters)</label> <input type="password" id="password" name="password" autocomplete="new-password" minlength="12" maxlength="128" required></p><p><label for="confirm-password">Confirm new password</label> <input type="password" id="confirm-password" name="confirmPassword" autocomplete="new-password" maxlength="128" required></p>`}<button type="submit">${starting?'Send code':'Reset password'}</button></form><p><a href="${starting?publicRecoveryPaths.complete:publicRecoveryPaths.request}">${starting?'Enter a code':'Request a new code'}</a></p><p><a href="${login}">Return to sign in</a></p></main></body></html>`,{status,headers:{...headers,'referrer-policy':'same-origin',...extra,'content-type':'text/html; charset=utf-8'}});
}
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const digest=async code=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('psk-public-password-recovery.v1:'+code))));
const token=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function exactOrigin(value){
 try{const url=new URL(value);return url.origin===value&&url.protocol==='https:'&&!url.port&&
 /^[a-z][a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname)&&!url.hostname.endsWith('.workers.dev')&&url.hostname!=='workers.dev';}
 catch{return false;}
}
async function readForm(request,kind){
 if((request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase()!=='application/x-www-form-urlencoded'||!request.body)return null;
 const allowed=kind==='request'?['email']:['email','code','password','confirmPassword'];
 const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,text='';
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;if((size+=value.length)>4096){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}
  const fields=new URLSearchParams(text+decoder.decode()),keys=[...fields.keys()];
  if(keys.length!==allowed.length||new Set(keys).size!==allowed.length||keys.some(k=>!allowed.includes(k)))return null;
  return fields;
 }catch{return null;}finally{reader.releaseLock();}
}
export function makePublicRecovery({origin,enabled=false,repository,limiter,delivery,now=Date.now,kdf=hashPassword,sessionCookie=ACCOUNT_COOKIE}={}){
 const ready=enabled===true&&exactOrigin(origin)&&/^__Host-[A-Za-z0-9_-]+$/.test(sessionCookie)&&typeof repository?.issue==='function'&&typeof repository?.cancel==='function'&&
  typeof repository?.complete==='function'&&typeof limiter?.allow==='function'&&typeof delivery?.send==='function';
 return async function handle(request,context){
  const url=new URL(request.url),kind=Object.keys(publicRecoveryPaths).find(k=>publicRecoveryPaths[k]===url.pathname);
  if(!kind)return null;
  if(!ready||url.origin!==origin||url.search)return new Response('Not found',{status:404,headers});
  if(request.method==='GET')return page(kind);
  if(request.method!=='POST')return page(kind,'Use the recovery form.',405,{allow:'GET, POST'});
  if(!sameOrigin(request))return page(kind,'Open the recovery form directly and try again.',403);
  try{
   // The global/network budget is mandatory even for invalid form input.
   if((await limiter.allow({request,kind,budget:'request',now:now()}))!==true)return page(kind,'Too many attempts. Try again in a minute.',429,{'retry-after':'60'});
   const form=await readForm(request,kind),email=normalizeEmail(form?.get('email'));
   if(!email)return page(kind,kind==='request'?notice:invalid,kind==='request'?200:400);
   // Adapter keys must be private/hashed and identical for existing and non-existing addresses.
   if((await limiter.allow({request,kind,email,budget:'identity',now:now()}))!==true)return page(kind,'Too many attempts. Try again in a minute.',429,{'retry-after':'60'});
   if(kind==='request'){
    // Delivery and lookup are off the response path. No raw code in the URL or HTTP response.
    if(typeof context?.waitUntil!=='function')return page(kind,'Recovery is temporarily unavailable. Try again later.',503);
    const issue=async()=>{try{
     const code=token(),hash=await digest(code),at=now();
     const saved=await repository.issue({email,hash,now:at,expiresAt:at+900000,cooldownMs:300000});
     if(!saved||saved.email!==email||typeof saved.id!=='string'||!saved.id)return;
     const state=await delivery.send({recipient:email,subject:'PhysioSidekick password reset',text:`A password reset was requested for your account. Go to ${origin}${publicRecoveryPaths.complete} and enter this code: ${code}\n\nThe code expires after 15 minutes and works only once. If you did not ask for a reset, ignore this email. Do not share this code.`});
     // Only confirmed non-delivery releases the exact reservation. Ambiguous transport is never replayed.
     if(state==='not-delivered')await repository.cancel({accountId:saved.id,hash});
    }catch{/* Never include raw identity, secret, token or provider text in output. */}};
    context.waitUntil(issue());return page(kind,notice);
   }
   const code=form.get('code')?.trim(),password=form.get('password'),problem=passwordProblem(password,email);
   if(password!==form.get('confirmPassword'))return page(kind,'The passwords do not match. Enter both fields again.',400);
   if(problem)return page(kind,problem,400);
   if(!/^[A-Za-z0-9_-]{43}$/.test(code||''))return page(kind,invalid,400);
   // Equivalent work for all syntactically valid attempts; bound by both budgets.
   const hash=await digest(code),next=await kdf(password);
   if((await repository.complete({email,hash,next,now:now()}))!==true)return page(kind,invalid,400);
   // The repository must already have revoked server sessions atomically. Cookie removal is not the revocation proof.
   return new Response(null,{status:303,headers:{...headers,location:login,'set-cookie':`${sessionCookie}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`}});
  }catch{return page(kind,'Recovery is temporarily unavailable. Try again later.',503);}
 };
}
