import Stripe from 'stripe';
import {billingReady,billingConfigured,memberJSON,signedOwner,sameOrigin,memberRow,membershipFor} from './membership.js';
import {plusPrices} from '../web/plans.js';
const idOf=x=>typeof x==='string'?x:x?.id;
const stripeClient=env=>new Stripe(env.STRIPE_SECRET_KEY,{apiVersion:'2026-11-18.endive',httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:1,timeout:10000});
async function verifyStripeAccount(stripe,env){const account=await stripe.accounts.retrieve();if(account.id!==env.STRIPE_ACCOUNT_ID)throw Error('Stripe account does not match this app.');}
const acceptedTypes=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused','customer.subscription.resumed','invoice.paid','invoice.payment_failed','charge.dispute.created','charge.refunded','radar.early_fraud_warning.created']);
async function fingerprint(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');}
async function readBounded(request,limit){const reader=request.body?.getReader();if(!reader)throw Error('Missing body');let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error('Request too large');}chunks.push(value);}const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}return new TextDecoder().decode(bytes);}
export async function reconcileCustomer(stripe,env,customer){
 const checked=Date.now(),row=await env.DB.prepare('SELECT * FROM memberships WHERE stripe_customer_id = ?').bind(customer).first();if(!row)return {hasSubscription:false};
 const subscriptions=await stripe.subscriptions.list({customer,status:'all',limit:100,expand:['data.latest_invoice']});
 if(subscriptions.has_more)throw Error('Unexpected subscription volume');
 let until=0,hasSubscription=false;
 for(const sub of subscriptions.data){
  const relevant=(sub.items?.data||[]).some(item=>[env.STRIPE_PLUS_MONTHLY_PRICE,env.STRIPE_PLUS_ANNUAL_PRICE].includes(idOf(item.price)));
  if(relevant&&!['canceled','incomplete_expired'].includes(sub.status))hasSubscription=true;
  if(sub.status!=='active'||sub.pause_collection)continue;
  const invoice=sub.latest_invoice;
  // Do not grant from the return URL, unpaid/incomplete Checkout or an active
  // status without a paid invoice for the configured product/price.
  if(!invoice||typeof invoice==='string'||invoice.status!=='paid')continue;
  for(const item of sub.items?.data||[]){
   if(![env.STRIPE_PLUS_MONTHLY_PRICE,env.STRIPE_PLUS_ANNUAL_PRICE].includes(idOf(item.price)))continue;
   until=Math.max(until,Number(item.current_period_end||sub.current_period_end||0)*1000);
  }
 }
 await env.DB.prepare('UPDATE memberships SET paid_until = ?, checked_at = ? WHERE owner_id = ? AND checked_at <= ? RETURNING owner_id').bind(until,checked,row.owner_id,checked).first();
 return {hasSubscription};
}
export async function processBillingEvent(event,stripe,env){
 if(!acceptedTypes.has(event.type))return;
 const seen=await env.DB.prepare('SELECT event_id FROM billing_events WHERE event_id = ?').bind(event.id).first();if(seen)return;
 const object=event.data.object;let customer=idOf(object.customer);
 if(['charge.dispute.created','radar.early_fraud_warning.created'].includes(event.type)){
  const charge=await stripe.charges.retrieve(idOf(object.charge));customer=idOf(charge.customer);
 }
 if(customer){
  const hold=event.type==='charge.dispute.created'||event.type==='radar.early_fraud_warning.created'||(event.type==='charge.refunded'&&object.refunded===true);
  if(hold)await env.DB.prepare('UPDATE memberships SET risk_hold = 1, paid_until = 0 WHERE stripe_customer_id = ? RETURNING owner_id').bind(customer).first();
  else await reconcileCustomer(stripe,env,customer);
 }
 // Only event ID/time are retained, never payment/card or complete event data.
 await env.DB.prepare('INSERT INTO billing_events (event_id, received_at) VALUES (?, ?) ON CONFLICT(event_id) DO NOTHING RETURNING event_id').bind(event.id,Date.now()).first();
}
export async function billingAPI(request,env,clientFactory=stripeClient){
 const url=new URL(request.url);
 if(request.method!=='POST')return memberJSON({error:'Use POST'},405);
 if(!['/api/billing/checkout','/api/billing/portal','/api/billing/webhook'].includes(url.pathname))return memberJSON({error:'Not found'},404);
 // Closing new sales must never prevent existing subscribers cancelling or
 // stop processing renewals, refunds and cancellation notifications.
 const available=url.pathname==='/api/billing/checkout'?billingReady(env):billingConfigured(env);
 if(!env.DB||!available)return memberJSON({error:'Paid subscriptions are not open yet. No payment has been taken.'},503);
 const stripe=clientFactory(env);
 if(url.pathname==='/api/billing/webhook'){
  try{
   const raw=await readBounded(request,1024*1024);
   const event=await stripe.webhooks.constructEventAsync(raw,request.headers.get('stripe-signature')||'',env.STRIPE_WEBHOOK_SECRET,300,Stripe.createSubtleCryptoProvider());
   if(event.livemode!==(env.STRIPE_MODE==='live'))return memberJSON({error:'Billing mode mismatch'},400);
   await verifyStripeAccount(stripe,env);
   await processBillingEvent(event,stripe,env);return memberJSON({received:true});
  }catch{return memberJSON({error:'Billing event could not be verified or processed. Retry delivery.'},400);}
 }
 const owner=signedOwner(request);if(!owner)return memberJSON({error:'Sign in before managing a subscription.'},401);
 if(!sameOrigin(request))return memberJSON({error:'Request origin does not match.'},403);
 try{
  await env.DB.prepare('INSERT INTO memberships (owner_id) VALUES (?) ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id').bind(owner).first();
  let row=await memberRow(env,owner);
  if(url.pathname==='/api/billing/portal'){
   if(!row.stripe_customer_id)return memberJSON({error:'No billing account is linked to this account.'},409);
   await verifyStripeAccount(stripe,env);
   const portal=await stripe.billingPortal.sessions.create({customer:row.stripe_customer_id,configuration:env.STRIPE_PORTAL_CONFIGURATION,return_url:`${url.origin}/#plans`});
   return memberJSON({url:portal.url});
  }
  if(url.pathname!=='/api/billing/checkout')return memberJSON({error:'Not found'},404);
  const body=JSON.parse(await readBounded(request,1024));if(!['monthly','annual'].includes(body.interval))return memberJSON({error:'Choose monthly or annual billing.'},400);
  if(row.risk_hold)return memberJSON({error:'Your billing account needs review before another subscription.'},409);
  await verifyStripeAccount(stripe,env);
  const priceId=body.interval==='monthly'?env.STRIPE_PLUS_MONTHLY_PRICE:env.STRIPE_PLUS_ANNUAL_PRICE;
  const price=await stripe.prices.retrieve(priceId);
  if(!price.active||price.currency!=='gbp'||price.unit_amount!==plusPrices[body.interval].amount||price.recurring?.interval!==(body.interval==='monthly'?'month':'year')||price.recurring?.interval_count!==1||price.tax_behavior!=='inclusive'||price.livemode!==(env.STRIPE_MODE==='live'))throw Error('Price configuration mismatch');
  if(!row.stripe_customer_id){
   const customer=await stripe.customers.create({}, {idempotencyKey:`physiosidekick-customer-${await fingerprint(owner)}`});
   await env.DB.prepare('UPDATE memberships SET stripe_customer_id = ? WHERE owner_id = ? AND stripe_customer_id IS NULL RETURNING owner_id').bind(customer.id,owner).first();row=await memberRow(env,owner);
  }
  const current=await reconcileCustomer(stripe,env,row.stripe_customer_id);row=await memberRow(env,owner);
  if(current.hasSubscription)return memberJSON({error:'You already have a subscription or payment in progress. Use Manage subscription.'},409);
  const bucket=Math.floor(Date.now()/1800000),key=`physiosidekick-checkout-${await fingerprint(owner)}-${bucket}`;
  // Reuse the current open Checkout even if a second tab chooses another interval.
  if(row.checkout_session_id&&row.checkout_until>Date.now()){
   const existing=await stripe.checkout.sessions.retrieve(row.checkout_session_id);
   if(existing.status==='open')return memberJSON({url:existing.url});
   if(existing.status==='complete')return memberJSON({error:'Checkout is processing. Refresh plan status before trying again.'},409);
  }
  const subData={billing_mode:{type:'flexible'}};if(row.trial_ends_at>Date.now()+48*3600000)subData.trial_end=Math.floor(row.trial_ends_at/1000);
  const session=await stripe.checkout.sessions.create({mode:'subscription',customer:row.stripe_customer_id,line_items:[{price:priceId,quantity:1}],subscription_data:subData,success_url:`${url.origin}/#plans`,cancel_url:`${url.origin}/#plans`,expires_at:Math.floor(Date.now()/1000)+1800,integration_identifier:'physiosidekick_plus_'+Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>String.fromCharCode(97+n%26)).join('')},{idempotencyKey:key});
  await env.DB.prepare('UPDATE memberships SET checkout_session_id = ?, checkout_until = ? WHERE owner_id = ? RETURNING owner_id').bind(session.id,session.expires_at*1000,owner).first();
  return memberJSON({url:session.url});
 }catch{return memberJSON({error:'Billing could not complete this request. No access has been granted; check plan status before retrying.'},503);}
}
