// Offline integrated fixture only; no provider access or main database references.
import assert from 'node:assert/strict';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {mkdir,writeFile,readFile,readdir,cp} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {openAlexDOIPaper} from '../web/research.js';
import {newTeachingPlan} from '../web/teaching.js';
import {newStudySet,saveStudyCard} from '../web/study.js';
import {newAppraisal,reflectionFromAppraisal} from '../web/appraisal.js';
import {mappedAssetPath,rawPrefix} from './check-full-asset-baseline-hosted.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export async function verifyIntegratedPackage(pkg){
 const record=JSON.parse(await readFile(join(pkg,'release.json')));
 assert.equal(record.candidateSHA256,'f24b970c822892586652805f2462d605ffa102146dce6516f39b748c2117231d');
 assert.equal(record.rollbackSHA256,'50253435b339328f3a66aa0943900d365a31a17c381c4678724e41a0f378ce2f');
 assert.equal(record.manifestSHA256,'735a595c67eec603fd3c635a0c12143dcc4aebcebb7313a41c1fe88fd297a0a1');
 const pinned=JSON.parse(await readFile(new URL('../release/integrated-feature-release-2026-12-10.json',import.meta.url)));
 assert.deepEqual(record,pinned);
 assert.equal(sha(await readFile(join(pkg,'candidate.mjs'))),record.candidateSHA256);
 assert.equal(sha(await readFile(join(pkg,'rollback-floor.mjs'))),record.rollbackSHA256);
 const manifest=JSON.parse(await readFile(join(pkg,'manifest-plan.json'))).requestBody;
 assert.equal(sha(JSON.stringify(manifest)),record.manifestSHA256);
 assert.equal(Object.keys(record.backing).length,64);assert.equal(Object.keys(record.overlays).length,33);
 assert.deepEqual((await readdir(join(pkg,'full-assets'))).sort(),Object.keys(record.backing).map(p=>p.slice(1)).sort());
 for(const [path,spec]of Object.entries(record.backing)){
  const bytes=await readFile(join(pkg,'full-assets',path));assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);
 }
 return record;
}
if(process.argv[1]?.endsWith('prepare-integrated-hosted-fixture.mjs')){
const [dest,worker,dbId,mode,backingRoot]=process.argv.slice(2);
assert.equal(mode,'--full-baseline');
const pkg=resolve(process.env.INTEGRATED_RELEASE_PACKAGE),record=await verifyIntegratedPackage(pkg);
assert.equal(resolve(backingRoot),join(pkg,'full-assets'));
assert.match(worker,/^physiosidekick-research-qa-[a-f0-9]{16}$/);
assert.match(dbId,/^[a-f0-9-]{36}$/);assert.notEqual(dbId,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd');
const folder=resolve(dest),host='https://'+worker+'.theconfidentphysio.workers.dev';
const database='physiosidekick-runtime-qa-'+worker.slice(-16),acceptance=false;
const token=()=>randomBytes(32).toString('base64url');
const auth={QA_RUN_TOKEN:token(),PREVIEW_PASSWORD:token(),PREVIEW_SESSION_SECRET:token()};
const until=Date.now()+60*60_000;
await mkdir(folder,{mode:0o700});
const put=(path,v)=>writeFile(join(folder,path),typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v),{flag:'wx',mode:0o600});
const scratch=new DatabaseSync(':memory:');
try {
 const migrations=(await readdir('drizzle')).filter(x=>/^000[0-8]_.*\.sql$/.test(x)).sort();
 assert.equal(migrations.length,9);
 for(const file of migrations)scratch.exec(await readFile('drizzle/'+file,'utf8'));
 const ddl=scratch.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type='table' DESC").all().map(x=>x.sql+';');
 const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
 const accounts=['owner','member'].map(role=>({id:'fictional-'+role,email:'fictional-'+role+'@example.invalid',password:acceptance?randomBytes(12).toString('hex'):token(),role}));
 const now=Date.now();
 const seed=accounts.map(a=>{
  const salt=randomBytes(16), digest=pbkdf2Sync(a.password,salt,100000,32,'sha256');
  return 'INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES('+[
   a.id,a.email,'Fictional QA',a.role,digest.toString('base64url'),salt.toString('base64url'),100000,now,now
  ].map(quote).join(',')+');';
 });
 const paper=openAlexDOIPaper({id:'https://openalex.org/W1234',title:'Fictional DOI fixture',doi:'10.1234/qa-only'});
 const appraisal={...newAppraisal(paper,'fictional-appraisal'),basis:'abstract',findings:'Fictional finding',nextStep:'Compare another study'};
 const reflection={...reflectionFromAppraisal(appraisal),id:'fictional-reflection',date:acceptance?new Date().toISOString().slice(0,10):'2026-12-06',minutes:15};
 const excluded={id:'excluded',date:'2020-01-01',title:'EXCLUDED-FICTIONAL-RECORD',minutes:15,kind:'Reading',learning:'Fictional old note',action:'Review later'};
 const date=new Date('2026-12-06');
 const source={paperId:paper.id,title:paper.title,citation:'Fictional citation',readingBasis:'notRecorded',retracted:true,attachedAt:date.toISOString()};
 const card=saveStudyCard({id:'fictional-card',question:'What limitation matters?',answer:'Fictional answer.',source,now:date});
 const w=validateWorkspace({...emptyWorkspace(),saved:[paper],appraisals:[appraisal],reflections:[reflection,excluded],
  teachingPlans:[{...newTeachingPlan({},'fictional-plan',date),sources:[source]}],
  studySets:[{...newStudySet('fictional-set',date),cards:[card]}]});
 seed.push('INSERT INTO workspaces(owner_id,data,revision,updated_at) VALUES('+[
  accounts[0].id,JSON.stringify(w),4,new Date(now).toISOString()].map(quote).join(',')+');');
 if(acceptance){
  seed.push('INSERT INTO workspaces(owner_id,data,revision,updated_at) VALUES('+[
   accounts[1].id,JSON.stringify(w),4,new Date(now).toISOString()].map(quote).join(',')+');');
  seed.push('INSERT INTO memberships(owner_id,trial_started_at,trial_ends_at) VALUES('+[
   accounts[1].id,now,until].map(quote).join(',')+');');
 }
 scratch.exec(seed.join('\n'));
 await put('seed.sql',[...ddl,...seed].join('\n'));
 await put('secrets.json',auth);
 await put('client.json',{host,token:auth.QA_RUN_TOKEN,gate:auth.PREVIEW_PASSWORD,accounts,until});
 console.log('Fictional seed prepared.');
}finally{scratch.close();}

let sql=await readFile(join(folder,'seed.sql'),'utf8');sql=sql.replaceAll("'fictional-owner'","'preview-owner'");
for(const file of ['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql'])sql+='\n'+await readFile(join('drizzle',file),'utf8');
const nowPaid=Date.now();sql+=`\nINSERT INTO memberships(owner_id,trial_started_at,trial_ends_at) VALUES('preview-owner',${nowPaid},${nowPaid+3600000});`;
await writeFile(join(folder,'seed.sql'),sql,{mode:0o600});
const client=JSON.parse(await readFile(join(folder,'client.json')));client.accounts[0].id='preview-owner';
await writeFile(join(folder,'client.json'),JSON.stringify(client),{mode:0o600});
await cp(join(pkg,'full-assets'),join(folder,'full-assets'),{recursive:true,errorOnExist:true,force:false});
await put('full-baseline.json',{source:record.featureSource,files:record.backing});
await put('expected.json',{variantSHA:{candidate:record.candidateSHA256,rollback:record.rollbackSHA256},
 footer:Object.fromEntries(Object.entries(record.overlays).map(([p,s])=>[p.slice(1),{sha256:s.sha256,bytes:s.bytes}]))});
const canonical='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const files=[...Object.keys(record.backing).map(mappedAssetPath),'/owner-account.js','/api/account','/api/account/security-status','/favicon.ico','/apple-touch-icon.png','/apple-touch-icon-precomposed.png',
 '/support.html','/privacy.html','/storage.html','/terms.html','/cancellation.html'];
