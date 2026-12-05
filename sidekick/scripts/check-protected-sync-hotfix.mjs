// Local signed-in and signed-out checks against the exact staged candidate.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID,pbkdf2Sync} from 'node:crypto';
import {createRequire} from 'node:module';
import {sha256} from './protected-preview-release.mjs';
import {syncHotfix} from '../release/sync-hotfix/overlay.mjs';

const folder='dist-sync-hotfix',baseline='310cfe26e3931d79843e33d816405e3413bcb439';
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const receipt=JSON.parse(await readFile(folder+'/receipt.json','utf8'));
const old=await readFile(folder+'/before-sync.js'),next=await readFile(folder+'/after-sync.js');
const code=await readFile(folder+'/candidate.mjs'),incumbent=await readFile(folder+'/incumbent-rollback.mjs');
assert.equal(sha256(old),receipt.beforeAssetSha256);assert.equal(sha256(next),receipt.afterAssetSha256);
assert.equal(sha256(code),receipt.candidateSha256);assert.equal(sha256(incumbent),receipt.incumbentSha256);
assert.deepEqual(code.subarray(0,incumbent.length),incumbent);
const headers={'content-type':'text/javascript; charset=utf-8','cache-control':'no-store, private',
 'x-content-type-options':'nosniff','content-security-policy':"default-src 'self'",etag:'"old"'};
const realRequest=new Request(origin+'/sync.js');
const policy={before:receipt.beforeAssetSha256,after:receipt.afterAssetSha256,module:next.toString('utf8')};
let checks=0;
for(const [path,method,code,representation,changes] of [
 ['/sync.js','GET',200,old,{}],['/sync.js','GET',401,old,{}],['/sync.js','HEAD',200,old,{}],
 ['/sync.js','POST',200,old,{}],['/api/workspace','GET',200,old,{}],['/app.js','GET',200,old,{}],
 ['/sync.js','GET',200,'changed unmatched source',{}],['/sync.js','GET',200,new Uint8Array(70000),{}],
 ['/sync.js','GET',200,old,{'cache-control':'public, max-age=60'}],
 ['/sync.js','GET',200,old,{'content-type':'text/plain'}],
 ['/sync.js','GET',200,old,{'content-encoding':'gzip'}]
]){
 const res=new Response(representation,{status:code,headers:{...headers,...changes}});
 const wrapped=await syncHotfix(()=>res,policy)(new Request(origin+path,{method}));
 const eligible=path==='/sync.js'&&method==='GET'&&code===200&&representation===old&&Object.keys(changes).length===0;
 if(eligible){
  assert.equal(sha256(Buffer.from(await wrapped.arrayBuffer())),receipt.afterAssetSha256);
  assert.equal(wrapped.headers.get('content-security-policy'),headers['content-security-policy']);
  assert.equal(wrapped.headers.get('cache-control'),headers['cache-control']);
  assert.equal(wrapped.headers.get('etag'),null);
  assert.equal(wrapped.headers.get('x-physiosidekick-sync'),'conflict-base-2026-12-05');
 }else assert.equal(wrapped,res);
 checks++;
}
const damaged=new Response(old,{headers});
assert.equal(await syncHotfix(()=>damaged,{...policy,module:policy.module+'\n// not pinned'})(realRequest),damaged);checks++;
const range=new Response(old,{headers});
assert.equal(await syncHotfix(()=>range,policy)(new Request(origin+'/sync.js',{headers:{range:'bytes=0-100'}})),range);checks++;

