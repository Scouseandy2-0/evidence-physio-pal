import test from 'node:test';
import assert from 'node:assert/strict';
import {billingClosureSandboxEnabled,verifySettledSandboxBilling} from '../worker/billing-closure.js';

import {qaOrigin,qaBilling,row,record,page,fakeSettledStripe} from './helpers/billing-closure-fixture.js';

test('billing settlement is disabled on the protected preview, in live mode and with sales enabled',async()=>{
 let calls=0;
 for(const [env,origin] of [
  [{...qaBilling,STRIPE_MODE:'live'},qaOrigin],[{...qaBilling,PHYSIOSIDEKICK_QA_ONLY:''},qaOrigin],
  [{...qaBilling,PLUS_MERCHANT_READY:'true'},qaOrigin],[{...qaBilling,PLUS_BILLING_ENABLED:'true'},qaOrigin],
  [{...qaBilling},'https://physiosidekick-preview.theconfidentphysio.workers.dev']
 ]){
  assert.equal(billingClosureSandboxEnabled(env,origin),false);
  assert.equal(await verifySettledSandboxBilling(env,origin,row,10000,()=>{calls++;}),false);
 }
 assert.equal(calls,0);
});
test('read-only test-mode settlement requires complete, matching, terminal records',async()=>{
 const check=overrides=>verifySettledSandboxBilling(qaBilling,qaOrigin,row,10000,()=>fakeSettledStripe(overrides));
 assert.equal(await check({}),true);
 for(const [name,bad] of [
  ['accounts',{retrieve:async()=>({id:'wrong'})}],
  ['subscriptions',{list:async()=>page([record({status:'past_due'})])}],
  ['subscriptions',{list:async()=>({has_more:true,data:[]})}],
  ['checkout',{sessions:{list:async()=>page([record({status:'open'})]),retrieve:async id=>record({id,status:'expired'})}}],
  ['invoices',{list:async()=>page([record({status:'uncollectible'})])}],
  ['paymentIntents',{list:async()=>page([record({status:'processing'})])}],
  ['charges',{list:async()=>page([record({status:'succeeded',captured:true,disputed:true,refunds:page()})])}],
  ['charges',{list:async()=>page([record({id:'ch_fixture',status:'succeeded',captured:true,disputed:false,
   refunds:page([{livemode:false,charge:'ch_fixture',status:'pending'}])})])}],
  ['invoices',{list:async()=>{throw Error('Unavailable');}}],
  ['invoices',{list:async()=>page([record({customer:'cus_Other',status:'paid'})])}]
 ])assert.equal(await check({[name]:bad}),false,name);
 assert.equal(await verifySettledSandboxBilling(qaBilling,qaOrigin,{...row,risk_hold:1},10000,()=>fakeSettledStripe()),false);
});
