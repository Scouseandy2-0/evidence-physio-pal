// Offline artifact generation for one short-lived, header-gated QA Worker.
import assert from 'node:assert/strict';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {studentUnits,learningPacks} from '../web/learning-library.js';
import {acceptanceGate} from './private-beta-acceptance-gate.mjs';
import {assetSet,prepareLocalFixture} from './prepare-private-beta-local-fixture.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {openAlexDOIPaper} from '../web/research.js';
import {newTeachingPlan} from '../web/teaching.js';
import {newStudySet,saveStudyCard} from '../web/study.js';
import {newAppraisal,reflectionFromAppraisal} from '../web/appraisal.js';

export const ACCOUNT='671951196d158c64338d275cbf853653';
export const BASE='e989df2520c993fc498a8794a646c5bdd7cb4197';
export const ROLLBACK='bb06f494c52ab5e08174e1f3f94a1587610bacb1';
export const ORIGIN='https://physiosidekick-fixture.example.invalid';
export const workerPattern=/^physiosidekick-research-qa-[a-f0-9]{16}$/;
export const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const PREVIEW_DB='c8e0f027-6af8-420a-891d-5a6bd80b1fbd';
const sha=x=>createHash('sha256').update(x).digest('hex');
const token=()=>randomBytes(32).toString('base64url');

const [dest,worker,dbId,mode]=process.argv.slice(2);
const acceptance=mode==='--acceptance';
assert.ok(process.argv.length===5||process.argv.length===6&&acceptance);
assert.match(worker,workerPattern); assert.match(dbId,uuid); assert.notEqual(dbId,PREVIEW_DB);
const folder=resolve(dest), host='https://'+worker+'.theconfidentphysio.workers.dev';
const database='physiosidekick-runtime-qa-'+worker.slice(-16);
const put=(path,v)=>writeFile(join(folder,path),Buffer.isBuffer(v)||typeof v==='string'?v:JSON.stringify(v,null,2),{flag:'wx',mode:0o600});
const gitFile=path=>execFileSync('git',['show',ROLLBACK+':sidekick/'+path],{maxBuffer:4*1024*1024});
await mkdir(folder,{mode:0o700});
const current=await prepareLocalFixture(join(folder,'candidate'),{protectedHostedQA:true});
let oldAssets;
if(!acceptance){
const old=JSON.parse(gitFile('release/private-beta-learning-source-reader-2026-12-06.json'));
assert.equal(old.deploymentAllowed,false);
assert.equal(old.files['dist-preview/server/index.js'].sha256,current.candidateSHA,'rollback Worker bytes are not equivalent');
oldAssets=await assetSet(name=>['portfolio-exports.js','export-third-party.txt'].includes(name)?readFile('web/'+name):Promise.resolve(gitFile('web/'+name)),old);
await mkdir(join(folder,'rollback','assets'),{recursive:true,mode:0o700});
await writeFile(join(folder,'rollback','candidate.mjs'),await readFile(join(folder,'candidate','candidate.mjs')),{flag:'wx',mode:0o600});
const internal=await readFile(join(folder,'candidate','adapter.mjs'),'utf8');
assert.deepEqual([...oldAssets.keys()].sort(),Object.keys(current.assets).sort(),'rollback allowlist differs');
await put('rollback/adapter.mjs',internal);
await Promise.all([...oldAssets].map(([n,b])=>put('rollback/assets/'+n,b)));
}

const auth={...(acceptance?{}:{QA_RUN_TOKEN:token()}),PREVIEW_PASSWORD:acceptance?randomBytes(15).toString('hex'):token(),PREVIEW_SESSION_SECRET:token()};
const guard=`import internal from './adapter.mjs';
const publicOrigin=${JSON.stringify(host)}, internalOrigin=${JSON.stringify(ORIGIN)};
const cutoff=${Date.now()+30*60_000};
const decline=()=>new Response(null,{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
const encoder=new TextEncoder();
async function equal(a,b){
 if(!/^[A-Za-z0-9_-]{43}$/.test(a)||!/^[A-Za-z0-9_-]{43}$/.test(b))return false;
 const [x,y]=await Promise.all([a,b].map(s=>crypto.subtle.digest('SHA-256',encoder.encode(s))));
 const u=new Uint8Array(x),v=new Uint8Array(y);let diff=0;
 for(let i=0;i<u.length;i++)diff|=u[i]^v[i];
 return diff===0;
}
export default {async fetch(req,env,ctx){
 const url=new URL(req.url);
 if(url.origin!==publicOrigin||Date.now()>cutoff||!await equal(req.headers.get('x-sidekick-qa')??'',env.QA_RUN_TOKEN??''))return decline();
 const h=new Headers(req.headers);h.delete('x-sidekick-qa');
 for(const k of [...h.keys()])if(k.startsWith('oai-authenticated-'))h.delete(k);
 if(h.get('origin')===publicOrigin)h.set('origin',internalOrigin);
 const bound={LOCAL_FIXTURE_ONLY:'true',PREVIEW_PASSWORD:env.PREVIEW_PASSWORD,PREVIEW_SESSION_SECRET:env.PREVIEW_SESSION_SECRET,
 DB:env.DB,ASSETS:env.ASSETS,PREVIEW_LOGIN_LIMITER:env.PREVIEW_LOGIN_LIMITER};
 const mapped=new Request(internalOrigin+url.pathname+url.search,{method:req.method,headers:h,body:req.body,duplex:'half',redirect:'manual'});
 return internal.fetch(mapped,bound,ctx);
}};`;
const until=Date.now()+60*60_000;
const browserGuard=`import candidate from './candidate.mjs';
export default (${acceptanceGate.toString()})(candidate,${JSON.stringify({origin:host,until,
 paths:['/','/favicon.ico','/apple-touch-icon.png','/apple-touch-icon-precomposed.png',...Object.keys(current.assets).map(n=>'/'+n)],
 learning:[...studentUnits.filter(x=>x.id!=='anatomy-evidence').map(x=>'/api/learning/unit/'+x.id),
  ...learningPacks.map(x=>'/api/learning/pack/'+x.id)]})});`;
for (const variant of acceptance?['candidate']:['candidate','rollback']){
 await put(variant+'/worker.mjs',acceptance?browserGuard:guard);
 const bindings={account_id:ACCOUNT,name:worker,main:join(folder,variant,'worker.mjs'),base_dir:join(folder,variant),
  no_bundle:true,find_additional_modules:true,rules:[{type:'ESModule',globs:['*.mjs'],fallthrough:true}],
  compatibility_date:'2026-11-30',compatibility_flags:[],workers_dev:false,preview_urls:false,
  observability:{enabled:false},assets:{directory:join(folder,variant,'assets'),binding:'ASSETS',run_worker_first:true},
  d1_databases:[{binding:'DB',database_name:database,database_id:dbId}],
  ratelimits:[{name:'PREVIEW_LOGIN_LIMITER',namespace_id:String(parseInt(worker.slice(-8),16)),simple:{limit:5,period:60}}]};
 await put(variant+'.json',bindings);
}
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
 await put('expected.json',{worker,database,dbId,sha:current.candidateSHA,
  candidate:current.assets,...(oldAssets?{rollback:Object.fromEntries([...oldAssets].map(([name,b])=>[name,{sha256:sha(b),bytes:b.length}]))}:{})});
 console.log(acceptance?'PREPARED: protected browser candidate and fictional trial workspace.':'PREPARED: candidate and rollback pinned; route disabled in both uploads; fictional schema seeded locally.');
}finally{scratch.close();}
