// Offline builder for one owner-authorised disposable pilot. Never a main uploader.
import assert from 'node:assert/strict';
import {randomBytes,createHash,pbkdf2Sync} from 'node:crypto';
import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {gzipSync} from 'fflate';
import {verifyIntegratedPackage} from './prepare-integrated-hosted-fixture.mjs';

export const pilotSource='c07610eed983aff4ee5b7afad6ee76c038013cfd';
export const forbiddenDBs=['c8e0f027-6af8-420a-891d-5a6bd80b1fbd','4ba4483b-fd98-4b1b-84d6-269021c1d895'];
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function assertApprovedCareerPilot(manifest){
 assert.equal(manifest.workerModuleSHA256,'9f8ec0fafe53a658053b786ff1aad4ebc816bb0e7af9aea116b4a79c27ccc013','Owner-approved corrected core mismatch');
 assert.equal(manifest.careerAPISHA256,'91c7d28c4e582ffd493bc244870aca07e3e0ec9f4e6f9d0725d6fda7d7c3c98a');
 assert.equal(manifest.schemaSHA256,'7e5eedf485863f6d3284786866b75df4ab873093474e966f7787e24428894d04');
 assert.deepEqual(Object.keys(manifest.assets).sort(),['/app.js','/career-pathways.js']);
 assert.equal(manifest.assets['/app.js'].sha256,'ce3f147e9e1c6dbe08e9e72125b9b05ec05a5649e63d5744d2cc8e6faab27cb6');
 assert.equal(manifest.assets['/career-pathways.js'].sha256,'ecf6c75087330fb5bffc20ed5088ed283a6f5975f35f496e31e7e311ea71c5ef');
}
const replace=(source,from,to)=>{assert.equal(source.split(from).length,2,'Sealed patch location changed');return source.replace(from,to);};

export function patchCareerPilot(source,assets){
 // These three exact substitutions retain every byte of the sealed credential,
 // session, preview-gate and deletion implementations. Do not rebuild raw auth.
 source=replace(source,'async function Zb(t,e){let r=new URL(t.url);',
  'async function Zb(t,e){let r=new URL(t.url);if(r.pathname==="/api/career-preference")return careerPilotAPI(t,e);');
 // The accepted typed reader owns /api/workspace. The earlier legacy Zb
 // workspace branch is bypassed for that path; patch its actual response.
 source=replace(source,'account:{id:r,name:c,...P(i)?{learningPreferences:!0}:{}},workspace:',
  'account:{id:r,name:c,...(careerPilotEnabled(i)?{careerPreferences:true}:{}),...P(i)?{learningPreferences:!0}:{}},workspace:');
 source=replace(source,'privacyRequests:l?.results||[]},200,{"content-disposition":',
  'privacyRequests:l?.results||[],preferences:await careerPilotExport(e.DB,i.id)},200,{"content-disposition":');
 const marker='const b=Object.freeze(',start=source.lastIndexOf(marker)+marker.length,end=source.indexOf(');\n const direct=',start);
 assert.ok(start>=marker.length&&end>start);
 const packed=JSON.parse(source.slice(start,end));assert.equal(Object.keys(packed).length,33);
 for(const [name,bytes]of Object.entries(assets)){
  assert.ok(['/app.js','/career-pathways.js'].includes(name));
  packed[name]=['text/javascript',Buffer.from(gzipSync(bytes,{level:9,mtime:0})).toString('base64')];
 }
 const encoded=JSON.stringify(Object.fromEntries(Object.entries(packed).sort(([a],[b])=>a<b?-1:a>b?1:0)));
 return 'import {careerPreferencesAPI as careerPilotAPI,careerPreferencesEnabled as careerPilotEnabled,exportCareerPreference as careerPilotExport} from "./career-api.mjs";\n'+source.slice(0,start)+encoded+source.slice(end);
}

