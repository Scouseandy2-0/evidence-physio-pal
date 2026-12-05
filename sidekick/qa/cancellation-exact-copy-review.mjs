// An isolated fictional copy review. It does not deliver email.
import {createHash,timingSafeEqual} from 'node:crypto';
import {createLocalDeliveryDecision} from './cancellation-recipient-eligibility.mjs';
import {composeCancellationNotice} from '../worker/billing-cancellation-notices.js';
import {createNoticeReviewVault} from './notice-review-vault.mjs';

const seal=parts=>createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const invalid=reason=>({eligible:false,reason,delivered:false});
const equal=(a,b)=>timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
function copyDigest(draft){
 if(!draft||Object.keys(draft).sort().join(',')!=='subject,text'||
  typeof draft.subject!=='string'||draft.subject.length>240||
  typeof draft.text!=='string'||draft.text.length>4096)return null;
 return seal([draft.subject,draft.text]);
}
export function createExactCopyReview({scope,readFixtureSnapshot,clock=()=>Math.floor(Date.now()/1000),limit,ttl}){
 const fixture=scope&&Object.freeze({...scope});
 const vault=createNoticeReviewVault({limit,ttl});
 async function canonical(){
  // Only a local trusted fixture snapshot may reach this helper.
  const snapshot=structuredClone(await readFixtureSnapshot());
  const gate=createLocalDeliveryDecision(fixture,async()=>snapshot,clock);
  const ready=await gate.prepare();
  if(!ready.eligible)return ready;
  // The selection and review occur against the exact same immutable snapshot.
  const eligibility=await gate.confirm(ready.token);
  if(!eligibility.eligible)return eligibility;
  const {notice,recipient}=snapshot;
  const draft=composeCancellationNotice(notice.scheduledEnd);
  const envelope=[
   'physiosidekick-cancel-copy-review-v1',fixture.run,fixture.owner,fixture.customer,fixture.subscription,
   notice.sourceEvent,notice.scheduledEnd,recipient.bindingId,recipient.proofId,recipient.revision,
   recipient.verifiedAt,recipient.expiresAt,recipient.address
  ];
  return {eligible:true,draft,envelope};
 }
 return {
  async prepare(){
   try{
    const result=await canonical();
    if(!result.eligible)return result;
    const token=vault.issue(seal([result.envelope,copyDigest(result.draft)]),clock());
    return {eligible:true,reason:null,draft:result.draft,token,delivered:false};
   }catch(e){
    return invalid(e?.message==='NOTICE_REVIEW_LIMIT_REACHED'?e.message:'REVIEW_UNAVAILABLE');
   }
  },
  async confirm(token,reviewedDraft){
   try{
    const entry=vault.take(token,clock());
    if(!entry)return invalid('REVIEW_REQUIRED');
    const observed=copyDigest(reviewedDraft);
    if(!observed)return invalid('EXACT_COPY_REQUIRED');
    const result=await canonical();
    if(!result.eligible)return result;
    const now=clock();
    if(!Number.isSafeInteger(now)||now>=entry.expires)return invalid('REVIEW_EXPIRED');
    const canonicalDigest=copyDigest(result.draft);
    if(!equal(observed,canonicalDigest)||!equal(entry.digest,seal([result.envelope,canonicalDigest])))
     return invalid('EXACT_COPY_OR_CANCELLATION_CHANGED');
    return {eligible:true,reason:null,delivered:false};
   }catch{return invalid('REVIEW_UNAVAILABLE');}
  },
  status(){return {scope:'fictional-local-only',...vault.status(clock()),delivered:false};}
 };
}
