// One owner-local purpose. Existing native adapter/controller guards remain
// blocked. This entry has no provisioning, arbitrary endpoint or CLI route.
import {readFile,writeFile,mkdir,lstat,realpath,open} from 'node:fs/promises';
import {constants as F} from 'node:fs';import {join,resolve,dirname} from 'node:path';import {homedir} from 'node:os';import {pathToFileURL} from 'node:url';import {performance} from 'node:perf_hooks';
import {randomBytes} from 'node:crypto';
import {RETAINED as R} from './r6-retained-anchors.mjs';
import {digest,canonical,requireProof as need,closed,privateFile,boundedFetch,parseBoundedJSON} from './r6-operational-io.mjs';
import {prepareR6Fixture,verifyR6Package} from './prepare-r6-hosted-fixture.mjs';
import {loadIsolatedPayloads} from './r6-isolated-controller.mjs';
import {validateIsolatedScope,validateWorker,validateDatabase,reviewIsolatedHistory,envelope,hash,UUID} from './r6-isolated-contract.mjs';
import {withR6PrivateJournal} from './r6-private-recovery-journal.mjs';
import {darkMetadata,validToken} from './r6-owner-dark-worker-compat.mjs';
import {privateSeedFromReviewedFixture,schemaPlan,verifyStructure,initializationState} from './r6-retained-schema.mjs';
import {sealedAssets,uploadSealedAssets} from './r6-retained-assets.mjs';
import {verifyR6Version} from './r6-version-verification.mjs';
import {CPU_INTROSPECTION,cpuQuery,cpuData,verifyRedaction,observeCPUFields,observeCPURows} from './r6-cpu-discovery.mjs';
import {calibrationWrapper} from './r6-cpu-calibration-wrapper.mjs';
import {checkR6Hosted} from './check-r6-hosted.mjs';
import {makeR6HttpBudget} from './r6-fixture-http-budget.mjs';
import {completeR6Page as completePage} from './r6-provider-envelope.mjs';
const NATIVE=Symbol('owner-main-only'),safe=e=>/^[A-Z0-9_]{1,90}$/.test(e?.safeCode??e?.code??'')?(e.safeCode??e.code):'OWNER_OPERATION_HOLD';
const iso=n=>new Date(n).toISOString(),api='https://api.cloudflare.com/client/v4',account='/accounts/'+R.account,wp=account+'/workers/workers/'+R.workerId,dp=account+'/d1/database/'+R.databaseId,sp=account+'/workers/scripts/'+R.worker;
export const FIXED_BINDING=Object.freeze({name:'DB',type:'d1',database_id:R.databaseId});
const stageHash=x=>digest(canonical(x));
export async function prepareOwnerOperation({sealed,folder,graphHash,now=Date.now}){
 const at=now();need(at+3600000<=R.reviewBy&&/^[a-f0-9]{64}$/.test(graphHash),'NEW_RETENTION_OR_SOURCE_REVIEW_REQUIRED');
 need(resolve(folder)===folder,'ABSOLUTE_PRIVATE_PATH_REQUIRED');const parent=dirname(folder),parentState=await lstat(parent);need(parentState.isDirectory()&&parentState.uid===process.getuid()&&(parentState.mode&0o777)===0o700&&await realpath(parent)===parent,'PRIVATE_PARENT_REQUIRED');await mkdir(folder,{mode:0o700});
 let scope={schemaVersion:3,architecture:'isolated-owner-provisioned',account:R.account,baseline:{account:R.account,workerIds:[],databaseIds:[],inceptionStatementHash:stageHash({historicalEmptyInception:true,ownerAttestationRequired:true})},host:'https://'+R.worker+'.physiosidekick-r6-disposable-qa.workers.dev',worker:R.worker,workerId:R.workerId,database:{id:R.databaseId,name:R.databaseName,created_at:R.databaseCreatedAt},operation:R.tag,namespace:'1001',release:'983d3cab69900da6e5b1c4055ad9e74e03135c1c8aa851c65b37c81f7844c914',manifest:'8de9f66e516ab82f3c4a846fc298d638bd2e6aa9089c1238b44d2af878fbfbfc',start:at,normalUntil:at+2700000,cleanupUntil:at+3600000,graphHash,fixtureHash:'0'.repeat(64),approvalHash:'0'.repeat(64),retained:{workerCreatedOn:R.workerCreatedOn,databaseCreatedAt:R.databaseCreatedAt}};
 validateIsolatedScope(scope);const fixtureFolder=join(folder,'fixture');await prepareR6Fixture({sealed,output:fixtureFolder,worker:R.worker,dbId:R.databaseId,cutoff:scope.normalUntil,isolatedScope:scope});scope.fixtureHash=digest(await readFile(join(fixtureFolder,'fixture-manifest.json')));
 const {approvalHash:unused,...bound}=scope,approval={schemaVersion:1,account:R.account,operation:R.tag,scopeHash:hash(bound),normalUntil:scope.normalUntil,cleanupUntil:scope.cleanupUntil,normalGrant:stageHash({futureGates:'A-I separately required'}),cleanupGrant:stageHash({futureGate:'J close-only, retain exact resources'}),inceptionStatementHash:scope.baseline.inceptionStatementHash};scope.approvalHash=hash(approval);
 const clientPath=join(fixtureFolder,'client.json'),client=JSON.parse(await privateFile(clientPath));client.isolatedScope=scope;await writeFile(clientPath,JSON.stringify(client)+'\n',{mode:0o600});
 const seed=await privateSeedFromReviewedFixture(fixtureFolder),payloads=await loadIsolatedPayloads({sealed,folder:fixtureFolder,scope});for(const size of Object.values(payloads.sizes))need(size.conservativeUpperBoundBytes<3000000,'CONSERVATIVE_FREE_PACKAGE_SIZE_HOLD');
 await writeFile(join(fixtureFolder,'calibration-canary.private'),randomBytes(32).toString('base64url')+'\n',{flag:'wx',mode:0o600});
 const privateFiles={};for(const name of ['client.json','secrets.json','seed.sql','schema-seed.private.json','calibration-canary.private'])privateFiles[name]=digest(await privateFile(join(fixtureFolder,name)));
 const plan={schemaVersion:1,scope,approval,seed,privateFiles,sealedRelease:scope.release,manifest:scope.manifest,sizes:payloads.sizes,liveGrants:[],disposition:'retain-unbound-or-dark-after-stage; never auto delete',requiresFreshOwnerApproval:true};
 await writeFile(join(folder,'owner-plan.json'),JSON.stringify(plan,null,2)+'\n',{flag:'wx',mode:0o600});
 return {kind:'r6-owner-private-preparation',account:R.account,workerId:R.workerId,databaseId:R.databaseId,planSHA256:digest(await privateFile(join(folder,'owner-plan.json'))),privateSeedSHA256:seed.privateSeedSHA256,normalUntil:iso(scope.normalUntil),recoveryUntil:iso(scope.cleanupUntil),sizes:payloads.sizes,credentialsRequested:false,networkRequests:0,fixturePasswordsIncluded:false};
}
function d1Results(j,count){const list=envelope(j);need(Array.isArray(list)&&list.length>0&&list.every(x=>x.success===true&&Array.isArray(x.results))&&(count===undefined||list.length===count),'D1_RESULT_SET_HOLD');return list.map(x=>x.results);}

