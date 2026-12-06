import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {membershipAPI,membershipFor,anatomyAccess,billingReady,billingConfigured} from '../worker/membership.js';
import {billingAPI,processBillingEvent,reconcileCustomer} from '../worker/billing.js';
import {workspaceAPI} from '../worker/api.js';
import {emptyWorkspace} from '../web/workspace-data.js';
import {freeWorkspaceViolation,plusAccess} from '../web/plans.js';
import Stripe from 'stripe';
import {learningLibraryAPI} from '../worker/learning-library.js';
import {studentUnits} from '../web/student-units.js';
import {learningPacks} from '../web/learning-packs.js';
function db(){const sqlite=new DatabaseSync(':memory:');for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(`drizzle/${f}`,'utf8'));return {prepare(sql){return {bind(...args){return {async first(){return sqlite.prepare(sql).get(...args)||null;}};}};}};}
function req(path='/api/membership',owner='a',method='GET',body,extra={}){return new Request(`https://app.example${path}`,{method,headers:{...(owner?{'oai-authenticated-user-id':owner,'oai-authenticated-user-email':`${owner}@example.invalid`}:{}),origin:'https://app.example','content-type':'application/json',...extra},...(body?{body:JSON.stringify(body)}:{})});}
const paper=i=>({id:`MED:${i+1}`,pmid:String(i+1),title:`Fictional paper ${i+1}`});
const ready=DB=>({DB,PLUS_BILLING_ENABLED:'true',PLUS_MERCHANT_READY:'true',STRIPE_SECRET_KEY:'rk_test_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture',STRIPE_PLUS_MONTHLY_PRICE:'price_month',STRIPE_PLUS_ANNUAL_PRICE:'price_year',STRIPE_PORTAL_CONFIGURATION:'bpc_fixture',STRIPE_MODE:'test',STRIPE_ACCOUNT_ID:'acct_test_sidekick'});
async function setCustomer(env,owner='a',customer='cus_a'){await env.DB.prepare('INSERT INTO memberships (owner_id, stripe_customer_id) VALUES (?, ?) RETURNING owner_id').bind(owner,customer).first();}
test('membership identity is required for trial and a durable account trial cannot be restarted or extended',async()=>{
 const env={DB:db()};assert.equal((await membershipAPI(req('/api/membership/trial',null,'POST'),env)).status,401);
 assert.equal((await membershipAPI(req('/api/membership/trial','a','POST',null,{origin:'https://other.example'}),env)).status,403);
 const trials=await Promise.all([membershipAPI(req('/api/membership/trial','a','POST'),env),membershipAPI(req('/api/membership/trial','a','POST'),env)]);assert.deepEqual(trials.map(r=>r.status).sort(),[200,409]);
 const m=await membershipFor(req(),env);assert.equal(m.kind,'trial');assert.ok(m.expiresAt>Date.now()+13.9*86400000);assert.equal(m.canStartTrial,false);assert.equal((await membershipFor(req(),'bad')).kind,'free');
 const expired=await membershipFor(req(),env,m.expiresAt+1);assert.equal(expired.kind,'free');assert.equal(expired.canStartTrial,false);assert.equal((await membershipFor(req('/api/membership','b'),env)).kind,'free');
});
test('owner access uses trusted configured identity and anonymous/model requests fail closed',async()=>{
 const env={DB:db(),PLUS_OWNER_EMAILS:'a@example.invalid'};
 assert.equal((await membershipFor(req(),env)).kind,'owner');assert.equal(await anatomyAccess(req('/skeleton.glb'),env),null);
 assert.equal((await anatomyAccess(req('/skeleton.glb',null),env)).status,403);
 assert.equal((await anatomyAccess(req('/skeleton.glb','b'),env)).status,403);
 assert.equal((await membershipFor(req('/api/membership',null),env)).canStartTrial,false);
 assert.equal(billingReady(env),false);assert.equal(plusAccess({kind:'paid',expiresAt:Date.now()-1}),false);
});
test('Free quotas are enforced by account API even when the client submits a forged Plus claim',async()=>{
 const env={DB:db()},workspace={...emptyWorkspace(),saved:Array.from({length:11},(_,i)=>paper(i))};
 const denied=await workspaceAPI(req('/api/workspace','a','PUT',{revision:0,workspace,membership:{kind:'owner'}}),env);assert.equal(denied.status,402);assert.match((await denied.json()).error,/10 saved papers/);
 await membershipAPI(req('/api/membership/trial','a','POST'),env);assert.equal((await workspaceAPI(req('/api/workspace','a','PUT',{revision:0,workspace}),env)).status,200);
 const m=await env.DB.prepare('UPDATE memberships SET trial_ends_at = 1 WHERE owner_id = ? RETURNING owner_id').bind('a').first();assert.ok(m);
 const loaded=await (await workspaceAPI(req('/api/workspace'),env)).json();assert.equal(loaded.workspace.saved.length,11);assert.equal(loaded.membership.kind,'free');
 workspace.saved[0].notes='Still editable after trial';assert.equal((await workspaceAPI(req('/api/workspace','a','PUT',{revision:1,workspace}),env)).status,200);
 workspace.saved.push(paper(11));assert.equal((await workspaceAPI(req('/api/workspace','a','PUT',{revision:2,workspace}),env)).status,402);
 const unchanged=await (await workspaceAPI(req('/api/workspace'),env)).json();assert.equal(unchanged.workspace.saved.length,11);assert.equal(unchanged.workspace.saved[0].notes,'Still editable after trial');
});
test('all collection quotas and per-set cards preserve existing over-limit records while rejecting new IDs',()=>{
 for(const [key,limit] of Object.entries({saved:10,appraisals:3,reflections:3,teachingPlans:1,studySets:1})){
  const records=Array.from({length:limit+1},(_,i)=>({id:String(i),cards:[]})),next={[key]:records};assert.ok(freeWorkspaceViolation(next,{}));assert.equal(freeWorkspaceViolation(next,next),'');
 }
 const existing={studySets:[{id:'s',cards:Array.from({length:11},(_,i)=>({id:String(i)}))}]};assert.equal(freeWorkspaceViolation(existing,existing),'');const next=structuredClone(existing);next.studySets[0].cards.push({id:'new'});assert.match(freeWorkspaceViolation(next,existing),/10 cards/);
});
test('billing is disabled until all merchant settings exist and rejects unsigned/cross-origin sessions',async()=>{
 const env=ready(db());assert.equal((await billingAPI(req('/api/billing/checkout','a','POST'),{DB:env.DB})).status,503);
 assert.equal((await billingAPI(req('/api/billing/checkout',null,'POST'),env,()=>({}))).status,401);
 assert.equal((await billingAPI(req('/api/billing/checkout','a','POST',null,{origin:'https://other.example'}),env,()=>({}))).status,403);
 assert.equal((await billingAPI(req('/api/billing/checkout','a','POST',{interval:'hacked',price:'price_fake'}),env,()=>({}))).status,400);
});
function fakeStripe(){const calls=[];return {calls,accounts:{async retrieve(){return {id:'acct_test_sidekick'};}},prices:{async retrieve(id){return {id,active:true,currency:'gbp',unit_amount:id==='price_month'?799:7900,recurring:{interval:id==='price_month'?'month':'year',interval_count:1},tax_behavior:'inclusive',livemode:false};}},customers:{async create(...args){calls.push(['customer',...args]);return {id:'cus_a'};}},subscriptions:{async list(){return {data:[],has_more:false};}},checkout:{sessions:{async create(data,options){calls.push(['checkout',data,options]);return {id:'cs_a',status:'open',url:'https://checkout.stripe.com/c/pay/cs_a',expires_at:data.expires_at};},async retrieve(){return {status:'open',url:'https://checkout.stripe.com/c/pay/cs_a'};}}},billingPortal:{sessions:{async create(data){calls.push(['portal',data]);return {url:'https://billing.stripe.com/p/session/a'};}}}};}
test('Checkout locks GBP prices and customer ownership, reuses open checkout and never grants access on return',async()=>{
 const env=ready(db()),stripe=fakeStripe();const first=await billingAPI(req('/api/billing/checkout','a','POST',{interval:'monthly',customer:'cus_someone_else',price:'free'}),env,()=>stripe);assert.equal(first.status,200);
 const call=stripe.calls.find(c=>c[0]==='checkout')[1];assert.equal(call.customer,'cus_a');assert.deepEqual(call.line_items,[{price:'price_month',quantity:1}]);assert.equal(call.payment_method_types,undefined);assert.deepEqual(call.subscription_data.billing_mode,{type:'flexible'});assert.match(call.success_url,/app.example\/#plans/);assert.match(call.integration_identifier,/_[a-z]{8}$/);
 assert.equal((await membershipFor(req(),env)).kind,'free');await billingAPI(req('/api/billing/checkout','a','POST',{interval:'annual'}),env,()=>stripe);assert.equal(stripe.calls.filter(c=>c[0]==='checkout').length,1);
 assert.equal((await billingAPI(req('/api/billing/portal','b','POST'),env,()=>stripe)).status,409);
 await billingAPI(req('/api/billing/portal','a','POST',{customer:'cus_someone_else'}),env,()=>stripe);assert.equal(stripe.calls.find(c=>c[0]==='portal')[1].customer,'cus_a');
});
test('signed webhooks reconcile current paid state, cancellation/failure, duplicates and risk holds',async()=>{
 const env=ready(db());await setCustomer(env);const stripe=fakeStripe();let status='active',paid=true;
 stripe.subscriptions.list=async()=>({has_more:false,data:[{status,latest_invoice:{status:paid?'paid':'open'},items:{data:[{price:{id:'price_month'},current_period_end:Math.floor(Date.now()/1000)+86400}]}}]});
 const event=(id,type,object={customer:'cus_a'})=>({id,type,data:{object}});
 await processBillingEvent(event('evt_1','invoice.paid'),stripe,env);assert.equal((await membershipFor(req(),env)).kind,'paid');
 status='canceled';await processBillingEvent(event('evt_2','customer.subscription.deleted'),stripe,env);assert.equal((await membershipFor(req(),env)).kind,'free');
 status='active';paid=false;await processBillingEvent(event('evt_3','invoice.payment_failed'),stripe,env);assert.equal((await membershipFor(req(),env)).kind,'free');
 paid=true;await processBillingEvent(event('evt_4','invoice.paid'),stripe,env);stripe.charges={async retrieve(){return {customer:'cus_a'};}};
 await processBillingEvent(event('evt_5','charge.dispute.created',{charge:'ch_a'}),stripe,env);assert.equal((await membershipFor(req(),env)).kind,'free');await processBillingEvent(event('evt_6','invoice.paid'),stripe,env);assert.equal((await membershipFor(req(),env)).kind,'free');
 await processBillingEvent(event('evt_6','invoice.paid'),stripe,env);assert.equal((await env.DB.prepare('SELECT count(*) AS n FROM billing_events').bind().first()).n,6);
 const raw=JSON.stringify({...event('evt_signed','invoice.paid'),livemode:false});const signature=Stripe.webhooks.generateTestHeaderString({payload:raw,secret:env.STRIPE_WEBHOOK_SECRET});stripe.webhooks=Stripe.webhooks;
 const good=new Request('https://app.example/api/billing/webhook',{method:'POST',headers:{'stripe-signature':signature},body:raw});assert.equal((await billingAPI(good,env,()=>stripe)).status,200);
 const bad=new Request('https://app.example/api/billing/webhook',{method:'POST',headers:{'stripe-signature':signature},body:raw+' '});assert.equal((await billingAPI(bad,env,()=>stripe)).status,400);
});

test('premium learning text requires server Plus access and public summaries contain only previews',async()=>{
 const env={DB:db()};assert.equal((await learningLibraryAPI(req(`/api/learning/unit/${studentUnits[0].id}`,null),env)).status,200);
 for(const [kind,items] of [['unit',studentUnits],['pack',learningPacks]]){
  const env={DB:db()},path=`/api/learning/${kind}/${items[1].id}`;assert.equal((await learningLibraryAPI(req(path,null),env)).status,403);assert.equal((await learningLibraryAPI(req(path),env)).status,403);await membershipAPI(req('/api/membership/trial','a','POST'),env);assert.equal((await learningLibraryAPI(req(path),env)).status,200);
 }
 const publicSource=readFileSync('web/learning-library.js','utf8');assert.equal(publicSource.includes(studentUnits[1].questions[0].explanation),false);assert.equal(publicSource.includes(learningPacks[1].discussion),false);
});
test('refund and early fraud signals revoke entitlement without allowing a later renewal to clear the hold',async()=>{
 for(const type of ['charge.refunded','radar.early_fraud_warning.created']){
  const env=ready(db());await setCustomer(env);const stripe=fakeStripe();stripe.charges={async retrieve(){return {customer:'cus_a'};}};
  await env.DB.prepare('UPDATE memberships SET paid_until = ? WHERE owner_id = ? RETURNING owner_id').bind(Date.now()+86400000,'a').first();
  await processBillingEvent({id:`evt_${type}`,type,data:{object:{customer:'cus_a',charge:'ch_a',refunded:true}}},stripe,env);assert.equal((await membershipFor(req(),env)).kind,'free');assert.equal((await env.DB.prepare('SELECT risk_hold FROM memberships WHERE owner_id = ?').bind('a').first()).risk_hold,1);
 }
});

test('a Stripe key for a different account cannot create a customer or billing session',async()=>{
 const env=ready(db()),stripe=fakeStripe();stripe.accounts.retrieve=async()=>({id:'acct_other_project'});
 const response=await billingAPI(req('/api/billing/checkout','a','POST',{interval:'monthly'}),env,()=>stripe);assert.equal(response.status,503);assert.equal(stripe.calls.length,0);
});
test('existing subscription states cannot start a second subscription after Checkout caching expires',async()=>{
 for(const status of ['trialing','active','incomplete','past_due','unpaid','paused']){
  const env=ready(db());await setCustomer(env);const stripe=fakeStripe();stripe.subscriptions.list=async()=>({has_more:false,data:[{status,latest_invoice:{status:'open'},items:{data:[{price:{id:'price_month'},current_period_end:Math.floor(Date.now()/1000)+86400}]}}]});
  const response=await billingAPI(req('/api/billing/checkout','a','POST',{interval:'monthly'}),env,()=>stripe);assert.equal(response.status,409,status);assert.equal(stripe.calls.filter(x=>x[0]==='checkout').length,0,status);
 }
});
test('closing new subscriptions keeps the cancellation portal and signed lifecycle processing available',async()=>{
 const env={...ready(db()),PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'};await setCustomer(env);const stripe=fakeStripe();stripe.webhooks=Stripe.webhooks;
 assert.equal((await billingAPI(req('/api/billing/checkout','a','POST',{interval:'monthly'}),env,()=>stripe)).status,503);
 assert.equal((await billingAPI(req('/api/billing/portal','a','POST'),env,()=>stripe)).status,200);
 const m=await membershipFor(req(),env);assert.equal(m.billingEnabled,false);assert.equal(m.billingManageable,true);
 const raw=JSON.stringify({id:'evt_closed_sales',type:'customer.subscription.deleted',livemode:false,data:{object:{customer:'cus_a'}}}),signature=Stripe.webhooks.generateTestHeaderString({payload:raw,secret:env.STRIPE_WEBHOOK_SECRET});
 const webhook=new Request('https://app.example/api/billing/webhook',{method:'POST',headers:{'stripe-signature':signature},body:raw});assert.equal((await billingAPI(webhook,env,()=>stripe)).status,200);
});

test('billing configuration rejects publishable keys and mismatched test/live key prefixes',()=>{
 const env=ready(db());assert.equal(billingConfigured(env),true);
 assert.equal(billingConfigured({...env,STRIPE_SECRET_KEY:'pk_test_fixture'}),false);
 assert.equal(billingConfigured({...env,STRIPE_SECRET_KEY:'rk_live_fixture'}),false);
 assert.equal(billingConfigured({...env,STRIPE_ACCOUNT_ID:''}),false);
});
