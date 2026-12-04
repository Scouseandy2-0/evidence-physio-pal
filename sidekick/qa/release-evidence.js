// Pure, offline evidence checks. Never authorizes a deployment or trusts 'done'.
import {QA_TARGET} from './passkey-operator-workflow.js';
const sameTarget=target=>target?.worker===QA_TARGET.worker&&target.databaseId===QA_TARGET.databaseId&&target.realm===QA_TARGET.realm;
export function verifyCleanupReceipt(receipt,{accountRef,jobId,now=Date.now()}){
 const errors=[];
 if(!sameTarget(receipt?.target)||receipt?.accountRef!==accountRef||receipt?.jobId!==jobId)errors.push('SCOPE_MISMATCH');
 if(!Number.isSafeInteger(now)||!Number.isSafeInteger(receipt?.observedAt)||receipt.observedAt>now||now-receipt.observedAt>300000)errors.push('STALE_RECEIPT');
 if(!['completed','revoked','expired'].includes(receipt?.outcome))errors.push('OUTCOME_UNCONFIRMED');
 for(const key of ['grants','unrevokedSessions','credentials','challenges','enrollmentAuthority'])if(receipt?.remaining?.[key]!==0)errors.push('CLEANUP_INCOMPLETE');
 if(!/^[a-f0-9]{64}$/.test(receipt?.unrelatedBefore||'')||receipt.unrelatedBefore!==receipt.unrelatedAfter||receipt.accountFieldsPreserved!==true)errors.push('PRESERVATION_UNCONFIRMED');
 if(receipt?.outcome==='completed'&&(receipt.serverVerifiedSignIn!==true||receipt.serverVerifiedActivation!==true||receipt.serverVerifiedGrantConsumption!==true))errors.push('COMPLETION_UNCONFIRMED');
 return {accepted:errors.length===0,errors:[...new Set(errors)]};
}
export function assessContinuity(inventory,{realm,now=Date.now()}={}){
 // Inventory is a trusted private read, not submitted by a requester. Return
 // aggregate status only; never echo account IDs, contacts or recovery material.
 if(!Array.isArray(inventory)||!inventory.length||typeof realm!=='string'||!realm.startsWith('https://')||!Number.isSafeInteger(now))return {allVerified:false,blocked:1,verified:0,pending:0,reason:'INVALID_INVENTORY'};
 const seen=new Set();let verified=0,pending=0,blocked=0;
 for(const account of inventory){
  if(!account?.ref||seen.has(account.ref)||!['owner','member'].includes(account.role)||typeof account.disabled!=='boolean')return {allVerified:false,blocked:1,verified:0,pending:0,reason:'INVALID_INVENTORY'};
  seen.add(account.ref);if(account.disabled)continue;
  if(account.passkeyRealm===realm&&Number.isSafeInteger(account.verifiedAt)&&account.verifiedAt>0&&account.verifiedAt<=now&&account.recoveryAcknowledged===true){verified++;continue;}
  if(account.activeLegacySession===true&&account.existingEmergencyCodeSaved===true){pending++;continue;}
  if(account.independentIdentityEstablished===true&&account.priorEmailVerified===true&&account.priorSecondChannelVerified===true&&account.independentChannels===true&&account.sendersAvailable===true){pending++;continue;}
  blocked++;
 }
 // At least one verified active owner is required, including empty/disabled sets.
 const owner=inventory.some(a=>!a.disabled&&a.role==='owner'&&a.passkeyRealm===realm&&Number.isSafeInteger(a.verifiedAt)&&a.verifiedAt>0&&a.verifiedAt<=now&&a.recoveryAcknowledged===true);
 return {allVerified:owner&&blocked===0&&pending===0,verified,pending,blocked,ownerVerified:owner};
}