// Transport injection is inert-only. The private NATIVE capability exists only
// in the owner main entry after the exact approval-hash input and hidden pipe.
export async function runOwnerOperation({plan,folder,sealed,workerToken,d1Token,analyticsToken,mode='dark',fetcher=fetch,httpFetcher=fetch,now=Date.now,mono=()=>performance.now(),nativeCapability}){
 need(nativeCapability===NATIVE||fetcher.kind==='inert-r6-transport','NATIVE_OWNER_ENTRY_REQUIRED');need(['dark','full','reconcile'].includes(mode),'FIXED_OWNER_PROFILE_REQUIRED');
 validateIsolatedScope(plan.scope);need(plan.scope.schemaVersion===3,'RETAINED_SCOPE_REQUIRED');const scope=plan.scope,actualNative=nativeCapability===NATIVE;
 const parent=await lstat(folder);need(parent.isDirectory()&&await realpath(folder)===folder&&parent.uid===process.getuid()&&(parent.mode&0o777)===0o700,'PRIVATE_OPERATION_DIRECTORY_REQUIRED');
 const receipt={kind:'r6-owner-operational',account:R.account,workerId:R.workerId,databaseId:R.databaseId,profile:mode,privateSeedSHA256:plan.seed.privateSeedSHA256,normalUntil:iso(scope.normalUntil),recoveryUntil:iso(scope.cleanupUntil),outcome:'hold',stage:'preflight',execution:actualNative?'owner-native':'inert',hostedAcceptance:false,credentialsIncluded:false,rawLogsIncluded:false,oauthChanged:false,resourcesRecreated:false,providerReadAttempts:0,providerMutationAttempts:0,sqlWriteAttempts:0,cleanupAuthorised:false,oldWindowsRenewed:false};
 const wall=now(),tick=mono(),cutoff=()=>mode==='reconcile'?scope.cleanupUntil:scope.normalUntil;
 const guard=(recovery=false)=>{const elapsed=mono()-tick,deadline=recovery?scope.cleanupUntil:cutoff();need(elapsed>=0&&now()>=wall+elapsed-1000&&now()>=scope.start&&now()<deadline&&wall+elapsed<deadline,'ORIGINAL_OPERATION_WINDOW_EXPIRED');return Math.min(15000,deadline-now());};
 let completion,projection,phase='candidate',calibrationVersions={},versions={},payloads,schema,client,secrets,assets,history;
 const journalDir=join(folder,'journal');
 try{
  validToken(workerToken);validToken(d1Token);if(mode==='full')validToken(analyticsToken);guard();
  closed(plan.privateFiles,['client.json','secrets.json','seed.sql','schema-seed.private.json','calibration-canary.private']);for(const [name,pin]of Object.entries(plan.privateFiles))need(digest(await privateFile(join(folder,'fixture',name)))===pin,'PRIVATE_FIXTURE_INPUT_CHANGED');
  schema=await schemaPlan(join(folder,'fixture'),plan.seed.privateSeedSHA256);payloads=await loadIsolatedPayloads({sealed,folder:join(folder,'fixture'),scope});for(const size of Object.values(payloads.sizes))need(size.conservativeUpperBoundBytes<3000000,'CONSERVATIVE_FREE_PACKAGE_SIZE_HOLD');secrets=JSON.parse(await privateFile(join(folder,'fixture','secrets.json')));closed(secrets,['QA_RUN_TOKEN','PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET']);need(Object.values(secrets).every(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x)),'FIXTURE_SECRET_BINDINGS_REQUIRED');client=JSON.parse(await privateFile(join(folder,'fixture','client.json')));assets=await sealedAssets(sealed,payloads.record);
  if(mode!=='reconcile')await mkdir(journalDir,{mode:0o700});
  return await withR6PrivateJournal({folder:journalDir,scope,now,mode:mode==='reconcile'?'reopen':'create'},async journal=>{
   history=()=>reviewIsolatedHistory({scope,events:journal.snapshot(),now:now()});
   const write=async(op,stage,data)=>{await journal.append(op,stage,stage==='intent'?null:op.startsWith('upload_')?{id:data.id,descriptorHash:stageHash(data)}:{descriptorHash:stageHash(data)});guard(op==='close_route'||mode==='reconcile');};
   const request=async({op,method='GET',path,body,credential='worker',assetToken,recovery=false,enveloped=true})=>{
    // Fixed route families; no target, SQL or URL parameter reaches here from
    // CLI/credentials. Approved SQL is selected solely by schemaPlan/constants.
    const allowed=method==='GET'&&[wp,dp,wp+'/versions?page=1&per_page=100',account+'/workers/workers?page=1&per_page=100',account+'/d1/database?page=1&per_page=100',sp+'/deployments',CPU_INTROSPECTION].includes(path)||method==='GET'&&new RegExp('^'+wp+'/versions/[a-f0-9-]{36}\\?include=modules$').test(path)||method==='POST'&&[dp+'/query',wp+'/versions?deploy=false',sp+'/deployments',sp+'/assets-upload-session',account+'/workers/assets/upload?base64=true','/analytics/sql'].includes(path)||method==='PATCH'&&path===wp;
    need(allowed&&(!path.startsWith('/analytics/')||credential==='analytics'),'FIXED_ENDPOINT_REQUIRED');if(mode==='reconcile')need(method==='GET'||path===dp+'/query'&&op.startsWith('read_'),'RECONCILE_READ_ONLY');
    const sqlWrite=path===dp+'/query'&&op.startsWith('schema_'),mutation=method!=='GET'&&!(path===dp+'/query'&&!sqlWrite)&&path!=='/analytics/sql';
    if(mutation)receipt.providerMutationAttempts++;else receipt.providerReadAttempts++;if(sqlWrite)receipt.sqlWriteAttempts++;
    const token=credential==='asset'?assetToken:credential==='d1'?d1Token:credential==='analytics'?analyticsToken:workerToken;if(credential==='asset')need(typeof token==='string'&&/^[A-Za-z0-9._~-]{20,16384}$/.test(token),'ASSET_CREDENTIAL_SYNTAX_HOLD');else validToken(token);
    const ms=guard(recovery),form=body instanceof FormData;
    const {response,bytes}=await boundedFetch(fetcher,api+path,{method,headers:{authorization:'Bearer '+token,...(body&&!form?{'content-type':'application/json'}:{})},...(body?{body:form?body:JSON.stringify(body)}:{})},{ms,maxBytes:12000000});guard(recovery);
    need(response.status>=200&&response.status<300,response.status===401||response.status===403?'CREDENTIAL_OR_PERMISSION_HOLD':response.status===429?'QUOTA_HOLD_NO_RETRY':'PROVIDER_HTTP_HOLD');const json=parseBoundedJSON(bytes,12000000);return enveloped?envelope(json):json;
   };
   const sql=async(op,queries)=>d1Results({success:true,errors:null,messages:null,result:await request({op,method:'POST',path:dp+'/query',credential:'d1',body:{batch:queries.map(q=>({sql:q.sql,params:(q.params??[]).map(String)}))}})},queries.every(q=>!q.sql.includes(';\n'))?queries.length:undefined);
   const read=async(op,sqlText)=>{const r=await sql(op,[{sql:sqlText,params:[]}]);need(r.length===1,'ONE_READ_RESULT_REQUIRED');return r[0];};
   const identity=async()=>{const w=await request({op:'read_worker',path:wp});validateWorker(w,scope);const d=await request({op:'read_database',path:dp});validateDatabase(d,scope);return {w,d};};
   const boot=await identity();receipt.stage='identity';
   if(mode==='reconcile'){
    const schemaRows=await read('read_schema',schema.structure.schema),names=new Set(schemaRows.map(x=>x.name));
    const ledgerRows=names.has('d1_migrations')?await read('read_ledger',schema.files['05-verify-ledger.sql'].toString()):[],accounts=names.has('accounts')?await read('read_accounts',schema.files['06-verify-fictional-accounts.sql'].toString()):[];
    return {...receipt,outcome:'readback_only',schemaState:initializationState(schema.manifest,{schemaRows,ledgerRows,accounts}).state,normalResumeAuthorised:false,newWindowOpened:false,unknownMutationsRetried:false};
   }
   for(const [op,value]of [['owner_worker',{id:boot.w.id,name:boot.w.name,tag:R.tag,created_on:boot.w.created_on}],['owner_database',{id:boot.d.uuid,name:boot.d.name,created_at:boot.d.created_at}]]){await journal.append(op,'intent',null);await journal.append(op,'ack',value);}
   darkMetadata(boot.w);need(completePage(await request({op:'versions',path:wp+'/versions?page=1&per_page=100',enveloped:false})).length===0,'EXPECTED_RETAINED_EMPTY_WORKER');
   const ws=completePage(await request({op:'worker_inventory',path:account+'/workers/workers?page=1&per_page=100',enveloped:false})),ds=completePage(await request({op:'database_inventory',path:account+'/d1/database?page=1&per_page=100',enveloped:false}));need(ws.length===1&&ws[0].id===R.workerId&&ds.length===1&&ds[0].uuid===R.databaseId,'ISOLATED_INVENTORY_DRIFT');
   const mutate=async(op,descriptor)=>{await write(op,'intent',null);const out=await request({...descriptor,op});return out;};
   const traffic=async(id)=>{const d=await request({op:'traffic',path:sp+'/deployments'});need(d?.deployments?.[0]?.versions?.length===1&&d.deployments[0].versions[0].version_id===id&&d.deployments[0].versions[0].percentage===100,'TRAFFIC_IDENTITY_MISMATCH');};
   const deploy=async(op,id)=>{need(UUID.test(id),'ACKNOWLEDGED_VERSION_REQUIRED');await mutate(op,{method:'POST',path:sp+'/deployments',body:{strategy:'percentage',versions:[{version_id:id,percentage:100}]}});await traffic(id);await write(op,'ack',{versionId:id});};
   const obs=logging=>logging?{enabled:true,head_sampling_rate:1,logs:{enabled:true,invocation_logs:true},traces:{enabled:false}}:{enabled:false};
   const patch=async(op,enabled,logging,recovery=false)=>{await write(op,'intent',null);await request({op,method:'PATCH',path:wp,body:{subdomain:{enabled,previews_enabled:false},observability:obs(logging)},recovery});const w=await request({op:'read_worker',path:wp,recovery});validateWorker(w,scope);need(w.subdomain?.enabled===enabled&&w.subdomain.previews_enabled===false&&w.observability?.enabled===logging&&w.logpush===false&&Array.isArray(w.tail_consumers)&&!w.tail_consumers.length,'PROTECTION_READBACK_MISMATCH');await write(op,'ack',{enabled,logging});};
   const upload=async(op,body)=>{const made=await mutate(op,{method:'POST',path:wp+'/versions?deploy=false',body});need(UUID.test(made?.id)&&![...Object.values(versions),...Object.values(calibrationVersions)].includes(made.id),'ORIGINAL_VERSION_ACK_REQUIRED');const v=await request({op:'read_version',path:wp+'/versions/'+made.id+'?include=modules'});const proof=verifyR6Version(v,body,made.id);await write(op,'ack',{id:made.id,descriptorHash:stageHash(proof)});return made.id;};
   try{
    if(mode==='full'){
     receipt.stage='cpu_calibration';const catalog=await request({op:'cpu_catalog',path:CPU_INTROSPECTION,credential:'analytics',enveloped:false});need(catalog.datasets?.some(x=>x.name==='logs.workersLogs'),'CPU_DATASET_UNAVAILABLE_OR_UNDESCRIBABLE');
     const calibrationStart=now(),calibrationResponses=[],canary=(await privateFile(join(folder,'fixture','calibration-canary.private'))).toString().trim();need(/^[A-Za-z0-9_-]{43}$/.test(canary)&&canary!==secrets.QA_RUN_TOKEN,'SEPARATE_CALIBRATION_CANARY_REQUIRED');
     for(const role of ['rollback','candidate']){const code=calibrationWrapper(scope,role),body={main_module:'worker.mjs',modules:[{name:'worker.mjs',content_type:'application/javascript+module',content_base64:Buffer.from(code).toString('base64')}],bindings:[{name:'QA_RUN_TOKEN',type:'secret_text',text:canary}],compatibility_date:'2026-11-30',compatibility_flags:[],observability:obs(true)};calibrationVersions[role]=await upload('calibration_'+(role==='rollback'?'floor':'candidate'),body);}
     await deploy('calibration_deploy_floor',calibrationVersions.rollback);await patch('calibration_open',true,true);
     for(const role of ['rollback','candidate']){if(role==='candidate')await deploy('calibration_deploy_candidate',calibrationVersions.candidate);const res=await makeR6HttpBudget(httpFetcher,{maxRequests:1,requestMs:guard()})(scope.host+'/__qa/cpu-calibration',{method:'GET',headers:{'x-sidekick-qa-token':canary}});guard();need(res.status===204,'CPU_CALIBRATION_RESPONSE_HOLD');calibrationResponses.push({versionId:calibrationVersions[role],rayId:res.headers.get('cf-ray')});}
     // H includes at most three successful read observations per phase, 10s
     // apart only for not-yet-present data. Permission/type/privacy failures
     // stop immediately. No extra invocations or mutation retry is introduced.
     projection=await observeCPUFields(()=>request({op:'cpu_catalog',path:CPU_INTROSPECTION,credential:'analytics',enveloped:false}),{guard});const context={versions:calibrationVersions,start:calibrationStart,end:now(),responses:calibrationResponses};
     const redaction=await observeCPURows(()=>request({op:'cpu_redaction',method:'POST',path:'/analytics/sql',credential:'analytics',body:cpuQuery(projection,{...context,redactionOnly:true}),enveloped:false}),context,{guard,redactionOnly:true});verifyRedaction(redaction);
     const cpu=await observeCPURows(()=>request({op:'cpu_projection',method:'POST',path:'/analytics/sql',credential:'analytics',body:cpuQuery(projection,context),enveloped:false}),context,{guard});cpuData(cpu,{versions:calibrationVersions,responses:calibrationResponses});
     await patch('calibration_close',false,false);await write('calibration_verified','intent',null);await write('calibration_verified','ack',{projectionHash:projection.metadataHash,canaries:2});receipt.cpuCalibrationVerified=true;
    }
    receipt.stage='schema_empty';const initial=await read('read_schema',schema.structure.schema);if(initial.length)receipt.unexpectedSchemaObjects=initial.map(x=>({type:x.type,name:x.name,sqlSHA256:typeof x.sql==='string'?digest(x.sql):null}));need(initial.length===0,'UNEXPECTED_OR_PARTIAL_SCHEMA_HOLD');
    for(const stage of schema.stages){receipt.stage=stage.name;await write(stage.name,'intent',null);await sql(stage.name,stage.queries);guard();
     const rows=await read('read_schema',schema.structure.schema);const ledgerRows=stage.name==='schema_ddl'?[]:await read('read_ledger',schema.files['05-verify-ledger.sql'].toString()),accounts=stage.name==='schema_accounts'?await read('read_accounts',schema.files['06-verify-fictional-accounts.sql'].toString()):[];
     need(initializationState(schema.manifest,{schemaRows:rows,ledgerRows,accounts}).state===({schema_ddl:'schema-only',schema_ledger:'ledger-ready',schema_accounts:'fictional-ready'})[stage.name],'SCHEMA_STAGE_READBACK_MISMATCH');await write(stage.name,'ack',{schemaState:stage.name});
    }
    const details=await sql('read_structure',[...schema.structure.columns,...schema.structure.foreignKeys,schema.structure.foreignKeyCheck].map(sql=>({sql}))),names=schema.manifest.objects.filter(x=>x.type==='table').map(x=>x.name),columns=Object.fromEntries(names.map((n,i)=>[n,details[i]])),foreignKeys=Object.fromEntries(names.map((n,i)=>[n,details[names.length+i]]));verifyStructure(schema.manifest,{schemaRows:await read('read_schema',schema.structure.schema),columns,foreignKeys,violations:details.at(-1)});await write('schema_verified','intent',null);await write('schema_verified','ack',{manifest:schema.publicPlan.schemaManifestSHA256,seedHash:plan.seed.privateSeedSHA256});receipt.schemaVerified=true;
    receipt.stage='static_assets';completion=await uploadSealedAssets({assets,request,journal:write,now,cutoff:scope.normalUntil});receipt.assetManifestAcknowledged=true;
    const secretBindings=Object.entries(secrets).map(([name,text])=>({name,type:'secret_text',text}));
    for(const role of ['rollback','candidate']){receipt.stage='inactive_'+role;const body=structuredClone(payloads.roles[role]);body.bindings.push(...secretBindings);body.assets.jwt=completion.completionJWT;body.observability=obs(mode==='full');need(body.bindings.find(b=>b.name==='DB').database_id===R.databaseId,'EXACT_RETAINED_D1_BINDING_REQUIRED');versions[role]=await upload(role==='rollback'?'upload_floor':'upload_candidate',body);}
    receipt.versions=versions;receipt.stage='inactive_versions_verified';
    if(mode==='dark')return {...receipt,outcome:'schema_assets_inactive_versions_verified',stage:'complete',hostedAcceptance:false,routeEnabled:false,observabilityEnabled:false,assetsServedVerified:false,disposition:'retain-same-resources-dark',schemasOptional:false};
    await deploy('deploy_candidate',versions.candidate);await patch('open_route',true,true);receipt.stage='hosted_journey';
    const responses=[];phase='candidate';const snapshot=async()=>{const r=await sql('read_snapshot',[{sql:'SELECT id FROM accounts ORDER BY id;'},{sql:"SELECT name FROM sqlite_master WHERE name IN ('account_career_preferences','account_library_preferences','account_learning_preferences') ORDER BY name;"},{sql:'SELECT owner_id,data,revision,updated_at FROM workspaces ORDER BY owner_id;'}]);return {accounts:r[0],optionalTables:r[1],workspaces:r[2]};};
    // A separate immutable admission covers interrupted fictional HTTP writes;
    // the typed journal remains available for its nested floor transitions.
    const admission=await open(join(folder,'http-journey-intent.json'),F.O_WRONLY|F.O_CREAT|F.O_EXCL|F.O_NOFOLLOW,0o600);try{await admission.writeFile(JSON.stringify({scopeHash:hash(scope),startedAt:now(),fixtureHash:scope.fixtureHash})+'\n');await admission.sync();}finally{await admission.close();}const dir=await open(folder,F.O_RDONLY|F.O_DIRECTORY|F.O_NOFOLLOW);try{await dir.sync();}finally{await dir.close();}guard();
    const protectedHTTP=async(url,init)=>{need(new URL(url).origin===scope.host,'EXACT_FIXTURE_HOST_REQUIRED');const r=await boundedFetch(httpFetcher,url,init,{ms:guard(),maxBytes:6*1024*1024});guard();return r.response;};
    for(const headers of [{},{'x-sidekick-qa':'public-fictional-invalid-gate-value'}]){const denied=await protectedHTTP(scope.host+'/app.js',{method:'GET',headers});need(denied.status===404,'ANONYMOUS_FIXTURE_GATE_OPEN');responses.push({versionId:versions.candidate,rayId:denied.headers.get('cf-ray')});}
    const journey=await checkR6Hosted(join(folder,'fixture'),{fetcher:protectedHTTP,snapshot,switchToFloor:async()=>{await deploy('deploy_floor',versions.rollback);phase='rollback';},switchToCandidate:async()=>{await deploy('return_candidate',versions.candidate);phase='candidate';},onInvocation:async x=>{need(responses.length<300,'CPU_CORRELATION_BUDGET_HOLD');responses.push({versionId:versions[phase],rayId:x.rayId});}});
    const context={versions,start:scope.start,end:now(),responses},cpu=await observeCPURows(()=>request({op:'cpu_projection',method:'POST',path:'/analytics/sql',credential:'analytics',body:cpuQuery(projection,context),enveloped:false}),context,{guard});const measured=cpuData(cpu,{versions,responses});await write('journey','intent',null);await write('journey','ack',{backing:journey.backingPaths,overlays:journey.overlays,providerCPU:true});await patch('close_route',false,false,true);
    return {...receipt,outcome:actualNative?'hosted_fixture_verified':'inert_full_sequence_verified',stage:'complete',hostedAcceptance:actualNative,backingAssets:68,protectedOverlays:41,individualCPU:measured.roles,candidateFloorCandidate:true,sameDatabase:true,routeEnabled:false,observabilityEnabled:false,disposition:'retain-exact-resource-IDs',cleanupAuthorised:false};
   }catch(e){
    receipt.reason=safe(e);receipt.stageAtFailure=receipt.stage;receipt.recovery='No uncertain mutation retry, name adoption, schema replay, version reupload, session restart or resource deletion. Preserve original private plan/journal; separate read-only reconciliation within the original window.';
    // Separately approved J protective closure is the only compensating write.
    // It disables exposure and logging, never deletes or restores a database.
    const h=history();if(h.attempted.includes('calibration_open')||h.attempted.includes('open_route')){
     try{guard(true);const w=await request({op:'read_worker',path:wp,recovery:true});validateWorker(w,scope);
      if(h.attempted.includes('close_route')||h.pending==='calibration_close'){need(w.subdomain?.enabled===false&&w.subdomain.previews_enabled===false&&w.observability?.enabled===false,'CLOSURE_ACK_UNKNOWN_READ_ONLY');if(h.pending==='calibration_close')await write('calibration_close','ack',{independentReadback:true});else if(h.pending==='close_route')await write('close_route','ack',{independentReadback:true});receipt.protectiveClosureReadback=true;}
      else if(w.subdomain?.enabled===false&&w.subdomain.previews_enabled===false&&w.observability?.enabled===false){await write('close_route','intent',null);await write('close_route','ack',{alreadyClosedIndependentReadback:true});receipt.protectiveClosureReadback=true;}
      else{await patch('close_route',false,false,true);receipt.protectiveClosureReadback=true;}
     }catch(close){receipt.protectiveClosureHold=safe(close);}
    }
    return receipt;
   }
  });
 }catch(e){return {...receipt,reason:safe(e),normalResumeAuthorised:false};}
 finally{completion=null;secrets=null;client=null;projection=null;schema=null;assets=null;workerToken=d1Token=analyticsToken=undefined;}
}

