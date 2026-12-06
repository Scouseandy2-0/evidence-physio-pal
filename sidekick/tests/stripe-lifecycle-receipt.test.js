import test from 'node:test';
import assert from 'node:assert/strict';
import {blankStripeLifecycle,checkStripeLifecycle} from '../scripts/check-stripe-lifecycle-qa-receipt.mjs';

function example(){
 const z=blankStripeLifecycle();
 z.account='acct_1UgcxcJJqY1gvwew';
 for(const k of Object.keys(z.preflight))z.preflight[k]=true;
 for(const k of Object.keys(z.cleanup))z.cleanup[k]=true;
 const fake={livemode:false,providerReadback:true,signedEventAccepted:true,clockRef:'QA-CLOCK01',customerRef:'QA-CUSTOM01',subscriptionRef:'QA-SUB0001'};
 z.observations={
  firstPaid:{...fake,type:'invoice.paid',eventRef:'QA-EVENT01',invoiceRef:'QA-INVOICE01',invoiceState:'paid',appStatus:'paid',observedAt:1000,paidThrough:2000},
  renewedPaid:{...fake,type:'invoice.paid',eventRef:'QA-EVENT02',invoiceRef:'QA-INVOICE02',invoiceState:'paid',appStatus:'paid',observedAt:2000,paidThrough:3000},
  replayedRenewal:{...fake,type:'invoice.paid',eventRef:'QA-EVENT02',invoiceRef:'QA-INVOICE02',invoiceState:'paid',appStatus:'paid',observedAt:2001,paidThrough:3000},
  failedPayment:{...fake,type:'invoice.payment_failed',eventRef:'QA-EVENT03',invoiceRef:'QA-INVOICE03',invoiceState:'payment-failed',appStatus:'free',observedAt:3000,paidThrough:0},
  ended:{...fake,type:'customer.subscription.deleted',eventRef:'QA-EVENT04',invoiceRef:null,invoiceState:'not-applicable',appStatus:'free',observedAt:3001,paidThrough:0}
 };
 return z;
}
test('fictional result confirms the receipt contract only and never permits live billing',()=>{
 assert.deepEqual(checkStripeLifecycle(example()),{
  receiptContractSatisfied:true,providerAuthenticationVerifiedByTool:false,liveBillingAllowed:false
 });
 assert.throws(()=>checkStripeLifecycle(blankStripeLifecycle()));
});
test('wrong account, live events, fixture drift and unauthenticated events cannot pass',()=>{
 for(const edit of [
  x=>x.account='acct_not_the_sandbox',x=>x.observations.ended.livemode=true,
  x=>x.observations.ended.customerRef='QA-OTHERUSER',x=>x.observations.renewedPaid.signedEventAccepted=false,
  x=>x.preflight.balanceTestMode=false,x=>x.observations.renewedPaid.invoiceRef='QA-INVOICE01'
 ]){const x=example();edit(x);assert.throws(()=>checkStripeLifecycle(x));}
});
test('failure and expiry cannot extend access and replay must be the exact event',()=>{
 for(const edit of [
  x=>x.observations.failedPayment.paidThrough=4000,x=>x.observations.ended.appStatus='paid',
  x=>x.observations.replayedRenewal.paidThrough=3100,x=>x.observations.replayedRenewal.eventRef='QA-EVENT09',
  x=>x.cleanup.fixtureResourcesRemoved=false,x=>x.observations.ended.unredactedBlob='synthetic'
 ]){const x=example();edit(x);assert.throws(()=>checkStripeLifecycle(x));}
});
