import assert from 'node:assert/strict';
export const qaOrigin='https://physiosidekick-closure-qa-0123456789ab.theconfidentphysio.workers.dev';
export const qaBilling={
 ACCOUNT_MODE:'multi',PHYSIOSIDEKICK_QA_ONLY:'disposable-billing-closure-v1',BILLING_CLOSURE_ORIGIN:qaOrigin,
 STRIPE_MODE:'test',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
 STRIPE_ACCOUNT_ID:'acct_fictional',STRIPE_SECRET_KEY:'rk_test_fictional',STRIPE_WEBHOOK_SECRET:'whsec_fictional',
 STRIPE_PLUS_MONTHLY_PRICE:'price_fictional_month',STRIPE_PLUS_ANNUAL_PRICE:'price_fictional_year',STRIPE_PORTAL_CONFIGURATION:'bpc_fictional'
};
const customer='cus_Fictional';
export const row={stripe_customer_id:customer,paid_until:0,risk_hold:0,checkout_session_id:'cs_test_Fictional',checkout_until:100,checked_at:9};
export const record=(extras={})=>({livemode:false,customer,...extras});
export const page=(data=[])=>({has_more:false,data});
export function fakeSettledStripe(overrides={}){
 return {
  accounts:{retrieve:async()=>({id:qaBilling.STRIPE_ACCOUNT_ID})},
  customers:{retrieve:async id=>({id,livemode:false})},
  subscriptions:{list:async args=>{assert.equal(args.status,'all');return page([record({status:'canceled'})]);}},
  checkout:{sessions:{list:async args=>{assert.equal(args.status,'open');return page();},
   retrieve:async id=>record({id,status:'expired'})}},
  invoices:{list:async()=>page([record({status:'paid'})])},
  paymentIntents:{list:async()=>page([record({status:'succeeded'})])},
  charges:{list:async()=>page([record({id:'ch_fixture',status:'succeeded',captured:true,disputed:false,refunds:page()})])},
  ...overrides
 };
}
