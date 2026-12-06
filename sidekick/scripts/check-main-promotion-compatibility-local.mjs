// Offline only: the archived main Worker and verified clean candidate share
// one fictional D1. No credentials, provider requests or Cloudflare writes.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {loadPinnedProtectedResearch} from './load-pinned-protected-research.mjs';
import {buildMainTypedRollbackFloor} from './prepare-main-typed-rollback-floor.mjs';
import {buildMainScopedPromotion} from './prepare-main-scoped-promotion.mjs';
import {mainAuthPromotion} from './check-main-auth-promotion.mjs';
import {checkAcceptanceAccess} from './check-private-beta-acceptance-access.mjs';

const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const worker='physiosidekick-research-qa-00aabbccdd112233';
const fictionalOrigin='https://'+worker+'.theconfidentphysio.workers.dev';
const pinned={version:'49165ebf-543b-4a10-be51-1a5bab44eb19',sha:'e3a56aad4af6d90934ae96fee8ce05d248eca072c6a9a4d7dea105b96fdaaf42'};
const sha=b=>createHash('sha256').update(b).digest('hex');
const temp=await mkdtemp(join(tmpdir(),'psk-main-floor-')), pkg=join(temp,'fixture');
const db=new DatabaseSync(':memory:');
const net=globalThis.fetch;
globalThis.fetch=()=>{throw Error('Offline main-compatibility rehearsal attempted network.');};
const results=[];
try {
 const authDecision=await mainAuthPromotion();
 assert.equal(authDecision.allowed,false);
 const {code}=await loadPinnedProtectedResearch();
 assert.equal(sha(code),pinned.sha);
 const compiled=async b=>(await import('data:text/javascript;base64,'+b.toString('base64'))).default;
 const incumbent=await compiled(code);
 const {code:f,receipt:fReceipt}=await buildMainTypedRollbackFloor();
 const floor=await compiled(f);
 const {code:p,receipt:pReceipt}=await buildMainScopedPromotion();
 const scoped=await compiled(p);
 execFileSync(process.execPath,['scripts/prepare-private-beta-hosted.mjs',pkg,worker,'11111111-1111-4111-8111-111111111111','--acceptance'],{stdio:'pipe'});
 db.exec(await readFile(join(pkg,'seed.sql'),'utf8'));
 const specs=JSON.parse(await readFile(join(pkg,'expected.json')));
 const auth=JSON.parse(await readFile(join(pkg,'secrets.json')));
 const people=JSON.parse(await readFile(join(pkg,'client.json'))).accounts;
 const candidate=(await import(pathToFileURL(join(pkg,'candidate','candidate.mjs')))).default;
 const wrapper=(await import(pathToFileURL(join(pkg,'candidate','worker.mjs')))).default;
 // The archived Worker pins the production owner ID and optional
 // passkey tables. Reproduce only its known schema in fictional SQLite.
 for(const name of ['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql'])
  db.exec(await readFile('drizzle/'+name,'utf8'));
 db.prepare('UPDATE workspaces SET owner_id = ? WHERE owner_id = ?').run('preview-owner',people[0].id);
 db.prepare('UPDATE accounts SET id = ? WHERE id = ?').run('preview-owner',people[0].id);
 people[0].id='preview-owner';
 const database={prepare(sql){return{bind(...args){return{
  first:async()=>db.prepare(sql).get(...args)??null,
  all:async()=>({results:db.prepare(sql).all(...args)}),
  run:async()=>({meta:{changes:Number(db.prepare(sql).run(...args).changes)}})
 };}};}};
 const assets=async req=>{
  let p=new URL(req.url).pathname.slice(1)||'index.html';
  const footer=['support','terms','cancellation'];
  if(p.endsWith('.html')&&footer.includes(p.slice(0,-5)))return new Response(null,{status:307,headers:{location:'/'+p.slice(0,-5)}});
  if(footer.includes(p))p+='.html';
  return new Response(await readFile(join(pkg,'candidate','assets',p)),{headers:{'content-type':p.endsWith('.html')?'text/html':'text/javascript'}});
 };
 const env={...auth,ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:people[0].id,ACCOUNT_PASSWORD_UPGRADE:'false',
  PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',OPENALEX_PILOT:'false',CROSSREF_DOI_STATUS:'false',
  DOI_WORKSPACE:'false',LEARNING_PREFERENCE_SYNC:'false',LIBRARY_PREFERENCE_SYNC:'false',
  DB:database,ASSETS:{fetch:assets},PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})}};
 await checkAcceptanceAccess(pkg,req=>wrapper.fetch(req,env,{}));
 results.push('candidate footer routes and auth verified under modeled Cloudflare HTML redirects');
 const cookieClient=()=>{
  const cookies=new Map();
  return async (module,path,{body,form,method='GET'}={})=>{
   const headers=new Headers({origin,accept:'application/json','sec-fetch-site':'same-origin'});
   headers.set('cookie',[...cookies].map(([k,v])=>k+'='+v).join('; '));
   if(body||form)headers.set('content-type',form?'application/x-www-form-urlencoded':'application/json');
   const r=await module.fetch(new Request(origin+path,{method,headers,redirect:'manual',body:form?new URLSearchParams(form):body?JSON.stringify(body):undefined}),env,{});
   for(const raw of r.headers.getSetCookie()){const part=raw.split(';',1)[0],i=part.indexOf('=');if(i>0)cookies.set(part.slice(0,i),part.slice(i+1));}
   return r;
  };
 };
 const login=async (module,p)=>{
  const c=cookieClient();
  const gate=await c(module,'/__preview/login',{method:'POST',form:{password:auth.PREVIEW_PASSWORD,next:'/'}});assert.equal(gate.status,303,(await gate.clone().text()).slice(0,300));
  assert.equal((await c(module,'/__preview/account/login',{method:'POST',form:{email:p.email,password:p.password,next:'/'}})).status,303);
  return c;
 };
 const identities=()=>db.prepare('SELECT id,email,role,password_hash,password_salt,password_iterations FROM accounts ORDER BY id').all();
 const stored=()=>db.prepare('SELECT owner_id,data,revision FROM workspaces ORDER BY owner_id').all();
 const firstIdentity=identities(), firstData=stored();
 const owner=await login(incumbent,people[0]), member=await login(candidate,people[1]);
 const get=async(c,m,id)=>{const r=await c(m,'/api/workspace');assert.equal(r.status,200);const b=await r.json();assert.equal(b.account.id,id);return b;};
 const old=await get(owner,incumbent,people[0].id), newer=await get(owner,candidate,people[0].id);
 const newMember=await get(member,candidate,people[1].id), oldMember=await get(member,incumbent,people[1].id);
 assert.deepEqual(newer.workspace,old.workspace);
 assert.deepEqual(newMember.workspace,oldMember.workspace);
 assert.deepEqual(identities(),firstIdentity);assert.deepEqual(stored(),firstData);
 results.push('incumbent and candidate accept each other’s normal legacy sessions and preserve two fictional account rows');
 const edited=structuredClone(newer.workspace);edited.reflections[0].outcome='Ordinary compatible save';
 const body={workspace:edited,revision:newer.revision,accountId:people[0].id,doiWorkspaceVersion:1,learningSourceVersion:1};
 assert.equal((await owner(candidate,'/api/workspace',{method:'PUT',body})).status,200);
 const after=await get(owner,incumbent,people[0].id);
 assert.deepEqual(after.workspace,edited);
 assert.equal(after.revision,newer.revision+1);
 results.push('archived incumbent reads and preserves latest ordinary edit on the same D1');
 const legacy={...body,revision:after.revision,workspace:{...edited,teachingPlans:[],studySets:[]}};
 delete legacy.learningSourceVersion;
 const r=await owner(incumbent,'/api/workspace',{method:'PUT',body:legacy});
 const lost=JSON.stringify((await get(owner,incumbent,people[0].id)).workspace)!==JSON.stringify(after.workspace);
 const rollbackSafe=r.status===409&&!lost;
 // The new reader should reject the same outdated client without modifying anything.
 db.prepare('UPDATE workspaces SET data=?,revision=? WHERE owner_id=?').run(JSON.stringify(after.workspace),after.revision,people[0].id);
 assert.equal((await owner(candidate,'/api/workspace',{method:'PUT',body:legacy})).status,409);
 assert.deepEqual((await get(owner,candidate,people[0].id)).workspace,after.workspace);
 assert.deepEqual(identities(),firstIdentity);
 const denied=await owner(floor,'/api/workspace',{method:'PUT',body:legacy});
 assert.equal(denied.status,409);
 assert.deepEqual((await get(owner,floor,people[0].id)).workspace,after.workspace);
 assert.deepEqual((await get(member,floor,people[1].id)).workspace,oldMember.workspace);
 results.push('pinned rollback floor retains incumbent sign-in and rejects outdated typed-learning writes on the same D1');
 const signedOut=cookieClient();
 for(const path of ['/', '/app.js','/support.html','/terms','/cancellation.html','/api/workspace'])
  assert.equal((await signedOut(scoped,path)).status,401,path+' anonymous response');
 const expected={...pReceipt.files};
 const aliases={'':'index.html',support:'support.html',terms:'terms.html',cancellation:'cancellation.html',
  privacy:'privacy.html',storage:'storage.html'};
 for(const [path,file] of [...Object.keys(expected).map(file=>[file,file]),...Object.entries(aliases)]){
  const res=await owner(scoped,'/'+path);assert.equal(res.status,200,'Packaged /'+path);
  const bytes=Buffer.from(await res.arrayBuffer());
  if(file==='index.html'){
   const script='<script defer src="/owner-account.js"></script>';
   const html=bytes.toString('utf8');
   assert.equal(html.split(script).length,2,'Incumbent owner controls not retained once');
   assert.equal(sha(Buffer.from(html.replace(script,''))),expected[file].sha256,'Pinned shell content outside the owner script');
  }else assert.equal(sha(bytes),expected[file].sha256,'Pinned package /'+path);
  assert.match(res.headers.get('cache-control'),/no-store/);
 }
 const originalOwnerJS=await owner(incumbent,'/owner-account.js');
 const scopedOwnerJS=await owner(scoped,'/owner-account.js');
 assert.equal(scopedOwnerJS.status,200);assert.equal(originalOwnerJS.status,200);
 assert.equal(sha(Buffer.from(await scopedOwnerJS.arrayBuffer())),sha(Buffer.from(await originalOwnerJS.arrayBuffer())));
 assert.equal((await owner(scoped,'/api/billing/checkout',{method:'POST',body:{}})).status,503);
 const search=await owner(scoped,'/api/research',{method:'POST',body:{provider:'openalex',term:'PMID:1'}});
 assert.equal(search.status,503);assert.equal((await search.json()).code,'OPENALEX_DISABLED');
 assert.deepEqual((await get(owner,scoped,people[0].id)).workspace,after.workspace);
 assert.equal((await owner(scoped,'/api/workspace',{method:'PUT',body:legacy})).status,409);
 assert.deepEqual((await get(owner,floor,people[0].id)).workspace,after.workspace);
 assert.deepEqual(identities(),firstIdentity);
 results.push('scoped promotion bytes serve exact private footer/JS/CSS, all planned holds remain off, and its prepared floor preserves data');
 results.push('candidate keeps typed teaching and revision records when an old client attempts replacement');
 const recognized=rollbackSafe?'compatible in local narrow fixture; archived proof is not current live target':
  'not safe for typed-learning records: archived incumbent lacks the new client version guard';
 console.log(JSON.stringify({localOnly:true,incumbent:pinned,acceptedCandidateSHA:specs.sha,
  checks:results,scopedPromotionSHA:pReceipt.workerSHA,compatibleTypedFloorSHA:fReceipt.floorSHA,incumbentTypedRollback:recognized,rollbackHTTP:r.status,typedDataChanged:lost,
  sourcePromotionAllowed:authDecision.allowed,deploymentAllowed:false},null,2));
}finally{globalThis.fetch=net;db.close();await rm(temp,{recursive:true,force:true});}
