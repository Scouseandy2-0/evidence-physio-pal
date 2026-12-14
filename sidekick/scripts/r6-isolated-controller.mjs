// Owner-provisioned R6 controller: no credentials, native fetch or provisioning.
// All transports are explicit offline seams. No live executor is exported.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import {bounded,closed,requireProof as need,digest} from './r6-operational-io.mjs';
import {validateIsolatedScope,validateApproval,validateWorker,validateDatabase,envelope,coverageDigest,bindingIds,reviewIsolatedHistory,hash,UUID} from './r6-isolated-contract.mjs';
import {verifyR6Package} from './prepare-r6-hosted-fixture.mjs';
import {checkR6Hosted} from './check-r6-hosted.mjs';
import {verifyR6Version} from './r6-version-verification.mjs';
import {completeR6Page} from './r6-provider-envelope.mjs';
import {darkMetadata} from './r6-owner-dark-worker-compat.mjs';
import {reviewRetainedCleanup,verifyRetainedPresence} from './r6-retained-cleanup.mjs';
const paths=Object.freeze({account:'',worker:'worker',database:'database',route:'route'});
export async function loadIsolatedPayloads({sealed,folder,scope}){
 validateIsolatedScope(scope);const record=await verifyR6Package(sealed),raw=await readFile(join(folder,'fixture-manifest.json'));need(digest(raw)===scope.fixtureHash,'GENERATED_FIXTURE_PIN_MISMATCH');const fixture=JSON.parse(raw);
 const output={},sizes={};for(const role of ['rollback','candidate']){
  const modules=[];for(const file of ['worker.mjs','index.mjs','protected-core.mjs','career-api.mjs']){const bytes=await readFile(join(folder,role,file)),expected=file==='worker.mjs'?fixture.wrapperHashes[role]:record.variants[role].modules[file].sha256;need(digest(bytes)===expected,'EXACT_MODULE_PIN_MISMATCH');modules.push({name:file,content_type:'application/javascript+module',content_base64:bytes.toString('base64')});}
  const uncompressedBytes=modules.reduce((n,m)=>n+Buffer.from(m.content_base64,'base64').length,0);need(uncompressedBytes<=64*1024*1024,'PUBLISHED_UNCOMPRESSED_SIZE_GUARD');const bytes=modules.reduce((n,m)=>n+gzipSync(Buffer.from(m.content_base64,'base64'),{level:9}).length,0);need(bytes+4096<3145728,'INTERNAL_COMPRESSED_GUARD');sizes[role]={uncompressedBytes,publishedUncompressedLimitBytes:64*1024*1024,compressedBytes:bytes,conservativeUpperBoundBytes:bytes+4096,headroomBytes:3145728-bytes-4096};
  output[role]={modules,bindings:[{name:'ASSETS',type:'assets'},{name:'DB',type:'d1',database_id:scope.database.id},{name:'PREVIEW_LOGIN_LIMITER',type:'ratelimit',namespace_id:scope.namespace,simple:{limit:5,period:60}}],main_module:'worker.mjs',assets:{config:{run_worker_first:true}},compatibility_date:'2026-11-30',compatibility_flags:[],observability:{enabled:false}};
 }
 return Object.freeze({roles:output,record,fixture,sizes});
}
function safeReason(e){return /^[A-Z0-9_]{1,80}$/.test(e?.safeCode??'')?e.safeCode:'ISOLATED_CONTROLLER_HOLD';}
export class IsolatedR6Controller{
 #scope;#approval;#journal;#transport;#payloads;#wall;#mono;#startMono;#wallStart;#cleanupOnly;#busy=false;#dead=false;#stage='unverified';#versions={};#assets;#lifetime;#http;
 constructor({scope,approval,journal,transport,payloads,wall=Date.now,mono=()=>performance.now(),cleanupOnly=false,assetHandoff,httpFetcher}){
  validateIsolatedScope(scope);validateApproval(approval,scope);need(typeof transport==='function'&&transport.kind==='inert-r6-transport','NATIVE_EXECUTOR_UNAVAILABLE');
  this.#scope=structuredClone(scope);this.#approval=structuredClone(approval);this.#journal=journal;this.#transport=transport;this.#payloads=payloads?structuredClone(payloads):undefined;this.#wall=wall;this.#mono=mono;this.#wallStart=wall();this.#startMono=mono();this.#cleanupOnly=cleanupOnly;this.#assets=assetHandoff?structuredClone(assetHandoff):undefined;this.#http=httpFetcher;
  need(this.#wallStart>=scope.start&&this.#wallStart<scope.cleanupUntil,'APPROVAL_WINDOW_EXPIRED');
  this.#lifetime=scope.cleanupUntil-this.#wallStart;
  const history=reviewIsolatedHistory({scope:this.#scope,events:journal.snapshot(),now:wall()});
  this.#versions=Object.fromEntries(['rollback','candidate'].flatMap(role=>history.done[role==='rollback'?'upload_floor':'upload_candidate']?[[role,history.done[role==='rollback'?'upload_floor':'upload_candidate'].id]]:[]));
  if(!cleanupOnly)need(history.attempted.length===0,'RESTART_CLEANUP_ONLY');
 }
 #window(cleanup=false){
  const cutoff=cleanup?this.#scope.cleanupUntil:this.#scope.normalUntil,elapsed=this.#mono()-this.#startMono;
  need(Number.isFinite(elapsed)&&elapsed>=0&&elapsed<this.#lifetime&&this.#wall()>=this.#wallStart+elapsed-1000&&this.#wall()<cutoff&&this.#wallStart+elapsed<cutoff,'APPROVAL_WINDOW_EXPIRED');
  need(cleanup||!this.#cleanupOnly&&!this.#dead,'NORMAL_WORK_STOPPED');
 }
 #descriptor(op){
  const s=this.#scope,base='/accounts/'+s.account,worker=base+'/workers/workers/'+s.workerId,script=base+'/workers/scripts/'+s.worker;
  const fixed={read_account:['GET',base,'owner-metadata',undefined],read_worker:['GET',worker,'individual-worker-read',undefined],read_database:['GET',base+'/d1/database/'+s.database.id,'owner-d1-read',undefined],read_route:['GET',script+'/subdomain','individual-worker-read',undefined],close_route:['POST',script+'/subdomain','individual-worker-editor',{enabled:false,previews_enabled:false}],open_route:['POST',script+'/subdomain','individual-worker-editor',{enabled:true,previews_enabled:false}],read_traffic:['GET',script+'/deployments','individual-worker-read',undefined]};
  if(s.schemaVersion===3){fixed.read_route=['GET',worker,'individual-worker-read',undefined];fixed.read_versions=['GET',worker+'/versions?page=1&per_page=100','individual-worker-read',undefined];for(const op of ['open_route','close_route'])fixed[op]=['PATCH',worker,'individual-worker-editor',{subdomain:{enabled:op==='open_route',previews_enabled:false}}];}
  if(op in fixed){const [method,path,credentialSlot,body]=fixed[op];return Object.freeze({op,method,path,credentialSlot,...(body===undefined?{}:{body}),account:s.account,scopeHash:hash(s)});}
  const role={upload_floor:'rollback',upload_candidate:'candidate',deploy_candidate:'candidate',deploy_floor:'rollback',return_candidate:'candidate'}[op];need(role,'CLOSED_OPERATION_REQUIRED');
  if(op.startsWith('upload_')){
   const h=this.#assets?.[role];need(h&&h.account===s.account&&h.workerId===s.workerId&&h.manifestHash===s.manifest&&h.role===role&&typeof h.completionJWT==='string'&&/^[A-Za-z0-9._~-]{20,4096}$/.test(h.completionJWT)&&h.expiresAt>this.#wall()&&h.expiresAt<=s.normalUntil,'OWNER_ASSET_HANDOFF_REQUIRED');
   const body=structuredClone(this.#payloads.roles[role]);body.assets.jwt=h.completionJWT;
   // The fixture's generated secret bindings are supplied owner-locally only.
   need(Array.isArray(h.secretBindings)&&h.secretBindings.length===3&&new Set(h.secretBindings.map(b=>b.name)).size===3,'FIXTURE_SECRET_BINDINGS_REQUIRED');
   for(const b of h.secretBindings){closed(b,['name','type','text']);need(['PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET','QA_RUN_TOKEN'].includes(b.name)&&b.type==='secret_text'&&typeof b.text==='string'&&/^[A-Za-z0-9_-]{43}$/.test(b.text),'FIXTURE_SECRET_BINDINGS_REQUIRED');}
   body.bindings.push(...structuredClone(h.secretBindings));return {op,method:'POST',path:worker+'/versions'+(s.schemaVersion===3?'?deploy=false':''),credentialSlot:'individual-worker-editor',body,account:s.account,scopeHash:hash(s)};
  }
  need(UUID.test(this.#versions[role]??''),'PINNED_VERSION_REQUIRED');
  return {op,method:'POST',path:script+'/deployments',credentialSlot:'individual-worker-editor',body:{strategy:'percentage',versions:[{version_id:this.#versions[role],percentage:100}]},account:s.account,scopeHash:hash(s)};
 }
 async #request(op,{cleanup=false,allowAbsent=false,descriptor}={}){
  this.#window(cleanup);const expected=this.#descriptor(op);if(descriptor)need(hash(descriptor)===hash(expected),'DESCRIPTOR_MISMATCH');
  const r=await bounded(this.#transport(structuredClone(expected)),Math.min(15000,(cleanup?this.#scope.cleanupUntil:this.#scope.normalUntil)-this.#wall()));
  this.#window(cleanup);need(Buffer.byteLength(JSON.stringify(r))<=12000000,'PROVIDER_RESPONSE_CAP');closed(r,['status','json']);
  if(allowAbsent&&r.status===404)return {absent:true};
  need(r.status>=200&&r.status<300,'PROVIDER_RESPONSE_HOLD');if(op==='read_versions')return completeR6Page(r.json);const value=envelope(r.json);return this.#scope.schemaVersion===3&&op==='read_route'?value?.subdomain:value;
 }
 async #mutate(op,{cleanup=false}={}){
  // No caller body/endpoint/operation identifier reaches the transport.
  this.#window(cleanup);const descriptor=this.#descriptor(op),descriptorHash=hash(descriptor);
  await bounded(this.#journal.append(op,'intent',null),5000);
  this.#window(cleanup); // required AFTER fsync and immediately before send
  const result=await this.#request(op,{cleanup,descriptor});return {result,descriptorHash};
 }
 async #identity(op){
  this.#window();await this.#journal.append(op,'intent',null);
  const identity=op==='owner_worker'?validateWorker(await this.#request('read_worker'),this.#scope):validateDatabase(await this.#request('read_database'),this.#scope);
  this.#window();const stored=op==='owner_worker'?{id:identity.id,name:identity.name,tag:this.#scope.operation,created_on:identity.created_on}:identity;
  await this.#journal.append(op,'ack',stored);return stored;
 }
 async #active(role,cleanup=false){const data=await this.#request('read_traffic',{cleanup});need(data?.deployments?.length>=1&&data.deployments[0].versions?.length===1&&data.deployments[0].versions[0].version_id===this.#versions[role]&&data.deployments[0].versions[0].percentage===100,'TRAFFIC_READBACK_MISMATCH');}
 async #upload(op){
  const role=op==='upload_floor'?'rollback':'candidate',made=await this.#mutate(op);need(UUID.test(made.result?.id)&&!Object.values(this.#versions).includes(made.result.id),'VERSION_ACK_UNPROVEN');
  // Independent ID-addressed readback; no upload response grants capability.
  const descriptor={op:'read_version',method:'GET',path:'/accounts/'+this.#scope.account+'/workers/workers/'+this.#scope.workerId+'/versions/'+made.result.id+'?include=modules',credentialSlot:'individual-worker-read',account:this.#scope.account,scopeHash:hash(this.#scope)};
  this.#window();const raw=await bounded(this.#transport(descriptor),15000);this.#window();closed(raw,['status','json']);need(raw.status===200,'VERSION_READBACK_FAILED');const v=envelope(raw.json),expected=this.#payloads.roles[role];
  verifyR6Version(v,{...expected,bindings:[...expected.bindings,...this.#assets[role].secretBindings]},made.result.id);
  this.#window();await this.#journal.append(op,'ack',{id:v.id,descriptorHash:made.descriptorHash});this.#versions[role]=v.id;
 }
 async #transition(op,role){const sent=await this.#mutate(op);await this.#active(role);await this.#journal.append(op,'ack',{descriptorHash:sent.descriptorHash});}
 async run({folder,snapshot,coverage,stopAfterInactive=false}={}){
  need(!this.#busy,'CONTROLLER_BUSY');this.#busy=true;
  try{
   const account=await this.#request('read_account');need(account?.id===this.#scope.account,'EXACT_ACCOUNT_MISMATCH');
   const proof=await bounded(coverage(),15000);coverageDigest(proof,this.#scope);need(proof.observedAt>=this.#scope.start&&proof.observedAt<=this.#wall(),'COVERAGE_NOT_FRESH');
   if(this.#scope.schemaVersion===3)verifyRetainedPresence(proof);
   await this.#identity('owner_worker');await this.#identity('owner_database');
   const route=await this.#request('read_route');need(route?.enabled===false&&route.previews_enabled===false,'DARK_BOOTSTRAP_REQUIRED');
   if(this.#scope.schemaVersion===3){darkMetadata(await this.#request('read_worker'));need((await this.#request('read_versions')).length===0,'EXPECTED_RETAINED_EMPTY_WORKER');}
   await this.#upload('upload_floor');await this.#upload('upload_candidate');if(stopAfterInactive)return {outcome:'offline_inactive_versions_verified',versions:{...this.#versions},hostedAcceptance:false};await this.#transition('deploy_candidate','candidate');
   const opened=await this.#mutate('open_route');const activeRoute=await this.#request('read_route');need(activeRoute?.enabled===true&&activeRoute.previews_enabled===false,'ROUTE_READBACK_MISMATCH');await this.#journal.append('open_route','ack',{descriptorHash:opened.descriptorHash});
   // Pinned checker only: no checker/success-summary injection seam. Transport
   // injection exists only in this offline controller, always labelled inert.
   need(typeof this.#http==='function'&&typeof snapshot==='function','OFFLINE_CHECKER_CAPABILITIES_REQUIRED');
   const journey=await checkR6Hosted(folder,{fetcher:this.#http,snapshot:async()=>{this.#window();return bounded(snapshot(),15000);},switchToFloor:()=>this.#transition('deploy_floor','rollback'),switchToCandidate:()=>this.#transition('return_candidate','candidate')});
   this.#window();await this.#journal.append('journey','intent',null);await this.#journal.append('journey','ack',{descriptorHash:hash({backing:68,overlay:41,scopeHash:hash(this.#scope)})});this.#stage='journey-complete';
   return {outcome:'offline_journey_complete',backingPaths:journey.backingPaths,overlays:journey.overlays,hostedAcceptance:false,providerAssumptionsVerified:false};
  }catch(e){this.#dead=true;return {outcome:'hold',reason:safeReason(e),hostedAcceptance:false};}finally{this.#busy=false;}
 }
 async recoverCleanup({coverage,ownerWindowHash}={}){
  need(!this.#busy,'CONTROLLER_BUSY');this.#busy=true;
  try{
   this.#window(true);need(ownerWindowHash===this.#scope.approvalHash,'EXCLUSIVE_OWNER_WINDOW_REQUIRED');
   const h=reviewIsolatedHistory({scope:this.#scope,events:this.#journal.snapshot(),now:this.#wall()});
   need(h.done.owner_worker&&h.done.owner_database,'ORIGINAL_DURABLE_OWNERSHIP_MISSING');
   const a=await this.#request('read_account',{cleanup:true});need(a.id===this.#scope.account,'EXACT_ACCOUNT_MISMATCH');
   const w=await this.#request('read_worker',{cleanup:true,allowAbsent:true});
   if(this.#scope.schemaVersion===3){const db=await this.#request('read_database',{cleanup:true,allowAbsent:true}),first=await bounded(coverage(),15000),second=await bounded(coverage(),15000);return {outcome:'retained_cleanup_review_required',...reviewRetainedCleanup({scope:this.#scope,worker:w,database:db,first,second,now:this.#wall(),workerAbsent:Boolean(w.absent),databaseAbsent:Boolean(db.absent),deletionAcknowledgementUnknown:h.attempted.some(x=>x.startsWith('owner_delete_'))}),hostedAcceptance:false};}
   if(!w.absent){const identity=validateWorker(w,this.#scope);need(identity.created_on===h.done.owner_worker.created_on,'WORKER_ORIGINAL_TIME_MISMATCH');
    const route=await this.#request('read_route',{cleanup:true});
    if(h.attempted.includes('close_route')){
     need(route.enabled===false&&route.previews_enabled===false,'UNCERTAIN_ROUTE_NO_RETRY');
     if(!h.done.close_route)await this.#journal.append('close_route','ack',{descriptorHash:hash(this.#descriptor('close_route'))});
    }else{const result=await this.#mutate('close_route',{cleanup:true});const closedRoute=await this.#request('read_route',{cleanup:true});need(closedRoute.enabled===false&&closedRoute.previews_enabled===false,'ROUTE_CLOSURE_UNPROVEN');await this.#journal.append('close_route','ack',{descriptorHash:result.descriptorHash});}
    if(h.attempted.includes('owner_delete_worker'))return {outcome:'hold',reason:'OWNER_WORKER_DELETE_UNCERTAIN_READBACK_ONLY',hostedAcceptance:false};
    await this.#journal.append('owner_delete_worker','intent',null);
    return {outcome:'owner_exact_id_worker_deletion_required',workerId:this.#scope.workerId,databaseDeletionPermitted:false,hostedAcceptance:false};
   }
   const first=await bounded(coverage(),15000),second=await bounded(coverage(),15000);
   need(first.observedAt>=h.lastTime&&second.observedAt>=first.observedAt&&second.observedAt<=this.#wall(),'COVERAGE_NOT_FRESH');
   need(coverageDigest(first,this.#scope,{databaseAbsent:true,workerAbsent:true})===coverageDigest(second,this.#scope,{databaseAbsent:true,workerAbsent:true}),'INVENTORY_CHANGED');
   need(h.done.close_route,'ROUTE_CLOSURE_UNPROVEN');
   need(h.attempted.includes('owner_delete_worker'),'OWNER_DELETE_INTENT_REQUIRED');
   if(!h.done.owner_delete_worker)await this.#journal.append('owner_delete_worker','ack',{id:this.#scope.workerId,descriptorHash:hash({ownerDelete:this.#scope.workerId,coverage:coverageDigest(second,this.#scope)})});
   if(!h.done.worker_absent){await this.#journal.append('worker_absent','intent',null);await this.#journal.append('worker_absent','ack',{descriptorHash:hash({account:this.#scope.account,workerId:this.#scope.workerId,coverage:coverageDigest(second,this.#scope)})});}
   const db=await this.#request('read_database',{cleanup:true,allowAbsent:true});
   if(!db.absent){validateDatabase(db,this.#scope);if(h.attempted.includes('owner_delete_database'))return {outcome:'hold',reason:'OWNER_D1_DELETE_UNCERTAIN_READBACK_ONLY',hostedAcceptance:false};await this.#journal.append('owner_delete_database','intent',null);return {outcome:'owner_exact_id_database_deletion_required',databaseId:this.#scope.database.id,originalCreatedAt:this.#scope.database.created_at,hostedAcceptance:false};}
   need(!second.classes.databases.pages.some(p=>p.rows.some(r=>r.id===this.#scope.database.id)),'DATABASE_ABSENCE_UNPROVEN');
   need(h.attempted.includes('owner_delete_database'),'OWNER_DELETE_INTENT_REQUIRED');
   if(!h.done.owner_delete_database)await this.#journal.append('owner_delete_database','ack',{id:this.#scope.database.id,descriptorHash:hash({ownerDelete:this.#scope.database.id,coverage:coverageDigest(second,this.#scope)})});
   if(!h.done.database_absent){await this.#journal.append('database_absent','intent',null);await this.#journal.append('database_absent','ack',{descriptorHash:hash({account:this.#scope.account,databaseId:this.#scope.database.id})});}
   return {outcome:'offline_cleanup_readback_complete',hostedAcceptance:false,physicalErasureClaimed:false};
  }catch(e){return {outcome:'hold',reason:safeReason(e),hostedAcceptance:false};}finally{this.#busy=false;}
 }
 dispose(){this.#assets=null;this.#http=null;this.#dead=true;}
}