for(const variant of ['candidate','rollback']){
 await mkdir(join(folder,variant),{mode:0o700});
 await cp(join(pkg,variant==='candidate'?'candidate.mjs':'rollback-floor.mjs'),join(folder,variant,'candidate.mjs'));
 const code=`import exact from './candidate.mjs';
const qa=${JSON.stringify(host)},main=${JSON.stringify(canonical)},cutoff=${Date.now()+30*60_000},phase=${JSON.stringify(variant)};
const files=new Set(${JSON.stringify(files)});
const raw=new Map(${JSON.stringify(Object.keys(record.backing).map(p=>[rawPrefix+p,mappedAssetPath(p)]))});
const no=()=>new Response(null,{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow','x-sidekick-qa-phase':phase}});
function match(a,b){if(!/^[A-Za-z0-9_-]{43}$/.test(a)||!/^[A-Za-z0-9_-]{43}$/.test(b))return false;let diff=0;for(let i=0;i<43;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
export default {async fetch(req,env,ctx){
 const u=new URL(req.url),which=u.pathname,method=req.method;
 if(u.origin!==qa||u.search||Date.now()>=cutoff||!match(req.headers.get('x-sidekick-qa')??'',env.QA_RUN_TOKEN??''))return no();
 if(raw.has(which)&&method==='GET'){
  const r=await env.ASSETS.fetch(new Request(qa+raw.get(which)));const h=new Headers(r.headers);
  h.set('cache-control','private, no-store');h.set('x-robots-tag','noindex, nofollow');h.set('x-sidekick-qa-phase',phase);return new Response(r.body,{status:r.status,headers:h});
 }
 if(!(files.has(which)&&['GET','HEAD'].includes(method)||which==='/api/workspace'&&['GET','PUT'].includes(method)||['/__preview/login','/__preview/account/login'].includes(which)&&method==='POST'))return no();
 const h=new Headers(req.headers);h.delete('x-sidekick-qa');for(const k of [...h.keys()])if(k.startsWith('oai-authenticated-')||k==='authorization')h.delete(k);
 if(h.get('origin')===qa)h.set('origin',main);
 const result=await exact.fetch(new Request(main+which,{method,headers:h,body:req.body,duplex:'half',redirect:'manual'}),{
 PREVIEW_OWNER_ID:'preview-owner',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
 PREVIEW_PASSWORD:env.PREVIEW_PASSWORD,PREVIEW_SESSION_SECRET:env.PREVIEW_SESSION_SECRET,PREVIEW_LOGIN_LIMITER:env.PREVIEW_LOGIN_LIMITER,
 ASSETS:{fetch(req){const a=new URL(req.url);return env.ASSETS.fetch(new Request(qa+a.pathname+a.search,req));}},DB:env.DB},ctx);
 const headers=new Headers(result.headers);headers.set('x-sidekick-qa-phase',phase);return new Response(result.body,{status:result.status,statusText:result.statusText,headers});
}};`;
 await put(variant+'/worker.mjs',code);
 await put(variant+'.json',{account_id:'671951196d158c64338d275cbf853653',name:worker,main:join(folder,variant,'worker.mjs'),base_dir:join(folder,variant),
 no_bundle:true,find_additional_modules:true,rules:[{type:'ESModule',globs:['*.mjs'],fallthrough:true}],compatibility_date:'2026-11-30',compatibility_flags:[],
 workers_dev:false,preview_urls:false,observability:{enabled:false},assets:{directory:join(folder,'full-assets'),binding:'ASSETS',run_worker_first:true},
 d1_databases:[{binding:'DB',database_name:database,database_id:dbId}],ratelimits:[{name:'PREVIEW_LOGIN_LIMITER',namespace_id:String(parseInt(worker.slice(-8),16)),simple:{limit:5,period:60}}]});
}
console.log('PREPARED: exact integrated candidate, 64 backing files, 33 overrides and compatible floor; fictional disposable fixture only.');
}
