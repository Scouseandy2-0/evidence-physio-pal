import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

// Only acceptance-specific readiness. Not a repeat of isolated release QA.
export async function checkAcceptanceAccess(folder,send=req=>fetch(req,{signal:AbortSignal.timeout(10000)})){
 const read=async p=>JSON.parse(await readFile(join(folder,p),'utf8'));
 const {host,gate,accounts}=await read('client.json'), {candidate:assets}=await read('expected.json');
 assert.match(host,/^https:\/\/physiosidekick-research-qa-[a-f0-9]{16}\.theconfidentphysio\.workers\.dev$/);
 const jar=new Map();
 const hit=async (path,status,{method='GET',form,json,html=false}={})=>{
  const headers={origin:host,'sec-fetch-site':'same-origin',accept:html?'text/html':'application/json'};
  if(jar.size)headers.cookie=[...jar].map(x=>x.join('=')).join('; ');
  if(form||json)headers['content-type']=form?'application/x-www-form-urlencoded':'application/json';
  const r=await send(new Request(host+path,{method,headers,redirect:'manual',body:form?new URLSearchParams(form):json?JSON.stringify(json):undefined}));
  assert.ok((Array.isArray(status)?status:[status]).includes(r.status),path+' status: '+r.status);
  for(const entry of r.headers.getSetCookie()){
   const pair=entry.split(';',1)[0],at=pair.indexOf('='); if(at>0)jar.set(pair.slice(0,at),pair.slice(at+1));
  }
  return r;
 };
 const first=await hit('/',302,{html:true});assert.equal(new URL(first.headers.get('location')).pathname,'/__preview/login');
 await hit('/app.js',401);await hit('/api/workspace',401);
 for(const path of ['/support.html','/support','/terms.html','/terms','/cancellation.html','/cancellation'])
  await hit(path,401);
 await hit('/__preview/login',303,{method:'POST',form:{password:gate,next:'/'}});
 await hit('/api/workspace',401);
 const member=accounts.find(a=>a.role==='member');
 await hit('/__preview/account/login',303,{method:'POST',form:{email:member.email,password:member.password,next:'/'}});
 const page=await hit('/',200,{html:true});
 const shell=await page.text();
 assert.match(shell,/PhysioSidekick/);
 for(const [path,canonical,heading] of [
  ['/support.html','/support',/<h1>Help & support<\/h1>/],
  ['/terms.html','/terms',/<h1>Terms of use<\/h1>/],
  ['/cancellation.html','/cancellation',/<h1>[^<]*(?:Cancellation|Refund)[^<]*<\/h1>/i]
 ]){
  // Static Assets may canonicalize .html after the auth gate has run.
  const linked=await hit(path,[200,307],{html:true});
  let final=linked;
  if(linked.status===307){
   const target=new URL(linked.headers.get('location')??'invalid',host);
   assert.equal(target.origin,host);
   assert.equal(target.pathname,canonical);
   assert.equal(target.search+target.hash,'');
   final=await hit(canonical,200,{html:true});
  }
  assert.match(final.headers.get('content-type')??'',/text\/html/i);
  assert.match(await final.text(),heading);
 }
 const a=await hit('/app.js',200);
 assert.equal(createHash('sha256').update(Buffer.from(await a.arrayBuffer())).digest('hex'),assets['app.js'].sha256);
 const w=await (await hit('/api/workspace',200)).json();
 assert.equal(w.account.id,member.id);
 assert.ok(w.workspace.reflections.length&&w.workspace.studySets.length&&w.workspace.teachingPlans.length);
 const unit=await (await hit('/api/learning/unit/finding-papers',200)).json();
 assert.equal(unit.item.id,'finding-papers');
 const m=await (await hit('/api/membership',200)).json();
 assert.equal(m.kind,'trial');assert.equal(m.billingEnabled,false);assert.equal(m.billingManageable,false);
 for(const path of ['/api/billing/checkout','/api/account/register','/api/account/admin/invites','/anatomy-viewer.js','/api/learning/unit/anatomy-evidence'])
  await hit(path,404);
 await hit('/api/account/logout',200,{method:'POST',json:{}});
 await hit('/api/workspace',401);
 return {host,gate,member};
}
