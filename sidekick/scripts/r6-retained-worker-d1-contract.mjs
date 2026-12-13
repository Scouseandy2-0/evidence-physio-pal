// Offline projections only. No HTTP, credential access, provisioning or CLI.
import {closed,digest,canonical,requireProof as need} from './r6-operational-io.mjs';
import {workerIdentity,darkMetadata} from './r6-owner-dark-worker-compat.mjs';
const hash=x=>digest(canonical(x));
export const HANDOVER=Object.freeze({account:'09bd718f25630e02eba101377080432a',worker:'physiosidekick-r6-qa-1a81541c7dbce790',workerId:'cdc2d1a425e9463581aaaa04bdcc4d42',tag:'psk-r6-dcc9140c363b371dd6a19697ed32a993',created_on:'2026-12-13T16:54:12.141504Z',reviewBy:Date.parse('2026-12-14T16:54:00.000Z'),databaseName:'physiosidekick-r6-db-1a81541c7dbce790'});
export const SCHEMA_MANIFEST_SHA256='7242c5534afe0207075f433bf57f3eb5ed5d0a2a5c3942975096a5f3b2fecd18';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const forbidden=['c8e0f027-6af8-420a-891d-5a6bd80b1fbd','4ba4483b-fd98-4b1b-84d6-269021c1d895'];
function windowCheck(window,now,cleanup=false){closed(window,['account','startedAt','normalUntil','cleanupUntil']);need(window.account===HANDOVER.account&&[window.startedAt,window.normalUntil,window.cleanupUntil,now].every(Number.isSafeInteger)&&window.normalUntil===window.startedAt+900000&&window.cleanupUntil===window.startedAt+1800000&&now>=window.startedAt&&now<(cleanup?window.cleanupUntil:window.normalUntil)&&window.cleanupUntil<=HANDOVER.reviewBy,'NEW_STAGE_WINDOW_REQUIRED');}
function stamp(x){need(typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString().slice(0,19)===x.slice(0,19),'CREATION_TIMESTAMP_REQUIRED');return x.slice(0,19)+'.'+x.slice(19,-1).replace(/^\./,'').padEnd(9,'0');}
function envelope(x,list=false){need(x&&Object.getPrototypeOf(x)===Object.prototype&&x.success===true&&Object.hasOwn(x,'result')&&Object.hasOwn(x,'errors')&&Object.hasOwn(x,'messages')&&[x.errors,x.messages].every(v=>v===null||Array.isArray(v)&&v.length===0)&&Object.keys(x).every(k=>['success','errors','messages','result',...(list?['result_info']:[])].includes(k)),'PROVIDER_ENVELOPE_HOLD');return x.result;}
export function verifyRetainedHandover({account,worker,versions,window,now}){
 windowCheck(window,now);need(account===HANDOVER.account,'EXACT_ACCOUNT_REQUIRED');
 // Original identity predates this NEW stage and must never be rebound to start.
 const identity=workerIdentity(worker,{openedAt:Date.parse(HANDOVER.created_on),now},{id:HANDOVER.workerId,created_on:HANDOVER.created_on});
 need(identity.id===HANDOVER.workerId&&identity.name===HANDOVER.worker&&Array.isArray(versions)&&versions.length===0,'RETAINED_WORKER_MISMATCH');darkMetadata(worker);
 return {account,id:identity.id,name:identity.name,tag:HANDOVER.tag,created_on:HANDOVER.created_on,proofHash:hash({account,...identity,created_on:HANDOVER.created_on}),state:'retained-dark-empty',oldWindowsRenewed:false,liveAuthority:false};
}
export function proposeDatabaseCreate({account,inventory,window,now}){
 windowCheck(window,now);need(account===HANDOVER.account,'EXACT_ACCOUNT_REQUIRED');const rows=envelope(inventory,true),i=inventory.result_info;
 need(Array.isArray(rows)&&rows.length===0&&i?.page===1&&i.per_page===100&&i.count===0&&i.total_count===0&&(!Object.hasOwn(i,'total_pages')||[0,1].includes(i.total_pages)),'D1_INVENTORY_NOT_PROVEN_EMPTY');
 return {method:'POST',path:'/accounts/'+HANDOVER.account+'/d1/database',body:{name:HANDOVER.databaseName,primary_location_hint:'weur'},requires:'fresh separate owner D1 Write and creation approval',liveAuthority:false};
}
export function captureDatabaseAck({account,response,window,now,existingDatabaseIds}){
 windowCheck(window,now);need(account===HANDOVER.account&&Array.isArray(existingDatabaseIds)&&existingDatabaseIds.length===0,'EMPTY_APPROVED_D1_BASELINE_REQUIRED');const d=envelope(response);
 need(d&&uuid.test(d.uuid)&&!forbidden.includes(d.uuid)&&d.name===HANDOVER.databaseName,'D1_CREATE_IDENTITY_HOLD');stamp(d.created_at);
 need(Date.parse(d.created_at)>=window.startedAt-1000&&Date.parse(d.created_at)<=now+1000,'D1_ORIGINAL_CREATION_WINDOW_HOLD');
 const value={account,uuid:d.uuid,name:d.name,created_at:d.created_at};return {...value,ackHash:hash(value),independentlyVerified:false,liveAuthority:false};
}
export function confirmDatabaseReadback({ack,response,account}){
 need(ack&&Object.getPrototypeOf(ack)===Object.prototype,'ORIGINAL_D1_ACK_REQUIRED');
 closed(ack,['account','uuid','name','created_at','ackHash','independentlyVerified','liveAuthority',...(Object.hasOwn(ack,'readbackHash')?['readbackHash']:[])]);need(ack.liveAuthority===false,'OFFLINE_PROOF_REQUIRED');
 const v={account:ack?.account,uuid:ack?.uuid,name:ack?.name,created_at:ack?.created_at};need(account===HANDOVER.account&&ack?.account===account&&ack?.ackHash===hash(v)&&uuid.test(ack.uuid)&&!forbidden.includes(ack.uuid)&&ack.name===HANDOVER.databaseName,'ORIGINAL_D1_ACK_REQUIRED');
 const d=envelope(response);need(d&&d.uuid===ack.uuid&&d.name===ack.name&&stamp(d.created_at)===stamp(ack.created_at),'D1_INDEPENDENT_READBACK_MISMATCH');
 return {...ack,independentlyVerified:true,readbackHash:hash(v),liveAuthority:false};
}
export function prepareBinding(proof){closed(proof,['account','uuid','name','created_at','ackHash','independentlyVerified','liveAuthority','readbackHash']);const v={account:proof?.account,uuid:proof?.uuid,name:proof?.name,created_at:proof?.created_at};need(proof?.liveAuthority===false&&proof?.account===HANDOVER.account&&proof?.independentlyVerified===true&&proof?.ackHash===hash(v)&&proof?.readbackHash===hash(v)&&uuid.test(proof.uuid)&&!forbidden.includes(proof.uuid)&&proof.name===HANDOVER.databaseName,'VERIFIED_D1_UUID_REQUIRED');return {workerId:HANDOVER.workerId,account:HANDOVER.account,binding:{type:'d1',name:'DB',database_id:proof.uuid},configurationOnly:true,schemaExecutionAuthorised:false,versionUploadAuthorised:false,deploymentAuthorised:false};}
export function verifySchemaArtifacts(manifestBytes,files){need(digest(manifestBytes)===SCHEMA_MANIFEST_SHA256,'SCHEMA_MANIFEST_PIN_MISMATCH');const m=JSON.parse(manifestBytes);need(Object.keys(files).sort().join(',')===Object.keys(m.files).sort().join(','),'EXACT_SCHEMA_FILES_REQUIRED');for(const [name,pin]of Object.entries(m.files))need(files[name]&&files[name].length===pin.bytes&&digest(files[name])===pin.sha256,'SQL_HASH_MISMATCH');return m;}
export function classifyInitialization({manifest,schemaRows,ledgerRows,accounts}){
 need(digest(JSON.stringify(manifest,null,2)+'\n')===SCHEMA_MANIFEST_SHA256,'SCHEMA_MANIFEST_PIN_MISMATCH');
 need(Array.isArray(schemaRows)&&Array.isArray(ledgerRows)&&Array.isArray(accounts),'SCHEMA_EVIDENCE_REQUIRED');
 const actual=schemaRows.map(x=>({type:x.type,name:x.name,tbl_name:x.tbl_name,sqlSHA256:typeof x.sql==='string'?digest(x.sql):null}));const wanted=manifest.objects.map(({type,name,tbl_name,sqlSHA256})=>({type,name,tbl_name,sqlSHA256}));
 if(!actual.length&&!ledgerRows.length&&!accounts.length)return {state:'empty-user-schema',resumeAuthorised:false};
 if(hash(actual)!==hash(wanted))return {state:'partial-or-unexpected-hold',resumeAuthorised:false};
 if(!ledgerRows.length&&!accounts.length)return {state:'schema-only',resumeAuthorised:false};
 const ledger=manifest.baseline.map((x,i)=>({id:i+1,name:x.name,applied_at:'fictional-local-seed'}));if(hash(ledgerRows)!==hash(ledger))return {state:'partial-or-unexpected-hold',resumeAuthorised:false};
 if(!accounts.length)return {state:'ledger-ready',resumeAuthorised:false};
 const expected=manifest.fictionalAccounts.map(x=>({...x,password_iterations:100000})).sort((a,b)=>a.id.localeCompare(b.id));
 if(hash(accounts)!==hash(expected))return {state:'partial-or-unexpected-hold',resumeAuthorised:false};
 return {state:'fictional-ready',resumeAuthorised:false,hostedAcceptance:false};
}
export function cleanupReview({proof,readback,window,now,dependencyReview}){
 windowCheck(window,now,true);confirmDatabaseReadback({ack:proof,response:readback,account:HANDOVER.account});
 // Neither caller assertions nor this pure validator prove provider-wide dependencies.
 need(dependencyReview==='separate-reviewed-coverage-required','DEPENDENCY_REVIEW_REQUIRED');
 return {state:'owner-cleanup-review-required',uuid:proof.uuid,workerDeletionRequired:false,deleteAuthorised:false,liveAuthority:false};
}
export function liveExecution(){need(false,'NO_LIVE_EXECUTOR_OR_CREDENTIAL_ROUTE');}
