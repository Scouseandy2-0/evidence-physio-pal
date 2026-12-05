import test from 'node:test';
import assert from 'node:assert/strict';
import {createExactCopyReview} from '../qa/cancellation-exact-copy-review.mjs';
import {createNoticeReviewVault} from '../qa/notice-review-vault.mjs';
import {composeCancellationNotice} from '../worker/billing-cancellation-notices.js';

const START=Date.parse('2027-03-27T18:00:00Z')/1000;
const OPEN_END=Date.parse('2027-03-28T09:00:00Z')/1000;
const run='a'.repeat(24);
function fixture(options={}){
 let now=START;
 const scope={run,owner:'billing-qa-'+run,customer:'cus_fiction',subscription:'sub_fiction'};
 const base={mode:'test',run,owner:scope.owner,customer:scope.customer};
 const state={
  recipient:{...base,source:'independent_billing_verification',purpose:'billing_notices',
   address:'fiction@billing.example.invalid',proofId:'bp_fixture',bindingId:'br_fixture',revision:1,
   verifiedAt:START-300,expiresAt:START+3600,revokedAt:null},
  notice:{...base,subscription:scope.subscription,status:'pending',sourceEvent:'evt_fixture',scheduledEnd:OPEN_END},
  subscription:{...base,id:scope.subscription,status:'active',currency:'gbp',paidInvoice:true,
   cancelAt:OPEN_END,paidThrough:OPEN_END},
  delivery:{...base,status:'allow_transactional_fixture',suppressed:false,riskHold:false}
 };
 return {state,advance:n=>{now+=n;},review:createExactCopyReview({
  scope, readFixtureSnapshot:async()=>state, clock:()=>now, ...options
 })};
}
test('exact review reuses customer copy, including UK DST and preserved Free access',async()=>{
 const f=fixture(),r=await f.review.prepare();
 assert.equal(r.eligible,true);
 assert.deepEqual(r.draft,composeCancellationNotice(OPEN_END));
 assert.match(r.draft.text,/10:00.*BST/);
 assert.match(r.draft.text,/readable and exportable/);
 assert.match(r.draft.text,/doesn’t close your account or issue a refund/);
 assert.doesNotMatch(JSON.stringify(r),/cus_fiction|sub_fiction|evt_fixture|billing\.example\.invalid/);
 assert.deepEqual(await f.review.confirm(r.token,r.draft),{eligible:true,reason:null,delivered:false});
 assert.equal((await f.review.confirm(r.token,r.draft)).reason,'REVIEW_REQUIRED');
});
test('body tampering, extra delivery fields, or a substituted subject fail closed',async()=>{
 for(const change of [
  d=>{d.text=d.text.replace('won’t renew','has ended');},
  d=>{d.subject+=' now';},
  d=>{d.to='other@example.invalid';},
  d=>{d.text+='\n';},
 ]){
  const f=fixture(),r=await f.review.prepare();change(r.draft);
  assert.equal((await f.review.confirm(r.token,r.draft)).eligible,false);
 }
});
test('new cancellation event or recipient proof cannot inherit approval even if copy is unchanged',async()=>{
 for(const change of [s=>{s.notice.sourceEvent='evt_other';},s=>{s.recipient.revision+=1;}])
 {
  const f=fixture(),r=await f.review.prepare();change(f.state);
  assert.deepEqual(composeCancellationNotice(f.state.notice.scheduledEnd),r.draft);
  assert.equal((await f.review.confirm(r.token,r.draft)).reason,'EXACT_COPY_OR_CANCELLATION_CHANGED');
 }
});
test('provider undo or a suppression applied after approval blocks review',async()=>{
 for(const [change,reason] of [
  [s=>{s.subscription.cancelAt=null;},'STRIPE_SCHEDULE_NOT_CURRENT'],
  [s=>{s.delivery.suppressed=true;},'DELIVERY_BLOCKED'],
 ]){
  const f=fixture(),r=await f.review.prepare();change(f.state);
  assert.equal((await f.review.confirm(r.token,r.draft)).reason,reason);
 }
});
test('the review vault stores only digests, prunes expiry, caps approval volume and never exposes values in status',()=>{
 const vault=createNoticeReviewVault({limit:2,ttl:2});
 assert.throws(()=>vault.issue('someone@example.invalid',START),/DIGEST_REQUIRED/);
 const token=vault.issue('a'.repeat(64),START),other=vault.issue('b'.repeat(64),START+1);
 assert.throws(()=>vault.issue('e'.repeat(64),START+1),/LIMIT_REACHED/);
 assert.deepEqual(vault.status(START+2),{pending:1,limit:2});
 assert.equal(vault.take(token,START),null); // A clock rollback cannot resurrect a scrubbed review.
 assert.deepEqual(vault.take(other,START+2),{digest:'b'.repeat(64),expires:START+3});
 assert.deepEqual(vault.status(START+2),{pending:0,limit:2});
});
test('expired review is scrubbed and two confirmation attempts only evaluate one copy',async()=>{
 const f=fixture({limit:1,ttl:2}),a=await f.review.prepare();
 assert.equal((await f.review.prepare()).reason,'NOTICE_REVIEW_LIMIT_REACHED');
 f.advance(2);
 assert.equal(f.review.status().pending,0);
 assert.equal((await f.review.confirm(a.token,a.draft)).reason,'REVIEW_REQUIRED');
 const b=await f.review.prepare();
 const confirmations=await Promise.all([f.review.confirm(b.token,b.draft),f.review.confirm(b.token,b.draft)]);
 assert.equal(confirmations.filter(x=>x.eligible).length,1);
 assert.ok(confirmations.every(x=>x.delivered===false));
 assert.deepEqual(f.review.status(),{scope:'fictional-local-only',pending:0,limit:1,delivered:false});
});
