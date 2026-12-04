import test from 'node:test';
import assert from 'node:assert/strict';
import {fixtureNames,validatedPrice,correctSandbox,verifiedPortalUrl,createWorkerConfig,parseD1List,selectFixturePortal,checkoutFailure,providerOpenCheckout} from '../scripts/run-hosted-billing-sandbox.mjs';

const run='ae'.repeat(12), account='acct_1UgcxcJJqY1gvwew';
const n=fixtureNames(run), date=Date.now()+3600000;
test('launcher pins exact Stripe sandbox and creates isolated Worker and D1 names',()=>{
 assert.equal(correctSandbox({id:account},{livemode:false}),true);
 assert.equal(correctSandbox({id:'acct_other'},{livemode:false}),false);
 assert.equal(correctSandbox({id:account},{livemode:true}),false);
 assert.throws(()=>fixtureNames('physiosidekick-preview'));
 const c=createWorkerConfig(run,'11111111-1111-4111-8111-111111111111',date,'price_month','price_year','bpc_fixture');
 assert.equal(c.name,'physiosidekick-billing-qa-aeaeaeaeaeae');
 assert.equal(c.d1_databases[0].database_name,n.db);
 assert.equal(c.vars.QA_ORIGIN,n.origin);
 assert.equal(c.vars.STRIPE_MODE,'test');
 assert.equal(c.vars.STRIPE_ACCOUNT_ID,account);
 assert.equal(c.preview_urls,false);
 assert.equal(c.routes,undefined);
 assert.equal(c.vars.STRIPE_SECRET_KEY,undefined);
 assert.throws(()=>createWorkerConfig(run,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd',date,'price_month','price_year','bpc_fixture'));
});
test('launcher selection fails closed on wrong amount, ambiguity, live or non-inclusive pricing',()=>{
 const p={id:'price_year',active:true,livemode:false,currency:'gbp',unit_amount:7900,recurring:{interval:'year',interval_count:1},tax_behavior:'inclusive'};
 assert.equal(validatedPrice([p],7900,'year'),'price_year');
 for(const rows of [[p,p],[{...p,livemode:true}],[{...p,unit_amount:799}],[{...p,tax_behavior:'exclusive'}]]) {
  assert.throws(()=>validatedPrice(rows,7900,'year'));
 }
});
test('portal accepts Stripe query-form secrets without inferring test mode from URL shape',()=>{
 const customer='cus_fixture', url='https://billing.stripe.com/p/session?secret=test_example';
 const result={status:200,data:{url,customer,sandboxVerified:true}};
 assert.equal(verifiedPortalUrl(result,customer),url);
 assert.equal(verifiedPortalUrl(result,'cus_other'),null);
 assert.equal(verifiedPortalUrl({status:502,data:result.data},customer),null);
 assert.equal(verifiedPortalUrl({status:200,data:{url,customer}},customer),null);
 for(const bad of ['http://billing.stripe.com/p/session?secret=x',
   'https://billing.stripe.com:8443/p/session?secret=x',
   'https://billing.stripe.com.example.invalid/p/session?secret=x',
   'https://unwanted@billing.stripe.com/p/session?secret=x',
   'https://billing.stripe.com/p/session?secret=x&secret=y',
   'https://billing.stripe.com/p/session',
 ]) assert.equal(verifiedPortalUrl({status:200,data:{...result.data,url:bad}},customer),null);
});
test('machine-readable Cloudflare listing accepts a list but fails closed on blank, damaged and unexpected responses',()=>{
 assert.deepEqual(parseD1List(' []\n'),[]);
 assert.equal(parseD1List('[{"name":"fixture","uuid":"11111111-1111-4111-8111-111111111111"}]')[0].name,'fixture');
 assert.throws(()=>parseD1List(''),/returned no database listing/);
 assert.throws(()=>parseD1List('wrangler diagnostic'),/did not return a JSON database listing/);
 assert.throws(()=>parseD1List('[{"name":"fixture","uuid":"wrong"}]'),/unexpected database listing/);
});

test('launcher reuses marked or default sandbox portal and never selects a live or unrelated portal',()=>{
 const portal={id:'bpc_fixture',active:true,livemode:false,features:{invoice_history:{enabled:true},payment_method_update:{enabled:true}}};
 assert.equal(selectFixturePortal([portal]),null);
 assert.equal(selectFixturePortal([{...portal,is_default:true,livemode:true}]),null);
 const primary={...portal,is_default:true},fixture={...portal,id:'bpc_previous',metadata:{sidekick_qa_run:'a'.repeat(24)}};
 assert.equal(selectFixturePortal([primary]),primary);
 assert.equal(selectFixturePortal([primary,fixture]),fixture);
});
test('launcher STOP line contains only allowed status fields, no raw Stripe content',()=>{
 assert.equal(checkoutFailure({status:503,data:{diagnostic:{phase:'checkout',type:'StripePermissionError',httpStatus:403,message:'private'}}}),
  'Hosted Checkout HTTP 503 (checkout, StripePermissionError, Stripe HTTP 403)');
 assert.equal(checkoutFailure({status:200,data:{url:'https://checkout.stripe.com/private'}}),
  'Hosted Checkout HTTP 200 (URL was not a recognised Stripe test Checkout)');
});

test('hosted Stripe link uses provider record and not the shape of an opaque URL',()=>{
 const url='https://checkout.stripe.com/pay/opaque_checkout-link#fixture',customer='cus_fixture';
 const origin='https://physiosidekick-billing-qa-abcd.theconfidentphysio.workers.dev';
 const s={id:'cs_test_fixture',mode:'subscription',status:'open',livemode:false,customer,
  currency:'gbp',amount_total:7900,success_url:origin+'/#plans',cancel_url:origin+'/#plans',url};
 assert.deepEqual(providerOpenCheckout([s],url,customer,origin),{sessionId:s.id,url});
 assert.equal(providerOpenCheckout([s],url+'different',customer,origin),null);
 assert.equal(providerOpenCheckout([{...s,livemode:true}],url,customer,origin),null);
 assert.equal(providerOpenCheckout([{...s,amount_total:799}],url,customer,origin),null);
 assert.equal(providerOpenCheckout([s],url,'cus_different',origin),null);
 assert.equal(providerOpenCheckout([s,s],url,customer,origin),null);
 const spoof='https://checkout.stripe.com.example.invalid/pay/opaque';
 assert.equal(providerOpenCheckout([{...s,url:spoof}],spoof,customer,origin),null);
});
