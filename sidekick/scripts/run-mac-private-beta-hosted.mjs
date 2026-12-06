// Explicit, bounded operator session. No mutations against incumbent or any pre-existing fixture.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import {readFile,mkdir,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createInterface} from 'node:readline/promises';
import {checkAcceptanceAccess} from './check-private-beta-acceptance-access.mjs';
import {checkMainScopedHostedDelta} from './check-main-scoped-hosted-delta.mjs';
import {checkPriorFullBaselineRun,fixtureReadiness,safeFailedStep} from './full-baseline-rollback-guard.mjs';
import {checkFullAssetBaseline} from './check-full-asset-baseline-hosted.mjs';
import {verify} from './check-private-beta-hosted.mjs';

const CF='671951196d158c64338d275cbf853653', main='physiosidekick-preview';
const incumbent='49165ebf-543b-4a10-be51-1a5bab44eb19';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const WATCH=AbortSignal.timeout;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const token=process.env.CLOUDFLARE_API_TOKEN;
const rollbackRetry=process.argv[2]==='--verify-one-full-asset-rollback';
const full=rollbackRetry||process.argv[2]==='--verify-one-full-asset-baseline';
assert.equal(process.argv.length,rollbackRetry?6:full?5:4);
const earlier=rollbackRetry?checkPriorFullBaselineRun(JSON.parse(await readFile(process.argv[5],'utf8'))):null;
const scopedAcceptance=process.argv[2]==='--accept-one-scoped-private-worker-and-d1';
const acceptance=scopedAcceptance||process.argv[2]==='--accept-one-private-worker-and-d1';
const delta=full||process.argv[2]==='--verify-one-scoped-release-delta';
assert.ok(acceptance||delta||process.argv[2]==='--approve-one-fresh-worker-and-d1');
if(acceptance)assert.equal(process.stdin.isTTY,true,'Protected acceptance needs a live operator Terminal.');
const prepArgs=full?['--full-baseline',resolve(process.argv[4])]:acceptance?['--acceptance']:[];
const preparation=delta||scopedAcceptance?'scripts/prepare-main-scoped-delta-hosted.mjs':'scripts/prepare-private-beta-hosted.mjs';
assert.match(token??'',/^[A-Za-z0-9_-]{35,100}$/);
const basedir=resolve(process.argv[3]);
await mkdir(basedir,{mode:0o700});
const pkg=join(basedir,'pkg');
const suffix=randomBytes(8).toString('hex');
const worker='physiosidekick-research-qa-'+suffix, name='physiosidekick-runtime-qa-'+suffix;
const origin='https://'+worker+'.theconfidentphysio.workers.dev';
const scripts='/workers/scripts/';
const path=scripts+worker;
const db='/d1/database';
const sub=path+'/subdomain';
const receipt={kind:full?'protected-full-asset-baseline':scopedAcceptance?'protected-scoped-browser-acceptance':delta?'protected-main-scoped-delta':acceptance?'protected-private-beta-acceptance-session':'protected-private-beta-qa',hostedVerified:false,scope:'fictional disposable resources only',before:null,
 candidate:null,rollback:null,...(acceptance?{accessVerified:false,personalAcceptance:'not-assessed-by-script'}:{}),temporaryWorkerRemoved:false,temporaryDatabaseRemoved:false,after:null,...(earlier?{priorCandidateEvidence:earlier}:{})};
let dbId,attemptedCreate=false,attemptedUpload=false,workerProved=false,workerRemoved=false,stop=false,phase='read-only preflight';
const operatorStop=new AbortController();
for(const signal of ['SIGHUP','SIGINT','SIGTERM'])process.once(signal,()=>{stop=true;operatorStop.abort();});
const must=()=>assert.equal(stop,false,'Interrupted');
const cliEnv={PATH:process.env.PATH,HOME:process.env.HOME,CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:CF,
 WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:join(basedir,'private-wrangler.log'),CI:'true',NO_COLOR:'1'};
const wr=(...args)=>execFileSync('npx',['--yes','wrangler@4.169.1',...args],{
 cwd:process.cwd(),env:cliEnv,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024,timeout:120000});
