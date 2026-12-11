// One approved sealed flags-off release fixture. No application build or main write.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {readFile,mkdir,writeFile,open} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {forbiddenDBs,sha} from './prepare-career-sync-hosted.mjs';
import {prepareCoreFixture,verifyCorePackage,corePin} from './prepare-core-hosted-fixture.mjs';
import {checkCoreHosted} from './check-core-hosted.mjs';
import {preflightHostedCareerTransport} from './check-career-sync-hosted.mjs';
import {readWhenVersionVisible} from './stage-integrated-inactive.mjs';
import {careerFixtureResponse} from './career-fixture-response.mjs';
const [sealedArg,rootArg,approval]=process.argv.slice(2);
assert.equal(process.argv.length,5);assert.equal(approval,'--approved-one-pinned-core-fixture');
const sealed=resolve(sealedArg),root=resolve(rootArg),account='671951196d158c64338d275cbf853653';
const main='/workers/scripts/physiosidekick-preview',stable='1a4cee63-1ea0-4183-99ac-4ca8c48d0caf';
const suffix=randomBytes(8).toString('hex'),worker='physiosidekick-core-qa-'+suffix,dbName='physiosidekick-core-db-'+suffix,path='/workers/scripts/'+worker;
const origin='https://'+worker+'.theconfidentphysio.workers.dev',pkg=join(root,'package');
await mkdir(root,{mode:0o700});
const proof={kind:'pinned-flags-off-core-hosted',completed:false,additionalSpendGBP:0,mainWrites:false,mainSchemaChanges:false,worker,databaseName:dbName,checks:[],cleanup:{}};
const save=()=>writeFile(join(root,'result.json'),JSON.stringify(proof,null,2)+'\n',{mode:0o600});
const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k))),WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1',CI:'true'};
let token,dbId,attemptedDB=false,attemptedWorker=false,stage='read-only preflight',log;
const cancelled=new AbortController();const stop=()=>cancelled.abort();for(const s of ['SIGINT','SIGTERM','SIGHUP'])process.once(s,stop);
const wr=(...args)=>execFileSync('npx',['--yes','wrangler@4.169.1',...args],{env:{...env,...(token?{CLOUDFLARE_API_TOKEN:token}:{})},encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe']});
const request=async(p,method='GET',body)=>{
 if(method!=='GET'){
  if(method==='POST'&&p==='/d1/database')assert.equal(body.name,dbName);
  else if(p.startsWith('/d1/database/')){assert.ok(dbId&&!forbiddenDBs.includes(dbId));assert.ok(p==='/d1/database/'+dbId&&method==='DELETE'||p==='/d1/database/'+dbId+'/query'&&method==='POST');}
  else assert.ok(p===path&&method==='DELETE'||p===path+'/subdomain'&&method==='POST'||p===path+'/deployments'&&method==='POST','Write outside disposable scope');
  if(method!=='DELETE'&&body?.enabled!==false)assert.equal(cancelled.signal.aborted,false);
 }
 return fetch('https://api.cloudflare.com/client/v4/accounts/'+account+p,{method,body:body===undefined?undefined:JSON.stringify(body),headers:{authorization:'Bearer '+token,'content-type':'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});
};
const api=async(p,method,body)=>{
 return careerFixtureResponse(await request(p,method,body),method);
};
const active=async p=>{const list=await api(p+'/deployments'),row=(list.deployments??list)[0];assert.equal(row.versions.length,1);assert.equal(row.versions[0].percentage,100);return row;};
const listDB=()=>api('/d1/database?per_page=100');
const dbExact=async()=>{assert.ok(dbId&&!forbiddenDBs.includes(dbId));const d=await api('/d1/database/'+dbId);assert.equal(d.uuid,dbId);assert.equal(d.name,dbName);};
const query=async sql=>{await dbExact();const r=await api('/d1/database/'+dbId+'/query','POST',{sql});assert.ok(r.every(x=>x.success===true));return r;};
const snapshot=async()=>{
 const rows=await query("SELECT id FROM accounts ORDER BY id; SELECT name FROM sqlite_master WHERE name IN ('account_career_preferences','account_library_preferences','account_learning_preferences') ORDER BY name; SELECT owner_id,data,revision,updated_at FROM workspaces ORDER BY owner_id;");
 assert.equal(rows.length,3);return {accounts:rows[0].results,optionalTables:rows[1].results,workspaces:rows[2].results};
};
let originalDeployment,originalSettings,originalRoute,floor,candidate;
const mainUnchanged=async()=>{
 assert.deepEqual(await active(main),originalDeployment);assert.deepEqual(await api(main+'/settings'),originalSettings);assert.deepEqual(await api(main+'/subdomain'),originalRoute);
};
const dry=async phase=>{
 const out=join(root,'dry-'+phase);const result=wr('deploy','--dry-run','--config',join(pkg,phase+'.json'),'--outdir',out);await log.write(result);
 for(const file of ['worker.mjs','index.mjs','protected-core.mjs','career-api.mjs'])assert.deepEqual(await readFile(join(out,file)),await readFile(join(pkg,phase,file)));
};
const settings=async version=>{
 const v=await readWhenVersionVisible(()=>api(path+'/versions/'+version));assert.equal(v.id,version);
 const b=v.resources.bindings;assert.deepEqual(b.map(x=>x.name).sort(),['ASSETS','DB','PREVIEW_LOGIN_LIMITER','PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET','QA_RUN_TOKEN'].sort());
 assert.equal(b.find(x=>x.name==='DB').id??b.find(x=>x.name==='DB').database_id,dbId);
 for(const name of ['PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET','QA_RUN_TOKEN'])assert.equal(b.find(x=>x.name===name).type,'secret_text');
 assert.equal(v.resources.script_runtime.compatibility_date,'2026-11-30');assert.deepEqual(v.resources.script_runtime.compatibility_flags??[],[]);
};
const storedCode=async phase=>{
 const r=await request(path+'/content/v2');assert.equal(r.status,200);const form=await r.formData();
 const files=[...form].filter(([,v])=>typeof v!=='string');assert.equal(files.length,4);
 for(const [name,value]of files){assert.ok(['worker.mjs','index.mjs','protected-core.mjs','career-api.mjs'].includes(name));assert.equal(sha(Buffer.from(await value.arrayBuffer())),sha(await readFile(join(pkg,phase,name))));}
};
const ready=async phase=>{
 const client=JSON.parse(await readFile(join(pkg,'client.json')));
 for(let i=0;i<25;i++){
  const r=await fetch(origin+'/api/workspace',{headers:{'x-sidekick-qa':client.token},redirect:'manual',signal:AbortSignal.timeout(8000)});
  if(r.status===401&&r.headers.get('x-sidekick-qa-phase')===phase)return;
  assert.ok([401,404,503].includes(r.status));await new Promise(r=>setTimeout(r,1000));
 }throw Error('Exact fixture phase not observed');
};
try{
 log=await open(join(root,'private-cli.log'),'wx',0o600);
 const auth=JSON.parse(wr('auth','token','--json'));assert.equal(auth.type,'oauth');token=auth.token;
 const a=await api('');assert.equal(a.id,account);assert.equal(a.name,'Project Sherlock');
 originalDeployment=await active(main);assert.deepEqual(originalDeployment.versions,[{version_id:stable,percentage:100}]);
 originalSettings=await api(main+'/settings');originalRoute=await api(main+'/subdomain');assert.equal(originalRoute.enabled,true);assert.equal(originalRoute.previews_enabled,false);
 assert.equal(originalSettings.compatibility_date,'2026-11-30');assert.deepEqual(originalSettings.compatibility_flags,[]);
 const mainBindings=new Map(originalSettings.bindings.map(b=>[b.name,b]));assert.equal(mainBindings.size,15);
 assert.equal(mainBindings.get('DB').id??mainBindings.get('DB').database_id,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd');
 assert.equal(mainBindings.get('ACCOUNT_MODE').text,'multi');
 for(const name of ['PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY'])assert.equal(mainBindings.get(name).text,'false');
 for(const name of ['CAREER_PREFERENCE_SYNC','LIBRARY_PREFERENCE_SYNC','LEARNING_PREFERENCE_SYNC','OPENALEX_PILOT','CROSSREF_DOI_STATUS','DOI_WORKSPACE'])assert.ok(!mainBindings.has(name)||mainBindings.get(name).text==='false');
 const workers=await api('/workers/scripts');assert.ok(!workers.some(w=>w.id===worker));const dbs=await listDB();assert.ok(dbs.length<10&&!dbs.some(d=>d.name===dbName));
 assert.equal((await fetch(origin+'/',{redirect:'manual',signal:AbortSignal.timeout(8000)})).status,404);
 stage='browser transport preflight';proof.transportPreflight=await preflightHostedCareerTransport(origin);
 const accepted=await verifyCorePackage(sealed);proof.releasePin=corePin;proof.applicationRebuilt=false;
 stage='create isolated database';attemptedDB=true;const made=await api('/d1/database','POST',{name:dbName});dbId=made.uuid;assert.equal(made.name,dbName);await dbExact();proof.databaseId=dbId;await save();
 proof.manifest=await prepareCoreFixture({sealed,output:pkg,worker,dbId});assert.equal(proof.manifest.releasePin,corePin);await dry('rollback');await dry('candidate');
 stage='seed fictional database';await query(await readFile(join(pkg,'seed.sql'),'utf8'));
 stage='deploy protected flags-off floor';attemptedWorker=true;await log.write(wr('deploy','--config',join(pkg,'rollback.json'),'--secrets-file',join(pkg,'secrets.json')));
 floor=(await active(path)).versions[0].version_id;proof.floor=floor;await settings(floor);await storedCode('rollback');
 assert.equal((await api(path+'/subdomain')).enabled,false);
 stage='upload protected flags-off candidate';await log.write(wr('versions','upload','--config',join(pkg,'candidate.json')));
 const versions=await api(path+'/versions?per_page=100');candidate=(versions.items??versions)[0].id;assert.notEqual(candidate,floor);proof.candidate=candidate;await settings(candidate);await storedCode('candidate');
 await mainUnchanged();stage='activate disposable candidate';await api(path+'/deployments','POST',{strategy:'percentage',versions:[{version_id:candidate,percentage:100}]});
 assert.equal((await active(path)).versions[0].version_id,candidate);await api(path+'/subdomain','POST',{enabled:true,previews_enabled:false});await ready('candidate');
 assert.equal((await fetch(origin+'/',{redirect:'manual',signal:AbortSignal.timeout(8000)})).status,404);proof.checks.push('anonymous disposable URL denied; four exact stored modules, six bindings and fictional D1 verified for both versions');await save();
 stage='targeted hosted browser verification';
 proof.journey=await checkCoreHosted(pkg,{snapshot,onCheckpoint:async partial=>{proof.journeyPartial=partial;await save();},switchToFloor:async()=>{
  await mainUnchanged();assert.equal((await active(path)).versions[0].version_id,candidate);
  await api(path+'/deployments','POST',{strategy:'percentage',versions:[{version_id:floor,percentage:100}]});
  assert.equal((await active(path)).versions[0].version_id,floor);await ready('rollback');proof.rollbackTransitionVerified=true;
 }});
 await mainUnchanged();proof.completed=proof.journey.completed===true;await save();
}catch(e){if(e.pilotPartialProof)proof.journeyPartial=e.pilotPartialProof;proof.failure={stage,type:e.name,...(e.pilotStage?{browserStage:e.pilotStage,cause:e.pilotCause}:{}),...(e.providerStatus?{providerStatus:e.providerStatus,providerCodes:e.providerCodes}:{}),...(e.name==='AssertionError'?{assertion:e.message.slice(0,300)}:{})};await writeFile(join(root,'failure-private.txt'),e.privateCause??e.stack??e.message,{flag:'wx',mode:0o600});console.error('STOP: '+stage);}
finally{
 if(token){
  let cleanupStage;
  const cleanupError=(resource,e)=>{
   (proof.cleanup.errors??=[]).push({resource,stage:cleanupStage,type:e.name,
    ...(e.providerStatus?{providerStatus:e.providerStatus,providerCodes:e.providerCodes}:{}),
    ...(e.name==='AssertionError'?{assertion:e.message.slice(0,200)}:{})});
  };
  if(attemptedWorker)try{
   cleanupStage='disable disposable route';
   await api(path+'/subdomain','POST',{enabled:false,previews_enabled:false});assert.equal((await api(path+'/subdomain')).enabled,false);
   proof.cleanup.disposableRouteDisabled=true;
   cleanupStage='delete disposable Worker';await api(path,'DELETE');
   cleanupStage='verify Worker inventory absence';assert.ok(!(await api('/workers/scripts')).some(w=>w.id===worker));
   proof.cleanup.workerAbsentFromInventory=true;
   cleanupStage='verify removed fixture URL';
   assert.equal((await fetch(origin+'/',{redirect:'manual',signal:AbortSignal.timeout(8000)})).status,404);proof.cleanup.workerRemoved=true;
  }catch(e){proof.cleanup.workerRemoved=false;cleanupError('worker',e);}
  if(attemptedDB)try{
   cleanupStage='verify Worker detached before database deletion';
   assert.ok(!attemptedWorker||proof.cleanup.workerAbsentFromInventory);
   if(!dbId){const matches=(await listDB()).filter(d=>d.name===dbName);assert.ok(matches.length<=1);dbId=matches[0]?.uuid;}
   if(dbId){cleanupStage='confirm exact disposable database';await dbExact();cleanupStage='delete disposable database';await api('/d1/database/'+dbId,'DELETE');}
   cleanupStage='verify database inventory absence';
   assert.ok(!(await listDB()).some(d=>d.name===dbName||d.uuid===dbId));proof.cleanup.databaseRemoved=true;
  }catch(e){proof.cleanup.databaseRemoved=false;cleanupError('database',e);}
  if(originalDeployment)try{await mainUnchanged();proof.cleanup.mainDeploymentAndSettingsUnchanged=true;}catch{proof.cleanup.mainDeploymentAndSettingsUnchanged=false;}
  // Logout without CLOUDFLARE_API_TOKEN so the official OAuth session is revoked.
  const old=token;token=null;try{wr('logout');proof.cleanup.oauthLogout=true;}catch{proof.cleanup.oauthLogout=false;}
  try{wr('auth','token','--json');proof.cleanup.localCredentialsAbsent=false;}catch(e){proof.cleanup.localCredentialsAbsent=String(e.stderr??'').includes('Not logged in');}
  try{const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account,{headers:{authorization:'Bearer '+old},redirect:'error',signal:AbortSignal.timeout(12000)}),x=await r.json();proof.cleanup.revokedTokenStatus=r.status;proof.cleanup.revokedTokenCodes=(x.errors??[]).map(e=>e.code);proof.cleanup.serverOAuthRevocationVerified=[401,403].includes(r.status)&&x.success===false&&proof.cleanup.revokedTokenCodes.some(c=>[9109,9106,9107,10000,10001].includes(c));}catch{proof.cleanup.serverOAuthRevocationVerified=false;}
 }
 await log?.close();await save();for(const s of ['SIGINT','SIGTERM','SIGHUP'])process.off(s,stop);
}
proof.hostedVerified=proof.completed&&['workerRemoved','databaseRemoved','mainDeploymentAndSettingsUnchanged','oauthLogout','localCredentialsAbsent','serverOAuthRevocationVerified'].every(k=>proof.cleanup[k]===true);
await save();console.log(JSON.stringify(proof,null,2));if(!proof.hostedVerified)process.exitCode=1;
