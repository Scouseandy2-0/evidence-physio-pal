import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkStripeSandboxLaunchContract as run} from '../scripts/check-stripe-sandbox-launch-contract.mjs';

function fixture(){
 const accountId='acct_1UgcxcJJqY1gvwew',monthlyPriceId='price_month',annualPriceId='price_year',portalId='bpc_fixture';
 const approved={accountId,monthlyPriceId,annualPriceId,portalId};
 const env={STRIPE_MODE:'test',STRIPE_ACCOUNT_ID:accountId,STRIPE_SECRET_KEY:'rk_test_fixture',
  STRIPE_PLUS_MONTHLY_PRICE:monthlyPriceId,STRIPE_PLUS_ANNUAL_PRICE:annualPriceId,STRIPE_PORTAL_CONFIGURATION:portalId};
 const account={id:accountId},balance={livemode:false};
 const price=(id,unit_amount,interval)=>({object:'price',id,unit_amount,active:true,livemode:false,currency:'gbp',tax_behavior:'inclusive',recurring:{interval,interval_count:1}});
 const data={[monthlyPriceId]:price(monthlyPriceId,799,'month'),[annualPriceId]:price(annualPriceId,7900,'year')};
 const portal={object:'billing_portal.configuration',id:portalId,active:true,livemode:false,features:{
  subscription_cancel:{enabled:true,mode:'at_period_end',proration_behavior:'none'},
  invoice_history:{enabled:true},payment_method_update:{enabled:true},subscription_update:{enabled:false},
 }};
 const calls=[];
 const retrieve=(name,value)=>async id=>{calls.push(id?[name,id]:[name]);return typeof value==='function'?value(id):value;};
 const stripe={accounts:{retrieve:retrieve('account',account)},balance:{retrieve:retrieve('balance',balance)},
  prices:{retrieve:retrieve('price',id=>data[id])},billingPortal:{configurations:{retrieve:retrieve('portal',portal)}}};
 return {env,approved,appCancellationCopy:readFileSync(new URL('../web/cancellation.html',import.meta.url),'utf8'),stripe,account,balance,data,portal,calls};
}
test('checks exact selected immutable test prices and selected portal, using only read methods',async()=>{
 const f=fixture(),r=await run(f);
 assert.equal(r.ok,true);
 assert.deepEqual(f.calls,[['account'],['balance'],['price','price_month'],['price','price_year'],['portal','bpc_fixture']]);
});
test('wrong credentials, missing pin, colliding prices or replacement configured ID stop before any API call',async()=>{
 for(const change of [f=>f.env.STRIPE_SECRET_KEY='rk_live_fixture',f=>f.env.STRIPE_ACCOUNT_ID='acct_other',
   f=>f.approved=undefined,f=>f.approved.annualPriceId=f.approved.monthlyPriceId,
   f=>f.env.STRIPE_PLUS_ANNUAL_PRICE='price_replacement',f=>f.env.STRIPE_PORTAL_CONFIGURATION='bpc_other']){
  const f=fixture();change(f);assert.equal((await run(f)).ok,false);assert.deepEqual(f.calls,[]);
 }
});
test('account mismatch, live balance and missing mode never reach catalogue or portal',async()=>{
 for(const change of [f=>f.account.id='acct_other',f=>f.balance.livemode=true,f=>delete f.balance.livemode]){
  const f=fixture();change(f);assert.equal((await run(f)).ok,false);assert.deepEqual(f.calls,[['account'],['balance']]);
 }
});
test('fails if Stripe returns equivalent replacement price, changed value or timing, malformed portal, or cancellation copy drift',async()=>{
 for(const change of [f=>f.data.price_year.id='price_copy',f=>f.data.price_year.unit_amount=7899,f=>f.data.price_year.recurring.interval='month',
   f=>f.portal.id='bpc_other',f=>delete f.portal.livemode,f=>f.portal.features.subscription_cancel.mode='immediately',
   f=>f.portal.features.subscription_cancel.proration_behavior='create_prorations',f=>f.portal.features.subscription_update.enabled=true,
   f=>f.appCancellationCopy='Cancel now and lose access immediately.']){
  const f=fixture();change(f);assert.equal((await run(f)).ok,false);
 }
});
test('provider errors do not appear in receipt',async()=>{
 const f=fixture();f.stripe.prices.retrieve=async()=>{throw new Error('private raw response');};
 const r=await run(f);assert.equal(r.ok,false);assert.ok(!JSON.stringify(r).includes('private raw response'));
});
