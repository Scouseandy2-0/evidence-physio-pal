// All provider objects and signature/collector receipts in this file are doubles.
// These tests cannot establish genuine Stripe lifecycle or webhook delivery.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runStripeClockLifecycle,sandboxAccount} from '../scripts/stripe-clock-lifecycle.mjs';
function fixture(mode='normal',interval='monthly'){
 const calls=[],invoices=[],paymentMethods=new Map();let clock,customer,subscription,sequence=0,advancing=0,paid=0,eventNumber=0;
 const period=interval==='monthly'?30*86400:365*86400;
 const missing=()=>Object.assign(Error('missing'),{statusCode:404,code:'resource_missing'});
 const invoice=()=>{const inv={id:'in_'+ ++sequence,livemode:false,customer:customer.id,parent:{subscription_details:{subscription:subscription.id}},status:subscription.status==='active'?'paid':'open',attempt_count:1,currency:'gbp',collection_method:'charge_automatically',amount_due:interval==='monthly'?799:7900,amount_paid:subscription.status==='active'?(interval==='monthly'?799:7900):0};invoices.push(inv);subscription.latest_invoice=inv;};
 const stripe={
  accounts:{retrieve:async()=>({id:mode==='wrong-account'?'acct_other':sandboxAccount})},balance:{retrieve:async()=>({livemode:mode==='live'})},
  prices:{retrieve:async price=>({id:price,livemode:false,active:true,currency:'gbp',tax_behavior:'inclusive',unit_amount:price==='price_month'?799:7900,recurring:{interval:price==='price_month'?'month':'year',interval_count:mode==='wrong-price'?2:1}})},
  testHelpers:{testClocks:{
   create:async(data,options)=>{calls.push(['create-clock',data,options]);clock={...data,id:'clock_fixture',livemode:false,status:'ready'};if(mode==='lost-create')throw Error('lost response');return {...clock};},
   retrieve:async()=>{calls.push(['read-clock']);if(!clock)throw missing();return {...clock,status:mode==='never-ready'||advancing-->0?'advancing':'ready'};},
   advance:async(_,{frozen_time})=>{calls.push(['advance',frozen_time]);clock.frozen_time=frozen_time;advancing=1;subscription.items.data[0].current_period_end+=period;subscription.status=subscription.default_payment_method==='pm_failure'?'past_due':'active';invoice();return {...clock,status:'advancing'};},
   del:async()=>{calls.push(['delete-clock']);if(mode!=='cleanup-remains'){clock=null;customer={id:'cus_fixture',deleted:true};if(mode!=='retained-payment-customer')for(const p of paymentMethods.values())p.customer=null;}return {id:'clock_fixture',deleted:true};}
  }},
  customers:{create:async data=>(customer={...data,id:'cus_fixture',livemode:false}),retrieve:async()=>customer},
  paymentMethods:{create:async data=>{const p={id:data.card.token==='tok_visa'?'pm_success':'pm_failure',livemode:false,customer:null};paymentMethods.set(p.id,p);return {...p};},attach:async(id,data)=>{paymentMethods.get(id).customer=data.customer;return {...paymentMethods.get(id)};},retrieve:async id=>({...paymentMethods.get(id)}),detach:async id=>{calls.push(['detach-method',id]);paymentMethods.get(id).customer=null;return {...paymentMethods.get(id)};}},
  subscriptions:{
   create:async data=>{subscription={...data,id:'sub_fixture',livemode:false,status:'active',items:{has_more:false,data:[{price:data.items[0].price,current_period_end:clock.frozen_time+period}]}};invoice();return {...subscription};},
   retrieve:async()=>structuredClone(subscription),
   update:async(_,data)=>{calls.push(['default-payment-update']);if(mode!=='ignored-default')Object.assign(subscription,data);return {...subscription};},
   cancel:async()=>{calls.push(['cancel']);subscription.status='canceled';return {...subscription};}
  },
  invoices:{list:async filter=>{assert.equal(filter.customer,customer.id);assert.equal(filter.subscription,subscription.id);return {has_more:false,data:invoices.map(x=>({...x}))};},pay:async(id,data)=>{
   calls.push(['pay-failed-invoice',id,data]);assert.equal(data.payment_method,'pm_success');assert.equal(subscription.default_payment_method,'pm_success');
   const inv=invoices.find(x=>x.id===id);assert.equal(inv.status,'open');
   if(mode!=='recovery-unpaid'){inv.status='paid';inv.amount_paid=inv.amount_due;subscription.status='active';subscription.latest_invoice=inv;}
   return {...inv};
  }}
 };
 const handler={
  ready:async()=>({origin:mode==='public-handler'?'https://public.example':'http://127.0.0.1:12345',profile:'physiosidekick-qa',account:sandboxAccount,disposableStorage:true,signatureVerification:true,eventSource:'stripe-cli-forwarded',providerEmailDisabled:mode!=='email-enabled',emailHandlersDisabled:true}),
  bindFixture:async data=>assert.equal(data.customer,'cus_fixture'),
  signedEvent:async query=>{
   paid=subscription.status==='active'?subscription.items.data[0].current_period_end*1000:0;
   return {signatureVerified:mode!=='unsigned',providerDelivery:true,storageReconciled:true,event:{id:'evt_'+ ++eventNumber,livemode:false,type:query.type,data:{object:{id:query.invoice??query.subscription,customer:query.customer}}}};
  },
  membershipAt:async at=>{calls.push(['membership',at,paid]);return {kind:paid>at||mode==='expiry-bug'?'paid':'free',paidThrough:paid};},
  replay:async eventId=>({eventId:mode==='wrong-replay'?'evt_wrong':eventId,originalSignedPayload:true,signatureVerified:true}),
  stop:async()=>calls.push(['stop-handler'])
 };
 const args={stripe,handler,approval:{executeSandboxLifecycle:true,profile:'physiosidekick-qa',account:sandboxAccount},key:'rk_test_fictional',monthly:'price_month',annual:'price_year',interval,run:'a'.repeat(24),frozenTime:1800000000,wait:async()=>{}};
 return {args,calls};
}
for(const interval of ['monthly','annual'])test('clock core orchestrates '+interval+' renewal, replay, expiry, decline and cancellation with scoped cleanup using doubles',async()=>{
 const {args,calls}=fixture('normal',interval),proof=await runStripeClockLifecycle(args);
 assert.equal(proof.completed,true);assert.equal(proof.providerAuthenticationVerifiedByTool,false);
 assert.equal(proof.evidenceContract.receiptContractSatisfied,true);
 assert.equal(calls.filter(x=>x[0]==='advance').length,2);assert.equal(calls.filter(x=>x[0]==='create-clock').length,1);
 assert.equal(calls.filter(x=>x[0]==='delete-clock').length,1);
 const times=calls.filter(x=>x[0]==='membership'),term=proof.receipt.observations.renewedPaid.paidThrough;
 assert.ok(times.some(x=>x[1]===term-1&&x[2]===term));assert.ok(times.some(x=>x[1]===term&&x[2]===term));
 assert.ok(JSON.stringify(proof).includes('QA-CLOCK001'));assert.ok(!JSON.stringify(proof).includes('clock_fixture'));assert.ok(!JSON.stringify(proof).includes('rk_test_'));
});
test('no approval, live credentials and incorrect profile reject before any provider call',async()=>{
 for(const patch of [{approval:{executeSandboxLifecycle:false}},{key:'sk_live_private'},{approval:{executeSandboxLifecycle:true,profile:'default',account:sandboxAccount}}]){
  const {args,calls}=fixture();await assert.rejects(runStripeClockLifecycle({...args,...patch}));assert.equal(calls.length,0);
 }
});
for(const mode of ['wrong-account','live','wrong-price','public-handler','email-enabled'])test(mode+' stops before resource creation',async()=>{
 const {args,calls}=fixture(mode),proof=await runStripeClockLifecycle(args);assert.equal(proof.completed,false);assert.equal(proof.failure.phase,'preflight');assert.equal(calls.some(x=>x[0]==='create-clock'),false);
});
for(const mode of ['ignored-default','expiry-bug','unsigned','wrong-replay','never-ready'])test(mode+' cannot produce accepted lifecycle evidence and still removes only its clock',async()=>{
 const {args,calls}=fixture(mode),proof=await runStripeClockLifecycle(args);assert.equal(proof.completed,false);assert.equal(proof.receipt.cleanup.fixtureResourcesRemoved,true);
 assert.equal(calls.filter(x=>x[0]==='create-clock').length,1);assert.equal(calls.filter(x=>x[0]==='delete-clock').length,1);
 if(mode==='ignored-default')assert.equal(calls.filter(x=>x[0]==='advance').length,1);
});
test('unconfirmed cleanup and uncertain create are incomplete and never trigger another mutation attempt',async()=>{
 for(const mode of ['cleanup-remains','lost-create']){
  const {args,calls}=fixture(mode),proof=await runStripeClockLifecycle(args);assert.equal(proof.completed,false);assert.equal(proof.receipt.cleanup.fixtureResourcesRemoved,false);
  assert.equal(calls.filter(x=>x[0]==='create-clock').length,1);if(mode==='lost-create')assert.equal(calls.some(x=>x[0]==='delete-clock'),false);
 }
});
test('interruption stops new mutations and creation uncertainty retains its exact private attempt marker',async()=>{
 const cancelled=fixture(),control=new AbortController();control.abort();
 const result=await runStripeClockLifecycle({...cancelled.args,signal:control.signal});assert.equal(result.completed,false);assert.equal(cancelled.calls.some(x=>x[0]==='create-clock'),false);
 const lost=fixture('lost-create'),ledger=[];
 const proof=await runStripeClockLifecycle({...lost.args,onResource:async row=>ledger.push(row)});
 assert.equal(proof.completed,false);assert.deepEqual(ledger.map(x=>x.kind),['clock-attempt']);assert.ok(ledger[0].name.includes(lost.args.run));
});
test('verified signed lifecycle observations are checkpointed before subsequent mutations',async()=>{
 const {args}=fixture(),snapshots=[];
 const proof=await runStripeClockLifecycle({...args,onCheckpoint:async value=>snapshots.push(value)});
 assert.equal(proof.completed,true);assert.equal(snapshots.length,6);
 assert.equal(snapshots[0].receipt.observations.firstPaid.signedEventAccepted,true);
 assert.equal(snapshots[0].receipt.observations.renewedPaid.signedEventAccepted,null);
 assert.ok(snapshots[1].receipt.observations.renewedPaid);
 assert.ok(snapshots[4].receipt.observations.failedPayment);
 assert.ok(snapshots[5].receipt.observations.ended);
 assert.equal(snapshots[0].receipt.cleanup.fixtureResourcesRemoved,null);
});
test('payment methods retaining a deleted fictional customer are explicitly detached and read back',async()=>{
 const {args,calls}=fixture('retained-payment-customer'),proof=await runStripeClockLifecycle(args);
 assert.equal(proof.completed,true);assert.equal(proof.receipt.cleanup.fixtureResourcesRemoved,true);
 assert.equal(calls.filter(x=>x[0]==='detach-method').length,2);
});
test('annual failed-payment recovery requires paid provider readback, signed delivery and restored paid entitlement before cancellation',async()=>{
 const {args,calls}=fixture('normal','annual'),saved=[];
 const proof=await runStripeClockLifecycle({...args,verifyRecovery:true,onCheckpoint:async x=>saved.push(x)});
 assert.equal(proof.completed,true);assert.equal(proof.paymentRecovery.signedEventAccepted,true);assert.equal(proof.paymentRecovery.appStatus,'paid');
 assert.equal(calls.filter(x=>x[0]==='pay-failed-invoice').length,1);
 assert.ok(saved.some(x=>x.paymentRecovery?.signedEventAccepted));assert.equal(proof.receipt.observations.ended.appStatus,'free');
});
test('an unpaid recovery response stops without another payment attempt and removes its fixture',async()=>{
 const {args,calls}=fixture('recovery-unpaid','annual');
 const proof=await runStripeClockLifecycle({...args,verifyRecovery:true});
 assert.equal(proof.completed,false);assert.equal(proof.failure.phase,'failed invoice payment recovery');
 assert.equal(calls.filter(x=>x[0]==='pay-failed-invoice').length,1);assert.equal(calls.filter(x=>x[0]==='cancel').length,0);
 assert.equal(proof.receipt.cleanup.fixtureResourcesRemoved,true);
});