async function api(p,method='GET',value){
 const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+CF+p,{method,redirect:'error',signal:WATCH(12000),
  headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:value===undefined?undefined:JSON.stringify(value)});
 if(method==='DELETE'&&r.ok&&r.status===204)return true;
 const x=await r.json();
 assert.ok(r.ok&&x.success===true,'Cloudflare API status '+r.status);
 return x.result;
}
const listDb=()=>api(db+'?per_page=100');
const active=who=>{
 assert.ok(who===main||who===worker);
 const x=JSON.parse(wr('deployments','status','--name',who,'--json'));
 assert.equal(x.versions?.length,1); assert.equal(x.versions[0].percentage,100);
 const v=x.versions[0].version_id;assert.match(v,uuid);return v;
};
const routes=async enabled=>{
 const read=await api(sub);
 assert.equal(read.enabled,enabled);assert.equal(read.previews_enabled,false);
};
const offline=async()=>{
 for(let i=0;i<8;i++){
  const r=await fetch(origin+'/app.js',{redirect:'manual',signal:WATCH(6000)});
  if(r.status===404)return;
  await sleep(1500);
 }
 throw Error('Route still responded');
};
async function exactDatabase(){
 const byId=await api(db+'/'+dbId);
 assert.equal(byId.uuid,dbId);assert.equal(byId.name,name);
 assert.notEqual(dbId,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd');
}
async function versionSettings(version,variant){
 const config=JSON.parse(await readFile(join(pkg,variant+'.json'),'utf8'));
 const payload=JSON.parse(wr('versions','view',version,'--config',join(pkg,variant+'.json'),'--json'));
 const v=payload.result??payload;assert.equal(v.id,version);
 const resources=v.resources??{};
 const runtime=resources.script_runtime, b=resources.bindings;
 assert.equal(runtime?.compatibility_date?.slice(0,10),'2026-11-30');
 assert.deepEqual(runtime.compatibility_flags??[],[]);
 const secretNames=acceptance?['PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET']:['QA_RUN_TOKEN','PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET'];
 const names=['ASSETS','DB','PREVIEW_LOGIN_LIMITER',...secretNames];
 assert.deepEqual(b.map(x=>x.name).sort(),names.sort());
 const d=b.find(x=>x.name==='DB');
 assert.equal(d.type,'d1');assert.equal(d.id??d.database_id,dbId);
 assert.equal(b.find(x=>x.name==='ASSETS').type,'assets');
 const limiter=b.find(x=>x.name==='PREVIEW_LOGIN_LIMITER');
 assert.equal(limiter.type,'ratelimit');
 assert.equal(String(limiter.namespace_id),config.ratelimits[0].namespace_id);
 assert.equal(limiter.simple?.limit,5);assert.equal(limiter.simple?.period,60);
 for(const key of secretNames)assert.equal(b.find(x=>x.name===key).type,'secret_text');
}
async function dry(variant,artifact,out){
 const cfg=join(artifact,variant+'.json');
 const pinned=JSON.parse(await readFile(join(artifact,'expected.json'),'utf8'));
 wr('deploy','--dry-run','--config',cfg,'--outdir',out);
 for(const f of (delta||scopedAcceptance?['candidate.mjs','worker.mjs']:['candidate.mjs','adapter.mjs','worker.mjs'])){
  const built=await readFile(join(out,f)),expected=await readFile(join(artifact,variant,f));
  assert.deepEqual(built,expected);
  if(f==='candidate.mjs')assert.equal(createHash('sha256').update(built).digest('hex'),delta||scopedAcceptance?pinned.variantSHA[variant]:pinned.sha);
 }
}
async function deploy(variant,prior){
 must();
 const step=detail=>{if(full)phase=variant+': '+detail;};
 step('packaging dry run');
 const cfg=join(pkg,variant+'.json');
 await dry(variant,pkg,join(basedir,'dry-'+variant));
 if(variant==='rollback'){
  step('prior deployment readback');
  assert.equal(active(worker),prior);
  step('disable disposable route');
  await api(sub,'POST',{enabled:false,previews_enabled:false});
  await routes(false);
 }
 must();
 attemptedUpload=true;
 step('deploy disposable version');
 wr('deploy','--config',cfg,'--secrets-file',join(pkg,'secrets.json'));
 step('active version readback');
 const version=active(worker);
 assert.notEqual(version,incumbent);assert.notEqual(version,prior);
 step('confirm no route during settings verification');
 await routes(false);
 step('version settings and fictional D1 binding');
 await versionSettings(version,variant);
 workerProved=true;
 must();
 step('enable protected disposable route');
 await api(sub,'POST',{enabled:true,previews_enabled:false});
 await routes(true);
 assert.equal(active(worker),version);
 const c=JSON.parse(await readFile(join(pkg,'client.json'),'utf8'));
 step('wait for exact fixture phase at edge');
 let ready=false;
 for(let i=0;i<(full?30:15);i++){
  must();
  const r=await fetch(origin+'/app.js',{headers:acceptance?{}:{'x-sidekick-qa':c.token},redirect:'manual',signal:WATCH(6000)});
  if(full){
   if(fixtureReadiness(r.status,r.headers.get('x-sidekick-qa-phase'),variant)==='ready'){ready=true;break;}
  }else{
   if(r.status===401){ready=true;break;}
   assert.equal(r.status,404);
  }
  await sleep(2000);
 }
 assert.ok(ready,'Route not ready inside safety window');
 if(acceptance){
  const {host,gate,member}=await checkAcceptanceAccess(pkg);
  if(scopedAcceptance){
   const pinned=JSON.parse(await readFile(join(pkg,'expected.json'),'utf8'));
   receipt.scopedCandidateSHA256=pinned.variantSHA.candidate;
   receipt.liveAssetInventoryVerified=false;
  }
  receipt.accessVerified=true;
  console.log('PRIVATE ACCEPTANCE READY. Do not share this local output.');
  console.log('URL: '+host+'\nPreview password: '+gate+'\nFictional email: '+member.email+'\nFictional account password: '+member.password);
  console.log('Open the same URL on MacBook and iPhone. Leave Terminal open. Return here and press Enter to close the test copy.');
 }else if(delta){
  const exhaustive=full&&(!rollbackRetry||variant==='rollback');
  const send=full?async req=>{
   const r=await fetch(req,{signal:WATCH(15000)});
   if(r.status!==404&&req.headers.has('x-sidekick-qa'))assert.equal(r.headers.get('x-sidekick-qa-phase'),variant);
   return r;
  }:undefined;
  if(exhaustive){step('63 asset hashes and protection');console.log(await checkFullAssetBaseline(pkg,send));}
  step('fictional sign-in and workspace transition');
  console.log(await checkMainScopedHostedDelta(pkg,variant,send,{full:exhaustive}));
 }
 else console.log(await verify(pkg,variant));
 step('post-check active version and route');
 await routes(true);
 assert.equal(active(worker),version);
 return version;
}
let rc=0;
try{
 const account=await api('');
 assert.equal(account.id,CF);assert.equal(account.name,'Project Sherlock');
 receipt.before=active(main);assert.equal(receipt.before,incumbent);
 if(delta||scopedAcceptance){
  const route=await api('/workers/scripts/'+main+'/subdomain'); // read-only for main
  assert.equal(route.enabled,true);assert.equal(route.previews_enabled,false);
  receipt.mainWorkersDevPreviewURLsOff=true; // workers.dev setting only, not zone routes
 }
 const workers=await api('/workers/scripts');assert.ok(Array.isArray(workers));
 assert.ok(!workers.some(x=>x.id===worker));
 assert.equal((await fetch(origin+'/app.js',{redirect:'manual',signal:WATCH(6000)})).status,404);
 const prior=await listDb();assert.ok(Array.isArray(prior)&&prior.length<10&&!prior.some(x=>x.name===name));
 // Verify complete local preparation with a sentinel ID before there are any remote writes.
 phase='local package validation';
 const local=join(basedir,'preflight');
 execFileSync(process.execPath,[preparation,local,worker,'11111111-1111-4111-8111-111111111111',...prepArgs],{stdio:'pipe'});
 for(const variant of (acceptance?['candidate']:['candidate','rollback']))await dry(variant,local,join(local,'dry-'+variant));
 await rm(local,{recursive:true});
 console.log('PREFLIGHT PASSED: account, incumbent, free-tier slot and local artifacts.');
 must();
 phase='disposable database';
 attemptedCreate=true;
 const made=await api(db,'POST',{name});
 assert.equal(made.name,name);assert.match(made.uuid,uuid);dbId=made.uuid;
 await exactDatabase();
 execFileSync(process.execPath,[preparation,pkg,worker,dbId,...prepArgs],{stdio:'pipe'});
 must();
 wr('d1','execute','DB','--remote','--config',join(pkg,'candidate.json'),'--file',join(pkg,'seed.sql'),'--yes');
 phase=acceptance?'protected browser access check':'candidate QA';
 receipt.candidate=await deploy('candidate',null);
 await exactDatabase();
 if(acceptance){
  phase='owner acceptance window';
  const until=JSON.parse(await readFile(join(pkg,'client.json'),'utf8')).until;
  const left=until-Date.now()-120000;
  assert.ok(left>0,'Acceptance window already expired.');
  const timeout=AbortSignal.timeout(left);
  const prompt=createInterface({input:process.stdin,output:process.stdout,terminal:true});
  prompt.on('SIGINT',()=>{stop=true;operatorStop.abort();});
  try{await prompt.question('Press Enter when finished (or the fixture will close automatically): ',
   {signal:AbortSignal.any([timeout,operatorStop.signal])});}
  catch(err){if(!timeout.aborted&&!operatorStop.signal.aborted)throw err;}
  finally{prompt.close();}
 }else{
  phase='same-database rollback QA';
  receipt.rollback=await deploy('rollback',receipt.candidate);
  await exactDatabase();
 }
}catch(error){
 if(full)receipt.failure={phase,...safeFailedStep(error)};
 rc=1;console.error('STOP at '+phase+'. Starting guarded cleanup.');
}finally{
 if(attemptedUpload){
  try{
   assert.equal(workerProved,true);
   await api(sub,'POST',{enabled:false,previews_enabled:false}); await routes(false); await offline();
   await api(path,'DELETE'); // no force option
   const remaining=await api('/workers/scripts');assert.ok(Array.isArray(remaining)&&!remaining.some(w=>w.id===worker));
   await offline();workerRemoved=true;
  }catch{rc=1;console.error('STOP: temporary Worker removal not verified. Retaining its database.');}
 }
 if(attemptedCreate){
  try{
   assert.ok(!attemptedUpload||workerRemoved);
   assert.ok(dbId);await exactDatabase();
   await api(db+'/'+dbId,'DELETE');
   const remaining=await listDb();assert.ok(Array.isArray(remaining)&&!remaining.some(d=>d.uuid===dbId||d.name===name));
   receipt.temporaryDatabaseRemoved=true;
  }catch{rc=1;console.error('STOP: temporary D1 removal not verified. Do not rerun until reconciled.');}
 }
 receipt.temporaryWorkerRemoved=workerRemoved;
 if(receipt.before)try{receipt.after=active(main);assert.equal(receipt.after,incumbent);
  if(delta||scopedAcceptance){const route=await api('/workers/scripts/'+main+'/subdomain'); assert.equal(route.enabled,true);assert.equal(route.previews_enabled,false);}
 }
 catch{rc=1;console.error('STOP: main preview readback did not match. Main was never a write target.');}
 if(stop&&!acceptance)rc=1;
 receipt.hostedVerified=rc===0&&Boolean(receipt.candidate&&(acceptance?receipt.accessVerified:receipt.rollback)&&workerRemoved&&receipt.temporaryDatabaseRemoved&&receipt.after);
 if(full&&receipt.hostedVerified){
  const pins=JSON.parse(await readFile(new URL('../release/full-asset-baseline-v1.json',import.meta.url)));
  Object.assign(receipt,{backingAssetsPerVersion:63,effectiveOverlayAssets:32,candidateAssetsVerifiedIn:earlier?'prior pinned disposable run':'this disposable run',baselineManifestSHA256:pins.assetManifestSha256,
   baselineCandidateSHA256:pins.candidateSHA256,typedRollbackSHA256:pins.typedRollbackSHA256,
   legacyInventoryProved:false,mainWriteAllowed:false});
 }
 if(attemptedUpload||attemptedCreate)Object.assign(receipt,{temporaryWorker:worker,temporaryDatabase:name,databaseId:dbId??null});
 await writeFile(join(basedir,'redacted-result.json'),JSON.stringify(receipt,null,2),{mode:0o600,flag:'wx'});
 // Remove only private files/subdirectories created under the new run directory.
 for(const p of ['pkg','preflight','dry-candidate','dry-rollback','private-wrangler.log'])
  await rm(join(basedir,p),{recursive:true,force:true});
 console.log(receipt.hostedVerified?(acceptance?'ACCEPTANCE FIXTURE CLOSED: cleanup verified; main preview unchanged. Report your device results separately.':delta?'SCOPED DELTA COMPLETE: footer, typed rollback and cleanup verified; main preview unchanged.':'PROTECTED QA COMPLETE: rollback and cleanup verified; main preview unchanged.'):
  'NO PASS: see the local redacted result for actual observations.');
 process.exitCode=receipt.hostedVerified?0:1;
}
