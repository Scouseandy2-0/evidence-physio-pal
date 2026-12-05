// Signed synthetic events enter through the actual Worker billing HTTP handler.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import Stripe from 'stripe';
import {billingAPI} from '../worker/billing.js';
import {buildWebhookHandler} from '../scripts/check-stripe-cancellation-email.mjs';
import {composeCancellationNotice,verifyPendingCancellationNotices} from '../worker/billing-cancellation-notices.js';

const run = 'baafbbaafbbaafbbaafbbaaf', otherRun = 'b'.repeat(24), secret = 'whsec_fixture_only';
const schema = readFileSync(new URL('../qa/billing-cancellation-notice-schema.sql', import.meta.url), 'utf8');
function fixture(t, {withSchema=true, feature=true, ownerRun=run}={}) {
  const db = new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const path = new URL('../drizzle/', import.meta.url);
  for (const f of readdirSync(path).filter(f=>f.endsWith('.sql')&&!f.startsWith('0009')).sort()) db.exec(readFileSync(new URL(f,path),'utf8'));
  if (withSchema) db.exec(schema);
  const DB = { prepare:q => ({bind:(...args)=>({
    first:async()=>db.prepare(q).get(...args), all:async()=>({results:db.prepare(q).all(...args)})
  })}) };
  const end = Math.floor(Date.now()/1000)+86400;
  const owner = 'billing-qa-'+ownerRun, customer = 'cus_cancel_notice';
  const env = {DB,STRIPE_MODE:'test',STRIPE_SECRET_KEY:'rk_test_fixture',STRIPE_ACCOUNT_ID:'acct_fixture',
    STRIPE_WEBHOOK_SECRET:secret,STRIPE_PLUS_MONTHLY_PRICE:'price_m',STRIPE_PLUS_ANNUAL_PRICE:'price_y',
    STRIPE_PORTAL_CONFIGURATION:'bpc_fixture',PLUS_BILLING_ENABLED:'true', PLUS_MERCHANT_READY:'true',
    STRIPE_BILLING_NOTICE_QA:feature?'true':'false',STRIPE_BILLING_NOTICE_QA_RUN:run};
  db.prepare('INSERT INTO memberships (owner_id, stripe_customer_id) VALUES (?,?)').run(owner,customer);
  const sub = {id:'sub_cancel_notice',customer,livemode:false,metadata:{sidekick_qa_run:run},status:'active',
    cancel_at_period_end:false,cancel_at:end,items:{data:[{current_period_end:end,price:{id:'price_m'}}]},
    latest_invoice:{status:'paid'}};
  const states = {sub:structuredClone(sub),account:'acct_fixture'};
  const stripe = {webhooks:Stripe.webhooks,accounts:{retrieve:async()=>({id:states.account})},
    subscriptions:{list:async()=>({data:[states.sub],has_more:false})}};
  const now = Math.floor(Date.now()/1000);
  const send = async (id, {created=now, object=sub, type='customer.subscription.updated', live=false, signed=true}={}) => {
    const payload = JSON.stringify({id:'evt_'+id, created,type,livemode:live,data:{object}});
    const sig = signed ? Stripe.webhooks.generateTestHeaderString({payload,secret}):'nope';
    return billingAPI(new Request('https://example.invalid/api/billing/webhook',{
      method:'POST',body:payload,headers:{'stripe-signature':sig}}),env,()=>stripe);
  };
  const queued = ()=>db.prepare('SELECT status FROM billing_cancel_notices ORDER BY rowid').all().map(x=>x.status);
  return {env,db,states,sub,end,now,send,queued,stripe};
}

