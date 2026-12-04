import test from 'node:test';
import assert from 'node:assert/strict';
import {createStripeHostedFixture,safeStripeDiagnostic} from '../qa/stripe-hosted-entry.js';

const now=1_800_000_000_000,token='a'.repeat(64),marker='b'.repeat(64),run='c'.repeat(24);
const host='https://physiosidekick-billing-qa-'+run.slice(0,12)+'.theconfidentphysio.workers.dev';
function setup({dbMarker=marker, portalSession={}, ...overrides}={}){
 let reads=0;const calls=[];
 const env={QA_MODE:'stripe-hosted-fixture-v1',QA_ORIGIN:host,QA_RUN_ID:run,QA_DEADLINE_MS:String(now+600000),
   QA_CONTROLLER_TOKEN:token,QA_DB_MARKER:marker,STRIPE_MODE:'test',STRIPE_ACCOUNT_ID:'acct_1UgcxcJJqY1gvwew',
   STRIPE_SECRET_KEY:'sk_test_fictional',STRIPE_WEBHOOK_SECRET:'whsec_fictional',
   STRIPE_PLUS_MONTHLY_PRICE:'price_monthly',STRIPE_PLUS_ANNUAL_PRICE:'price_annual',
   STRIPE_PORTAL_CONFIGURATION:'bpc_fictional',PLUS_BILLING_ENABLED:'true',PLUS_MERCHANT_READY:'true',
   ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'unused-fixture-admin',
   DB:{prepare(sql){reads++;assert.match(sql,/FROM billing_qa_guard WHERE run_id = \?/);
     return {bind(id){assert.equal(id,run);return{first:async()=>({marker:dbMarker})};}};}},...overrides};
 const fixture=createStripeHostedFixture({clock:()=>now,billing:async (q,_env,_factory,qa)=>{
   calls.push(q);
   if(new URL(q.url).pathname==='/api/billing/portal'){
    const url='https://billing.stripe.com/p/session?secret=test_fictional';
    qa.onPortalCreated({object:'billing_portal.session',livemode:false,customer:'cus_fictional',configuration:'bpc_fictional',
      return_url:host+'/#plans',url,...portalSession},'cus_fictional');
    return Response.json({url});
   }
   return Response.json({billing:true});},
   membership:async q=>{calls.push(q);return Response.json({status:true});}});
 const req=(path,init={},base=host)=>fixture.fetch(new Request(base+path,init),env);
 return {req,calls,reads:()=>reads};
}
const post={method:'POST',headers:{Authorization:'Bearer '+token,Origin:host,
  'oai-authenticated-user-id':'real-user','oai-authenticated-user-email':'real@example.invalid',Cookie:'private=true'}};

test('refuses live, wrong account, wrong host, expired/overlong and wrong worker before touching D1',async()=>{
 for(const override of [
  {STRIPE_MODE:'live'},{STRIPE_SECRET_KEY:'sk_live_fictional'},{STRIPE_ACCOUNT_ID:'acct_wrong'},
  {QA_ORIGIN:'https://physiosidekick-preview.theconfidentphysio.workers.dev'},
  {QA_DEADLINE_MS:String(now)},{QA_DEADLINE_MS:String(now+4*3600000+1)},{PREVIEW_OWNER_ID:'preview-owner'},
  {QA_DB_MARKER:token},{PLUS_BILLING_ENABLED:'false'}
 ]){const x=setup(override);assert.equal((await x.req('/api/billing/checkout',post)).status,404);assert.equal(x.reads(),0);}
 const x=setup();assert.equal((await x.req('/api/billing/checkout',post,'https://other.example.invalid')).status,404);assert.equal(x.reads(),0);
});

test('public return contains no billing data and never reads D1',async()=>{
 const x=setup();const rsp=await x.req('/');assert.equal(rsp.status,200);assert.match(await rsp.text(),/returning here does not grant paid access/i);
 assert.equal(x.reads(),0);assert.equal(x.calls.length,0);
});

