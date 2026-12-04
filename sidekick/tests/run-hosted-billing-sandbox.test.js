import test from 'node:test';
import assert from 'node:assert/strict';
import {fixtureNames,validatedPrice,correctSandbox,stripeBrowserUrl,createWorkerConfig,parseD1List} from '../scripts/run-hosted-billing-sandbox.mjs';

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
test('browser opens only pinned Stripe origins with test-mode visit paths',()=>{
 assert.ok(stripeBrowserUrl('https://checkout.stripe.com/c/pay/cs_test_123#fixture','checkout'));
 assert.ok(stripeBrowserUrl('https://billing.stripe.com/p/session/test_abc123','portal'));
 for(const url of [
  'https://checkout.stripe.com.example.invalid/c/pay/cs_test_123',
  'https://checkout.stripe.com/c/pay/cs_live_123',
  'https://bad@checkout.stripe.com/c/pay/cs_test_123',
  'https://checkout.stripe.com:8443/c/pay/cs_test_123',
  'javascript:void(0)',
 ]) assert.equal(stripeBrowserUrl(url,'checkout'),null);
 assert.equal(stripeBrowserUrl('https://billing.stripe.com/p/session/live_abc123','portal'),null);
});

test('machine-readable Cloudflare listing accepts a list but fails closed on blank, damaged and unexpected responses',()=>{
 assert.deepEqual(parseD1List(' []\n'),[]);
 assert.equal(parseD1List('[{"name":"fixture","uuid":"11111111-1111-4111-8111-111111111111"}]')[0].name,'fixture');
 assert.throws(()=>parseD1List(''),/returned no database listing/);
 assert.throws(()=>parseD1List('wrangler diagnostic'),/did not return a JSON database listing/);
 assert.throws(()=>parseD1List('[{"name":"fixture","uuid":"wrong"}]'),/unexpected database listing/);
});
