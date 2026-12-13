// Inert provider transport. No Cloudflare CLI, credentials or internet.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm,appendFile,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import * as cp from 'node:child_process';import {syncBuiltinESMExports} from 'node:module';
import {R6FixtureRESTAdapter,RecoveryJournal,ACCOUNT,prepareAdapter,recoveryDecision,makeRESTTransport} from '../scripts/r6-fixture-rest-adapter.mjs';
const output=process.argv[2],sealed=resolve(process.argv[3]);assert.ok(output&&sealed);
let networkAttempts=0,cliAttempts=0;globalThis.fetch=async()=>{networkAttempts++;throw Error('REAL_NETWORK_FORBIDDEN');};
// Fail every standard process-spawn route, even if a future import adds one.
const child=cp.default,original={};for(const k of ['spawn','spawnSync','exec','execSync','execFile','execFileSync','fork']){original[k]=child[k];child[k]=()=>{cliAttempts++;throw Error('REAL_CLI_FORBIDDEN');};}syncBuiltinESMExports();
const root=await mkdtemp(join(tmpdir(),'r6-rest-offline-')),passed=[],failed=[];const run=async(id,fn)=>{try{await fn();passed.push(id);}catch(e){failed.push({id,type:e.name,classification:e.safeCode??null});}};
const W='abcdef0123456789abcdef0123456789',D='22222222-2222-4222-8222-222222222222',F='33333333-3333-4333-8333-333333333333',C='44444444-4444-4444-8444-444444444444';
const existingDB='c8e0f027-6af8-420a-891d-5a6bd80b1fbd',otherW='bcdef0123456789abcdef0123456789a';
const bootstrap=await prepareAdapter({sealed,root:join(root,'prepared'),transport:Object.assign(async()=>{throw Error('PREPARE_MUST_NOT_USE_TRANSPORT');},{offline:true}),approval:{}});
const identity=bootstrap.adapter.identity;await bootstrap.journal.close();const folder=bootstrap.folder,fixture=JSON.parse(await readFile(join(folder,'fixture-manifest.json'))),record=JSON.parse(await readFile(join(folder,'release.json')));
const expectedMigrations=JSON.parse(await readFile(new URL('./candidates/billing-operational-migration-plan-2026-12-12.json',import.meta.url))).baseline.map(x=>({name:x.name}));
const clone=x=>structuredClone(x),envelope=result=>({success:true,errors:[],result}),list=result=>({...envelope(result),result_info:{page:1,total_pages:1,total_count:result.length}});
let serial=0;
async function scenario(options={}){
 const calls=[],counts={},state=clone(identity),journalFolder=join(root,'journal-'+serial++);
 const journal=await RecoveryJournal.create(journalFolder,Object.fromEntries(Object.entries(identity).filter(([k])=>k!=='sealed')));
 let worker=null,db=null,versions={},active=null,route=false,table=false,time=Date.now();
 const transport=Object.assign(async req=>{
  const {method='GET',body}=req,p=req.path.replace('/accounts/'+ACCOUNT,'');calls.push({product:req.product,path:req.path,method});const key=method+' '+p;counts[key]=(counts[key]??0)+1;
  if(options.advance&&p===options.advance)time=identity.cutoff+1;
  if(options.throwAt===p&&method!=='GET'){
   if(p==='/workers/workers')worker={id:W,name:state.worker,tags:[state.operation]};
   if(p==='/d1/database')db={uuid:D,name:state.databaseName,created_at:'2026-12-13T10:00:00Z'};
   if(method==='DELETE'&&p==='/workers/workers/'+W)worker=null;
   if(method==='DELETE'&&p==='/d1/database/'+D)db=null;
   throw Object.assign(Error('Fictional secret must never be reported: secret-canary-0123456789'),{safeCode:options.errorCode??'PROVIDER_NETWORK_STOP_NO_RETRY'});
  }
  let r;
  if(p===''&&method==='GET')r=envelope({id:options.wrongAccount?'f'.repeat(32):ACCOUNT,name:'Project Sherlock'});
  else if(p.startsWith('/workers/workers?'))r=list([...(options.noExistingWorkers?[]:[{id:otherW,name:options.collision?state.worker:'unrelated-fictional-worker'}]),...(worker?[worker]:[])]);
  else if(p.startsWith('/d1/database?'))r=list([...(options.fullDB?Array.from({length:10},(_,i)=>({uuid:String(i+10).padStart(8,'0')+'-1111-4111-8111-111111111111',name:'fictional-'+i,file_size:0})):[{uuid:existingDB,name:options.dbCollision?state.databaseName:'fictional-existing-db',file_size:options.storageFull?5e9:1024}]),...(db?[{...db,file_size:0}]:[])]);
  else if(p==='/workers/workers'&&method==='POST'){worker={id:W,name:state.worker,tags:[state.operation]};r=envelope(worker);}
  else if(p==='/workers/workers/'+W&&method==='GET')r=envelope(worker);
  else if(p==='/workers/workers/'+W&&method==='DELETE'){if(!options.workerDeleteNoop)worker=null;r=envelope(null);}
  else if(p==='/d1/database'&&method==='POST'){db={uuid:options.existingCreatedDB?existingDB:D,name:state.databaseName,created_at:'2026-12-13T10:00:00Z'};r=envelope(db);}
  else if(p==='/d1/database/'+D&&method==='GET')r=envelope(db);
  else if(p==='/d1/database/'+D&&method==='DELETE'){if(!options.dbDeleteNoop)db=null;r=envelope(null);}
  else if(p==='/d1/database/'+D+'/query'){
   if(body.sql.startsWith('SELECT id FROM accounts')){
    r=envelope([{success:true,results:[{id:'preview-owner'},{id:'r6-fictional-member'}]},{success:true,results:body.sql.includes('d1_migrations')?expectedMigrations:[]},{success:true,results:[]}]);
    if(options.optionalTables&&body.sql.includes('d1_migrations'))r.result[2].results=[{name:'account_career_preferences'}];
    if(options.wrongJournal&&body.sql.includes('d1_migrations'))r.result[1].results=[{name:'bad.sql'}];
   }else{table=true;r=envelope([{success:!options.seedFailure,results:[]}]);}
  }
  else if(p.endsWith('/assets-upload-session')){assert.equal(Object.keys(body.manifest).length,68);const hashes=Object.values(body.manifest).map(x=>x.hash);r=envelope({jwt:'fictional-upload-token-0123456789',buckets:options.badBucket?[['f'.repeat(32)]]:options.emptyBuckets?[]:[hashes]});}
  else if(p==='/workers/assets/upload?base64=true'){assert.ok(body instanceof FormData);r=envelope(options.missingCompletion?{}:{jwt:'fictional-completion-token-0123456789'});}
  else if(p==='/workers/workers/'+W+'/versions'&&method==='POST'){
   assert.equal(table,true);const id=Object.keys(versions).length?C:F;versions[id]={...clone(body),id,startup_time_ms:7};r=envelope({id});
  }
  else if(p.startsWith('/workers/workers/'+W+'/versions/')&&method==='GET'){
   const id=p.split('/').pop().split('?')[0];r=envelope(clone(versions[id]));
   if(options.versionDB)r.result.bindings.find(b=>b.type==='d1').database_id=existingDB;
   if(options.versionCode)r.result.modules[0].content_base64=Buffer.from('foreign').toString('base64');
   if(options.activation)r.result.bindings.push({name:'OPENALEX_PILOT',type:'plain_text',text:'true'});
   if(options.logsEnabled)r.result.observability.enabled=true;
   if(options.missingAssets)delete r.result.assets;
   if(options.startupMissing)delete r.result.startup_time_ms;
   if(options.startupOver)r.result.startup_time_ms=1001;
  }
  else if(p==='/workers/scripts/'+state.worker+'/deployments'){
   if(method==='POST'){active=body.versions[0].version_id;r=envelope({id:'fictional'});}else r=envelope({deployments:[{versions:[{version_id:options.trafficWrong?C:active,percentage:options.trafficSplit?50:100}]}]});
  }
  else if(p==='/workers/scripts/'+state.worker+'/subdomain'){
   if(method==='POST'){route=body.enabled;r=envelope({});}else r=envelope({enabled:route,previews_enabled:false});
  }
  else if(p.startsWith('/workers/workers/'+otherW+'/versions?'))r=list(options.dependency||options.namespaceCollision?[{id:F}]:[]);
  else if(p==='/workers/workers/'+otherW+'/versions/'+F)r=envelope({bindings:options.namespaceCollision?[{type:'ratelimit',namespace_id:String(parseInt(state.worker.slice(-8),16))}]:[{type:'d1',database_id:D}]});
  else throw Error('UNEXPECTED INERT REQUEST '+key);
  if(options.malformedAt===p)return {success:false,result:null};
  if(options.incompleteInventory&&p.startsWith('/workers/workers?'))delete r.result_info;
  if(options.tamper){r=options.tamper(req,clone(r))??r;}
  return r;
 },{offline:options.liveTransport!==true});
 let a;try{a=new R6FixtureRESTAdapter({transport,approval:{inventory:true,resources:true,schema:true,emergencyCleanup:true,...options.approval},state,folder,fixture:options.fixture??fixture,record,now:()=>time,journal});}catch(e){await journal.close();throw e;}
 const checker=async(_folder,{snapshot,switchToFloor,switchToCandidate})=>{await snapshot();await switchToFloor();await snapshot();await switchToCandidate();await snapshot();return {completed:true,backingPaths:68,overlays:41,simulatedChecker:true};};
 const result=await a.exercise({checker:options.checker??checker,offlinePermitUnverifiedCapacity:options.noBypass!==true});
 const cleanup=await a.cleanup();if(options.repeatCleanup){const again=await a.cleanup();assert.equal(again.outcome,options.workerDeleteNoop||options.dbDeleteNoop?'recovery_hold':options.throwAt?.startsWith('/workers/workers/'+W)||options.throwAt?.startsWith('/d1/database/'+D)?'cleanup_verified':cleanup.outcome);}
 await journal.close();const rows=await RecoveryJournal.read(join(journalFolder,'recovery.jsonl'));
 const serialized=JSON.stringify({result,cleanup,rows,calls});assert.ok(!serialized.includes('secret-canary'));
 assert.ok(calls.every(x=>x.path.startsWith('/accounts/'+ACCOUNT)&&!x.path.includes('physiosidekick-preview')&&(!x.path.includes(existingDB)||x.method==='GET')));
 for(const [k,n]of Object.entries(counts))if(!k.startsWith('GET ')){
  // Immutable read-only SQL uses POST; operation-specific counters forbid replay.
  if(!k.endsWith('/query')&&!k.endsWith('/assets-upload-session')&&!k.endsWith('/assets/upload?base64=true')&&!k.endsWith('/versions')&&!k.endsWith('/deployments')&&!k.endsWith('/subdomain'))assert.ok(n<=1,k);
 }
 return {result,cleanup,rows,calls,counts,journalFolder};
}
await run('complete simulated adapter: floor/candidate traffic and same-DB callbacks, 68 assets, cleanup',async()=>{const x=await scenario({repeatCleanup:true});assert.equal(x.result.outcome,'offline_sequence_complete');assert.equal(x.result.hostedAcceptance,false);assert.equal(x.result.individualHostedCPUVerified,false);assert.equal(x.cleanup.outcome,'cleanup_verified');assert.equal(recoveryDecision(x.rows).action,'already_closed_no_mutations');});
for(const [id,options]of Object.entries({read_not_approved:{approval:{inventory:false}},namespace_collision:{namespaceCollision:true},wrong_account:{wrongAccount:true},worker_collision:{collision:true},database_collision:{dbCollision:true},no_database_slot:{fullDB:true},storage_full:{storageFull:true},incomplete_inventory:{incompleteInventory:true},schema_not_approved:{approval:{schema:false}},resources_not_approved:{approval:{resources:false}},live_transport_cannot_bypass_readiness:{liveTransport:true},readiness_gate_no_mutations:{noBypass:true},existing_database_returned:{existingCreatedDB:true},seed_partial_failure:{seedFailure:true},wrong_migration_journal:{wrongJournal:true},optional_table_present:{optionalTables:true},unknown_asset_hash:{badBucket:true},asset_completion_lost:{missingCompletion:true},wrong_version_database:{versionDB:true},wrong_stored_code:{versionCode:true},optional_capability_activation:{activation:true},logging_changed:{logsEnabled:true},asset_attachment_missing:{missingAssets:true},startup_missing:{startupMissing:true},startup_over_limit:{startupOver:true},wrong_active_version:{trafficWrong:true},split_traffic:{trafficSplit:true},expired_after_inventory:{advance:'/workers/workers'},expired_after_db_create:{advance:'/d1/database'}}))await run(id,async()=>{const x=await scenario(options);assert.equal(x.result.outcome,'stop');if(['read_not_approved','namespace_collision','wrong_account','worker_collision','database_collision','no_database_slot','storage_full','incomplete_inventory','schema_not_approved','resources_not_approved','live_transport_cannot_bypass_readiness','readiness_gate_no_mutations'].includes(id))assert.equal(x.calls.filter(c=>c.method!=='GET').length,0);});
for(const [id,path]of [['worker_create_lost_ack','/workers/workers'],['database_create_lost_ack','/d1/database']])await run(id,async()=>{const x=await scenario({throwAt:path});assert.equal(x.result.outcome,'stop');assert.equal(x.cleanup.outcome,'recovery_hold');assert.equal(recoveryDecision(x.rows).action,'owner_hold_lost_create_ack_no_delete_no_recreate');assert.equal(x.counts['POST '+path],1);assert.ok(!x.calls.some(c=>c.method==='DELETE'&&c.path.endsWith('/d1/database/'+D)));});
for(const [id,options]of Object.entries({partial_asset_upload:{throwAt:'/workers/assets/upload?base64=true'},failed_floor_upload:{throwAt:'/workers/workers/'+W+'/versions'},failed_candidate_upload:{tamper:(req,r)=>req.method==='POST'&&req.path.endsWith('/versions')&&r.result.id===C?{success:false,result:null}:r},traffic_ack_lost:{throwAt:'/workers/scripts/'+identity.worker+'/deployments'},credential_expires:{throwAt:'/workers/assets/upload?base64=true',errorCode:'PROVIDER_CREDENTIAL_REJECTED'},terminal_interrupt:{throwAt:'/workers/assets/upload?base64=true',errorCode:'TERMINAL_INTERRUPTED'},network_interrupt:{throwAt:'/workers/assets/upload?base64=true'},provider_malformed:{malformedAt:'/workers/workers'}}))await run(id,async()=>{const x=await scenario(options);assert.equal(x.result.outcome,'stop');assert.ok(x.rows.some(e=>e.event==='failure'));});
await run('ambiguous worker deletion can reconcile absence without repeating DELETE',async()=>{const x=await scenario({throwAt:'/workers/workers/'+W,repeatCleanup:true});assert.equal(x.cleanup.outcome,'recovery_hold');assert.equal(x.counts['DELETE /workers/workers/'+W],1);});
await run('ambiguous DB deletion can reconcile absence without repeating DELETE',async()=>{const x=await scenario({throwAt:'/d1/database/'+D,repeatCleanup:true});assert.equal(x.cleanup.outcome,'recovery_hold');assert.equal(x.counts['DELETE /d1/database/'+D],1);});
for(const [id,o]of Object.entries({worker_still_present:{workerDeleteNoop:true,repeatCleanup:true},database_still_present:{dbDeleteNoop:true,repeatCleanup:true},remaining_dependency:{dependency:true},cleanup_not_approved:{approval:{emergencyCleanup:false}}}))await run(id,async()=>{const x=await scenario(o);assert.equal(x.cleanup.outcome,'recovery_hold');if(id!=='database_still_present')assert.ok(!x.calls.some(c=>c.method==='DELETE'&&c.path.endsWith('/d1/database/'+D)));});
await run('lookalike names do not confer ownership or deletion rights',async()=>{const x=await scenario();assert.ok(!x.calls.some(c=>c.method==='DELETE'&&c.path.includes(otherW)));});
await run('hash corruption in copied asset fails before module upload',async()=>{const p=join(folder,'assets/account.js'),before=await readFile(p);try{await writeFile(p,'corrupt');const x=await scenario();assert.equal(x.result.classification,'ASSET_HASH_REFUSED');assert.ok(!x.calls.some(c=>c.method==='POST'&&c.path.endsWith('/versions')));}finally{await writeFile(p,before);}});
await run('copied module corruption fails exact pin',async()=>{const p=join(folder,'rollback/index.mjs'),before=await readFile(p);try{await writeFile(p,'corrupt');const x=await scenario();assert.equal(x.result.classification,'MODULE_HASH_REFUSED');}finally{await writeFile(p,before);}});
await run('wrong release rejected before provider request',async()=>{await assert.rejects(()=>scenario({fixture:{...fixture,releasePin:'f'.repeat(64)}}),/RELEASE_REFUSED/);});
await run('journal rejects secret-bearing extra fields and survives reopen',async()=>{const path=join(root,'journal-fields'),j=await RecoveryJournal.create(path,Object.fromEntries(Object.entries(identity).filter(([k])=>k!=='sealed')));await assert.rejects(()=>j.append({event:'failure',classification:'STOP',token:'canary'}));await j.close();assert.equal((await RecoveryJournal.read(join(path,'recovery.jsonl'))).length,1);});
await run('torn journal is a manual hold, not a new run',async()=>{const x=await scenario(),p=join(x.journalFolder,'recovery.jsonl');await appendFile(p,'{"partial":');await assert.rejects(()=>RecoveryJournal.read(p),/JOURNAL_PARTIAL_WRITE_HOLD/);});
await run('modified journal hash cannot be silently accepted',async()=>{const x=await scenario(),p=join(x.journalFolder,'recovery.jsonl');await writeFile(p,(await readFile(p,'utf8')).replace('"closed"','"failure"'));await assert.rejects(()=>RecoveryJournal.read(p));});
await run('world-readable journal is refused',async()=>{const x=await scenario(),p=join(x.journalFolder,'recovery.jsonl');await chmod(p,0o644);await assert.rejects(()=>RecoveryJournal.read(p));});
const creds={scope:{worker:identity.worker,databaseName:identity.databaseName,operation:identity.operation,seedSQLSHA256:fixture.seedSQLSHA256},workerToken:'fictional-worker-secret-012345',d1Token:'fictional-d1-secret-012345',inventoryToken:'fictional-inventory-secret-012345'};
await run('REST credentials stay in correct headers; no redirect or URL tokens',async()=>{let request;const t=makeRESTTransport({...creds,fetcher:async(url,init)=>{request={url,init};return Response.json(envelope({}));}});await t({product:'d1',path:'/accounts/'+ACCOUNT+'/d1/database?page=1&per_page=100'});assert.equal(request.init.headers.authorization,'Bearer '+creds.d1Token);assert.equal(request.init.redirect,'error');assert.ok(!request.url.includes('secret'));});
await run('REST endpoint/account and product overrides denied before fetch',async()=>{let count=0;const t=makeRESTTransport({...creds,fetcher:async()=>{count++;}});for(const req of [{product:'worker',path:'/accounts/'+'f'.repeat(32)},{product:'worker',path:'https://evil.invalid'},{product:'oauth',path:'/accounts/'+ACCOUNT}])await assert.rejects(()=>t(req));assert.equal(count,0);});
await run('native transport rejects all main/lookalike writes and arbitrary SQL before fetch',async()=>{let count=0;const t=makeRESTTransport({...creds,fetcher:async()=>{count++;throw Error('FORBIDDEN');}});for(const req of [
 {product:'worker',path:'/accounts/'+ACCOUNT+'/workers/scripts/physiosidekick-preview',method:'DELETE',operation:'cleanup_delete_worker'},
 {product:'worker',path:'/accounts/'+ACCOUNT+'/workers/scripts/physiosidekick-r6-qa-1111111111111111/subdomain',method:'POST',body:{enabled:true},operation:'serve_fixture'},
 {product:'d1',path:'/accounts/'+ACCOUNT+'/d1/database/'+existingDB+'/query',method:'POST',body:{sql:'SELECT * FROM accounts'},operation:'seed_database'},
 {product:'worker',path:'/accounts/'+ACCOUNT+'/workers/workers',method:'POST',body:{name:'physiosidekick-preview'},operation:'create_worker'}
 ])await assert.rejects(()=>t(req));assert.equal(count,0);});