const runtime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json'));
const {Miniflare,convertV4MiniflareOptions}=runtime('miniflare');
const dir=await mkdtemp(join(tmpdir(),'psk-sync-release-'));let mf;
try{
 const scriptPath=join(dir,'worker.mjs');await writeFile(scriptPath,code);
 const other={'/index.html':'<html>Fictional protected app</html>','/sync.js':old,'/sample.js':'const untouched=1;'};
 const options={rootPath:dir,modules:true,scriptPath,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],
  d1Databases:{DB:randomUUID()},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'511114',simple:{limit:100,period:60}}},
  serviceBindings:{ASSETS:request=>{
   const path=new URL(request.url).pathname;
   return new Response(other[path]||null,{status:other[path]?200:404,headers});
  }},outboundService:()=>{throw Error('No provider requests allowed');},
  bindings:{ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
   PREVIEW_SESSION_SECRET:'fictional-release-secret-for-local-verification',PREVIEW_PASSWORD:'fictional-gate-secret'}};
 mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const unauthorized=await mf.dispatchFetch(origin+'/sync.js',{redirect:'manual',headers:{accept:'text/javascript'}});
 assert.equal(unauthorized.status,401);assert.equal(unauthorized.headers.get('x-physiosidekick-sync'),null);checks++;
 const db=await mf.getD1Database('DB');
 for(const f of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!/^0009|^0012/.test(x)).sort()){
  const sql=(await readFile('drizzle/'+f,'utf8')).replace(/--[^\n]*/g,'');
  for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 }
 const salt=Buffer.alloc(16,2),password='fictional-owner-password',now=Date.now();
 await db.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES('preview-owner','fiction@example.invalid','Fiction','owner',?,?,100000,'fictional-recovery-hash',?,?)")
  .bind(pbkdf2Sync(password,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),now,now).run();
 await db.prepare("INSERT INTO workspaces VALUES('preview-owner','fictional-workspace-bytes',4,'unchanged')").run();
 const preserved=await db.prepare('SELECT * FROM workspaces').first(),jar=new Map();
 const call=async(path,body)=>{
  const response=await mf.dispatchFetch(origin+path,{redirect:'manual',method:body?'POST':'GET',headers:{origin,accept:'text/html','cf-connecting-ip':'192.0.2.81',
   cookie:[...jar].map(pair=>pair.join('=')).join('; '),...(body?{'content-type':'application/x-www-form-urlencoded'}:{})},
   ...(body?{body:new URLSearchParams(body).toString()}:{})});
  for(const cookie of response.headers.getSetCookie()){const p=cookie.split(';')[0],at=p.indexOf('=');jar.set(p.slice(0,at),p.slice(at+1));}
  return response;
 };
 assert.equal((await call('/__preview/login',{password:'fictional-gate-secret',next:'/owner-setup'})).status,303);
 assert.equal((await call('/__preview/account/login',{email:'fiction@example.invalid',password,next:'/owner-setup'})).status,303);checks++;
 assert.equal((await call('/owner-setup')).status,200);checks++;
 const joined=await call('/sync.js');
 assert.equal(joined.status,200);
 assert.equal(joined.headers.get('x-physiosidekick-sync'),'conflict-base-2026-12-05');
 const served=Buffer.from(await joined.arrayBuffer());assert.equal(sha256(served),receipt.afterAssetSha256);checks++;
 assert.equal((await call('/sample.js')).headers.has('x-physiosidekick-sync'),false);
 assert.deepEqual(await db.prepare('SELECT * FROM workspaces').first(),preserved);checks++;

 // Run the actual served module with its historical dependency versions.
 const bundle=join(dir,'sync.mjs');await writeFile(bundle,served);
 for(const dep of ['workspace-data.js','research.js']){
  const content=execFileSync('git',['show',baseline+':sidekick/web/'+dep]);
  if(dep==='workspace-data.js')assert.equal(sha256(content),receipt.dependencySha256);
  await writeFile(join(dir,dep),content);
 }
 await writeFile(join(dir,'package.json'),'{"type":"module"}');
 const {WorkspaceSync}=await import(pathToFileURL(bundle).href);
 const {emptyWorkspace}=await import(pathToFileURL(join(dir,'workspace-data.js')).href);
 const workspace=emptyWorkspace();
 const pending={...workspace,saved:[{id:'MED:12',pmid:'12',title:'Fictional device copy'}]};
 const account={id:'fictional-sync-owner'};
 const cache=new Map([['physiosidekick.account.'+account.id,JSON.stringify({revision:2,pending,invalidPending:null})]]);
 const writes=[];
 const prefs={storage:{getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)},onData:()=>{},onStatus:()=>{},
  fetcher:async(_url,options)=>{
   if(options.method!=='GET')writes.push(options.method);
   return Response.json({account,workspace,revision:3,updatedAt:new Date().toISOString()});
  }};
 const first=new WorkspaceSync(prefs);await first.init();
 assert.equal(first.status,'conflict');
 assert.equal(first.queue({...pending,saved:[{...pending.saved[0],notes:'Local new note'}]}),true);
 assert.equal(JSON.parse(cache.get('physiosidekick.account.'+account.id)).revision,2);
 const reopened=new WorkspaceSync(prefs);await reopened.init();
 assert.equal(reopened.status,'conflict');
 assert.deepEqual(writes,[]);checks++;
 console.log(JSON.stringify({scope:'exact sync-only Worker candidate, fictional signed-in and signed-out local checks',checks,passed:true,hostedWrite:false}));
}finally{await mf?.dispose();await rm(dir,{recursive:true,force:true});}
