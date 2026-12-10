import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {mappedAssetPath} from './check-full-asset-baseline-hosted.mjs';
import {createHash} from 'node:crypto';
const digest=x=>createHash('sha256').update(x).digest('hex');
const ownerTag='<script defer src="/owner-account.js"></script>';
const ownerScript=await readFile(new URL('../release/account-controls.js',import.meta.url));
const links=[['support','Help & support'],['terms','Terms of use'],['cancellation','Cancellation and refund policy']];
export async function checkMainScopedHostedDelta(dir,mode,send=req=>fetch(req,{signal:AbortSignal.timeout(10000)}),{full=false,expectedOverlays=32}={}){
 assert.ok(['candidate','rollback'].includes(mode));
 const read=async name=>JSON.parse(await readFile(join(dir,name),'utf8'));
 const {host,token,gate,accounts}=await read('client.json'), {footer}=await read('expected.json');
 assert.match(host,/^https:\/\/physiosidekick-research-qa-[0-9a-f]{16}\.theconfidentphysio\.workers\.dev$/);
 const client=(operator)=>{
  const cookies=new Map();
  return async(path,status,{method='GET',form,body}={})=>{
   const h=new Headers({origin:host,'sec-fetch-site':'same-origin',accept:'application/json'});
   if(operator)h.set('x-sidekick-qa',token);
   if(cookies.size)h.set('cookie',[...cookies].map(([k,v])=>k+'='+v).join('; '));
   if(form||body)h.set('content-type',form?'application/x-www-form-urlencoded':'application/json');
   const r=await send(new Request(host+path,{method,headers:h,redirect:'manual',
    body:form?new URLSearchParams(form):body?JSON.stringify(body):undefined}));
   assert.equal(r.status,status,path+' status');
   for(const cookie of r.headers.getSetCookie()){
    const a=cookie.split(';',1)[0],at=a.indexOf('=');if(at>0)cookies.set(a.slice(0,at),a.slice(at+1));
   }
   return r;
  };
 };
 const anonymous=client(false), gated=client(true);
 for(const slug of ['/app.js','/support.html','/terms.html','/cancellation.html','/api/workspace']){
  await anonymous(slug,404);await gated(slug,401);
 }
 const login=async account=>{
  const rq=client(true);
  await rq('/__preview/login',303,{method:'POST',form:{password:gate,next:'/'}});
  await rq('/__preview/account/login',303,{method:'POST',form:{email:account.email,password:account.password,next:'/'}});
  return rq;
 };
 const a=await login(accounts[0]), b=await login(accounts[1]);
 const get=async r=>(await r('/api/workspace',200)).json();
 const owner=await get(a), member=await get(b);
 assert.equal(owner.account.id,'preview-owner');assert.equal(member.account.id,accounts[1].id);
 assert.ok(owner.workspace.teachingPlans[0]?.sources?.[0]?.paperId?.startsWith('DOI:'));
 assert.equal(owner.workspace.studySets[0]?.cards?.[0]?.source?.retracted,true);
 if(mode==='candidate'){
  for(const [slug,heading] of links)for(const path of ['/'+slug,'/'+slug+'.html']){
   const r=await a(path,200);assert.match(r.headers.get('content-type')??'',/text\/html/i);
   assert.match(r.headers.get('cache-control')??'',/no-store/);
   const html=Buffer.from(await r.arrayBuffer());
   assert.equal(digest(html),footer[slug+'.html'].sha256);assert.ok(html.toString().includes('<h1>'+heading+'</h1>'));
  }
  const app=await a('/app.js',200);
  assert.equal(digest(Buffer.from(await app.arrayBuffer())),footer['app.js'].sha256);
  if(full){
   await anonymous('/api/account/security-status',404);
   await gated('/api/account/security-status',401);
   const security=(await (await a('/api/account/security-status',200)).json());
   assert.equal(security.passkeys,0);
   assert.equal(security.passkeyOnly,false);
   await anonymous('/owner-account.js',404);
   await gated('/owner-account.js',401);
   const ownerJS=await a('/owner-account.js',200);
   assert.match(ownerJS.headers.get('content-type')??'',/javascript/);
   assert.equal(digest(Buffer.from(await ownerJS.arrayBuffer())),digest(ownerScript),'owner account script');
   assert.ok([32,33].includes(expectedOverlays));assert.equal(Object.keys(footer).length,expectedOverlays);
   for(const [name,{sha256,bytes}] of Object.entries(footer)){
    const file=await a(mappedAssetPath('/'+name),200);
    let body=Buffer.from(await file.arrayBuffer());
    if(name==='index.html'){
     const html=body.toString(), marker=ownerTag+'</body>';
     assert.equal(html.split(marker).length,2,'owner script injection');
     body=Buffer.from(html.replace(marker,'</body>'));
    }
    assert.equal(body.length,bytes,'effective length: '+name);
    assert.equal(digest(body),sha256,'effective digest: '+name);
   }
  }
  const adjusted=structuredClone(owner.workspace);adjusted.reflections[0].outcome='Fictional scoped delta save';
  const saved=await a('/api/workspace',200,{method:'PUT',body:{
   workspace:adjusted,revision:owner.revision,doiWorkspaceVersion:1,learningSourceVersion:1}});
  assert.equal((await saved.json()).revision,owner.revision+1);
  const retained=await get(a);assert.deepEqual(retained.workspace,adjusted);
  await writeFile(join(dir,'scoped-proof.json'),JSON.stringify({owner:digest(JSON.stringify(retained)),member:digest(JSON.stringify(member))}),{flag:'wx',mode:0o600});
  return full?'FULL CANDIDATE PASSED: all '+expectedOverlays+' overlay hashes, private footer routes and fictional save.':'SCOPED CANDIDATE PASSED: private footer routes, exact app asset and fictional save.';
 }
 const baseline=await read('scoped-proof.json');
 assert.equal(digest(JSON.stringify(owner)),baseline.owner);
 assert.equal(digest(JSON.stringify(member)),baseline.member);
 const old=structuredClone(owner.workspace);old.teachingPlans=[];old.studySets=[];
 const stale=await a('/api/workspace',409,{method:'PUT',body:{workspace:old,revision:owner.revision,doiWorkspaceVersion:1}});
 assert.equal((await stale.json()).code,'LEARNING_SOURCE_CLIENT_RELOAD');
 assert.deepEqual(await get(a),owner);assert.deepEqual(await get(b),member);
 return 'SCOPED ROLLBACK PASSED: typed data retained, stale replacement denied, same fictional D1.';
}
