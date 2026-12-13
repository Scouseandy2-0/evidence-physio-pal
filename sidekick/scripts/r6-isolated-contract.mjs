// Offline contract. An unbound proposal is never a runtime scope.
import {closed,canonical,digest,requireProof as need} from './r6-operational-io.mjs';
import {RETAINED} from './r6-retained-anchors.mjs';
export const RELEASE='983d3cab69900da6e5b1c4055ad9e74e03135c1c8aa851c65b37c81f7844c914';
export const MANIFEST='8de9f66e516ab82f3c4a846fc298d638bd2e6aa9089c1238b44d2af878fbfbfc';
export const SHARED_ACCOUNT='671951196d158c64338d275cbf853653';
export const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export const HEX=/^[a-f0-9]{64}$/;
export const CLASSES=Object.freeze(['modernWorkers','legacyScripts','legacyEnvironments','workerPreviews','buildPreviews','pages','dispatch','externalActors','databases']);
export const hash=x=>digest(canonical(x));
export function validateIsolatedScope(s){
 closed(s,['schemaVersion','architecture','account','baseline','host','worker','workerId','database','operation','namespace','release','manifest','start','normalUntil','cleanupUntil','graphHash','fixtureHash','approvalHash',...(s.schemaVersion===3?['retained']:[])]);
 need([2,3].includes(s.schemaVersion)&&s.architecture==='isolated-owner-provisioned','ISOLATED_SCOPE_REQUIRED');
 need(/^[a-f0-9]{32}$/.test(s.account)&&s.account!==SHARED_ACCOUNT,'SHARED_ACCOUNT_FORBIDDEN');
 need(/^physiosidekick-r6-qa-[a-f0-9]{16}$/.test(s.worker)&&/^[a-f0-9]{32}$/.test(s.workerId),'WORKER_SCOPE_INVALID');
 need(new RegExp('^https://'+s.worker+'\\.[a-z0-9][a-z0-9-]{0,62}\\.workers\\.dev$').test(s.host),'EXACT_HOST_REQUIRED');
 closed(s.baseline,['account','workerIds','databaseIds','inceptionStatementHash']);need(s.baseline.account===s.account&&Array.isArray(s.baseline.workerIds)&&s.baseline.workerIds.length===0&&Array.isArray(s.baseline.databaseIds)&&s.baseline.databaseIds.length===0&&HEX.test(s.baseline.inceptionStatementHash),'EMPTY_BASELINE_REQUIRED');
 need(s.namespace==='1001','ISOLATED_RESERVED_NAMESPACE_REQUIRED');
 need(/^psk-r6-[a-f0-9]{32}$/.test(s.operation)&&s.release===RELEASE&&s.manifest===MANIFEST,'R6_PIN_MISMATCH');
 closed(s.database,['id','name','created_at']);
 need(UUID.test(s.database.id)&&!['c8e0f027-6af8-420a-891d-5a6bd80b1fbd','4ba4483b-fd98-4b1b-84d6-269021c1d895'].includes(s.database.id)&&s.database.name==='physiosidekick-r6-db-'+s.worker.slice(-16),'D1_SCOPE_INVALID');
 if(s.schemaVersion===3){closed(s.retained,['workerCreatedOn','databaseCreatedAt']);need(s.account===RETAINED.account&&s.worker===RETAINED.worker&&s.workerId===RETAINED.workerId&&s.operation===RETAINED.tag&&s.database.id===RETAINED.databaseId&&s.database.name===RETAINED.databaseName&&s.database.created_at===RETAINED.databaseCreatedAt&&s.retained.workerCreatedOn===RETAINED.workerCreatedOn&&s.retained.databaseCreatedAt===RETAINED.databaseCreatedAt&&s.start>=Date.parse(RETAINED.databaseCreatedAt)&&s.cleanupUntil<=RETAINED.reviewBy,'EXACT_RETAINED_ANCHORS_REQUIRED');}
 else need(typeof s.database.created_at==='string'&&Number.isFinite(Date.parse(s.database.created_at))&&Date.parse(s.database.created_at)>=s.start&&Date.parse(s.database.created_at)<s.normalUntil,'ORIGINAL_CREATED_AT_REQUIRED');
 need([s.start,s.normalUntil,s.cleanupUntil].every(Number.isSafeInteger)&&s.normalUntil>s.start&&s.normalUntil-s.start<=3600000&&s.cleanupUntil>s.normalUntil&&s.cleanupUntil-s.normalUntil<=900000,'BOUNDED_WINDOWS_REQUIRED');
 need(HEX.test(s.graphHash)&&HEX.test(s.fixtureHash)&&HEX.test(s.approvalHash),'BOUND_APPROVAL_REQUIRED');return hash(s);
}
export function envelope(x){closed(x,['success','errors','messages','result']);need(x.success===true&&[x.errors,x.messages].every(v=>v===null||Array.isArray(v)&&v.length===0),'PROVIDER_ENVELOPE_INVALID');return x.result;}
export function validateWorker(w,s){
 if(s.schemaVersion===3){need(w&&w.id===RETAINED.workerId&&w.name===RETAINED.worker&&Array.isArray(w.tags)&&w.tags.length===1&&w.tags[0]===RETAINED.tag&&w.created_on===RETAINED.workerCreatedOn,'RETAINED_WORKER_IDENTITY_MISMATCH');return {id:w.id,name:w.name,tags:[RETAINED.tag],created_on:w.created_on};}
 need(w&&w.id===s.workerId&&w.name===s.worker&&Array.isArray(w.tags)&&w.tags.every(t=>typeof t==='string')&&w.tags.filter(t=>t===s.operation).length===1&&typeof w.created_on==='string'&&Number.isFinite(Date.parse(w.created_on))&&Date.parse(w.created_on)>=s.start&&Date.parse(w.created_on)<s.normalUntil,'WORKER_OWNERSHIP_UNPROVEN');
 return {id:w.id,name:w.name,tags:[s.operation],created_on:w.created_on};
}
export function validateDatabase(d,s){if(s.schemaVersion===3)need(s.account===RETAINED.account&&s.database.id===RETAINED.databaseId&&s.database.name===RETAINED.databaseName&&s.database.created_at===RETAINED.databaseCreatedAt,'EXACT_RETAINED_ANCHORS_REQUIRED');need(d&&d.uuid===s.database.id&&d.name===s.database.name&&d.created_at===s.database.created_at,'D1_OWNERSHIP_UNPROVEN');return {id:d.uuid,name:d.name,created_at:d.created_at};}
export function bindingIds(bindings){
 need(Array.isArray(bindings),'BINDINGS_MISSING');const out=[];
 for(const b of bindings){need(b&&typeof b.type==='string'&&typeof b.name==='string','BINDING_TYPE_UNKNOWN');
  if(b.type==='d1'){need(b.id===undefined||b.database_id===undefined||b.id===b.database_id,'D1_ALIAS_CONFLICT');const id=b.database_id??b.id;need(typeof id==='string'&&UUID.test(id),'D1_BINDING_INVALID');out.push(['d1',b.name,id]);}
  else if(b.type==='ratelimit'){need(typeof b.namespace_id==='string'&&/^[1-9][0-9]*$/.test(b.namespace_id),'NAMESPACE_NONCANONICAL');out.push(['ratelimit',b.name,b.namespace_id]);}
  else{need(['assets','plain_text','secret_text'].includes(b.type),'BINDING_TYPE_UNSUPPORTED');out.push([b.type,b.name]);}
 }
 need(new Set(out.map(x=>x[1])).size===out.length,'BINDING_NAME_DUPLICATE');return out.sort((a,b)=>canonical(a).localeCompare(canonical(b)));
}
// Projection validation, not endpoint discovery. A provider inventory projection
// is admissible only once its endpoint adapter/coverage has been reviewed.
// Unsupported/permission-denied classes are UNKNOWN, never empty.
export function coverageDigest(proof,s,{databaseAbsent=false,workerAbsent=false}={}){
 closed(proof,['account','scopeHash','observedAt','windowApprovalHash','classes']);need(proof.account===s.account&&proof.scopeHash===hash(s)&&proof.windowApprovalHash===s.approvalHash&&Number.isSafeInteger(proof.observedAt),'COVERAGE_SCOPE_UNPROVEN');
 closed(proof.classes,CLASSES);const canonicalRows=[];
 for(const name of CLASSES){const p=proof.classes[name];
  if(p?.kind==='inception-exclusion'){
   closed(p,['kind','statementHash','approvalHash','reason']);need(HEX.test(p.statementHash)&&p.approvalHash===s.approvalHash&&p.reason==='dedicated-new-account-no-imports-or-other-operators','INCEPTION_EXCLUSION_UNPROVEN');
   need(['legacyEnvironments','externalActors'].includes(name),'CLASS_REQUIRES_ENUMERATION');canonicalRows.push([name,'owner-inception-assumption',p.statementHash]);continue;
  }
  closed(p,['kind','pages']);need(p.kind==='enumerated'&&Array.isArray(p.pages)&&p.pages.length>0&&p.pages.length<=10,'CLASS_COVERAGE_UNKNOWN');let total=null,revision=null;const rows=[],ids=new Set();
  for(const [i,page]of p.pages.entries()){
   closed(page,['page','pages','total','revision','rows']);need(page.page===i+1&&page.pages===p.pages.length&&Number.isSafeInteger(page.total)&&page.total>=0&&typeof page.revision==='string'&&page.revision.length<=80&&Array.isArray(page.rows),'PAGINATION_UNPROVEN');total??=page.total;revision??=page.revision;need(total===page.total&&revision===page.revision,'INVENTORY_CHANGED');
   for(const row of page.rows){closed(row,['id','revision','bindings']);need(typeof row.id==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(row.id)&&!ids.has(row.id)&&typeof row.revision==='string'&&row.revision.length<=80,'RESOURCE_IDENTITY_UNPROVEN');ids.add(row.id);const bindings=bindingIds(row.bindings);
    if(databaseAbsent)need(!bindings.some(b=>b[0]==='d1'&&b[2]===s.database.id),'REMAINING_D1_DEPENDENCY');
    if(workerAbsent)need(row.id!==s.workerId&&row.id!==s.worker,'WORKER_STILL_PRESENT');
    rows.push([row.id,row.revision,bindings]);
   }
  }
  need(rows.length===total,'INVENTORY_INCOMPLETE');canonicalRows.push([name,total,revision,rows.sort((a,b)=>a[0].localeCompare(b[0]))]);
 }
 return hash(canonicalRows);
}

