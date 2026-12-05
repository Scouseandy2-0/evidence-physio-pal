#!/usr/bin/env node
// Guarded provider rehearsal: disposable subscribers only, no Checkout or CF.
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {realpathSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';

const ACCOUNT='acct_1UgcxcJJqY1gvwew', PROFILE='physiosidekick-qa', VERSION='2026-11-18.endive';
const id=x=>typeof x==='string'?x:x?.id;
const prefix=(x,p)=>typeof x==='string'&&x.startsWith(p)&&/^[A-Za-z0-9_]+$/.test(x);
const check=(cond,reason)=>{if(!cond)throw Error(reason);};
const safeMode=x=>x?.livemode===false;
const paidAmount=(invoice,amount)=>safeMode(invoice)&&invoice.status==='paid'&&invoice.currency==='gbp'&&invoice.amount_paid===amount;
export function exactPrice(list,amount,interval){
 const m=list.filter(x=>safeMode(x)&&x.active===true&&prefix(x.id,'price_')&&
   x.currency==='gbp'&&x.unit_amount===amount&&x.tax_behavior==='inclusive'&&
   x.recurring?.interval===interval&&x.recurring.interval_count===1);
 check(m.length===1,'EXACT_SANDBOX_PRICE_REQUIRED');return m[0].id;
}
export function cliArgs(method,path,params={},key){
 check(['get','post','delete'].includes(method)&&/^\/v1\/(?:[a-z0-9_]+\/)*[A-Za-z0-9_]+(?:\/[A-Za-z0-9_]+)*$/.test(path),'INVALID_REQUEST_SHAPE');
 const args=['--project-name',PROFILE,method,path,'--stripe-version',VERSION];
 if(method!=='get')args.push('--confirm');
 if(key){check(method==='post'&&/^psk-cancel-refund-[a-f0-9]{24}-[a-z0-9-]+$/.test(key),'INVALID_IDEMPOTENCY_KEY');args.push('--idempotency',key);}
 for(const [field,value] of Object.entries(params)){
  check(/^[a-z0-9_\[\]]+$/i.test(field)&&value!==null,'INVALID_REQUEST_SHAPE');args.push('-d',field+'='+String(value));
 }
 return args;
}
function cli(method,path,params,key){
 const env={...process.env,STRIPE_CLI_TELEMETRY_OPTOUT:'1'};
 delete env.STRIPE_API_KEY;delete env.STRIPE_PROJECT_NAME;delete env.STRIPE_CONTEXT;delete env.STRIPE_DEVICE_NAME;
 const r=spawnSync('stripe',cliArgs(method,path,params,key),{encoding:'utf8',stdio:['ignore','pipe','pipe'],env,
   timeout:25000,maxBuffer:3_000_000});
 let body;try{body=JSON.parse(r.stdout??'');}catch{}
 check(r.status===0&&body&&!body.error,'STRIPE_CLI_REQUEST_FAILED');
 return body;
}
export async function rehearse({call=cli,now=()=>Date.now(),pause=sleep,note=()=>{},run=randomBytes(12).toString('hex'),preflight=false,stopped=()=>false}={}){
 check(/^[a-f0-9]{24}$/.test(run),'INVALID_RUN');
 let phase='sandbox account',clock,finished=false;
 const customers=[],subs=[],cleanup=[],unconfirmed=new Set();
 const key=s=>'psk-cancel-refund-'+run+'-'+s;
 const post=(path,params,name)=>call('post',path,params,key(name));
 const get=(path,params)=>call('get',path,params);
 const drop=path=>call('delete',path);
 const tag=x=>x.metadata?.sidekick_refund_qa===run;
 const current=()=>check(!stopped(),'INTERRUPTED');
 const alone=(x,name)=>check(!x.has_more&&Array.isArray(x.data),name);
 try{
  check((await get('/v1/account'))?.id===ACCOUNT&&safeMode(await get('/v1/balance')),'WRONG_ACCOUNT_OR_NOT_SANDBOX');
  phase='price catalog';
  const prices=await get('/v1/prices',{active:true,limit:100});alone(prices,'UNEXPECTED_PRICE_CATALOG');
  const monthly=exactPrice(prices.data,799,'month'),annual=exactPrice(prices.data,7900,'year');
  note('PASS: correct PhysioSidekick sandbox and both existing test prices.');
  if(preflight)return {ok:true,preflight:true,run:null,cleanup:[]};
  current();phase='dedicated renewal clock';
  const frozen=Math.floor(now()/1000);
  unconfirmed.add('test clock creation');
  const simulation=await post('/v1/test_helpers/test_clocks',{frozen_time:frozen,name:'Sidekick cancel refund QA '+run},'clock');
  check(safeMode(simulation)&&prefix(simulation.id,'clock_')&&simulation.name==='Sidekick cancel refund QA '+run,'CLOCK_NOT_SCOPED');
  clock=simulation;unconfirmed.delete('test clock creation');
  const create=async (label,price,c={})=>{
   unconfirmed.add(label+' customer creation');
   const cust=await post('/v1/customers',{name:'Fictional Sidekick QA '+label,'metadata[sidekick_refund_qa]':run,...c},'customer-'+label);
   check(safeMode(cust)&&prefix(cust.id,'cus_')&&tag(cust)&&(!c.test_clock||cust.test_clock===c.test_clock),'CUSTOMER_NOT_SCOPED');
   customers.push(cust);unconfirmed.delete(label+' customer creation');
   const pm=await post('/v1/payment_methods/pm_card_visa/attach',{customer:cust.id},'payment-method-'+label);
   check(safeMode(pm)&&prefix(pm.id,'pm_')&&id(pm.customer)===cust.id&&pm.type==='card'&&pm.card?.last4==='4242','TEST_PAYMENT_METHOD_NOT_SCOPED');
   unconfirmed.add(label+' subscription creation');
   const sub=await post('/v1/subscriptions',{customer:cust.id,default_payment_method:pm.id,'items[0][price]':price,
     collection_method:'charge_automatically',payment_behavior:'error_if_incomplete','metadata[sidekick_refund_qa]':run},'subscription-'+label);
   check(safeMode(sub)&&prefix(sub.id,'sub_')&&tag(sub)&&id(sub.customer)===cust.id,'SUBSCRIPTION_NOT_SCOPED');
   subs.push(sub);unconfirmed.delete(label+' subscription creation');
   check(sub.status==='active'&&sub.items?.data?.length===1&&sub.items.data[0].price?.id===price,'SUBSCRIPTION_NOT_ACTIVE');
   return {label,cust,sub,price};
  };
  const advance=async (to,label)=>{
   current();
   const status=await post('/v1/test_helpers/test_clocks/'+clock.id+'/advance',{frozen_time:to},'advance-'+label);
   check(safeMode(status)&&status.id===clock.id,'WRONG_CLOCK');
   for(let i=0;i<60;i++){
    current();const c=await get('/v1/test_helpers/test_clocks/'+clock.id);
    check(safeMode(c)&&c.id===clock.id&&c.status!=='internal_failure','CLOCK_ADVANCE_FAILED');
    if(c.status==='ready'&&c.frozen_time===to)return;
    await pause(2000);
   }
   throw Error('CLOCK_ADVANCE_NOT_CONFIRMED');
  };
  const verifiedInvoice=async (fixture,invoiceId,amount,reason)=>{
   check(prefix(invoiceId,'in_'),'MISSING_INVOICE');
   const invoice=await get('/v1/invoices/'+invoiceId);
   check(paidAmount(invoice,amount)&&id(invoice.customer)===fixture.cust.id&&
     id(invoice.parent?.subscription_details?.subscription??invoice.subscription)===fixture.sub.id&&
     invoice.billing_reason===reason,'INVOICE_NOT_PAID_FOR_EXACT_FIXTURE');
   return invoice;
  };
  const refund=async (fixture,invoice,amount)=>{
   const p=await get('/v1/invoice_payments',{invoice:invoice.id,limit:20});alone(p,'UNEXPECTED_INVOICE_PAYMENTS');
   const payments=p.data.filter(x=>safeMode(x)&&id(x.invoice)===invoice.id&&x.status==='paid'&&
     x.amount_paid===amount&&x.currency==='gbp'&&x.payment?.type==='payment_intent'&&prefix(id(x.payment.payment_intent),'pi_'));
   check(payments.length===1,'EXACT_INVOICE_PAYMENT_NOT_FOUND');
   const pi=await get('/v1/payment_intents/'+id(payments[0].payment.payment_intent));
   check(safeMode(pi)&&id(pi.customer)===fixture.cust.id&&pi.status==='succeeded'&&pi.amount_received===amount&&
     pi.currency==='gbp'&&prefix(id(pi.latest_charge),'ch_'),'PAYMENT_INTENT_NOT_SCOPED');
   const chargeId=id(pi.latest_charge), charge=await get('/v1/charges/'+chargeId);
   check(safeMode(charge)&&id(charge.customer)===fixture.cust.id&&id(charge.payment_intent)===pi.id&&
     charge.amount===amount&&charge.currency==='gbp'&&charge.amount_refunded===0,'CHARGE_NOT_EXACT_UNREFUNDED_FIXTURE');
   const args={charge:chargeId,amount,'metadata[sidekick_refund_qa]':run},refKey='refund-'+fixture.label;
   const refundMatches=x=>x?.object==='refund'&&x.livemode!==true&&prefix(x.id,'re_')&&tag(x)&&id(x.charge)===chargeId&&
     id(x.payment_intent)===pi.id&&x.amount===amount&&x.currency==='gbp'&&x.status==='succeeded';
   const r=await post('/v1/refunds',args,refKey);
   // Refund objects do not carry livemode. Bind them to the verified test charge.
   check(refundMatches(r),'REFUND_NOT_CONFIRMED');
   const retry=await post('/v1/refunds',args,refKey);
   check(refundMatches(retry)&&retry.id===r.id,'REFUND_RETRY_CREATED_DIFFERENT_RESULT');
   const read=await get('/v1/charges/'+chargeId);
   const refunds=await get('/v1/refunds',{charge:chargeId,limit:5});alone(refunds,'UNEXPECTED_REFUND_LIST');
   check(safeMode(read)&&read.refunded===true&&read.amount_refunded===amount&&refunds.data.length===1&&
    refunds.data[0].id===r.id&&refundMatches(refunds.data[0]),'REFUND_READBACK_NOT_EXACT');
  };

  current();phase='monthly first-charge refund';
  const first=await create('initial',monthly);
  await refund(first,await verifiedInvoice(first,id(first.sub.latest_invoice),799,'subscription_create'),799);
  note('PASS: £7.99 first-charge refund and retry read back as one sandbox refund.');
  current();phase='annual renewal and stop-renewal';
  const yearly=await create('renewal',annual,{test_clock:clock.id});
  const initial=await verifiedInvoice(yearly,id(yearly.sub.latest_invoice),7900,'subscription_create');
  const firstEnd=yearly.sub.items.data[0].current_period_end;
  check(Number.isSafeInteger(firstEnd)&&firstEnd>frozen,'FIRST_PERIOD_END_MISSING');
  await advance(firstEnd+7200,'renewal');
  const renewed=await get('/v1/subscriptions/'+yearly.sub.id);
  const renewalId=id(renewed.latest_invoice),renewalEnd=renewed.items?.data?.[0]?.current_period_end;
  check(safeMode(renewed)&&tag(renewed)&&id(renewed.customer)===yearly.cust.id&&renewed.status==='active'&&
    renewalId!==initial.id&&Number.isSafeInteger(renewalEnd)&&renewalEnd>firstEnd,'PAID_RENEWAL_NOT_FOUND');
  const renewal=await verifiedInvoice(yearly,renewalId,7900,'subscription_cycle');
  const stopping=await post('/v1/subscriptions/'+yearly.sub.id,{cancel_at_period_end:true},'stop-renewal');
  check(safeMode(stopping)&&tag(stopping)&&id(stopping.customer)===yearly.cust.id&&
    stopping.status==='active'&&stopping.cancel_at_period_end===true&&stopping.cancel_at===renewalEnd,'STOP_RENEWAL_NOT_CONFIRMED');
  note('PASS: Stripe scheduled cancellation while the subscription was still active.');
  current();phase='unintended annual renewal refund';
  await refund(yearly,renewal,7900);
  note('PASS: £79 renewal refund and retry read back as one sandbox refund.');
  current();phase='end-of-period cancellation readback';
  await advance(renewalEnd+7200,'expiry');
  const ended=await get('/v1/subscriptions/'+yearly.sub.id);
  check(safeMode(ended)&&tag(ended)&&id(ended.customer)===yearly.cust.id&&ended.status==='canceled'&&
    id(ended.latest_invoice)===renewal.id,'CANCELLATION_OR_NO_EXTRA_RENEWAL_NOT_CONFIRMED');
  note('PASS: subscription ended with no further renewal invoice.');
  finished=true;
 }catch(e){return await outcome(e);}
 return await outcome(null);

 async function outcome(error){
  const safe=async(label,f)=>{try{await f();}catch{cleanup.push(label);}};
  for(const sub of subs)await safe('subscription',async()=>{
   const owned=customers.some(c=>c.id===id(sub.customer));
   const s=await get('/v1/subscriptions/'+sub.id);
   check(owned&&safeMode(s)&&tag(s)&&id(s.customer)===id(sub.customer),'CLEANUP_SCOPE_CHANGED');
   if(s.status!=='canceled'){
    const removed=await drop('/v1/subscriptions/'+s.id);
    check(safeMode(removed)&&removed.id===s.id&&removed.status==='canceled','SUBSCRIPTION_CLEANUP_UNCONFIRMED');
   }
  });
  for(const c of customers)await safe('customer',async()=>{
   const prior=await get('/v1/customers/'+c.id);check(safeMode(prior)&&tag(prior),'CLEANUP_SCOPE_CHANGED');
   const gone=await drop('/v1/customers/'+prior.id);check(gone.id===prior.id&&gone.deleted===true,'CUSTOMER_CLEANUP_UNCONFIRMED');
  });
  if(clock)await safe('renewal clock',async()=>{
   const c=await get('/v1/test_helpers/test_clocks/'+clock.id);
   check(safeMode(c)&&c.id===clock.id&&c.name==='Sidekick cancel refund QA '+run,'CLEANUP_SCOPE_CHANGED');
   const list=await get('/v1/customers',{test_clock:clock.id,limit:10});alone(list,'CLOCK_CLEANUP_CUSTOMERS_UNKNOWN');
   check(list.data.length===0,'CLOCK_CLEANUP_NOT_EMPTY');
   const gone=await drop('/v1/test_helpers/test_clocks/'+clock.id);check(gone.id===clock.id&&gone.deleted===true,'CLOCK_CLEANUP_UNCONFIRMED');
  });
  cleanup.push(...unconfirmed);
  const reason=error?.message??'';
  return {ok:finished&&cleanup.length===0,phase,reason:!error&&finished?(cleanup.length?'CLEANUP_NOT_CONFIRMED':null):/^[A-Z_]+$/.test(reason)?reason:'PROVIDER_OR_RUNTIME_FAILURE',cleanup,run:cleanup.length?run:null};
 }
}
async function main(){
 const mode=process.argv[2]??'--preflight';
 check(process.argv.length<=3&&['--preflight','--run'].includes(mode),'USE_PREFLIGHT_OR_RUN');
 let stopped=false;const stop=()=>{stopped=true;};
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{
  const r=await rehearse({note:line=>console.log(line),preflight:mode==='--preflight',stopped:()=>stopped});
  if(r.ok)console.log(r.preflight?'STRIPE REFUND PREFLIGHT PASSED. No changes.':'STRIPE CANCELLATION AND REFUND SANDBOX PASSED. No real payments.');
  else{
   process.exitCode=1;console.log('STOP: '+r.phase+' ('+r.reason+').');
   if(r.cleanup.length)console.log('CLEANUP NEEDS REVIEW: sandbox run '+r.run+' ('+[...new Set(r.cleanup)].join(', ')+').');
  }
 }finally{process.off('SIGINT',stop);process.off('SIGTERM',stop);}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href){
 main().catch(e=>{process.exitCode=1;console.error('STOP: '+(/^[A-Z_]+$/.test(e?.message)?e.message:'UNABLE_TO_START_ONLY_SANDBOX'));});
}
