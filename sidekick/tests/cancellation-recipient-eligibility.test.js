import assert from 'node:assert/strict';
import test from 'node:test';
import {
 recipientProvenance,createLocalDeliveryDecision
} from '../qa/cancellation-recipient-eligibility.mjs';

const NOW=1_800_000_000;
function fixture(){
 const run='a'.repeat(24);
 const scope={run,owner:'billing-qa-'+run,customer:'cus_fictional',subscription:'sub_fictional'};
 const base={mode:'test',run,owner:scope.owner,customer:scope.customer};
 const scheduledEnd=NOW+18000;
 return {scope,snapshot:{
  recipient:{...base,source:'independent_billing_verification',purpose:'billing_notices',
   address:'recipient@billing.example.invalid',proofId:'bp_fixture',bindingId:'br_fixture',revision:1,
   verifiedAt:NOW-300,expiresAt:NOW+3600,revokedAt:null},
  notice:{...base,subscription:scope.subscription,status:'pending',sourceEvent:'evt_fixture',scheduledEnd},
  subscription:{...base,id:scope.subscription,status:'active',currency:'gbp',paidInvoice:true,
   cancelAt:scheduledEnd,paidThrough:scheduledEnd},
  delivery:{...base,status:'allow_transactional_fixture',suppressed:false,riskHold:false,marketingEmails:false}
 }};
}
test('only independently verified fiction-domain billing provenance is accepted',()=>{
 const f=fixture();
 assert.deepEqual(recipientProvenance(f.snapshot.recipient,f.scope,NOW),{verified:true,reason:null});
 for(const patch of [
  {source:'password_recovery'},{source:'stripe_webhook_contact'},{source:'profile_email'},
  {purpose:'account_recovery'},{address:'someone@example.com'},{address:'fake@sub.billing.example.invalid'},
  {address:'one\ncc: two@billing.example.invalid'},{proofId:'broken'}, {revision:0}
 ]){
  const result=recipientProvenance({...f.snapshot.recipient,...patch},f.scope,NOW);
  assert.equal(result.verified,false,JSON.stringify(patch));
  assert.equal(result.reason,'BILLING_RECIPIENT_NOT_VERIFIED');
 }
});
test('expiry, revocation, wrong customer, live mode and fake owner never verify',()=>{
 const f=fixture();
 for(const patch of [
  {expiresAt:NOW},{verifiedAt:NOW+1},{revokedAt:NOW},{customer:'cus_else'},{owner:'billing-qa-'+'b'.repeat(24)},
  {run:'b'.repeat(24)},{mode:'live'},
 ]) assert.equal(recipientProvenance({...f.snapshot.recipient,...patch},f.scope,NOW).verified,false);
 assert.equal(recipientProvenance(f.snapshot.recipient,{...f.scope,owner:'owner'},NOW).reason,'INVALID_FIXTURE');
});
test('unchanged pending test state uses one review, no delivery and no recipient in results',async()=>{
 const f=fixture(), gate=createLocalDeliveryDecision(f.scope,async()=>structuredClone(f.snapshot),()=>NOW);
 const prepared=await gate.prepare();
 assert.equal(prepared.eligible,true); // Marketing unsubscribed is not a billing suppression.
 const results=await Promise.all([gate.confirm(prepared.token),gate.confirm(prepared.token)]);
 assert.equal(results.filter(x=>x.eligible).length,1);
 assert.equal(results.filter(x=>x.reason==='REVIEW_REQUIRED').length,1);
 assert.ok(results.every(x=>x.delivered===false));
 assert.doesNotMatch(JSON.stringify([prepared,...results]),/@|cus_|sub_|evt_|bp_fixture|br_fixture/);
});
test('holds, suppressions and stale, not-paid or withdrawn notices fail closed',async()=>{
 for(const [change,reason] of [
  [s=>{s.delivery.suppressed=true;},'DELIVERY_BLOCKED'],
  [s=>{s.delivery.riskHold=true;},'DELIVERY_BLOCKED'],
  [s=>{delete s.delivery.suppressed;},'DELIVERY_BLOCKED'],
  [s=>{s.notice.status='withdrawn';},'NOTICE_NOT_CURRENT'],
  [s=>{s.notice.scheduledEnd=NOW;},'NOTICE_NOT_CURRENT'],
  [s=>{s.subscription.cancelAt=null;},'STRIPE_SCHEDULE_NOT_CURRENT'],
  [s=>{s.subscription.paidInvoice=false;},'STRIPE_SCHEDULE_NOT_CURRENT'],
  [s=>{s.subscription.paidThrough+=1;},'STRIPE_SCHEDULE_NOT_CURRENT'],
 ]){
  const f=fixture();change(f.snapshot);
  const gate=createLocalDeliveryDecision(f.scope,async()=>f.snapshot,()=>NOW);
  assert.deepEqual(await gate.prepare(),{eligible:false,reason,delivered:false});
 }
});
test('operator review does not survive changed verified address, proof revision or new cancellation',async()=>{
 for(const change of [
  s=>{s.recipient.address='replacement@billing.example.invalid';},
  s=>{s.recipient.revision++;},
  s=>{s.notice.sourceEvent='evt_new';},
 ]){
  const f=fixture(), gate=createLocalDeliveryDecision(f.scope,async()=>f.snapshot,()=>NOW);
  const review=await gate.prepare();
  change(f.snapshot);
  assert.equal((await gate.confirm(review.token)).reason,'RECIPIENT_OR_NOTICE_CHANGED');
  assert.equal((await gate.confirm(review.token)).reason,'REVIEW_REQUIRED');
 }
});
test('recipient revocation, source unavailability and expiry after review refuse confirmation',async()=>{
 const f=fixture();let now=NOW, available=true;
 const gate=createLocalDeliveryDecision(f.scope,async()=>{
  if(!available) throw Error('private fake exception text');
  return f.snapshot;
 },()=>now);
 let review=await gate.prepare();
 f.snapshot.recipient.revokedAt=NOW;
 assert.equal((await gate.confirm(review.token)).reason,'BILLING_RECIPIENT_NOT_VERIFIED');
 f.snapshot.recipient.revokedAt=null;
 review=await gate.prepare();available=false;
 assert.deepEqual(await gate.confirm(review.token),{eligible:false,reason:'FIXTURE_STATE_UNAVAILABLE',delivered:false});
 available=true;
 review=await gate.prepare();now+=120;
 assert.equal((await gate.confirm(review.token)).reason,'REVIEW_EXPIRED');
});