export const normalOperations=Object.freeze(['owner_worker','owner_database','upload_floor','upload_candidate','deploy_candidate','open_route','deploy_floor','return_candidate','journey']);
export const cleanupOperations=Object.freeze(['close_route','owner_delete_worker','worker_absent','owner_delete_database','database_absent']);
export const retainedStageOperations=Object.freeze(['schema_ddl','schema_ledger','schema_accounts','schema_verified','asset_session','assets_complete','calibration_floor','calibration_candidate','calibration_deploy_floor','calibration_deploy_candidate','calibration_open','calibration_close','calibration_verified',...Array.from({length:68},(_,i)=>'asset_bucket_'+i)]);
export function validateApproval(receipt,s){
 closed(receipt,['schemaVersion','account','operation','scopeHash','normalUntil','cleanupUntil','normalGrant','cleanupGrant','inceptionStatementHash']);
 const {approvalHash:omitted,...boundScope}=s;
 need(receipt.scopeHash===hash(boundScope)&&receipt.inceptionStatementHash===s.baseline.inceptionStatementHash,'APPROVAL_SCOPE_MISMATCH');
 need(receipt.schemaVersion===1&&receipt.account===s.account&&receipt.operation===s.operation&&receipt.normalUntil===s.normalUntil&&receipt.cleanupUntil===s.cleanupUntil&&HEX.test(receipt.normalGrant)&&HEX.test(receipt.cleanupGrant)&&HEX.test(receipt.inceptionStatementHash)&&hash(receipt)===s.approvalHash,'APPROVAL_RECEIPT_MISMATCH');return hash(receipt);
}
export function reviewIsolatedHistory({scope:s,events,now}){
 validateIsolatedScope(s);need(Number.isSafeInteger(now)&&now>=s.start&&now<s.cleanupUntil,'CLEANUP_APPROVAL_EXPIRED');
 const extras=s.schemaVersion===3?retainedStageOperations:[],normal=[...normalOperations,...extras];
 need(Array.isArray(events)&&events.length>=1&&events.length<=(s.schemaVersion===3?256:64),'JOURNAL_HISTORY_INVALID');let previous='0'.repeat(64),pending=null,last=s.start;const done=new Map(),attempted=new Set();
 for(const [i,e]of events.entries()){
  closed(e,['seq','previous','time','operation','stage','identity','digest']);
  const {digest:sum,...bare}=e;need(e.seq===i&&e.previous===previous&&Number.isSafeInteger(e.time)&&e.time>=last&&e.time<=now&&HEX.test(sum)&&digest(JSON.stringify(bare))===sum,'JOURNAL_INTEGRITY_MISMATCH');previous=sum;last=e.time;
  if(!i){need(e.operation==='bind_scope'&&e.stage==='ack'&&e.identity===digest(JSON.stringify(s))&&e.time===s.start,'JOURNAL_SCOPE_MISMATCH');continue;}
   need([...normal,...cleanupOperations].includes(e.operation)&&['intent','ack'].includes(e.stage),'TYPED_OPERATION_REQUIRED');
   if(normal.includes(e.operation))need(e.time<s.normalUntil,'NORMAL_APPROVAL_EXPIRED');
  if(e.stage==='intent'){
   // A stopped/unknown normal request may only be followed by cleanup. It is
   // never resumed, retried or implicitly acknowledged after a restart.
   need(!attempted.has(e.operation)&&(!pending||normal.includes(pending)&&e.operation==='close_route'),'JOURNAL_TRANSITION_INVALID');
   if(extras.includes(e.operation)){need(done.has('owner_database'),'DURABLE_OWNERSHIP_FIRST');const before={schema_ledger:'schema_ddl',schema_accounts:'schema_ledger',schema_verified:'schema_accounts',assets_complete:'asset_session',calibration_candidate:'calibration_floor',calibration_deploy_floor:'calibration_candidate',calibration_open:'calibration_deploy_floor',calibration_deploy_candidate:'calibration_open',calibration_close:'calibration_deploy_candidate',calibration_verified:'calibration_close'}[e.operation];if(before)need(done.has(before),'RETAINED_STAGE_ORDER_REQUIRED');if(e.operation.startsWith('asset_bucket_'))need(done.has('asset_session'),'ASSET_SESSION_FIRST');}
   if(e.operation==='owner_database')need(done.has('owner_worker'),'WORKER_PROOF_FIRST');
   if(e.operation.startsWith('upload_'))need(done.has('owner_database'),'DURABLE_OWNERSHIP_FIRST');
   if(e.operation==='upload_candidate')need(done.has('upload_floor'),'FLOOR_FIRST');
   if(e.operation==='deploy_candidate')need(done.has('upload_candidate'),'CANDIDATE_FIRST');
   if(e.operation==='open_route')need(done.has('deploy_candidate'),'TRAFFIC_FIRST');
   if(e.operation==='deploy_floor')need(done.has('open_route'),'ROUTE_FIRST');
   if(e.operation==='return_candidate')need(done.has('deploy_floor'),'FLOOR_TRANSITION_FIRST');
   if(e.operation==='journey')need(done.has('return_candidate'),'ROUNDTRIP_FIRST');
   if(e.operation==='close_route')need(done.has('owner_worker'),'OWNERSHIP_MISSING');
   if(e.operation==='owner_delete_worker')need(done.has('close_route'),'ROUTE_CLOSURE_FIRST');
   if(e.operation==='worker_absent')need(done.has('owner_delete_worker'),'OWNER_DELETE_READBACK_FIRST');
   if(e.operation==='owner_delete_database')need(done.has('worker_absent'),'WORKER_REMOVAL_FIRST');
   if(e.operation==='database_absent')need(done.has('owner_delete_database'),'OWNER_DELETE_READBACK_FIRST');
   need(e.identity===null,'INTENT_PAYLOAD_REFUSED');attempted.add(e.operation);pending=e.operation;
  }else{
   need(pending===e.operation,'JOURNAL_TRANSITION_INVALID');
   const v=e.identity;
   if(e.operation==='owner_worker'){closed(v,['id','name','tag','created_on']);validateWorker({...v,tags:[v.tag]},s);}
   else if(e.operation==='owner_database'){closed(v,['id','name','created_at']);validateDatabase({uuid:v.id,name:v.name,created_at:v.created_at},s);}
   else if(e.operation.startsWith('owner_delete_')){closed(v,['id','descriptorHash']);need(v.id===(e.operation==='owner_delete_worker'?s.workerId:s.database.id)&&HEX.test(v.descriptorHash),'OWNER_DELETE_ACK_INVALID');}
   else if(e.operation.startsWith('upload_')){closed(v,['id','descriptorHash']);need(UUID.test(v.id)&&HEX.test(v.descriptorHash),'VERSION_ACK_INVALID');}
   else{closed(v,['descriptorHash']);need(HEX.test(v.descriptorHash),'ACK_INVALID');}
   done.set(e.operation,v);pending=null;
  }
 }
 return {done:Object.fromEntries(done),attempted:[...attempted],pending,lastTime:last,closed:done.has('database_absent'),hostedAcceptance:false};
}
