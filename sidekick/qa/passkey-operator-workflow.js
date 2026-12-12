// Offline rehearsal only. NEVER import into a Worker. No live delivery adapter.
import {randomUUID} from 'node:crypto';
import {issueFictionalMigrationGrant} from './passkey-assistance-issuer.js';
import {migrationProof,GRANT_TTL_MS} from '../worker/passkey-assistance.js';
export const QA_TARGET={worker:'physiosidekick-signin-qa-8762a559982e',databaseId:'4ba4483b-fd98-4b1b-84d6-269021c1d895',realm:'https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev'};
export function preflight(request,now=Date.now()){
 const errors=[],{identity,channels=[],approval,target}=request;
 if(!Number.isSafeInteger(request.requestedAt)||request.requestedAt>now||!Array.isArray(channels))return ['INVALID_REQUEST_RECORD'];
 if(target?.worker!==QA_TARGET.worker||target?.databaseId!==QA_TARGET.databaseId||target?.realm!==QA_TARGET.realm)errors.push('WRONG_DISPOSABLE_TARGET');
 if(!request.accountId||!request.email?.endsWith('@example.invalid'))errors.push('FICTIONAL_ACCOUNT_REQUIRED');
 if(!identity?.evidenceRef||!Number.isSafeInteger(identity.checkedAt)||identity.accountId!==request.accountId||identity.checkedAt<request.requestedAt||identity.checkedAt>now||now-identity.checkedAt>300000)errors.push('CURRENT_INDEPENDENT_IDENTITY_CHECK_REQUIRED');
 if(channels.length!==2||channels[0]?.kind!=='email'||!['sms','verified-messenger','verified-callback'].includes(channels[1]?.kind))errors.push('EMAIL_AND_DISTINCT_SECOND_CHANNEL_REQUIRED');
 for(const c of channels)if(c.subject!==request.accountId||!c.verificationRef||!c.destinationRef||!Number.isSafeInteger(c.verifiedAt)||c.verifiedAt>=request.requestedAt||!c.available)errors.push('ESTABLISHED_AVAILABLE_CHANNEL_REQUIRED');
 if(channels.length===2&&(!channels[0].controlDomain||!channels[1].controlDomain||channels[0].controlDomain===channels[1].controlDomain||channels[0].destinationRef===channels[1].destinationRef||channels[0].verificationRef===channels[1].verificationRef))errors.push('CHANNELS_NOT_INDEPENDENT');
 if(!approval||approval.requestId!==request.requestId||approval.accountId!==request.accountId||(!Number.isSafeInteger(approval.expiresAt)||approval.expiresAt<=now)||(!Array.isArray(approval.channels)||approval.channels.length!==channels.length||approval.channels.some((value,i)=>value!==channels[i]?.destinationRef)))errors.push('EXACT_DELIVERY_APPROVAL_REQUIRED');
 return [...new Set(errors)];
}
export function rehearsalOperator(db){
 const current=new Map(),busy=new Set();
 async function revoke(job,now=Date.now()){
  if(current.get(job.accountId)!==job)throw Error('STALE_OPERATOR_JOB');
  // Only this current fictional workflow; never revoke legacy/verified sessions.
  const verified=await db.prepare('SELECT id FROM passkey_credentials WHERE account_id=? AND last_used_at IS NOT NULL').bind(job.accountId).first();
  if(verified){job.codes=null;throw Error('VERIFIED_ACCESS_REQUIRES_REVIEW');}
  await db.batch([
   db.prepare('DELETE FROM passkey_migration_grants WHERE account_id=? AND proof_hash=?').bind(job.accountId,job.proof),
   db.prepare("UPDATE account_sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL AND token_hash IN(SELECT token_hash FROM passkey_sessions WHERE account_id=? AND level='enroll')").bind(now,job.accountId,job.accountId)
  ]);job.state='revoked';job.codes=null;
 }
 async function issue(request,now=Date.now()){
  const errors=preflight(request,now);if(errors.length)throw Error(errors.join(','));
  if(busy.has(request.accountId))throw Error('ACCOUNT_WORKFLOW_BUSY');
  busy.add(request.accountId);
  try{
   const previous=current.get(request.accountId);
   if(!previous&&await db.prepare('SELECT account_id FROM passkey_migration_grants WHERE account_id=?').bind(request.accountId).first())throw Error('EXISTING_GRANT_REQUIRES_OPERATOR_RECEIPT');
   if(previous){if(request.identity.checkedAt<=previous.issuedAt||request.requestId===previous.requestId)throw Error('FRESH_REISSUE_CHECK_AND_APPROVAL_REQUIRED');await revoke(previous,now);}
   const codes=await issueFictionalMigrationGrant(db,{accountId:request.accountId,email:request.email,realm:request.target.realm,now});
   const job={id:randomUUID(),accountId:request.accountId,requestId:request.requestId,issuedAt:now,expiresAt:now+GRANT_TTL_MS,proof:await migrationProof(codes.firstCode,codes.secondCode),state:'issued',request,codes};current.set(request.accountId,job);return job;
  }finally{busy.delete(request.accountId);}
 }
 async function deliver(job,adapters,now=Date.now()){
  if(current.get(job.accountId)!==job||job.state!=='issued')throw Error('JOB_NOT_ISSUED');
  const errors=preflight(job.request,now);if(errors.length||now>=job.expiresAt){await revoke(job,now);job.codes=null;return {ready:false,reason:'EXPIRED_OR_UNVERIFIED'};}
  if(adapters.length!==2||adapters.some(a=>a?.simulated!==true)){await revoke(job,now);job.codes=null;throw Error('LIVE_DELIVERY_NOT_IMPLEMENTED_OR_AUTHORIZED');}
  job.state='delivering';const receipts=[];
  try{
   for(let i=0;i<2;i++){
    if(current.get(job.accountId)!==job||Date.now()>=job.expiresAt)throw Error('STALE_OR_EXPIRED_DELIVERY');
    const result=await adapters[i].deliver({destinationRef:job.request.channels[i].destinationRef,code:i===0?job.codes.firstCode:job.codes.secondCode,expiresAt:job.expiresAt});
    if(result?.status!=='delivered'||!result.receiptRef)throw Error('DELIVERY_UNCONFIRMED');receipts.push(result.receiptRef);
   }
   const grant=await db.prepare('SELECT proof_hash FROM passkey_migration_grants WHERE account_id=? AND expires_at>?').bind(job.accountId,now).first();
   if(grant?.proof_hash!==job.proof)throw Error('GRANT_CHANGED');
   job.state='delivered';return {ready:true,jobId:job.id,expiresAt:job.expiresAt,confirmedChannels:receipts.length};
  }catch{await revoke(job,now);return {ready:false,reason:'DELIVERY_FAILED_OR_UNCONFIRMED'};}
  finally{job.codes=null;}
 }
 return {issue,deliver,revoke,receipt:job=>({jobId:job.id,state:job.state,expiresAt:job.expiresAt})};
}
