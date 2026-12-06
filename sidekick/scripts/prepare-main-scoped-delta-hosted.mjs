// Generate a disposable harness; never uses the main Worker, main D1, or
// main secrets. Exact scoped and rollback Worker modules remain untouched.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {buildMainScopedPromotion} from './prepare-main-scoped-promotion.mjs';
import {studentUnits,learningPacks} from '../web/learning-library.js';
import {acceptanceGate} from './private-beta-acceptance-gate.mjs';
import {createLocalFallbackManifest} from './check-historical-asset-provenance.mjs';
import {mappedAssetPath,rawPrefix} from './check-full-asset-baseline-hosted.mjs';
import {buildMainTypedRollbackFloor} from './prepare-main-typed-rollback-floor.mjs';

const [work,worker,dbId,mode,baselineRoot]=process.argv.slice(2);
const browser=mode==='--acceptance';
const baseline=mode==='--full-baseline';
assert.ok(process.argv.length===5||process.argv.length===6&&browser||process.argv.length===7&&baseline);
const all=baseline?await createLocalFallbackManifest(baselineRoot):null;
assert.match(worker,/^physiosidekick-research-qa-[a-f0-9]{16}$/);
assert.match(dbId,/^[a-f0-9-]{36}$/);
assert.notEqual(dbId,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd');
execFileSync(process.execPath,['scripts/prepare-private-beta-hosted.mjs',work,worker,dbId,'--acceptance'],{stdio:'pipe'});
const {code,receipt}=await buildMainScopedPromotion(), {code:floor,receipt:f}=await buildMainTypedRollbackFloor();
const read=async p=>JSON.parse(await readFile(join(work,p),'utf8'));
const put=(p,v)=>writeFile(join(work,p),typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v),{mode:0o600});
const client=await read('client.json'),secret=await read('secrets.json'),conf=await read('candidate.json');
const expected=await read('expected.json');
const full={};
if(all){
 const assets=join(work,'full-assets');
 await mkdir(assets,{mode:0o700});
 for(const path of Object.keys(all.requestBody.manifest)){
  assert.match(path,/^\/[a-z0-9_.-]+$/);
  const name=path.slice(1), data=await readFile(join(baselineRoot,name));
  full[path]={bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')};
  await put('full-assets/'+name,data);
 }
 await createLocalFallbackManifest(assets);
 await put('full-baseline.json',JSON.stringify({source:all.source,files:full}));
}
const origin=client.host,canonical='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const key=randomBytes(32).toString('base64url');
const owner=client.accounts.find(a=>a.role==='owner');
assert.equal(owner.id,'fictional-owner');
const seed=(await readFile(join(work,'seed.sql'),'utf8'));
const moved=seed.replaceAll("'fictional-owner'","'preview-owner'");
assert.notEqual(seed,moved);
const mainSchema=await Promise.all(['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql'].map(n=>readFile(join('drizzle',n),'utf8')));
const statement=[moved,...mainSchema].join('\n');
const sqlite=new DatabaseSync(':memory:');
try{
 sqlite.exec(statement);
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM accounts WHERE id=?').get('preview-owner').n,1);
}finally{sqlite.close();}
owner.id='preview-owner';client.token=key;
await put('seed.sql',statement);
await put('client.json',client);
if(!browser)await put('secrets.json',{...secret,QA_RUN_TOKEN:key});
await put('expected.json',{...expected,variantSHA:{candidate:receipt.workerSHA,rollback:f.floorSHA},
 footer:receipt.files});
const browserWrapper=`import exact from './candidate.mjs';
const qa=${JSON.stringify(origin)}, main=${JSON.stringify(canonical)};
const core={async fetch(req,env,ctx){
 const u=new URL(req.url),h=new Headers(req.headers);
 if(h.get('origin')===qa)h.set('origin',main);
 const assets={fetch(req){const a=new URL(req.url);return env.ASSETS.fetch(new Request(qa+a.pathname+a.search,req));}};
 const r=await exact.fetch(new Request(main+u.pathname+u.search,{method:req.method,headers:h,body:req.body,duplex:'half',redirect:'manual'}),
   {...env,ASSETS:assets,PREVIEW_OWNER_ID:'preview-owner'},ctx);
 const location=r.headers.get('location');
 if(location&&new URL(location,main).origin===main){
  const target=new URL(location,main), response=new Response(r.body,r);
  response.headers.set('location',qa+target.pathname+target.search+target.hash);
  return response;
 }
 return r;
}};
export default (${acceptanceGate.toString()})(core,${JSON.stringify({origin,until:client.until,
 paths:['/','/favicon.ico','/apple-touch-icon.png','/apple-touch-icon-precomposed.png',...Object.keys(expected.candidate).map(n=>'/'+n)],
 learning:[...studentUnits.filter(x=>x.id!=='anatomy-evidence').map(x=>'/api/learning/unit/'+x.id),
 ...learningPacks.map(x=>'/api/learning/pack/'+x.id)]})});`;
const wrapper=`import exact from './candidate.mjs';
const qa=${JSON.stringify(origin)}, main=${JSON.stringify(canonical)}, cutoff=${Date.now()+30*60_000};
const files=new Set(['/app.js',...${JSON.stringify(baseline?['/owner-account.js','/api/account/security-status','/favicon.ico','/apple-touch-icon.png','/apple-touch-icon-precomposed.png']:[])},'/support.html','/support','/terms.html','/terms','/cancellation.html','/cancellation',...${JSON.stringify(Object.keys(full).map(mappedAssetPath))}]);
const phase='__PSK_FIXTURE_PHASE__';
const raw=new Map(${JSON.stringify(Object.keys(full).map(path=>[rawPrefix+path,mappedAssetPath(path)]))});
const no=()=>new Response(null,{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow',...(raw.size?{'x-sidekick-qa-phase':phase}:{})}});
function match(a,b){
 if(!/^[A-Za-z0-9_-]{43}$/.test(a)||!/^[A-Za-z0-9_-]{43}$/.test(b))return false;
 let diff=0;for(let i=0;i<43;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;
}
export default {async fetch(req,env,ctx){
 const u=new URL(req.url), which=u.pathname, method=req.method;
 if(u.origin!==qa||u.search||Date.now()>=cutoff||!match(req.headers.get('x-sidekick-qa')??'',env.QA_RUN_TOKEN??''))return no();
 if(raw.has(which)&&method==='GET'){
  const response=await env.ASSETS.fetch(new Request(qa+raw.get(which)));
  const headers=new Headers(response.headers);
  headers.set('cache-control','private, no-store');headers.set('x-robots-tag','noindex, nofollow');
  headers.set('x-sidekick-qa-phase',phase);
  return new Response(response.body,{status:response.status,headers});
 }
 if(!(files.has(which)&&['GET','HEAD'].includes(method)||which==='/api/workspace'&&['GET','PUT'].includes(method)||
  ['/__preview/login','/__preview/account/login'].includes(which)&&method==='POST'))return no();
 const h=new Headers(req.headers);h.delete('x-sidekick-qa');
 for(const k of [...h.keys()])if(k.startsWith('oai-authenticated-')||k==='authorization')h.delete(k);
 if(h.get('origin')===qa)h.set('origin',main);
 const req2=new Request(main+which,{method,headers:h,body:req.body,duplex:'half',redirect:'manual'});
 const result=await exact.fetch(req2,{PREVIEW_OWNER_ID:'preview-owner',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
  PREVIEW_PASSWORD:env.PREVIEW_PASSWORD,PREVIEW_SESSION_SECRET:env.PREVIEW_SESSION_SECRET,PREVIEW_LOGIN_LIMITER:env.PREVIEW_LOGIN_LIMITER,ASSETS:${baseline?"{fetch(req){const a=new URL(req.url);return env.ASSETS.fetch(new Request(qa+a.pathname+a.search,req));}}":"env.ASSETS"},DB:env.DB},ctx);
 const headers=new Headers(result.headers);
 if(raw.size)headers.set('x-sidekick-qa-phase',phase);
 return new Response(result.body,{status:result.status,statusText:result.statusText,headers});
}};`;
for(const [variant,bytes] of (browser?[['candidate',code]]:[['candidate',code],['rollback',floor]])){
 if(variant==='rollback')await mkdir(join(work,variant),{mode:0o700});
 const base=join(work,variant);
 await put(variant+'/worker.mjs',browser?browserWrapper:wrapper.replace('__PSK_FIXTURE_PHASE__',variant));
 await put(variant+'/candidate.mjs',bytes);
 await put(variant+'.json',{...conf,main:join(base,'worker.mjs'),base_dir:base,...(all?{assets:{...conf.assets,directory:join(work,'full-assets')}}:{})});
}
console.log(browser?'PREPARED: exact scoped candidate in a protected, disposable browser fixture.':'PREPARED: exact scoped candidate and rollback in a disposable, no-route fixture.');
