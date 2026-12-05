// Anonymous, GET-only, fixed-origin post-deployment verification.
import { pathToFileURL } from 'node:url';
import { realpathSync } from 'node:fs';

const protectedOrigin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const nativeForms=new Set(['/__preview/login','/__preview/logout','/__preview/account/login','/__preview/account/register',
  '/__preview/account/recovery','/__preview/account/recovery-setup','/__preview/account/recovery-email']);
const releasePattern=/^[A-Za-z0-9._-]{1,96}$/;
const want=(condition,path,check)=>{if(!condition)throw Error(path+': '+check);};
function verifiedOrigin(input){
 let url;try{url=new URL(input);}catch{throw Error('Invalid protected preview origin.');}
 if(url.origin!==protectedOrigin||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
  throw Error('Only the protected preview origin is accepted.');
 return url.origin;
}
function directiveMap(header,path,label,separator) {
 const values=new Map();
 for(const token of (header||'').split(separator).map(part=>part.trim()).filter(Boolean)){
  const [,name,value]=token.match(/^([a-zA-Z-]+)\s*(?:=\s*|\s+)?(.*)$/)||[];
  want(name&&!values.has(name.toLowerCase()),path,'invalid or duplicate '+label+' directive');
  values.set(name.toLowerCase(),value);
 }
 return values;
}
function assertSecurityHeaders(response,path){
 const csp=directiveMap(response.headers.get('content-security-policy'),path,'CSP',';');
 for(const [key,value] of [['default-src',"'self'"],['script-src',"'self'"],['frame-ancestors',"'none'"],['object-src',"'none'"],
  ['base-uri',"'self'"],['form-action',"'self'"]])
  want(csp.get(key)===value,path,'unexpected CSP '+key);
 // An alternate script directive could override the exact general policy.
 for(const key of ['script-src-elem','script-src-attr'])
  want(!csp.has(key)||csp.get(key)==="'none'"||csp.get(key)==="'self'",path,'unexpected CSP '+key);
 const hsts=directiveMap(response.headers.get('strict-transport-security'),path,'HSTS',';');
 want(hsts.get('max-age')==='31536000',path,'unexpected HSTS max-age');
 for(const [key,value] of [['x-frame-options','DENY'],['x-content-type-options','nosniff'],
  ['referrer-policy',nativeForms.has(path)?'same-origin':'no-referrer'],['cross-origin-opener-policy','same-origin'],
  ['cross-origin-resource-policy','same-origin'],['x-permitted-cross-domain-policies','none'],['x-robots-tag','noindex, nofollow']])
  want(response.headers.get(key)===value,path,'unexpected '+key);
 const permissions=directiveMap(response.headers.get('permissions-policy'),path,'permissions policy',',');
 for(const name of ['camera','microphone','geolocation','payment'])
  want(permissions.get(name)==='()',path,'unexpected permissions policy '+name);
 for(const name of ['access-control-allow-origin','set-cookie'])
  want(!response.headers.has(name),path,'unexpected '+name);
}
function denied(response,path){want(response.headers.get('content-type')?.split(';',1)[0].trim().toLowerCase()==='application/json',path,'unexpected gate content type');}
function noStore(response,path){
 const cache=(response.headers.get('cache-control')||'').toLowerCase().split(',').map(x=>x.trim());
 want(cache.includes('no-store'),path,'missing no-store cache directive');
}
function assertRedirect(response,path,origin){
 const raw=response.headers.get('location');
 let target;try{if(raw)target=new URL(raw,origin);}catch{}
 want(target&&target.origin===origin&&!target.username&&!target.password&&target.pathname==='/__preview/login'&&!target.hash,
  path,'unexpected preview gate redirect destination');
 want(target.searchParams.size===1&&target.searchParams.get('next')===path,path,'preview gate return path changed');
}
async function smallText(response,path){
 const reader=response.body?.getReader();
 if(!reader)return '';
 let bytes=0,result='';
 const decoder=new TextDecoder();
 try{
  for(;;){
   let chunk;try{chunk=await reader.read();}catch{throw Error(path+': public form response could not be read.');}
   const {value,done}=chunk;
   if(done)break;
   bytes+=value.byteLength;
   want(bytes<=65536,path,'unexpectedly large public form response');
   result+=decoder.decode(value,{stream:true});
  }
  return result+decoder.decode();
 }finally{await reader.cancel().catch(()=>{});}
}
function confirmGateText(text,path){
 let data;try{data=JSON.parse(text);}catch{}
 want(data?.error==='Preview sign-in required.',path,'unexpected gate response');
}

export async function checkHostedPreview({origin=protectedOrigin,fetcher=globalThis.fetch,expectedRelease}={}){
 origin=verifiedOrigin(origin);
 if(expectedRelease!==undefined&&(typeof expectedRelease!=='string'||!releasePattern.test(expectedRelease)))throw Error('Invalid expected release label.');
 let observedRelease=null;
 const checks=[];
 async function get(path,status,description,{html=false,headers={},cache=true,body}={}){
  let response;
  try{response=await fetcher(origin+path,{method:'GET',redirect:'manual',credentials:'omit',
   headers:{accept:html?'text/html':'application/json',...headers},signal:AbortSignal.timeout(15000)});}
  catch{throw Error(path+': anonymous request could not be completed.');}
  try{
   want(response.status===status,path,'unexpected response status (expected '+status+')');
   assertSecurityHeaders(response,path);
   if(cache)noStore(response,path);
   const release=response.headers.get('x-physiosidekick-release');
   want(release&&releasePattern.test(release)&&(!observedRelease||release===observedRelease)&&
     (!expectedRelease||release===expectedRelease),path,'missing, unexpected or mixed release label');
   observedRelease=release;
   if(body)await body(response,path);
   checks.push([path,status,description]);
  }finally{if(!response.bodyUsed)await response.body?.cancel().catch(()=>{});}
 }
 const redirect= (response,path)=>assertRedirect(response,path,origin);
 await get('/',302,'gate redirect + security headers',{html:true,body:redirect});
 await get('/__preview/login',200,'no-store + security headers',{html:true,body:async(response,path)=>{
  want((await smallText(response,path)).includes('Preview password'),path,'preview login form not found');
 }});
 const fakeIdentity={'oai-authenticated-user-id':'public-smoke-test','oai-authenticated-user-email':'public-smoke@example.invalid'};
 for(const path of ['/api/workspace','/api/membership','/api/privacy-admin','/api/billing/portal','/app.js','/styles.css','/sync.js',
  '/portfolio-exports.js','/skeleton.glb','/muscles.glb','/student-units.js','/learning-packs.js'])
  await get(path,401,'denied even with fictional identity headers',{headers:fakeIdentity,body:denied});
 await get('/manifest.webmanifest',200,'public branding manifest',{cache:false,body:async(response,path)=>{
  const text=await smallText(response,path);
  let manifest;try{manifest=JSON.parse(text);}catch{}
  want(manifest?.name==='PhysioSidekick',path,'public branding manifest not found');
 }});
 for(const path of nativeForms){
  if(path==='/__preview/login'||path==='/__preview/logout')continue;
  await get(path,302,'account page stays gated',{html:true,body:redirect});
 }
 for(const path of ['/api/account','/api/account/login'])
  await get(path,401,'account route denied without posting credentials',{body:async(response,key)=>{
   denied(response,key);confirmGateText(await smallText(response,key),key);
  }});
 await get('/__preview/logout',200,'read-only sign-out confirmation',{html:true,body:async(response,path)=>{
  want(/form method="post" action="\/__preview\/logout"/.test(await smallText(response,path)),path,'sign-out confirmation form not found');
 }});
 return {scope:'Anonymous GET-only checks on the protected preview; no cookies, credentials or workspace contents',
  origin,release:observedRelease,checks};
}
function directInvocation(){try{return !!process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href;}catch{return false;}}
if(directInvocation()){
 try{console.log(JSON.stringify(await checkHostedPreview({
  origin:process.env.PHYSIOSIDEKICK_HOSTED_ORIGIN||protectedOrigin,
  expectedRelease:process.env.PHYSIOSIDEKICK_EXPECTED_RELEASE
 }),null,2));}
 catch(error){console.error('Protected preview smoke stopped: '+error.message);process.exitCode=1;}
}