test('message is durable plain text, UK timed, explicit about access and separate from refunds',()=>{
  const january = composeCancellationNotice(Date.parse('2027-01-04T08:00:00Z')/1000);
  assert.match(january.subject,/won’t renew/);
  assert.match(january.text,/Monday,? 4 January 2027.*08:00.*GMT/);
  assert.match(january.text,/readable and exportable/);
  assert.match(january.text,/above that limit/);
  assert.match(january.text,/doesn’t close your account or issue a refund/);
  const july=composeCancellationNotice(Date.parse('2027-07-04T08:00:00Z')/1000);
  assert.match(july.text,/09:00.*BST/);
  assert.throws(()=>composeCancellationNotice('2027-01-04'));
});
test('real handler verifies sandbox signature and readback, then durable dedupe across actionable duplicates',async t=>{
  const f=fixture(t);
  assert.equal((await f.send('forged',{signed:false})).status,400);
  assert.equal((await f.send('live',{live:true})).status,400);
  f.states.account='acct_other';
  assert.equal((await f.send('wrongaccount')).status,400);
  assert.deepEqual(f.queued(),[]);
  f.states.account='acct_fixture';
  assert.equal((await f.send('example')).status,200);
  assert.equal((await f.send('example')).status,200);
  assert.equal((await f.send('different',{created:f.now+1})).status,200);
  assert.deepEqual(f.queued(),['pending']);
  assert.equal(f.db.prepare('SELECT paid_until FROM memberships').get().paid_until,f.end*1000);
  const columns=f.db.prepare('PRAGMA table_info(billing_cancel_notices)').all().map(x=>x.name);
  assert.deepEqual(columns,['fixture_run','subscription_id','source_event_id','scheduled_end','status']);
});
test('late cancellation after an undo does not send; a new stop-renewal occurrence queues separately',async t=>{
  const f=fixture(t);
  assert.equal((await f.send('first')).status,200);
  f.states.sub.cancel_at=null;
  assert.equal((await f.send('undone',{created:f.now+2,object:f.states.sub})).status,200);
  assert.equal((await f.send('late',{created:f.now+1})).status,200);
  assert.deepEqual(f.queued(),['withdrawn']);
  f.states.sub.cancel_at=f.end;
  assert.equal((await f.send('restarted',{created:f.now+3})).status,200);
  assert.equal((await f.send('outoforder',{created:f.now+1})).status,200);
  assert.deepEqual(f.queued(),['withdrawn','pending']);
});
test('unpaid, unrelated, premature or historical snapshots cannot enqueue',async t=>{
  const f=fixture(t);
  f.states.sub.latest_invoice.status='open';
  await f.send('unpaid');
  f.states.sub=structuredClone(f.sub);
  await f.send('wrongmetadata',{object:{...f.sub,metadata:{sidekick_qa_run:otherRun}}});
  await f.send('notsubscription',{type:'invoice.paid'});
  await f.send('wrongcustomer',{object:{...f.sub,customer:'cus_someone_else'}});
  const wrongPlan=structuredClone(f.sub);
  wrongPlan.items.data[0].price.id='price_y';
  await f.send('wrongplan',{object:wrongPlan});
  f.states.sub.cancel_at=f.end-24;
  await f.send('early',{object:f.states.sub});
  f.states.sub.cancel_at=null;
  await f.send('stale');
  assert.deepEqual(f.queued(),[]);
});
test('retains billing behavior without QA schema or matching owner',async t=>{
  const off=fixture(t,{withSchema:false,feature:false});
  const other=fixture(t,{withSchema:false,ownerRun:otherRun});
  assert.equal((await off.send('off')).status,200);
  assert.equal((await other.send('differentowner')).status,200);
  assert.deepEqual(await verifyPendingCancellationNotices(off.env),{verified:0});
});
test('queue failure remains retryable, successful dry run is idempotent without transport',async t=>{
  const f=fixture(t,{withSchema:false});
  assert.equal((await f.send('retry')).status,400);
  assert.equal(f.db.prepare('SELECT COUNT(*) AS n FROM billing_events').get().n,0);
  f.db.exec(schema);
  assert.equal((await f.send('retry')).status,200);
  const dry=await Promise.all([verifyPendingCancellationNotices(f.env),verifyPendingCancellationNotices(f.env)]);
  assert.equal(dry.reduce((n,row)=>n+row.verified,0),1);
  assert.deepEqual(await verifyPendingCancellationNotices(f.env),{verified:0});
  assert.deepEqual(f.queued(),['dry_run_verified']);
});
test('expired and withdrawn messages never verify; another fixture cannot see queue entries',async t=>{
  const f=fixture(t);
  await f.send('old');
  assert.deepEqual(await verifyPendingCancellationNotices(f.env,(f.end+1)*1000),{verified:0});
  assert.deepEqual(await verifyPendingCancellationNotices({...f.env,STRIPE_BILLING_NOTICE_QA_RUN:otherRun}),{verified:0});
  f.states.sub.cancel_at=null;
  await f.send('undo',{created:f.now+1,object:f.states.sub});
  assert.deepEqual(await verifyPendingCancellationNotices(f.env),{verified:0});
  assert.deepEqual(f.queued(),['withdrawn']);
});

test('local forwarding handler checks the actual signed webhook before queuing and ignores unrelated snapshots',async t=>{
 const f=fixture(t);
 const incoming=buildWebhookHandler(f.env,f.stripe,()=>f.sub.customer,()=>f.sub.id,run);
 const payload=JSON.stringify({type:'customer.subscription.updated',id:'evt_forwarded',created:f.now,livemode:false,data:{object:f.sub}});
 assert.equal((await incoming(payload,'wrong')).status,400);
 assert.equal((await incoming(payload.replace(f.sub.id,'sub_other'),'wrong')).status,204);
 assert.deepEqual(f.queued(),[]);
 const signature=Stripe.webhooks.generateTestHeaderString({payload,secret});
 assert.equal((await incoming(payload,signature)).status,200);
 assert.equal((await incoming(payload,signature)).status,200);
 assert.deepEqual(f.queued(),['pending']);
});