await run('native transport binds acknowledged IDs, exact SQL, and refuses replay',async()=>{const calls=[];const t=makeRESTTransport({...creds,fetcher:async(url,o)=>{calls.push([url,o.method]);return Response.json(envelope(url.endsWith('/workers/workers')?{id:W,name:identity.worker,tags:[identity.operation]}:url.endsWith('/d1/database')?{uuid:D,name:identity.databaseName}:{}));}});
 await t({product:'worker',path:'/accounts/'+ACCOUNT+'/workers/workers',method:'POST',body:{name:identity.worker,tags:[identity.operation]},operation:'create_worker'});
 await t({product:'d1',path:'/accounts/'+ACCOUNT+'/d1/database',method:'POST',body:{name:identity.databaseName},operation:'create_database'});
 const seed=await readFile(join(folder,'seed.sql'),'utf8');await t({product:'d1',path:'/accounts/'+ACCOUNT+'/d1/database/'+D+'/query',method:'POST',body:{sql:seed},operation:'seed_database'});
 const before=calls.length;await assert.rejects(()=>t({product:'d1',path:'/accounts/'+ACCOUNT+'/d1/database/'+D+'/query',method:'POST',body:{sql:'SELECT * FROM accounts'},operation:'unauthorized_sql'}));
 await assert.rejects(()=>t({product:'worker',path:'/accounts/'+ACCOUNT+'/workers/workers',method:'POST',body:{name:identity.worker,tags:[identity.operation]},operation:'create_worker'}));assert.equal(calls.length,before);
 await t({product:'worker',path:'/accounts/'+ACCOUNT+'/workers/workers/'+W,method:'DELETE',operation:'cleanup_delete_worker'});
 await t({product:'d1',path:'/accounts/'+ACCOUNT+'/d1/database/'+D,method:'DELETE',operation:'cleanup_delete_database'});
});
await run('REST raw provider errors never escape, 403 not retried',async()=>{let count=0;const t=makeRESTTransport({...creds,fetcher:async()=>{count++;return new Response(creds.workerToken,{status:403});}});await assert.rejects(()=>t({product:'inventory',path:'/accounts/'+ACCOUNT}),/PROVIDER_CREDENTIAL_REJECTED/);assert.equal(count,1);});
await run('REST response output bounded',async()=>{const t=makeRESTTransport({...creds,maxBytes:10,fetcher:async()=>new Response('x'.repeat(100))});await assert.rejects(()=>t({product:'inventory',path:'/accounts/'+ACCOUNT}),/PROVIDER_OUTPUT_LIMIT/);});
await run('REST timeout aborts instead of retrying',async()=>{let count=0;const t=makeRESTTransport({...creds,timeoutMs:5,fetcher:async(_u,o)=>{count++;return new Promise((_resolve,reject)=>o.signal.addEventListener('abort',()=>reject(Error('raw secret'))));}});await assert.rejects(()=>t({product:'inventory',path:'/accounts/'+ACCOUNT}),/PROVIDER_TIMEOUT_NO_RETRY/);assert.equal(count,1);});
await run('REST malformed JSON is bounded STOP',async()=>{const t=makeRESTTransport({...creds,fetcher:async()=>new Response('{bad')});await assert.rejects(()=>t({product:'inventory',path:'/accounts/'+ACCOUNT}),/PROVIDER_JSON_INVALID/);});
await run('no real network or child process attempts',async()=>{assert.equal(networkAttempts,0);assert.equal(cliAttempts,0);});
await rm(root,{recursive:true,force:true});for(const [k,v]of Object.entries(original))child[k]=v;syncBuiltinESMExports();
const evidence={date:'2026-12-13',kind:'r6-rest-adapter-inert-integration',passed:passed.length,failed:failed.length,skipped:0,checks:passed,failures:failed,networkAttempts,cliAttempts,realCloudflareExecuted:false,liveExecutionReady:false,applicationRegressionRepeated:false,scope:'Complete implemented management sequence with inert provider responses and simulated journey callbacks. Not independent human/security review, real API compatibility, actual hosted CPU or HTTP acceptance.'};
await writeFile(output,JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify({passed:passed.length,failed:failed.length,failures:failed,networkAttempts,cliAttempts}));if(failed.length)process.exitCode=1;
