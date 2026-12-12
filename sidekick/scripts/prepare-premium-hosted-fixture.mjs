// Copy the exact pinned artifacts; never build, patch or bundle application code.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,readdir,cp} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {sha,forbiddenDBs} from './prepare-career-sync-hosted.mjs';
import {mappedAssetPath} from './check-full-asset-baseline-hosted.mjs';
export const premiumPin='d8d3a02e21e5dfd17a0885392cd75e766c306b1802d3e6f861993327149e00c2';
export const premiumModules=['index.mjs','protected-core.mjs','career-api.mjs'];
export async function verifyPremiumPackage(folder){
 const bytes=await readFile(join(folder,'release.json'));assert.equal(sha(bytes),premiumPin,'Unapproved premium artifact');
 const record=JSON.parse(bytes);assert.deepEqual(record,JSON.parse(await readFile(new URL('../release/premium-audit-successor-2026-12-12-r2/release.json',import.meta.url))));
 for(const key of ['careerSyncForcedOff','openAlexForcedOff','crossrefForcedOff','authenticationBytesPreserved','old64BackingAssetsUnchanged'])assert.equal(record[key],true,key);
 assert.equal(record.schemaChanges,false);
 const manifest=JSON.parse(await readFile(join(folder,'manifest-plan.json'))).requestBody;
 assert.equal(sha(JSON.stringify(manifest)),record.manifestSHA256);assert.equal(Object.keys(manifest.manifest).length,68);
 assert.deepEqual((await readdir(join(folder,'full-assets'))).sort(),Object.keys(record.backing).map(p=>p.slice(1)).sort());
 for(const [path,spec]of Object.entries(record.backing)){
  const bytes=await readFile(join(folder,'full-assets',path));assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);
 }
 for(const phase of ['candidate','rollback']){
  assert.deepEqual((await readdir(join(folder,phase))).sort(),[...premiumModules].sort());
  for(const file of premiumModules){const bytes=await readFile(join(folder,phase,file)),spec=record.variants[phase].modules[file];assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);}
 }
 assert.equal(Object.keys(record.overlays).length,38);return record;
}
export async function preparePremiumFixture({sealed,output,worker,dbId,cutoff=Date.now()+3600000}){
 assert.match(worker,/^physiosidekick-premium-qa-[a-f0-9]{16}$/);assert.match(dbId,/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
 assert.notEqual(parseInt(worker.slice(-8),16),76030191,'Do not share the main login limiter namespace');
 assert.ok(!forbiddenDBs.includes(dbId));assert.ok(Number.isSafeInteger(cutoff)&&cutoff>Date.now()&&cutoff<=Date.now()+3600000);
 const record=await verifyPremiumPackage(resolve(sealed)),folder=resolve(output),host='https://'+worker+'.theconfidentphysio.workers.dev';
 await mkdir(folder,{mode:0o700});
 const put=(file,value)=>writeFile(join(folder,file),typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
 const token=()=>randomBytes(32).toString('base64url');
 const secrets={QA_RUN_TOKEN:token(),PREVIEW_PASSWORD:token(),PREVIEW_SESSION_SECRET:token()};
 const accounts=['owner','member'].map(role=>({id:role==='owner'?'preview-owner':'premium-fictional-member',email:'premium-fictional-'+role+'@example.invalid',role,password:token()}));
 const sql=new DatabaseSync(':memory:');
 try{
  const names=await readdir('drizzle');
  for(let n=0;n<=8;n++){const files=names.filter(f=>f.startsWith(String(n).padStart(4,'0')+'_'));assert.equal(files.length,1);sql.exec(await readFile('drizzle/'+files[0],'utf8'));}
  for(const f of ['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql'])sql.exec(await readFile('drizzle/'+f,'utf8'));
  assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='account_career_preferences'").get().n,0);
  const ddl=sql.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type='table' DESC").all().map(x=>x.sql+';');
  const quote=x=>"'"+String(x).replaceAll("'","''")+"'",now=Date.now();
  const seed=accounts.map(a=>{const salt=randomBytes(16),hash=pbkdf2Sync(a.password,salt,100000,32,'sha256');return 'INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES('+[a.id,a.email,'Fictional premium release',a.role,hash.toString('base64url'),salt.toString('base64url'),100000,now,now].map(quote).join(',')+');';});
  sql.exec(seed.join('\n'));await put('seed.sql',[...ddl,...seed].join('\n'));
 }finally{sql.close();}
 await put('secrets.json',secrets);await put('client.json',{host,token:secrets.QA_RUN_TOKEN,gate:secrets.PREVIEW_PASSWORD,accounts,cutoff});
 await cp(join(sealed,'full-assets'),join(folder,'assets'),{recursive:true,force:false,errorOnExist:true});
 const allowed=[...Object.keys(record.backing),'/','/api/account','/api/account/export','/api/account/delete','/api/workspace','/api/career-preference','/api/research','/api/membership','/__preview/login','/__preview/account/login'];
 const raw=Object.fromEntries(Object.keys(record.backing).map(p=>['/__qa/premium-baseline'+p,mappedAssetPath(p)]));
 const wrapperHashes={};
 for(const phase of ['rollback','candidate']){
  await mkdir(join(folder,phase),{mode:0o700});
  for(const file of premiumModules)await cp(join(sealed,phase,file),join(folder,phase,file),{force:false,errorOnExist:true});
  const code=`import exact from './index.mjs';
const host=${JSON.stringify(host)},main='https://physiosidekick-preview.theconfidentphysio.workers.dev',phase=${JSON.stringify(phase)},cutoff=${cutoff};
const allowed=new Set(${JSON.stringify(allowed)}),raw=${JSON.stringify(raw)};
const no=()=>new Response(null,{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
function match(a,b){if(!/^[A-Za-z0-9_-]{43}$/.test(a)||!/^[A-Za-z0-9_-]{43}$/.test(b))return false;let v=0;for(let i=0;i<43;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;}
export default {async fetch(req,env,ctx){
 const u=new URL(req.url),path=u.pathname;
 if(u.origin!==host||u.search||Date.now()>=cutoff||!match(req.headers.get('x-sidekick-qa')??'',env.QA_RUN_TOKEN??''))return no();
 if(Object.hasOwn(raw,path)&&req.method==='GET'){
  const r=await env.ASSETS.fetch(new Request(host+raw[path]));const h=new Headers(r.headers);h.set('cache-control','private, no-store');h.set('x-robots-tag','noindex, nofollow');h.set('x-sidekick-qa-phase',phase);return new Response(r.body,{status:r.status,headers:h});
 }
 if(!allowed.has(path)||!(['GET','HEAD'].includes(req.method)||req.method==='PUT'&&['/api/workspace','/api/career-preference'].includes(path)||req.method==='POST'&&['/__preview/login','/__preview/account/login','/api/account/delete','/api/research'].includes(path)))return no();
 const h=new Headers(req.headers);h.delete('x-sidekick-qa');for(const k of [...h.keys()])if(k.startsWith('oai-authenticated-')||k==='authorization')h.delete(k);
 if(h.get('origin')===host)h.set('origin',main);
 const result=await exact.fetch(new Request(main+path,{method:req.method,headers:h,body:req.body,duplex:'half',redirect:'manual'}),{
 DB:env.DB,ASSETS:{fetch(r){const x=new URL(r.url);return env.ASSETS.fetch(new Request(host+x.pathname,r));}},
 PREVIEW_OWNER_ID:'preview-owner',ACCOUNT_MODE:'multi',CAREER_PREFERENCE_SYNC:${JSON.stringify(phase==='candidate'?'true':'false')},OPENALEX_PILOT:${JSON.stringify(phase==='candidate'?'true':'false')},CROSSREF_DOI_STATUS:${JSON.stringify(phase==='candidate'?'true':'false')},LIBRARY_PREFERENCE_SYNC:'false',LEARNING_PREFERENCE_SYNC:'false',
 PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:env.PREVIEW_PASSWORD,
 PREVIEW_SESSION_SECRET:env.PREVIEW_SESSION_SECRET,PREVIEW_LOGIN_LIMITER:env.PREVIEW_LOGIN_LIMITER},ctx);
 const headers=new Headers(result.headers);headers.set('x-sidekick-qa-phase',phase);headers.set('x-sidekick-core-module',${JSON.stringify(record.variants[phase].modules['protected-core.mjs'].sha256)});
 return new Response(result.body,{status:result.status,statusText:result.statusText,headers});
}};`;
  await put(phase+'/worker.mjs',code);wrapperHashes[phase]=sha(code);
  await put(phase+'.json',{account_id:'671951196d158c64338d275cbf853653',name:worker,main:join(folder,phase,'worker.mjs'),base_dir:join(folder,phase),no_bundle:true,find_additional_modules:true,rules:[{type:'ESModule',globs:['*.mjs'],fallthrough:true}],compatibility_date:'2026-11-30',compatibility_flags:[],workers_dev:false,preview_urls:false,observability:{enabled:false},assets:{directory:join(folder,'assets'),binding:'ASSETS',run_worker_first:true},d1_databases:[{binding:'DB',database_name:'physiosidekick-premium-db-'+worker.slice(-16),database_id:dbId}],ratelimits:[{name:'PREVIEW_LOGIN_LIMITER',namespace_id:String(parseInt(worker.slice(-8),16)),simple:{limit:5,period:60}}]});
 }
 await put('release.json',record);const fixture={kind:'pinned-flags-off-premium-fixture',releasePin:premiumPin,exactModules:Object.fromEntries(Object.entries(record.variants).map(([p,v])=>[p,v.modules])),wrapperHashes,cutoff,applicationRebuilt:false,optionalCareerTableCreated:false,hostileFlagsCannotEnableCareerOrProviders:true,nativeBrowserAcceptanceEnabled:false};
 await put('fixture-manifest.json',fixture);return fixture;
}
