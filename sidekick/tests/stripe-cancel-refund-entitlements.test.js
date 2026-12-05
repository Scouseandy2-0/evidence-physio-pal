// Synthetic signed webhook with the same test-only handler and fictional data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import Stripe from 'stripe';
import {billingAPI} from '../worker/billing.js';
import {membershipFor} from '../worker/membership.js';
import {workspaceAPI} from '../worker/api.js';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';
import {portfolioMarkdown} from '../web/portfolio.js';

const origin='https://refunds-fixture.example.invalid',secret='whsec_fictional_refund_test';
const req=(id,method='GET',body)=>new Request(origin+'/api/workspace',{method,headers:{origin,
 'oai-authenticated-user-id':id,'oai-authenticated-user-email':id+'@example.invalid','content-type':'application/json'},
 ...(body?{body:JSON.stringify(body)}:{})});
function setup(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')&&!f.startsWith('0009')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
 const env={STRIPE_MODE:'test',STRIPE_SECRET_KEY:'rk_test_fictional',STRIPE_ACCOUNT_ID:'acct_fixture',STRIPE_WEBHOOK_SECRET:secret,
  STRIPE_PLUS_MONTHLY_PRICE:'price_month',STRIPE_PLUS_ANNUAL_PRICE:'price_year',STRIPE_PORTAL_CONFIGURATION:'bpc_fixture',
  PLUS_BILLING_ENABLED:'true',PLUS_MERCHANT_READY:'true',DB:{prepare(q){return{bind(...args){return{
   async first(){return sql.prepare(q).get(...args)||null;}};}};}}};
 const states=new Map();
 const end=Math.floor(Date.now()/1000)+86400;
 const appStripe={webhooks:Stripe.webhooks,accounts:{retrieve:async()=>({id:'acct_fixture'})},
   subscriptions:{list:async({customer})=>({has_more:false,data:states.get(customer)??[]})}};
 let seq=0;
 const event=async(type,customer,extra={},sameId)=>{
  const payload=JSON.stringify({id:sameId??('evt_fixture_'+ ++seq),livemode:false,type,data:{object:{customer,...extra}}});
  const signed=Stripe.webhooks.generateTestHeaderString({payload,secret});
  const response=await billingAPI(new Request(origin+'/api/billing/webhook',{method:'POST',body:payload,headers:{'stripe-signature':signed}}),env,()=>appStripe);
  assert.equal(response.status,200);
 };
 const ws={...emptyWorkspace(),saved:Array.from({length:11},(_,i)=>({id:'MED:'+String(i+1),pmid:String(i+1),title:'Fictional paper '+i})),
  reflections:[{id:'fixture-reflection',title:'Fictional refund reflection',date:'2026-12-04',kind:'Reading',minutes:15,
   learning:'Fictional learning note.',action:'Fictional follow-up.'}]};
 const saved=new Map();
 for(const x of ['a','b']){
  const userWorkspace=validateWorkspace({...ws,reflections:ws.reflections.map(r=>({...r,title:r.title+' '+x}))});
  saved.set(x,userWorkspace);
  sql.prepare('INSERT INTO workspaces VALUES (?,?,?,?)').run(x,JSON.stringify(userWorkspace),1,'2026-12-04');
  sql.prepare('INSERT INTO memberships (owner_id,stripe_customer_id) VALUES (?,?)').run(x,'cus_'+x);
  states.set('cus_'+x,[{status:'active',cancel_at_period_end:false,
   items:{data:[{price:{id:x==='a'?'price_month':'price_year'},current_period_end:end}]},latest_invoice:{status:'paid'}}]);
 }
 return {env,sql,states,event,saved,end};
}
async function remainsFreeReadable(ctx,user){
 assert.equal((await membershipFor(req(user),ctx.env)).kind,'free');
 const result=await(await workspaceAPI(req(user),ctx.env)).json();
 assert.deepEqual(result.workspace,ctx.saved.get(user));
 assert.equal(parseWorkspaceBackup(workspaceBackup(result.workspace)).saved.length,11);
 assert.match(portfolioMarkdown(result.workspace),new RegExp('Fictional refund reflection '+user));
 const add={...result.workspace,saved:[...result.workspace.saved,{id:'MED:90',pmid:'90',title:'New fictional paper'}]};
 assert.equal((await workspaceAPI(req(user,'PUT',{accountId:user,revision:result.revision,workspace:add}),ctx.env)).status,402);
}
test('scheduled cancellation stays Paid until the paid period ends, then retains Free access and exports',async t=>{
 const x=setup(t);await x.event('invoice.paid','cus_b');
 assert.equal((await membershipFor(req('b'),x.env)).kind,'paid');
 x.states.get('cus_b')[0].cancel_at_period_end=true;
 await x.event('customer.subscription.updated','cus_b',{cancel_at_period_end:true});
 assert.equal((await membershipFor(req('b'),x.env)).kind,'paid');
 assert.equal((await membershipFor(req('b'),x.env,x.end*1000+1)).kind,'free');
 x.states.set('cus_b',[]);
 await x.event('customer.subscription.deleted','cus_b');
 await remainsFreeReadable(x,'b');
});
test('full refunds are isolated, replay-safe and do not erase or reopen held work',async t=>{
 const x=setup(t);
 for(const c of ['a','b'])await x.event('invoice.paid','cus_'+c);
 await x.event('charge.refunded','cus_a',{refunded:false});
 assert.equal((await membershipFor(req('a'),x.env)).kind,'paid');
 await x.event('charge.refunded','cus_a',{refunded:true},'evt_exact_refund');
 await x.event('charge.refunded','cus_a',{refunded:true},'evt_exact_refund');
 assert.equal(x.sql.prepare("SELECT COUNT(*) AS n FROM billing_events WHERE event_id='evt_exact_refund'").get().n,1);
 await x.event('invoice.paid','cus_a');
 await remainsFreeReadable(x,'a');
 assert.equal((await membershipFor(req('b'),x.env)).kind,'paid');
 await x.event('charge.refunded','cus_b',{refunded:true});
 await remainsFreeReadable(x,'b');
});

test('portal cancel_at with false flag preserves the paid term, then Free reading and exports',async t=>{
 const x=setup(t);await x.event('invoice.paid','cus_a');
 const s=x.states.get('cus_a')[0];
 s.cancel_at=x.end;
 await x.event('customer.subscription.updated','cus_a',{status:'active',cancel_at:s.cancel_at,cancel_at_period_end:false});
 assert.equal((await membershipFor(req('a'),x.env)).kind,'paid');
 assert.equal((await membershipFor(req('a'),x.env,x.end*1000+1)).kind,'free');
 x.states.set('cus_a',[]);
 await x.event('customer.subscription.deleted','cus_a');
 await remainsFreeReadable(x,'a');
});
