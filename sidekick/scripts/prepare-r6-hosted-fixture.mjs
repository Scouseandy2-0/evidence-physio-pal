// Copy the exact pinned artifacts; never build, patch or bundle application code.
import assert from 'node:assert/strict';
import {constants as FILE} from 'node:fs';
import {readFile,writeFile,mkdir,readdir,cp,open} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {randomBytes,pbkdf2Sync,createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const forbiddenDBs=['c8e0f027-6af8-420a-891d-5a6bd80b1fbd','4ba4483b-fd98-4b1b-84d6-269021c1d895'];
const mappedAssetPath=path=>path==='/index.html'?'/':path.endsWith('.html')?path.slice(0,-5):path;
export const r6Pin='983d3cab69900da6e5b1c4055ad9e74e03135c1c8aa851c65b37c81f7844c914';
async function tightenCopy(path,directory=false){const f=await open(path,FILE.O_RDONLY|FILE.O_NOFOLLOW|(directory?FILE.O_DIRECTORY:0));try{const s=await f.stat();assert.ok(directory?s.isDirectory():s.isFile()&&s.nlink===1);assert.equal(s.uid,process.getuid());await f.chmod(directory?0o700:0o600);}finally{await f.close();}}
export const r6Modules=['index.mjs','protected-core.mjs','career-api.mjs'];
export async function verifyR6Package(folder){
 const bytes=await readFile(join(folder,'release.json'));assert.equal(sha(bytes),r6Pin,'Unapproved R6 artifact');
 const record=JSON.parse(bytes);assert.deepEqual(record,JSON.parse(await readFile(new URL('../release/private-ctr-consolidated-2026-12-12-r6/release.json',import.meta.url))));
 for(const key of ['careerSyncForcedOff','openAlexForcedOff','crossrefForcedOff','authenticationBytesPreserved','old64BackingAssetsUnchanged'])assert.equal(record[key],true,key);
 assert.equal(record.schemaChanges,false);
 const manifestBytes=await readFile(join(folder,'manifest-plan.json'));assert.equal(sha(manifestBytes),'8de9f66e516ab82f3c4a846fc298d638bd2e6aa9089c1238b44d2af878fbfbfc');
 const manifest=JSON.parse(manifestBytes).requestBody;
 assert.equal(sha(JSON.stringify(manifest)),record.manifestSHA256);assert.equal(Object.keys(manifest.manifest).length,68);
 assert.deepEqual((await readdir(join(folder,'full-assets'))).sort(),Object.keys(record.backing).map(p=>p.slice(1)).sort());
 for(const [path,spec]of Object.entries(record.backing)){
  const bytes=await readFile(join(folder,'full-assets',path));assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);
 }
 for(const phase of ['candidate','rollback']){
  assert.deepEqual((await readdir(join(folder,phase))).sort(),[...r6Modules].sort());
  for(const file of r6Modules){const bytes=await readFile(join(folder,phase,file)),spec=record.variants[phase].modules[file];assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);}
 }
 assert.equal(Object.keys(record.overlays).length,41);assert.equal(record.compressedModuleUpperBoundBytes,2783214);return record;
}
export async function prepareR6Fixture({sealed,output,worker,dbId,cutoff=Date.now()+3600000,isolatedScope}){
 assert.match(worker,/^physiosidekick-r6-qa-[a-f0-9]{16}$/);assert.match(dbId,/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
 assert.ok(parseInt(worker.slice(-8),16)>0,'Zero limiter namespace refused');
 assert.notEqual(parseInt(worker.slice(-8),16),76030191,'Do not share the main login limiter namespace');
 assert.ok(!forbiddenDBs.includes(dbId));assert.ok(Number.isSafeInteger(cutoff)&&cutoff>Date.now()&&cutoff<=Date.now()+3600000);
 let account='671951196d158c64338d275cbf853653',namespace=String(parseInt(worker.slice(-8),16)),host='https://'+worker+'.theconfidentphysio.workers.dev';
 if(isolatedScope){const {validateIsolatedScope}=await import('./r6-isolated-contract.mjs');validateIsolatedScope(isolatedScope);assert.equal(worker,isolatedScope.worker);assert.equal(dbId,isolatedScope.database.id);account=isolatedScope.account;namespace=isolatedScope.namespace;host=isolatedScope.host;}
 const record=await verifyR6Package(resolve(sealed)),folder=resolve(output);
 await mkdir(folder,{mode:0o700});
 const put=(file,value)=>writeFile(join(folder,file),typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
 const token=()=>randomBytes(32).toString('base64url');
 const secrets={QA_RUN_TOKEN:token(),PREVIEW_PASSWORD:token(),PREVIEW_SESSION_SECRET:token()};
 const accounts=['owner','member'].map(role=>({id:role==='owner'?'preview-owner':'r6-fictional-member',email:'r6-fictional-'+role+'@example.invalid',role,password:token()}));
 const sql=new DatabaseSync(':memory:');
 try{
  const baselineBytes=await readFile(new URL('../qa/candidates/billing-operational-migration-plan-2026-12-12.json',import.meta.url));assert.equal(sha(baselineBytes),'7f82ce0a8dfe4ad60ee62319c636a91c1ee83592c7d479394de83848c0c47623');const baseline=JSON.parse(baselineBytes);
  for(const item of baseline.baseline){assert.notEqual(item.name,'0009_password_rehash.sql');const data=await readFile(new URL('../drizzle/'+item.name,import.meta.url));assert.equal(sha(data),item.sha256);sql.exec(data.toString());}
  sql.exec('CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, applied_at TEXT NOT NULL)');
  for(const [i,item]of baseline.baseline.entries())sql.prepare('INSERT INTO d1_migrations VALUES(?,?,?)').run(i+1,item.name,'fictional-local-seed');
  assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='account_career_preferences'").get().n,0);
  const ddl=sql.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type='table' DESC").all().map(x=>x.sql+';');
  const quote=x=>"'"+String(x).replaceAll("'","''")+"'",now=Date.now();
  const seed=accounts.map(a=>{const salt=randomBytes(16),hash=pbkdf2Sync(a.password,salt,100000,32,'sha256');return 'INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES('+[a.id,a.email,'Fictional R6 verification',a.role,hash.toString('base64url'),salt.toString('base64url'),100000,now,now].map(quote).join(',')+');';});
  const journal=baseline.baseline.map((x,i)=>'INSERT INTO d1_migrations(id,name,applied_at) VALUES('+[i+1,x.name,'fictional-local-seed'].map(quote).join(',')+');');
  sql.exec(seed.join('\n'));await put('seed.sql',[...ddl,...journal,...seed].join('\n'));
 }finally{sql.close();}
 await put('secrets.json',secrets);await put('client.json',{host,...(isolatedScope?{isolatedScope}:{}),token:secrets.QA_RUN_TOKEN,gate:secrets.PREVIEW_PASSWORD,accounts,cutoff});
 await cp(join(sealed,'full-assets'),join(folder,'assets'),{recursive:true,force:false,errorOnExist:true});
 await tightenCopy(join(folder,'assets'),true);for(const name of await readdir(join(folder,'assets')))await tightenCopy(join(folder,'assets',name));
 const allowed=[...Object.keys(record.backing),...Object.keys(record.overlays),'/','/api/account','/api/account/export','/api/account/delete','/api/workspace','/api/career-preference','/api/research','/api/membership','/__preview/login','/__preview/account/login'];
 const raw=Object.fromEntries(Object.keys(record.backing).map(p=>['/__qa/r6-baseline'+p,mappedAssetPath(p)]));
 const wrapperHashes={};
 for(const phase of ['rollback','candidate']){
  await mkdir(join(folder,phase),{mode:0o700});
  for(const file of r6Modules){await cp(join(sealed,phase,file),join(folder,phase,file),{force:false,errorOnExist:true});await tightenCopy(join(folder,phase,file));}
  const code=`import exact from './index.mjs';
const host=${JSON.stringify(host)},main='https://physiosidekick-preview.theconfidentphysio.workers.dev',phase=${JSON.stringify(phase)},cutoff=${cutoff};
const allowed=new Set(${JSON.stringify(allowed)}),raw=${JSON.stringify(raw)};
const no=()=>new Response(null,{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
function match(a,b){if(!/^[A-Za-z0-9_-]{43}$/.test(a)||!/^[A-Za-z0-9_-]{43}$/.test(b))return false;let v=0;for(let i=0;i<43;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;}
export default {async fetch(req,env,ctx){
 const u=new URL(req.url),path=u.pathname;
 if(u.origin!==host||u.search||req.headers.has('x-sidekick-qa')||Date.now()>=cutoff||!match(req.headers.get('x-sidekick-qa-token')??'',env.QA_RUN_TOKEN??''))return no();
 if(Object.hasOwn(raw,path)&&['GET','HEAD'].includes(req.method)){
  const r=await env.ASSETS.fetch(new Request(host+raw[path],{method:req.method}));const h=new Headers(r.headers);h.set('cache-control','private, no-store');h.set('x-robots-tag','noindex, nofollow');h.set('x-sidekick-qa-phase',phase);return new Response(req.method==='HEAD'?null:r.body,{status:r.status,headers:h});
 }
 if(!allowed.has(path)||!(['GET','HEAD'].includes(req.method)||req.method==='PUT'&&['/api/workspace','/api/career-preference'].includes(path)||req.method==='POST'&&['/__preview/login','/__preview/account/login','/api/account/delete','/api/research'].includes(path)))return no();
 const h=new Headers(req.headers);h.delete('x-sidekick-qa-token');h.delete('x-sidekick-qa');for(const k of [...h.keys()])if(k.startsWith('oai-authenticated-')||k==='authorization')h.delete(k);
 if(h.get('origin')===host)h.set('origin',main);
 const result=await exact.fetch(new Request(main+path,{method:req.method,headers:h,body:req.body,duplex:'half',redirect:'manual'}),{
 DB:env.DB,ASSETS:{fetch(r){const x=new URL(r.url);return env.ASSETS.fetch(new Request(host+x.pathname,r));}},
 PREVIEW_OWNER_ID:'preview-owner',ACCOUNT_MODE:'multi',CAREER_PREFERENCE_SYNC:'false',OPENALEX_PILOT:'false',CROSSREF_DOI_STATUS:'false',DOI_WORKSPACE:'false',LIBRARY_PREFERENCE_SYNC:'false',LEARNING_PREFERENCE_SYNC:'false',
 PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:env.PREVIEW_PASSWORD,
 PREVIEW_SESSION_SECRET:env.PREVIEW_SESSION_SECRET,PREVIEW_LOGIN_LIMITER:env.PREVIEW_LOGIN_LIMITER},ctx);
 const headers=new Headers(result.headers);headers.set('x-sidekick-qa-phase',phase);headers.set('x-sidekick-core-module',${JSON.stringify(record.variants[phase].modules['protected-core.mjs'].sha256)});
 return new Response(req.method==='HEAD'?null:result.body,{status:result.status,statusText:result.statusText,headers});
}};`;
  await put(phase+'/worker.mjs',code);wrapperHashes[phase]=sha(code);
  await put(phase+'.json',{account_id:account,name:worker,main:join(folder,phase,'worker.mjs'),base_dir:join(folder,phase),no_bundle:true,find_additional_modules:true,rules:[{type:'ESModule',globs:['*.mjs'],fallthrough:true}],compatibility_date:'2026-11-30',compatibility_flags:[],workers_dev:false,preview_urls:false,observability:{enabled:false},assets:{directory:join(folder,'assets'),binding:'ASSETS',run_worker_first:true},d1_databases:[{binding:'DB',database_name:'physiosidekick-r6-db-'+worker.slice(-16),database_id:dbId}],ratelimits:[{name:'PREVIEW_LOGIN_LIMITER',namespace_id:namespace,simple:{limit:5,period:60}}]});
 }
 await put('release.json',record);const fixture={moduleSetSHA256:Object.fromEntries(Object.entries(record.variants).map(([role,v])=>[role,sha(JSON.stringify(Object.entries(v.modules).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,x])=>[name,x.sha256,x.bytes])))])),seedSQLSHA256:sha(await readFile(join(folder,'seed.sql'))),kind:'pinned-flags-off-r6-fixture',releasePin:r6Pin,exactModules:Object.fromEntries(Object.entries(record.variants).map(([p,v])=>[p,v.modules])),wrapperHashes,cutoff,applicationRebuilt:false,scope:'Local preparation only; not a hosted execution approval',optionalCareerTableCreated:false,hostileFlagsCannotEnableCareerOrProviders:true,nativeBrowserAcceptanceEnabled:false};
 await put('fixture-manifest.json',fixture);return fixture;
}
