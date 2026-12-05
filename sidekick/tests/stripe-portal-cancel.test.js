import test from 'node:test';
import assert from 'node:assert/strict';
import {portalCheck,cliArgs,verifiedUrl} from '../scripts/check-stripe-portal-cancel.mjs';
const run='0123456789abcdef00000000', live={livemode:false};
const return_url='https://physiosidekick-preview.theconfidentphysio.workers.dev/#plans';
function fixture(){
 const customer={...live,id:'cus_qa',metadata:{sidekick_portal_cancel_qa:run}}, href='https://billing.stripe.com/p/session?secret=opaque';
 const config={...live,id:'bpc_qa',active:true,is_default:true,features:{subscription_cancel:{enabled:true,mode:'at_period_end',proration_behavior:'none',cancellation_reason:{enabled:false}}}};
 const sub={...live,id:'sub_qa',customer:customer.id,metadata:customer.metadata,status:'active',cancel_at_period_end:false,
  items:{data:[{price:{id:'price_qa'},current_period_end:Math.floor(Date.now()/1000)+86400}]},latest_invoice:'in_qa'};
 const responses={
 'get /v1/account':{id:'acct_1UgcxcJJqY1gvwew'},'get /v1/balance':live,
 'get /v1/prices':{has_more:false,data:[{...live,id:'price_qa',active:true,currency:'gbp',unit_amount:799,tax_behavior:'inclusive',recurring:{interval:'month',interval_count:1}}]},
 'get /v1/billing_portal/configurations':{has_more:false,data:[config]},
 'post /v1/customers':customer,'post /v1/payment_methods/pm_card_visa/attach':{...live,id:'pm_qa',customer:customer.id,card:{last4:'4242'}},
 'post /v1/subscriptions':sub,'get /v1/invoices/in_qa':{...live,id:'in_qa',customer:customer.id,subscription:sub.id,status:'paid',amount_paid:799,currency:'gbp'},
 'post /v1/billing_portal/sessions':{...live,id:'bps_qa',object:'billing_portal.session',customer:customer.id,configuration:config.id,return_url,url:href},
 'get /v1/subscriptions/sub_qa':{...sub},'delete /v1/subscriptions/sub_qa':{...sub,status:'canceled'},
 'get /v1/customers/cus_qa':customer,'delete /v1/customers/cus_qa':{id:customer.id,deleted:true},
 };
 const calls=[];
 const call=(method,path,params,key)=>{
  calls.push({method,path,params,key});
  assert.ok(responses[method+' '+path],method+' '+path);
  return responses[method+' '+path];
 };
 const interact=async url=>{
  assert.equal(url,href);
  Object.assign(responses['get /v1/subscriptions/sub_qa'],{cancel_at_period_end:true,cancel_at:sub.items.data[0].current_period_end});
 };
 return {responses,calls,config,call,interact,run};
}
test('end-of-term portal click verified from Stripe; scoped cleanup; no customer email or direct cancellation POST',async()=>{
 const f=fixture();const result=await portalCheck(f);
 assert.equal(result.passed,true);
 assert.deepEqual(result.cleanup,[]);
 assert.equal(f.calls.find(x=>x.path==='/v1/customers').params.email,undefined);
 assert.ok(!f.calls.some(x=>x.method==='post'&&x.path==='/v1/subscriptions/sub_qa'));
 assert.ok(!f.calls.some(x=>x.method!=='get'&&x.path==='/v1/billing_portal/configurations'));
});
test('preflight is read-only',async()=>{const f=fixture();assert.equal((await portalCheck({...f,preflight:true})).passed,true);assert.ok(f.calls.every(x=>x.method==='get'));});
test('wrong account and live balance stop before writes',async()=>{
 for(const [key,value] of [['get /v1/account',{id:'acct_wrong'}],['get /v1/balance',{livemode:true}]]){
  const f=fixture();f.responses[key]=value;
  assert.equal((await portalCheck(f)).reason,'WRONG_ACCOUNT_OR_NOT_SANDBOX');
  assert.ok(f.calls.every(x=>x.method==='get'));
 }
});
test('missing period-end configuration stops before writes',async()=>{
 const f=fixture();f.config.features.subscription_cancel.mode='immediately';
 assert.equal((await portalCheck(f)).reason,'NO_UNAMBIGUOUS_PERIOD_END_SANDBOX_PORTAL');
 assert.ok(f.calls.every(x=>x.method==='get'));
});
test('fake acknowledgement without Stripe state change does not pass',async()=>{
 const f=fixture();assert.equal((await portalCheck({...f,interact:async()=>{}})).reason,'PORTAL_STOP_RENEWAL_NOT_CONFIRMED');
 assert.ok(f.calls.some(x=>x.method==='delete'&&x.path==='/v1/customers/cus_qa'));
});
test('bad portal host or wrong customer stops before browser',async()=>{
 const f=fixture();const s=f.responses['post /v1/billing_portal/sessions'];
 assert.throws(()=>verifiedUrl({...s,url:'https://other.example/p/session?secret=no'},s.customer,s.configuration));
 assert.throws(()=>verifiedUrl(s,'cus_other',s.configuration));
});
test('CLI pinned to sandbox profile and version; cleanup uncertainty is not a pass',async()=>{
 const f=fixture();const args=cliArgs('post','/v1/customers',{},'psk-portal-cancel-'+run+'-customer');
 assert.ok(args.includes('physiosidekick-qa')&&args.includes('--stripe-version')&&!args.includes('--live'));
 f.responses['delete /v1/customers/cus_qa'].deleted=false;
 const result=await portalCheck(f);
 assert.equal(result.passed,false);assert.deepEqual(result.cleanup,['customer']);assert.equal(result.run,run);
});
test('isolated mode leaves disabled default untouched and deactivates only its own configuration',async()=>{
 const f=fixture();f.config.features.subscription_cancel.enabled=false;
 const temp={...f.config,id:'bpc_new',is_default:false,metadata:{sidekick_portal_cancel_qa:run},
  features:{subscription_cancel:{enabled:true,mode:'at_period_end',proration_behavior:'none',cancellation_reason:{enabled:false}}}};
 const path='/v1/billing_portal/configurations';
 f.responses['post '+path]=temp;
 f.responses['get '+path+'/bpc_new']=temp;
 f.responses['post '+path+'/bpc_new']={...temp,active:false};
 f.responses['post /v1/billing_portal/sessions'].configuration=temp.id;
 assert.equal((await portalCheck({...f,isolated:true,preflight:true})).passed,true);
 assert.ok(f.calls.every(x=>x.method==='get'));
 assert.equal((await portalCheck({...f,isolated:true})).passed,true);
 assert.deepEqual(f.calls.filter(x=>x.path.startsWith(path)&&x.method==='post').map(x=>x.path),[path,path+'/bpc_new']);
 assert.equal(f.calls.find(x=>x.method==='post'&&x.path===path+'/bpc_new').params.active,false);
 assert.equal(f.calls.find(x=>x.path==='/v1/billing_portal/sessions').params.configuration,temp.id);
 const request=f.calls.find(x=>x.path===path&&x.method==='post').params;
 assert.equal(request['features[subscription_cancel][cancellation_reason][enabled]'],false);
 const optionField='features[subscription_cancel][cancellation_reason][options]';
 const options=Object.entries(request).filter(([k])=>k.startsWith(optionField));
 assert.deepEqual(options.map(([,v])=>v),['too_expensive','missing_features','other']);
 const encoded=cliArgs('post',path,request);
 assert.ok(options.every(([k,v])=>encoded.includes(k+'='+v)));
});
test('isolated mode refuses to proceed if observed default changed',async()=>{
 const f=fixture();
 assert.equal((await portalCheck({...f,isolated:true})).reason,'SANDBOX_PORTAL_BASELINE_CHANGED');
 assert.ok(f.calls.every(x=>x.method==='get'));
});
test('a foreign portal configuration is never archived',async()=>{
 const f=fixture();f.config.features.subscription_cancel.enabled=false;
 const temp={...f.config,id:'bpc_new',is_default:false,metadata:{sidekick_portal_cancel_qa:run},
  features:{subscription_cancel:{enabled:true,mode:'at_period_end',proration_behavior:'none',cancellation_reason:{enabled:false}}}};
 const path='/v1/billing_portal/configurations';
 f.responses['post '+path]=temp;
 f.responses['get '+path+'/bpc_new']={...temp,metadata:{}};
 f.responses['post /v1/billing_portal/sessions'].configuration=temp.id;
 const result=await portalCheck({...f,isolated:true});
 assert.equal(result.passed,false);
 assert.deepEqual(result.cleanup,['portal configuration']);
 assert.ok(!f.calls.some(x=>x.method==='post'&&x.path===path+'/bpc_new'));
});

test('observed Stripe portal event sets exact cancel_at even when the period-end boolean remains false',async()=>{
 const f=fixture();
 const interact=async url=>{
  await f.interact(url);
  f.responses['get /v1/subscriptions/sub_qa'].cancel_at_period_end=false;
 };
 assert.equal((await portalCheck({...f,interact})).passed,true);
});
test('early date, altered paid term or changed invoice are rejected in provider readback',async()=>{
 for(const wrong of [
  s=>s.cancel_at--,
  s=>s.items={data:[{...s.items.data[0],current_period_end:s.cancel_at-1}]},
  s=>s.latest_invoice='in_other'
 ]){
  const f=fixture();
  const interact=async url=>{await f.interact(url);wrong(f.responses['get /v1/subscriptions/sub_qa']);};
  assert.equal((await portalCheck({...f,interact})).reason,'PORTAL_STOP_RENEWAL_NOT_CONFIRMED');
 }
});
