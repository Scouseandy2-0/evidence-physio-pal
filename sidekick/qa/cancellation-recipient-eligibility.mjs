// QA contract only: no transport, no persistence, no HTTP or real address.
import {randomUUID} from 'node:crypto';
const validRun=run=>typeof run==='string'&&/^[a-f0-9]{24}$/.test(run);
const fixtureId=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&
  /^[a-zA-Z0-9_]{1,100}$/.test(value)&&value.length>prefix.length;
const safeDate=value=>Number.isSafeInteger(value)&&value>0;
const fixtureAddress=value=>typeof value==='string'&&value.length<=128&&
  /^[a-z0-9](?:[a-z0-9_+-]|\.(?=[a-z0-9_+-]))*@billing\.example\.invalid$/.test(value);
const scoped=(value,scope)=>value?.mode==='test'&&value.run===scope.run&&value.owner===scope.owner&&
  value.customer===scope.customer;

function checkRecipient(record,scope,now){
 if(!scoped(record,scope)||record.source!=='independent_billing_verification'||record.purpose!=='billing_notices'||
  !fixtureAddress(record.address)||!fixtureId(record.proofId,'bp_')||!fixtureId(record.bindingId,'br_')||
  !safeDate(record.revision)||!safeDate(record.verifiedAt)||record.verifiedAt>now||
  !safeDate(record.expiresAt)||record.expiresAt<=now||record.expiresAt<=record.verifiedAt||
  record.revokedAt!==null) return 'BILLING_RECIPIENT_NOT_VERIFIED';
 return null;
}

function checkDecision(snapshot,scope,now){
 if(!scope||!validRun(scope.run)||scope.owner!=='billing-qa-'+scope.run||!fixtureId(scope.customer,'cus_')||
  !fixtureId(scope.subscription,'sub_')||!safeDate(now)) return {reason:'INVALID_FIXTURE'};
 const {recipient,notice,subscription,delivery}=snapshot??{};
 const recipientFailure=checkRecipient(recipient,scope,now);
 if(recipientFailure)return {reason:recipientFailure};
 if(!scoped(delivery,scope)||delivery.status!=='allow_transactional_fixture'||
    delivery.suppressed!==false||delivery.riskHold!==false) return {reason:'DELIVERY_BLOCKED'};
 if(!scoped(notice,scope)||notice.subscription!==scope.subscription||notice.status!=='pending'||
  !fixtureId(notice.sourceEvent,'evt_')||!safeDate(notice.scheduledEnd)||notice.scheduledEnd<=now)
   return {reason:'NOTICE_NOT_CURRENT'};
 if(!scoped(subscription,scope)||subscription.id!==scope.subscription||subscription.status!=='active'||
  subscription.currency!=='gbp'||subscription.paidInvoice!==true||
  subscription.cancelAt!==notice.scheduledEnd||subscription.paidThrough!==notice.scheduledEnd)
   return {reason:'STRIPE_SCHEDULE_NOT_CURRENT'};
 // Binding never leaves the rehearsal process. Marketing settings are
 // deliberately not reused as a transactional billing hold.
 return {binding:JSON.stringify([
  recipient.bindingId,recipient.proofId,recipient.revision,recipient.verifiedAt,
  recipient.expiresAt,recipient.address,notice.sourceEvent,notice.scheduledEnd
 ])};
}

export function recipientProvenance(snapshot,scope,now){
 if(!scope||!validRun(scope.run)||scope.owner!=='billing-qa-'+scope.run||!fixtureId(scope.customer,'cus_')||!safeDate(now))
  return {verified:false,reason:'INVALID_FIXTURE'};
 const reason=checkRecipient(snapshot,scope,now);
 return reason?{verified:false,reason}:{verified:true,reason:null};
}

export function createLocalDeliveryDecision(scope,readFixtureSnapshot,clock=()=>Math.floor(Date.now()/1000)){
 // Fixed TTL and bounded memory; this in-memory approval cannot be persisted
 // or confused with human approval to send. A new review replaces the old.
 const fixedScope=scope&&Object.freeze({...scope});
 let review=null;
 function failure(reason){return {eligible:false,reason,delivered:false};}
 return {
  async prepare(){
   review=null;
   const now=clock();
   let decision;
   try{decision=checkDecision(await readFixtureSnapshot(),fixedScope,now);}
   catch{return failure('FIXTURE_STATE_UNAVAILABLE');}
   if(!decision.binding)return failure(decision.reason);
   const token=randomUUID();
   review={token,binding:decision.binding,expiresAt:now+120};
   return {eligible:true,reason:null,token,delivered:false};
  },
  async confirm(token){
   const current=review;
   if(!current||token!==current.token)return failure('REVIEW_REQUIRED');
   review=null; // Consume before any await; concurrent confirmations can't both pass.
   const before=clock();
   if(!safeDate(before)||before>=current.expiresAt)return failure('REVIEW_EXPIRED');
   let snapshot;
   try{snapshot=await readFixtureSnapshot();}
   catch{return failure('FIXTURE_STATE_UNAVAILABLE');}
   const now=clock();
   if(!safeDate(now)||now>=current.expiresAt)return failure('REVIEW_EXPIRED');
   const decision=checkDecision(snapshot,fixedScope,now);
   if(!decision.binding)return failure(decision.reason);
   if(decision.binding!==current.binding)return failure('RECIPIENT_OR_NOTICE_CHANGED');
   return {eligible:true,reason:null,delivered:false};
  }
 };
}
