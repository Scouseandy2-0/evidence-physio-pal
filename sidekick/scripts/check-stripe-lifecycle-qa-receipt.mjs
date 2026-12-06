// Offline test-only run plan and receipt check. Never imports a Stripe
// client, accesses credentials, forwards webhooks, or contacts providers.
import {openSync,closeSync,readSync,fstatSync,constants} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {parsePrivateBetaReceipt} from './check-private-beta-qa-receipt.mjs';

const ACCOUNT='acct_1UgcxcJJqY1gvwew';
const steps=['firstPaid','renewedPaid','replayedRenewal','failedPayment','ended'];
const before=['testPrefixChecked','providerAccountMatched','balanceTestMode','approvedCatalogueMatched','fictionalClockAndCustomer','noOutboundEmail'];
const end=['handlerStopped','fixtureResourcesRemoved','liveUntouched'];
const observation=['livemode','type','eventRef','invoiceRef','subscriptionRef','customerRef','clockRef','providerReadback',
 'signedEventAccepted','observedAt','invoiceState','appStatus','paidThrough'];
const knownTypes=['invoice.paid','invoice.paid','invoice.paid','invoice.payment_failed','customer.subscription.deleted'];
const label=/^QA-[A-Z0-9]{6,36}$/;
const bounded=n=>Number.isSafeInteger(n)&&n>=0&&n<10_000_000_000_000;
const keys=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(a=>Object.hasOwn(o,a));
const yes=(o,k)=>keys(o,k)&&k.every(a=>o[a]===true);
const blank=k=>Object.fromEntries(k.map(a=>[a,null]));
function requireOK(condition,code){if(!condition)throw Error(code);}
export function blankStripeLifecycle(){
 return {scope:'physiosidekick-stripe-clock-test-only',account:null,preflight:blank(before),
  observations:Object.fromEntries(steps.map(k=>[k,blank(observation)])),cleanup:blank(end)};
}
export function checkStripeLifecycle(r){
 requireOK(keys(r,['scope','account','preflight','observations','cleanup'])&&
  r.scope==='physiosidekick-stripe-clock-test-only'&&r.account===ACCOUNT,'WRONG_SANDBOX_OR_SCOPE');
 requireOK(yes(r.preflight,before),'UNVERIFIED_TEST_GUARDS');
 requireOK(keys(r.observations,steps),'LIFECYCLE_INCOMPLETE');
 const [first,renewal,replay,failed,ended]=steps.map(k=>r.observations[k]);
 for(let i=0;i<steps.length;i++){
  const row=r.observations[steps[i]];
  requireOK(keys(row,observation)&&row.livemode===false&&row.type===knownTypes[i]&&
   row.signedEventAccepted===true&&row.providerReadback===true&&
   ['eventRef','subscriptionRef','customerRef','clockRef'].every(k=>typeof row[k]==='string'&&label.test(row[k]))&&
   (i===4 ? row.invoiceRef===null : typeof row.invoiceRef==='string'&&label.test(row.invoiceRef))&&
   bounded(row.observedAt)&&row.observedAt>0&&bounded(row.paidThrough),'UNVERIFIED_OBSERVATION');
  if(i>0){
   requireOK(row.observedAt>=r.observations[steps[i-1]].observedAt&&
    ['subscriptionRef','customerRef','clockRef'].every(k=>first[k]===row[k]),'FIXTURE_CHANGED');
  }
 }
 requireOK(new Set([first.eventRef,renewal.eventRef,failed.eventRef,ended.eventRef]).size===4&&
  new Set([first.invoiceRef,renewal.invoiceRef,failed.invoiceRef]).size===3,'BILLING_EVENTS_NOT_DISTINCT');
 requireOK(first.invoiceState==='paid'&&first.appStatus==='paid'&&first.paidThrough>first.observedAt&&
  renewal.invoiceState==='paid'&&renewal.appStatus==='paid'&&renewal.paidThrough>renewal.observedAt&&
  renewal.paidThrough>first.paidThrough,'PAID_TERM_NOT_CONFIRMED');
 requireOK(replay.invoiceState==='paid'&&replay.eventRef===renewal.eventRef&&replay.invoiceRef===renewal.invoiceRef&&
  replay.appStatus==='paid'&&replay.paidThrough===renewal.paidThrough,'REPLAY_NOT_IDEMPOTENT');
 requireOK(failed.invoiceState==='payment-failed'&&failed.observedAt>=renewal.paidThrough&&
  failed.paidThrough<=renewal.paidThrough&&failed.appStatus==='free','FAILURE_GRANTED_EXTRA_ACCESS');
 requireOK(ended.invoiceState==='not-applicable'&&ended.appStatus==='free'&&
  ended.paidThrough<=ended.observedAt&&ended.observedAt>=renewal.paidThrough,'END_NOT_CONFIRMED');
 requireOK(yes(r.cleanup,end),'CLEANUP_NOT_CONFIRMED');
 return {receiptContractSatisfied:true,providerAuthenticationVerifiedByTool:false,liveBillingAllowed:false};
}
function readLocal(path){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NONBLOCK);
 try{
  const f=fstatSync(fd);
  requireOK(f.isFile()&&f.size>0&&f.size<=16384,'INVALID_LOCAL_RECEIPT');
  const b=Buffer.alloc(16385),n=readSync(fd,b,0,b.length,0);
  requireOK(n>0&&n<=16384,'INVALID_LOCAL_RECEIPT');
  return parsePrivateBetaReceipt(new TextDecoder('utf-8',{fatal:true}).decode(b.subarray(0,n)));
 }finally{closeSync(fd);}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  requireOK(process.argv.length===3,'USE_TEMPLATE_OR_LOCAL_RECEIPT');
  const result=process.argv[2]==='--template'?blankStripeLifecycle():checkStripeLifecycle(readLocal(process.argv[2]));
  console.log(JSON.stringify(result,null,2));
 }catch{
  console.error('STOP: Stripe test-only evidence incomplete or unsafe. Do not activate billing. No provider request made.');
  process.exitCode=1;
 }
}
