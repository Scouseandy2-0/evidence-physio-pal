// Disposable loopback collector. No cloud deployment, real account database,
// credential persistence, email transport, Checkout or public billing route.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import Stripe from 'stripe';
import {billingAPI,processBillingEvent} from '../worker/billing.js';
import {membershipFor} from '../worker/membership.js';
import {sandboxAccount} from '../scripts/stripe-clock-lifecycle.mjs';
import {assertClockTransport,isSandboxCliTransport} from '../scripts/stripe-cli-sandbox-transport.mjs';
const types=new Set(['invoice.paid','invoice.payment_failed','customer.subscription.deleted']);
const id=x=>typeof x==='string'?x:x?.id;
export async function createStripeClockHandler({stripe,key,run,approval,webhookSecret,eventSource='synthetic-local'}){
 assert.equal(approval?.executeSandboxLifecycle,true);assert.equal(approval.profile,'physiosidekick-qa');assert.equal(approval.account,sandboxAccount);
 assertClockTransport(stripe,key);assert.match(run??'',/^[a-f0-9]{24}$/);
 const cliOAuth=isSandboxCliTransport(stripe);
 assert.ok(['synthetic-local','stripe-cli-forwarded'].includes(eventSource));
 const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../drizzle/0001_clean_lilith.sql',import.meta.url),'utf8'));
 const DB={prepare:query=>({bind:(...args)=>({first:async()=>sql.prepare(query).get(...args)??null})})};
 let secret=null,bound=null,stopped=false,queue=Promise.resolve();const deliveries=new Map();
 const setSigningSecret=value=>{assert.equal(secret,null);assert.match(value??'',/^whsec_[A-Za-z0-9_]{1,240}$/);secret=value;};
 if(webhookSecret)setSigningSecret(webhookSecret);
 let origin;const owner='billing-clock-fixture-'+run;
 const env={DB,ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'unused-fixture-admin',STRIPE_MODE:'test',STRIPE_ACCOUNT_ID:sandboxAccount,
  STRIPE_SECRET_KEY:key,STRIPE_PORTAL_CONFIGURATION:'bpc_unused_loopback',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'};
 const receive=async(req,res)=>{
  try{
   if(stopped||req.method!=='POST'||req.url!=='/api/billing/webhook'||req.headers.host!==new URL(origin).host||!bound||!secret){res.writeHead(404);res.end();return;}
   let length=0;const chunks=[];
   for await(const chunk of req){length+=chunk.length;if(length>1024*1024){res.writeHead(413);res.end();return;}chunks.push(chunk);}
   const raw=Buffer.concat(chunks).toString('utf8'),signature=req.headers['stripe-signature'];
   const event=await stripe.webhooks.constructEventAsync(raw,signature??'',secret,300,Stripe.createSubtleCryptoProvider());
   assert.equal(event.livemode,false);
   if(!types.has(event.type)||id(event.data?.object?.customer)!==bound.customer){res.writeHead(202);res.end();return;}
   assert.match(event.id,/^evt_[A-Za-z0-9_]+$/);
   const subscription=id(event.type==='customer.subscription.deleted'?event.data.object:event.data.object.parent?.subscription_details?.subscription??event.data.object.subscription);
   assert.match(subscription??'',/^sub_[A-Za-z0-9_]+$/);
   // A signed event from the same customer must still belong to this one
   // marked subscription; unrelated events never enter the local journal.
   const verified=await stripe.subscriptions.retrieve(subscription);
   assert.equal(verified.livemode,false);assert.equal(id(verified.customer),bound.customer);assert.equal(verified.metadata?.sidekick_qa_run,run);
   if(!deliveries.has(event.id))assert.ok(deliveries.size<32);
   const billingEnv={...env,STRIPE_WEBHOOK_SECRET:secret,STRIPE_PLUS_MONTHLY_PRICE:bound.monthly,STRIPE_PLUS_ANNUAL_PRICE:bound.annual};
   if(cliOAuth){
    // OAuth is used only by this disposable collector, never the production
    // billing route. No dummy API key or bypass of its key gate is introduced.
    // Verify the genuine signature above and exact account, then execute the
    // unchanged application reconciler and duplicate-event journal directly.
    assert.equal((await stripe.accounts.retrieve()).id,sandboxAccount);
    await processBillingEvent(event,stripe,billingEnv);
   }else{
    const response=await billingAPI(new Request(origin+'/api/billing/webhook',{method:'POST',headers:{'stripe-signature':signature},body:raw}),billingEnv,()=>stripe);
    assert.equal(response.status,200);
   }
   const recorded=sql.prepare('SELECT event_id FROM billing_events WHERE event_id=?').get(event.id);assert.ok(recorded);
   deliveries.set(event.id,{event,signature,raw,subscription});res.writeHead(200,{'content-type':'application/json'});res.end('{"received":true}');
  }catch{res.writeHead(400);res.end('{"error":"Unverified fixture delivery"}');}
 };
 const server=createServer((req,res)=>{queue=queue.then(()=>receive(req,res));});
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok);});origin='http://127.0.0.1:'+server.address().port;
 const signed=entry=>({event:structuredClone(entry.event),signatureVerified:true,providerDelivery:eventSource==='stripe-cli-forwarded',storageReconciled:true});
 return {
  origin,setSigningSecret,
  ready:async()=>({origin,profile:'physiosidekick-qa',account:sandboxAccount,disposableStorage:!stopped,signatureVerification:!!secret,eventSource,providerEmailDisabled:true,emailHandlersDisabled:true,applicationBoundary:cliOAuth?'signed-loopback-application-reconciler':'billing-api-route'}),
  async bindFixture(value){
   assert.equal(stopped,false);assert.equal(bound,null);assert.equal(value.run,run);
   assert.match(value.customer,/^cus_[A-Za-z0-9_]+$/);assert.match(value.clock,/^clock_[A-Za-z0-9_]+$/);
   for(const price of [value.monthly,value.annual])assert.match(price,/^price_[A-Za-z0-9_]+$/);
   bound={...value};sql.prepare('INSERT INTO memberships(owner_id,stripe_customer_id,paid_until) VALUES(?,?,0)').run(owner,bound.customer);
  },
  async signedEvent(query){
   assert.equal(stopped,false);assert.equal(query.customer,bound?.customer);assert.equal(query.clock,bound?.clock);
   for(let i=0;i<300;i++){
    const found=[...deliveries.values()].find(x=>x.event.type===query.type&&x.subscription===query.subscription&&x.event.data.object.id===(query.invoice??query.subscription));
    if(found)return signed(found);await new Promise(r=>setTimeout(r,100));if(stopped)throw Error('Handler stopped');
   }throw Error('Signed fixture event not observed');
  },
  async membershipAt(at){
   assert.equal(stopped,false);assert.ok(Number.isSafeInteger(at)&&at>=0);assert.ok(bound);
   const request=new Request(origin+'/api/membership',{headers:{'oai-authenticated-user-id':owner,'oai-authenticated-user-email':'fictional@example.invalid'}});
   const membership=await membershipFor(request,env,at),row=sql.prepare('SELECT paid_until FROM memberships WHERE owner_id=?').get(owner);
   return {kind:membership.kind,paidThrough:Number(row.paid_until)||0};
  },
  async replay(eventId){
   assert.equal(stopped,false);const entry=deliveries.get(eventId);assert.ok(entry);
   // Reuse the actual raw signed snapshot within its original signature
   // tolerance. Never fabricate a fresh signature or claim provider redelivery.
   const response=await fetch(origin+'/api/billing/webhook',{method:'POST',headers:{'stripe-signature':entry.signature},body:entry.raw});assert.equal(response.status,200);
   return {eventId,originalSignedPayload:true,signatureVerified:true};
  },
  async stop(){
   if(stopped)return;stopped=true;await new Promise(r=>server.close(r));await queue;
   deliveries.clear();bound=null;secret=null;sql.close();
  }
 };
}
