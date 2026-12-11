// Provider execution core, not a credential loader or an execution approval.
// Default import performs no network work. A separately approved operator must
// supply a test-only SDK client and verified signed loopback handler/collector.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {blankStripeLifecycle,checkStripeLifecycle} from './check-stripe-lifecycle-qa-receipt.mjs';
import {assertClockTransport} from './stripe-cli-sandbox-transport.mjs';
export const sandboxAccount='acct_1UgcxcJJqY1gvwew';
const id=x=>typeof x==='string'?x:x?.id;
const missing=e=>e?.statusCode===404&&e?.code==='resource_missing';
const priceOK=(p,amount,interval)=>p?.livemode===false&&p.active===true&&p.currency==='gbp'&&p.unit_amount===amount&&p.tax_behavior==='inclusive'&&p.recurring?.interval===interval&&p.recurring.interval_count===1;
export async function runStripeClockLifecycle({stripe,handler,approval,key,monthly,annual,interval='monthly',verifyRecovery=false,run,frozenTime=Math.floor(Date.now()/1000),wait=sleep,signal,onResource=async()=>{},onCheckpoint=async()=>{}}){
 assert.equal(approval?.executeSandboxLifecycle,true,'Separate sandbox execution approval required');
 assert.equal(approval.profile,'physiosidekick-qa');assert.equal(approval.account,sandboxAccount);
 const access=assertClockTransport(stripe,key);
 assert.match(run??'',/^[a-f0-9]{24}$/);assert.ok(['monthly','annual'].includes(interval));
 assert.ok(Number.isSafeInteger(frozenTime)&&frozenTime>0);
 assert.match(monthly??'',/^price_[A-Za-z0-9_]+$/);assert.match(annual??'',/^price_[A-Za-z0-9_]+$/);assert.notEqual(monthly,annual);
 for(const name of ['ready','bindFixture','signedEvent','membershipAt','replay','stop'])assert.equal(typeof handler?.[name],'function','Verified handler required');
 const proof={kind:'stripe-clock-execution-core',receipt:blankStripeLifecycle(),checks:[],providerAuthenticationVerifiedByTool:access==='sandbox-only-cli-oauth',access};
 const receipt=proof.receipt;receipt.account=sandboxAccount;
 let clock,customer,subscription,phase='preflight',clockAttempted=false,finished=false;
 const methods=[];const name='PhysioSidekick fictional lifecycle '+run;
 const mutate=fn=>{assert.ok(!signal?.aborted,'Execution cancelled');return fn();};
 const amount=interval==='monthly'?799:7900;
 const paidInvoice=x=>{assert.equal(x.currency,'gbp');assert.equal(x.amount_due,amount);assert.equal(x.amount_paid,amount);assert.equal(x.collection_method,'charge_automatically');};
 const options=step=>({idempotencyKey:'psk-clock-'+run+'-'+step,maxNetworkRetries:0});
 const poll=async(read,accept)=>{for(let i=0;i<30;i++){const x=await read();if(accept(x))return x;await wait(500);}throw Error('Observation did not settle');};
 const ready=target=>poll(()=>stripe.testHelpers.testClocks.retrieve(clock.id),x=>{
  assert.equal(x.id,clock.id);assert.equal(x.livemode,false);assert.equal(x.name,name);
  if(x.status==='internal_failure')throw Error('Clock failed');return x.status==='ready'&&x.frozen_time===target;
 });
 const advance=async target=>{assert.ok(target>frozenTime);await mutate(()=>stripe.testHelpers.testClocks.advance(clock.id,{frozen_time:target},options('advance-'+target)));await ready(target);frozenTime=target;};
 const readSubscription=async()=>{
  const s=await stripe.subscriptions.retrieve(subscription.id,{expand:['latest_invoice']});
  assert.equal(s.id,subscription.id);assert.equal(s.livemode,false);assert.equal(id(s.customer),customer.id);
  assert.equal(s.metadata?.sidekick_qa_run,run);assert.equal(s.items?.has_more,false);assert.equal(s.items.data.length,1);
  assert.equal(id(s.items.data[0].price),interval==='monthly'?monthly:annual);return s;
 };
 const invoice=async(expectedStatus,excluded=[])=>poll(async()=>{
  // Unfiltered invoice lists omit test-clock resources. Scope every read.
  const list=await stripe.invoices.list({customer:customer.id,subscription:subscription.id,limit:10});
  assert.equal(list.has_more,false);return list.data.filter(x=>!excluded.includes(x.id));
 },rows=>rows.some(x=>x.status===expectedStatus&&x.livemode===false&&id(x.customer)===customer.id))
 .then(rows=>{
  const matches=rows.filter(x=>x.status===expectedStatus&&x.livemode===false&&id(x.customer)===customer.id);
  assert.equal(matches.length,1);const x=matches[0];assert.equal(id(x.parent?.subscription_details?.subscription??x.subscription),subscription.id);return x;
 });
 const membership=async(at,kind,paidThrough)=>{
  const x=await handler.membershipAt(at);assert.equal(x.kind,kind);
  assert.ok(Number.isSafeInteger(x.paidThrough)&&x.paidThrough>=0);
  if(paidThrough!==undefined)assert.equal(x.paidThrough,paidThrough);return x;
 };
 const event=async(type,inv)=>{
  const x=await handler.signedEvent({type,customer:customer.id,subscription:subscription.id,invoice:inv?.id??null,clock:clock.id});
  assert.equal(x.signatureVerified,true);assert.equal(x.providerDelivery,true);assert.equal(x.storageReconciled,true);
  assert.equal(x.event?.livemode,false);assert.equal(x.event.type,type);assert.equal(id(x.event.data.object.customer),customer.id);
  assert.equal(x.event.data.object.id,inv?.id??subscription.id);return x;
 };
 const row=(type,eventRef,invoiceRef,x,invoiceState)=>({livemode:false,type,eventRef,invoiceRef,subscriptionRef:'QA-SUBSCR01',customerRef:'QA-CUSTOM01',clockRef:'QA-CLOCK001',providerReadback:true,signedEventAccepted:true,observedAt:frozenTime*1000,invoiceState,appStatus:x.kind,paidThrough:x.paidThrough});
 try{
  const h=await handler.ready();const url=new URL(h.origin);
  assert.equal(url.protocol,'http:');assert.equal(url.hostname,'127.0.0.1');assert.equal(h.profile,'physiosidekick-qa');
  assert.equal(h.account,sandboxAccount);assert.equal(h.eventSource,'stripe-cli-forwarded');assert.equal(h.disposableStorage,true);assert.equal(h.signatureVerification,true);assert.equal(h.providerEmailDisabled,true);assert.equal(h.emailHandlersDisabled,true);
  const account=await stripe.accounts.retrieve(),balance=await stripe.balance.retrieve();
  assert.equal(account.id,sandboxAccount);assert.equal(balance.livemode,false);
  const month=await stripe.prices.retrieve(monthly),year=await stripe.prices.retrieve(annual);
  assert.equal(month.id,monthly);assert.equal(year.id,annual);assert.ok(priceOK(month,799,'month'));assert.ok(priceOK(year,7900,'year'));
  phase='create clock';assert.ok(!signal?.aborted);await onResource({kind:'clock-attempt',run,name});clockAttempted=true;
  clock=await mutate(()=>stripe.testHelpers.testClocks.create({name,frozen_time:frozenTime},options('clock')));
  assert.match(clock.id,/^clock_[A-Za-z0-9_]+$/);await onResource({kind:'clock',id:clock.id,run,name});await ready(frozenTime);
  phase='create fictional customer';
  customer=await mutate(()=>stripe.customers.create({name,test_clock:clock.id,metadata:{sidekick_qa_run:run}},options('customer')));
  assert.equal(customer.livemode,false);assert.equal(id(customer.test_clock),clock.id);assert.ok(!customer.email);await onResource({kind:'customer',id:customer.id,clock:clock.id});
  await handler.bindFixture({customer:customer.id,clock:clock.id,monthly,annual,run});
  const method=async(token,step)=>{
   const p=await mutate(()=>stripe.paymentMethods.create({type:'card',card:{token}},options(step)));assert.match(p.id,/^pm_[A-Za-z0-9_]+$/);methods.push(p.id);await onResource({kind:'payment-method',id:p.id,customer:customer.id});
   const attached=await mutate(()=>stripe.paymentMethods.attach(p.id,{customer:customer.id},options(step+'-attach')));
   assert.equal(attached.livemode,false);assert.equal(id(attached.customer),customer.id);return p.id;
  };
  const success=await method('tok_visa','success-method');
  phase='first paid term';
  subscription=await mutate(()=>stripe.subscriptions.create({customer:customer.id,items:[{price:interval==='monthly'?monthly:annual}],default_payment_method:success,payment_behavior:'error_if_incomplete',metadata:{sidekick_qa_run:run}},options('subscription')));
  await onResource({kind:'subscription',id:subscription.id,customer:customer.id,clock:clock.id});
  let s=await readSubscription();assert.equal(id(s.default_payment_method),success);assert.equal(s.status,'active');
  let inv=await invoice('paid');paidInvoice(inv);await event('invoice.paid',inv);
  let term=s.items.data[0].current_period_end??s.current_period_end;assert.ok(Number.isSafeInteger(term)&&term>frozenTime);
  let state=await membership(frozenTime*1000,'paid',term*1000);
  receipt.preflight=Object.fromEntries(Object.keys(receipt.preflight).map(k=>[k,true]));
  receipt.observations.firstPaid=row('invoice.paid','QA-EVENT001','QA-INVOICE01',state,'paid');
  await onCheckpoint(structuredClone(proof));
  const firstInvoice=inv.id;
  phase='renewal';await advance(term+3600);s=await readSubscription();assert.equal(s.status,'active');
  inv=await invoice('paid',[firstInvoice]);paidInvoice(inv);const renewal=await event('invoice.paid',inv);
  const nextTerm=s.items.data[0].current_period_end??s.current_period_end;assert.ok(Number.isSafeInteger(nextTerm)&&nextTerm>term);term=nextTerm;
  state=await membership(frozenTime*1000,'paid',term*1000);
  receipt.observations.renewedPaid=row('invoice.paid','QA-EVENT002','QA-INVOICE02',state,'paid');
  await onCheckpoint(structuredClone(proof));
  phase='controlled signed replay';
  const replay=await handler.replay(renewal.event.id);assert.equal(replay.eventId,renewal.event.id);assert.equal(replay.originalSignedPayload,true);assert.equal(replay.signatureVerified,true);
  state=await membership(frozenTime*1000,'paid',term*1000);receipt.observations.replayedRenewal=row('invoice.paid','QA-EVENT002','QA-INVOICE02',state,'paid');
  await onCheckpoint(structuredClone(proof));
  // Verify expiry against persisted paid_until BEFORE a failure event can zero it.
  phase='expiry boundary';await membership(term*1000-1,'paid',term*1000);await membership(term*1000,'free',term*1000);
  proof.checks.push('persisted paid term is paid immediately before expiry and Free at expiry');
  await onCheckpoint(structuredClone(proof));
  const renewalInvoice=inv.id;phase='renewal decline';
  const failure=await method('tok_chargeCustomerFail','failure-method');
  await mutate(()=>stripe.subscriptions.update(subscription.id,{default_payment_method:failure,proration_behavior:'none'},options('failure-default')));
  assert.equal(id((await readSubscription()).default_payment_method),failure);
  await advance(term+3600);inv=await invoice('open',[firstInvoice,renewalInvoice]);assert.ok(inv.attempt_count>0);assert.equal(inv.currency,'gbp');assert.equal(inv.amount_due,amount);assert.equal(inv.amount_paid,0);
  await event('invoice.payment_failed',inv);state=await membership(frozenTime*1000,'free');assert.ok(state.paidThrough<=term*1000);
  receipt.observations.failedPayment=row('invoice.payment_failed','QA-EVENT003','QA-INVOICE03',state,'payment-failed');
  await onCheckpoint(structuredClone(proof));
  if(verifyRecovery){
   phase='failed invoice payment recovery';
   await mutate(()=>stripe.subscriptions.update(subscription.id,{default_payment_method:success,proration_behavior:'none'},options('recovery-default')));
   assert.equal(id((await readSubscription()).default_payment_method),success);
   const recovered=await mutate(()=>stripe.invoices.pay(inv.id,{payment_method:success},options('recovery-pay')));
   assert.equal(recovered.id,inv.id);assert.equal(recovered.livemode,false);assert.equal(id(recovered.customer),customer.id);
   assert.equal(recovered.status,'paid');paidInvoice(recovered);
   s=await poll(readSubscription,x=>x.status==='active');
   const recoveredTerm=s.items.data[0].current_period_end??s.current_period_end;assert.ok(recoveredTerm>frozenTime);
   await event('invoice.paid',recovered);state=await membership(frozenTime*1000,'paid',recoveredTerm*1000);
   proof.paymentRecovery=row('invoice.paid','QA-EVENT005','QA-INVOICE03',state,'paid');
   await onCheckpoint(structuredClone(proof));
  }
  phase='controlled terminal cancellation';
  await mutate(()=>stripe.subscriptions.cancel(subscription.id,{invoice_now:false,prorate:false},options('cancel')));
  assert.equal((await readSubscription()).status,'canceled');await event('customer.subscription.deleted');state=await membership(frozenTime*1000,'free');
  receipt.observations.ended=row('customer.subscription.deleted','QA-EVENT004',null,state,'not-applicable');finished=true;
  await onCheckpoint(structuredClone(proof));
 }catch(e){proof.failure={phase,reason:'unverified observation; no mutation replay',type:e.name,...(e.code?{providerCode:e.code}:{}),...(e.statusCode?{providerStatus:e.statusCode}:{})};}
 finally{
  let stopped=false,removed=false;
  try{await handler.stop();stopped=true;}catch{}
  if(clock?.id){try{
   const current=await stripe.testHelpers.testClocks.retrieve(clock.id);assert.equal(current.livemode,false);assert.equal(current.name,name);
   const result=await stripe.testHelpers.testClocks.del(clock.id);assert.equal(result.id,clock.id);assert.equal(result.deleted,true);
   try{await stripe.testHelpers.testClocks.retrieve(clock.id);throw Error('Clock remains');}catch(e){if(!missing(e))throw e;}
   if(customer){const c=await stripe.customers.retrieve(customer.id);assert.equal(c.deleted,true);}
   for(const [index,pm]of methods.entries()){try{
    const p=await stripe.paymentMethods.retrieve(pm);
    if(p.customer){
     assert.equal(p.livemode,false);assert.equal(id(p.customer),customer.id);
     const detached=await stripe.paymentMethods.detach(pm,{},options('detach-'+index));
     assert.equal(detached.id,pm);assert.ok(!detached.customer);
     assert.ok(!(await stripe.paymentMethods.retrieve(pm)).customer);
    }
   }catch(e){if(!missing(e))throw e;}}
   removed=true;
  }catch{}}
  else removed=!clockAttempted;
  receipt.cleanup={handlerStopped:stopped,fixtureResourcesRemoved:removed,liveUntouched:true};
 }
 if(finished){try{proof.evidenceContract=checkStripeLifecycle(receipt);}catch{proof.failure={phase:'receipt',reason:'evidence contract incomplete'};}}
 proof.completed=finished&&!proof.failure&&receipt.cleanup.handlerStopped&&receipt.cleanup.fixtureResourcesRemoved;
 return proof;
}