const isMain=process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url;
if(isMain){let workerToken,d1Token,analyticsToken;try{
 const [action,sealedArg,graphHash,approvedHash]=process.argv.slice(2);need(['--check-package','--prepare','--approved-dark','--approved-full','--approved-reconcile','--preflight-dark','--preflight-full','--preflight-reconcile'].includes(action),'EXACT_OWNER_ACTION_REQUIRED');
 need(process.argv.length===(action==='--check-package'?3:action==='--prepare'?5:6),'EXACT_OWNER_ARGUMENTS_REQUIRED');
 const folder=join(homedir(),'PhysioSidekick-R6-Private','operational-1a81541c7dbce790');
 if(action==='--check-package'){await schemaFilesForCheck();console.log(JSON.stringify({outcome:'local_operational_package_only',networkRequests:0,credentialsRequested:false,privateOperationOpened:false}));}
 else if(action==='--prepare')console.log(JSON.stringify(await prepareOwnerOperation({sealed:resolve(sealedArg),folder,graphHash})));
 else{
  need(/^[a-f0-9]{64}$/.test(approvedHash??'')&&/^[a-f0-9]{64}$/.test(graphHash??''),'EXACT_APPROVED_PLAN_HASH_REQUIRED');const raw=await privateFile(join(folder,'owner-plan.json'));need(digest(raw)===approvedHash,'OWNER_PLAN_APPROVAL_MISMATCH');const plan=JSON.parse(raw);need(plan.scope.graphHash===graphHash,'SOURCE_GRAPH_APPROVAL_MISMATCH');validateIsolatedScope(plan.scope);need(Date.now()>=plan.scope.start&&Date.now()<(action.endsWith('reconcile')?plan.scope.cleanupUntil:plan.scope.normalUntil),'ORIGINAL_OPERATION_WINDOW_EXPIRED');
  if(action.startsWith('--preflight-')){let priorAdmission=false;try{await lstat(join(folder,action.endsWith('reconcile')?'readback-admission.json':'execution-admission.json'));priorAdmission=true;}catch(e){if(e.code!=='ENOENT')throw e;}need(!priorAdmission,'ORIGINAL_EXECUTION_ALREADY_ADMITTED_NO_RESTART');for(const [name,pin]of Object.entries(plan.privateFiles))need(digest(await privateFile(join(folder,'fixture',name)))===pin,'PRIVATE_FIXTURE_INPUT_CHANGED');console.log(JSON.stringify({outcome:'owner_plan_verified_before_credentials',planSHA256:approvedHash,privateSeedSHA256:plan.seed.privateSeedSHA256,credentialsRequested:false,networkRequests:0,newWindowOpened:false}));}
  else{
  let input='',size=0;need(!process.stdin.isTTY,'HIDDEN_OWNER_PIPE_REQUIRED');for await(const c of process.stdin){size+=c.length;need(size<=3075,'HIDDEN_INPUT_CAP');input+=c.toString();}const lines=input.split('\n');need(lines.length===4&&lines[3]==='','THREE_HIDDEN_CREDENTIAL_FIELDS_REQUIRED');[workerToken,d1Token,analyticsToken]=lines;
  const profile=action==='--approved-full'?'full':action==='--approved-reconcile'?'reconcile':'dark',admission=await open(join(folder,profile==='reconcile'?'readback-admission.json':'execution-admission.json'),F.O_WRONLY|F.O_CREAT|F.O_EXCL|F.O_NOFOLLOW,0o600);try{await admission.writeFile(JSON.stringify({approvedPlanSHA256:approvedHash,sourceGraphSHA256:graphHash,profile,manuallyInvokedAt:Date.now(),normalUntil:plan.scope.normalUntil,recoveryUntil:plan.scope.cleanupUntil})+'\n');await admission.sync();}finally{await admission.close();}const directory=await open(folder,F.O_RDONLY|F.O_DIRECTORY|F.O_NOFOLLOW);try{await directory.sync();}finally{await directory.close();}
  const result=await runOwnerOperation({plan,folder,sealed:resolve(sealedArg),workerToken,d1Token,analyticsToken,mode:profile,nativeCapability:NATIVE});result.approvedPlanSHA256=approvedHash;console.log(JSON.stringify(result));if(result.outcome==='hold')process.exitCode=2;
  }
 }
 }catch(e){console.log(JSON.stringify({kind:'r6-owner-operational',outcome:'hold',reason:safe(e),credentialsIncluded:false,noAutomaticRetry:true}));process.exitCode=1;}finally{workerToken=d1Token=analyticsToken=undefined;}}
async function schemaFilesForCheck(){const {schemaFiles}=await import('./r6-retained-schema.mjs');await schemaFiles();}