test('denies unapproved, cross-origin, cross-site and unsigned webhook calls before D1',async()=>{
 const x=setup();
 for(const [path,init] of [
  ['/api/billing/checkout',{method:'POST'}],
  ['/api/billing/portal',{...post,headers:{...post.headers,Origin:'https://wrong.example.invalid'}}],
  ['/api/billing/checkout',{...post,headers:{...post.headers,'sec-fetch-site':'cross-site'}}],
  ['/api/billing/webhook',{method:'POST'}],
  ['/api/membership',{}],
  ['/api/membership/trial',post]
 ])assert.equal((await x.req(path,init)).status,404);
 assert.equal(x.reads(),0);assert.equal(x.calls.length,0);
});

test('a wrong database marker never delegates even with valid controller authorization',async()=>{
 const x=setup({dbMarker:'d'.repeat(64)});assert.equal((await x.req('/api/billing/checkout',post)).status,404);
 assert.equal(x.reads(),1);assert.equal(x.calls.length,0);
});

test('checkout/portal/status use only the fixture identity; webhook retains its signature and no identity',async()=>{
 const x=setup();
 for(const path of ['/api/billing/checkout','/api/billing/portal']) {
   const result=await x.req(path,{...post,body:'{"interval":"annual"}'});assert.equal(result.status,200);
 }
 assert.equal((await x.req('/api/membership',{headers:{Authorization:'Bearer '+token}})).status,200);
 for(const incoming of x.calls){assert.equal(incoming.headers.get('oai-authenticated-user-id'),'billing-qa-'+run);
   assert.equal(incoming.headers.get('oai-authenticated-user-email'),'billing-fixture@example.invalid');
   assert.equal(incoming.headers.has('cookie'),false);assert.equal(incoming.headers.has('authorization'),false);}
 assert.equal(await x.calls[0].text(),'{"interval":"annual"}');
 const webhook=await x.req('/api/billing/webhook',{method:'POST',headers:{'stripe-signature':'fixture-signature',
   'oai-authenticated-user-id':'not-trusted','oai-authenticated-user-email':'not-trusted'},body:'{"id":"fixture-event"}'});
 assert.equal(webhook.status,200); const got=x.calls.at(-1);assert.equal(got.headers.get('stripe-signature'),'fixture-signature');
 assert.equal(got.headers.has('oai-authenticated-user-id'),false);assert.equal(got.headers.has('oai-authenticated-user-email'),false);
 assert.equal(await got.text(),'{"id":"fixture-event"}');
});

test('sanitized checkout diagnostics drop upstream messages, IDs, keys and unknown fields',()=>{
 const error={type:'StripeInvalidRequestError',code:'parameter_unknown',param:'integration_identifier',
  statusCode:400,message:'private upstream body',requestId:'req_private'};
 assert.deepEqual(safeStripeDiagnostic('checkout',error),{phase:'checkout',type:'StripeInvalidRequestError',
  code:'parameter_unknown',param:'integration_identifier',httpStatus:400});
 assert.deepEqual(safeStripeDiagnostic('unsafe',{type:'unsafe',param:'unsafe',code:'unsafe'}),
  {phase:'checkout',type:'internal'});
});

test('portal-only mode refuses Checkout and webhooks and attests exact Stripe response privately',async()=>{
 const x=setup({QA_PORTAL_ONLY:'true'});
 assert.equal((await x.req('/api/billing/checkout',post)).status,404);
 assert.equal((await x.req('/api/billing/webhook',{method:'POST',headers:{'stripe-signature':'dummy'}})).status,404);
 assert.equal(x.reads(),0);
 const response=await x.req('/api/billing/portal',post);
 assert.equal(response.status,200);
 assert.equal(response.headers.get('cache-control'),'no-store, private');
 assert.deepEqual(await response.json(),{url:'https://billing.stripe.com/p/session?secret=test_fictional',
   customer:'cus_fictional',sandboxVerified:true});
 for(const portalSession of [{livemode:true},{customer:'cus_wrong'},{configuration:'bpc_wrong'},
   {return_url:'https://else.example.invalid/'},{url:'https://billing.stripe.com/p/session?secret=other'}]){
   const other=setup({portalSession});
   const rejected=await other.req('/api/billing/portal',post);
   assert.equal(rejected.status,502);
   assert.equal((await rejected.json()).url,undefined);
 }
});
