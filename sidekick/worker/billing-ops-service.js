import {billingOpsEnabled} from './billing-ops-reconcile.js';
import {planAndStoreBillingNotices,readBillingNoticePlans} from './billing-ops-notices.js';
import {createRefundCaseStore} from './billing-ops-refunds.js';
// For a future trusted internal consumer only. Do not populate these arguments
// directly from HTTP/json or checkout redirects. This service never sends or refunds.
const id=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&value.length>prefix.length&&value.length<128&&/^[A-Za-z0-9_.-]+$/.test(value);
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
export async function bindBillingCasework(env,scope){
 if(!billingOpsEnabled(env)||!env.DB||env.STRIPE_MODE!=='test')throw Error('Private billing casework not enabled');
 if(scope?.verifiedInternal!==true||scope.providerAccount!==env.STRIPE_ACCOUNT_ID||!id(scope.customer,'cus_')||!id(scope.appAccount,''))throw Error('Verified linked account required');
 scope=Object.freeze({providerAccount:scope.providerAccount,appAccount:scope.appAccount,customer:scope.customer});
 const assertLink=async()=>{
  const r=await env.DB.prepare('SELECT owner_id FROM memberships WHERE owner_id=? AND stripe_customer_id=?').bind(scope.appAccount,scope.customer).first();
  if(!r)throw Error('Billing owner linkage changed');
 };
 await assertLink();
 const namespaceContract=async contractId=>{
  if(!id(contractId,''))throw Error('Verified contract reference required');
  return 'contract-'+hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([scope.providerAccount,scope.appAccount,scope.customer,contractId]))));
 };
 const refunds=createRefundCaseStore(env.DB,{providerAccount:scope.providerAccount,appAccount:scope.appAccount});
 const scopedPayment=p=>{if(p?.customer!==scope.customer)throw Error('Billing customer mismatch');};
 // Historical case queries/updates also check stored immutable customer, not
 // just the currently linked account; do not move an old case after relinking.
 const scopedCase=async key=>{const record=await refunds.get(key);if(record)scopedPayment(record.value.payment);return record;};
 return Object.freeze({
  planNotice:async draft=>{
   await assertLink();
   if(draft?.verifiedTermsAndOccurrence!==true)throw Error('Reviewed terms and occurrence needed');
   return planAndStoreBillingNotices(env.DB,{...draft,contract:{...draft.contract,contractId:await namespaceContract(draft.contract?.contractId)}});
  },
  listNotices:async(contractId,limit)=>{await assertLink();return readBillingNoticePlans(env.DB,await namespaceContract(contractId),limit);},
  openRefund:async input=>{await assertLink();scopedPayment(input?.payment);return refunds.open(input);},
  getRefund:async key=>{await assertLink();return scopedCase(key);},
  reviewRefund:async(key,rev,evidence)=>{await assertLink();scopedPayment(evidence?.payment);await scopedCase(key);return refunds.review(key,rev,evidence);},
  observeRefund:async(key,rev,evidence)=>{await assertLink();scopedPayment(evidence?.payment);await scopedCase(key);return refunds.observe(key,rev,evidence);}
 });
}
