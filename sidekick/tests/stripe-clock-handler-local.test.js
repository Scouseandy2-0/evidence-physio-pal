import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import {createStripeClockHandler} from '../qa/stripe-clock-handler-local.mjs';
import {sandboxAccount,runStripeClockLifecycle} from '../scripts/stripe-clock-lifecycle.mjs';
import {createSandboxCliTransport} from '../scripts/stripe-cli-sandbox-transport.mjs';
const run='a'.repeat(24),secret='whsec_fictional_local_signature',key='rk_test_fictional';
const approval={executeSandboxLifecycle:true,account:sandboxAccount,profile:'physiosidekick-qa'};
async function setup(t,{cliOAuth=false}={}){
 const sdk=new Stripe(key),end=Math.floor(Date.now()/1000)+86400;
 let reads=0,status='active',paid=true;
 const sub=()=>({id:'sub_fixture',customer:'cus_fixture',livemode:false,status,metadata:{sidekick_qa_run:run},items:{has_more:false,data:[{price:'price_month',current_period_end:end}]},latest_invoice:{id:'in_fixture',status:paid?'paid':'open'}});
 const stripe=cliOAuth?await createSandboxCliTransport({execute:async args=>{
  if(args[0]==='whoami')return {authorized:true,account_id:sandboxAccount,mode:'test',authorized_accounts:[{id:sandboxAccount,modes:['test']}]};
  if(args[1]==='/v1/account'){reads++;return {id:sandboxAccount};}
  if(args[1]==='/v1/balance')return {livemode:false};
  if(args[1]==='/v1/subscriptions'){reads++;return {has_more:false,data:[sub()]};}
  if(args[1]==='/v1/subscriptions/sub_fixture')return sub();
  throw Error('Unexpected CLI fixture operation');
 }}):{webhooks:sdk.webhooks,accounts:{retrieve:async()=>{reads++;return {id:sandboxAccount};}},subscriptions:{retrieve:async()=>sub(),list:async()=>{reads++;return {has_more:false,data:[sub()]};}}};
 const h=await createStripeClockHandler({stripe,key:cliOAuth?undefined:key,run,approval,webhookSecret:secret});t.after(()=>h.stop());
 await h.bindFixture({customer:'cus_fixture',clock:'clock_fixture',monthly:'price_month',annual:'price_year',run});
 const send=async(type,id='evt_fixture',patch={},signature=true)=>{
  const raw=JSON.stringify({id,type,livemode:false,created:Math.floor(Date.now()/1000),data:{object:type==='customer.subscription.deleted'?sub():{id:'in_fixture',customer:'cus_fixture',parent:{subscription_details:{subscription:'sub_fixture'}}}},...patch});
  const header=sdk.webhooks.generateTestHeaderString({payload:raw,secret});
  return fetch(h.origin+'/api/billing/webhook',{method:'POST',headers:signature?{'stripe-signature':header}:{},body:raw});
 };
 return {h,end,send,reads:()=>reads,fail(){status='past_due';paid=false;},cancel(){status='canceled';paid=false;}};
}
test('loopback uses actual SDK signature and billing handler; expiry, failure and old signed replay preserve correct entitlement',async t=>{
 const {h,end,send,fail,cancel}=await setup(t);
 assert.equal((await send('invoice.paid')).status,200);
 const received=await h.signedEvent({type:'invoice.paid',customer:'cus_fixture',subscription:'sub_fixture',invoice:'in_fixture',clock:'clock_fixture'});
 assert.equal(received.signatureVerified,true);assert.equal(received.providerDelivery,false,'Synthetic signatures must never claim provider delivery');
 assert.deepEqual(await h.membershipAt(end*1000-1),{kind:'paid',paidThrough:end*1000});
 assert.deepEqual(await h.membershipAt(end*1000),{kind:'free',paidThrough:end*1000});
 fail();assert.equal((await send('invoice.payment_failed','evt_failed')).status,200);
 assert.deepEqual(await h.membershipAt(end*1000),{kind:'free',paidThrough:0});
 assert.equal((await h.replay('evt_fixture')).originalSignedPayload,true);
 assert.deepEqual(await h.membershipAt(end*1000),{kind:'free',paidThrough:0});
 cancel();assert.equal((await send('customer.subscription.deleted','evt_deleted')).status,200);
 assert.equal((await h.membershipAt(end*1000)).kind,'free');
 await h.stop();await assert.rejects(fetch(h.origin+'/api/billing/webhook',{method:'POST'}));
});
test('unsigned and live deliveries fail before provider reads, and an unrelated signed customer is ignored',async t=>{
 const {h,send,reads}=await setup(t);
 assert.equal((await send('invoice.paid','evt_unsigned',{},false)).status,400);assert.equal(reads(),0);
 assert.equal((await send('invoice.paid','evt_live',{livemode:true})).status,400);assert.equal(reads(),0);
 assert.equal((await send('invoice.paid','evt_other',{data:{object:{id:'in_other',customer:'cus_other'}}})).status,202);assert.equal(reads(),0);
 assert.equal((await h.membershipAt(Date.now())).kind,'free');
 assert.equal((await fetch(h.origin+'/api/billing/checkout',{method:'POST'})).status,404);
});
test('synthetic loopback collector cannot pass the real-provider runner gate',async t=>{
 const {h}=await setup(t);let calls=0;
 const proof=await runStripeClockLifecycle({handler:h,stripe:{accounts:{retrieve(){calls++;throw Error();}}},key,run,approval,monthly:'price_month',annual:'price_year'});
 assert.equal(proof.completed,false);assert.equal(proof.failure.phase,'preflight');assert.equal(calls,0);
});
test('verified CLI OAuth uses genuine SDK signature and unchanged application reconciler without a placeholder API key',async t=>{
 const {h,end,send,fail,reads}=await setup(t,{cliOAuth:true});const before=reads();
 assert.equal((await h.ready()).applicationBoundary,'signed-loopback-application-reconciler');
 assert.equal((await send('invoice.paid','evt_unsigned',{},false)).status,400);assert.equal(reads(),before);
 assert.equal((await send('invoice.paid','evt_live',{livemode:true})).status,400);assert.equal(reads(),before);
 assert.equal((await send('invoice.paid')).status,200);
 assert.deepEqual(await h.membershipAt(end*1000-1),{kind:'paid',paidThrough:end*1000});
 assert.equal((await h.membershipAt(end*1000)).kind,'free');
 assert.equal((await h.replay('evt_fixture')).signatureVerified,true);
 fail();assert.equal((await send('invoice.payment_failed','evt_failed')).status,200);
 await h.replay('evt_fixture');assert.deepEqual(await h.membershipAt(Date.now()),{kind:'free',paidThrough:0});
});