export async function prepareCareerPilot({sealed,output,worker,dbId,cutoff=Date.now()+3600000}){
 assert.match(worker,/^physiosidekick-career-qa-[a-f0-9]{16}$/);
 assert.match(dbId,/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
 assert.ok(!forbiddenDBs.includes(dbId));
 assert.ok(Number.isSafeInteger(cutoff)&&cutoff>Date.now()&&cutoff<=Date.now()+3600000);
 const record=await verifyIntegratedPackage(resolve(sealed));
 const folder=resolve(output),host='https://'+worker+'.theconfidentphysio.workers.dev';
 await mkdir(folder,{mode:0o700});
 const put=(name,value)=>writeFile(join(folder,name),typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
 const assets=Object.fromEntries(await Promise.all(['app.js','career-pathways.js'].map(async name=>['/'+name,await readFile('web/'+name)])));
 const patched=patchCareerPilot((await readFile(join(sealed,'candidate.mjs'))).toString(),assets);
 const api=await build({entryPoints:['worker/career-preferences.js'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',legalComments:'eof'});
 await cp(join(sealed,'full-assets'),join(folder,'assets'),{recursive:true,force:false,errorOnExist:true});
 const credentials=()=>randomBytes(32).toString('base64url');
 const secrets={QA_RUN_TOKEN:credentials(),PREVIEW_PASSWORD:credentials(),PREVIEW_SESSION_SECRET:credentials()};
 const accounts=['owner','member'].map(role=>({id:role==='owner'?'preview-owner':'career-fictional-member',email:'career-fictional-'+role+'@example.invalid',role,password:credentials()}));
 const scratch=new DatabaseSync(':memory:');
 try{
  for(let n=0;n<=8;n++){
   const {readdir}=await import('node:fs/promises');
   const files=(await readdir('drizzle')).filter(f=>f.startsWith(String(n).padStart(4,'0')+'_'));
   assert.equal(files.length,1);scratch.exec(await readFile('drizzle/'+files[0],'utf8'));
  }
  // The sealed version already understands the accepted passkey reader schema;
  // no ceremony or passkey route is exposed by this disposable fixture.
  for(const file of ['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql'])scratch.exec(await readFile('drizzle/'+file,'utf8'));
  scratch.exec(await readFile('db/career-preferences-pilot.sql','utf8'));
  const ddl=scratch.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type='table' DESC").all().map(r=>r.sql+';');
  const quote=s=>"'"+String(s).replaceAll("'","''")+"'",now=Date.now();
  const seed=accounts.map(a=>{
   const salt=randomBytes(16),hash=pbkdf2Sync(a.password,salt,100000,32,'sha256');
   return 'INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES('+[
    a.id,a.email,'Fictional career pilot',a.role,hash.toString('base64url'),salt.toString('base64url'),100000,now,now].map(quote).join(',')+');';
  });
  scratch.exec(seed.join('\n'));await put('seed.sql',[...ddl,...seed].join('\n'));
 }finally{scratch.close();}
 await put('secrets.json',secrets);await put('client.json',{host,token:secrets.QA_RUN_TOKEN,gate:secrets.PREVIEW_PASSWORD,accounts,cutoff});
 const allowed=[...Object.keys(record.backing),'/','/api/account','/api/account/export','/api/account/delete','/api/workspace','/api/career-preference','/__preview/login','/__preview/account/login'];
 for(const phase of ['rollback','candidate']){
  await mkdir(join(folder,phase),{mode:0o700});
  await put(phase+'/protected-core.mjs',patched);await put(phase+'/career-api.mjs',Buffer.from(api.outputFiles[0].contents));
  const code=`import exact from './protected-core.mjs';
const host=${JSON.stringify(host)},main='https://physiosidekick-preview.theconfidentphysio.workers.dev',phase=${JSON.stringify(phase)},cutoff=${cutoff};
const allowed=new Set(${JSON.stringify(allowed)});
const no=()=>new Response(null,{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
function matches(a,b){if(!/^[A-Za-z0-9_-]{43}$/.test(a)||!/^[A-Za-z0-9_-]{43}$/.test(b))return false;let v=0;for(let i=0;i<43;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;}
export default {async fetch(req,env,ctx){
 const url=new URL(req.url),path=url.pathname;
 if(url.origin!==host||url.search||Date.now()>=cutoff||!allowed.has(path)||!matches(req.headers.get('x-sidekick-qa')??'',env.QA_RUN_TOKEN??''))return no();
 if(!(['GET','HEAD'].includes(req.method)||req.method==='PUT'&&path==='/api/career-preference'||req.method==='POST'&&['/__preview/login','/__preview/account/login','/api/account/delete'].includes(path)))return no();
 const headers=new Headers(req.headers);headers.delete('x-sidekick-qa');
 for(const key of [...headers.keys()])if(key.startsWith('oai-authenticated-')||key==='authorization')headers.delete(key);
 if(headers.get('origin')===host)headers.set('origin',main);
 const result=await exact.fetch(new Request(main+path,{method:req.method,headers,body:req.body,duplex:'half',redirect:'manual'}),{
 DB:env.DB,ASSETS:{fetch(req){const u=new URL(req.url);return env.ASSETS.fetch(new Request(host+u.pathname,req));}},
 PREVIEW_OWNER_ID:'preview-owner',ACCOUNT_MODE:'multi',CAREER_PREFERENCE_SYNC:phase==='candidate'?'true':'false',
 PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:env.PREVIEW_PASSWORD,
 PREVIEW_SESSION_SECRET:env.PREVIEW_SESSION_SECRET,PREVIEW_LOGIN_LIMITER:env.PREVIEW_LOGIN_LIMITER},ctx);
 const responseHeaders=new Headers(result.headers);responseHeaders.set('x-sidekick-qa-phase',phase);responseHeaders.set('x-sidekick-qa-module',${JSON.stringify(sha(patched))});
 return new Response(result.body,{status:result.status,statusText:result.statusText,headers:responseHeaders});
}};`;
  await put(phase+'/worker.mjs',code);
  await put(phase+'.json',{account_id:'671951196d158c64338d275cbf853653',name:worker,main:join(folder,phase,'worker.mjs'),base_dir:join(folder,phase),
   no_bundle:true,find_additional_modules:true,rules:[{type:'ESModule',globs:['protected-core.mjs','career-api.mjs'],fallthrough:true}],compatibility_date:'2026-11-30',compatibility_flags:[],workers_dev:false,preview_urls:false,observability:{enabled:false},
   assets:{directory:join(folder,'assets'),binding:'ASSETS',run_worker_first:true},d1_databases:[{binding:'DB',database_name:'physiosidekick-career-db-'+worker.slice(-16),database_id:dbId}],
   ratelimits:[{name:'PREVIEW_LOGIN_LIMITER',namespace_id:String(parseInt(worker.slice(-8),16)),simple:{limit:5,period:60}}]});
 }
 const manifest={kind:'isolated-career-sync-pilot',source:pilotSource,sealedCandidateSHA256:record.candidateSHA256,workerModuleSHA256:sha(patched),
  careerAPISHA256:sha(api.outputFiles[0].contents),schemaSHA256:sha(await readFile('db/career-preferences-pilot.sql')),
  assets:Object.fromEntries(Object.entries(assets).map(([p,b])=>[p,{bytes:b.length,sha256:sha(b)}])),
  wrappers:Object.fromEntries(await Promise.all(['candidate','rollback'].map(async p=>[p,sha(await readFile(join(folder,p,'worker.mjs')))]))),
  sameCodeFlagsOffRollback:true,mainSchemaChanges:false,mainUploads:false,credentialsUnchanged:true,cutoff};
 await put('pilot-manifest.json',manifest);return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 assert.equal(process.argv.length,6);
 const [sealed,output,worker,dbId]=process.argv.slice(2);
 console.log(JSON.stringify(await prepareCareerPilot({sealed,output,worker,dbId}),null,2));
}
