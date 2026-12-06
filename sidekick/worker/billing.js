import Stripe from 'stripe';
import {billingReady,billingConfigured,memberJSON,signedOwner,sameOrigin,memberRow,membershipFor} from './membership.js';
import {plusPrices} from '../web/plans.js';
import {captureCancellationNotice} from './billing-cancellation-notices.js';
const idOf=x=>typeof x==='string'?x:x?.id;
const stripeClient=env=>new Stripe(env.STRIPE_SECRET_KEY,{apiVersion:'2026-11-18.endive',httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:1,timeout:10000});
async function verifyStripeAccount(stripe,env){const account=await stripe.accounts.retrieve();if(account.id!==env.STRIPE_ACCOUNT_ID)throw Error('Stripe account does not match this app.');}
const acceptedTypes=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused','customer.subscription.resumed','invoice.paid','invoice.payment_failed','charge.dispute.created','charge.refunded','radar.early_fraud_warning.created']);
async function fingerprint(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');}
async function readBounded(request,limit){const reader=request.body?.getReader();if(!reader)throw Error('Missing body');let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error('Request too large');}chunks.push(value);}const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}return new TextDecoder().decode(bytes);}
export async function reconcileCustomer(stripe,env,customer,event){
 const checked=Date.now(),row=await env.DB.prepare('SELECT * FROM memberships WHERE stripe_customer_id = ?').bind(customer).first();if(!row)return {hasSubscription:false};
 const subscriptions=await stripe.subscriptions.list({customer,status:'all',limit:100,expand:['data.latest_invoice']});
 if(subscriptions.has_more!==false||!Array.isArray(subscriptions.data)||subscriptions.data.length>100)throw Error('Unexpected subscription volume');
 let until=0,hasSubscription=false;
 for(const sub of subscriptions.data){
  if(!sub||!Array.isArray(sub.items?.data)||sub.items.has_more===true||
     (sub.customer!=null&&idOf(sub.customer)!==customer)||
     (typeof sub.livemode==='boolean'&&sub.livemode!==(env.STRIPE_MODE==='live')))
   throw Error('Subscription readback was incomplete or did not match.');
  const relevant=(sub.items?.data||[]).some(item=>[env.STRIPE_PLUS_MONTHLY_PRICE,env.STRIPE_PLUS_ANNUAL_PRICE].includes(idOf(item.price)));
  if(relevant&&!['canceled','incomplete_expired'].includes(sub.status))hasSubscription=true;
  if(sub.status!=='active'||sub.pause_collection)continue;
  const invoice=sub.latest_invoice;
  // Do not grant from the return URL, unpaid/incomplete Checkout or an active
  // status without a paid invoice for the configured product/price.
  if(!invoice||typeof invoice==='string'||invoice.status!=='paid')continue;
  for(const item of sub.items?.data||[]){
   if(![env.STRIPE_PLUS_MONTHLY_PRICE,env.STRIPE_PLUS_ANNUAL_PRICE].includes(idOf(item.price)))continue;
   const periodEnd=item.current_period_end??sub.current_period_end;
   if(!Number.isSafeInteger(periodEnd)||periodEnd<=0||!Number.isSafeInteger(periodEnd*1000))
    throw Error('Stripe did not confirm a valid paid period.');
   until=Math.max(until,periodEnd*1000);
  }
 }
 await env.DB.prepare('UPDATE memberships SET paid_until = ?, checked_at = ? WHERE owner_id = ? AND stripe_customer_id = ? AND risk_hold = 0 AND checked_at <= ? RETURNING owner_id').bind(until,checked,row.owner_id,customer,checked).first();
 if(event)await captureCancellationNotice(env,event,row,customer,subscriptions.data,checked);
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
  else await reconcileCustomer(stripe,env,customer,event);
 }
 // Only event ID/time are retained, never payment/card or complete event data.
 await env.DB.prepare('INSERT INTO billing_events (event_id, received_at) VALUES (?, ?) ON CONFLICT(event_id) DO NOTHING RETURNING event_id').bind(event.id,Date.now()).first();
}
// Stripe requires expiry at least 30 minutes after its server creates the session.
const checkoutLifetimeSeconds=35*60;
const pendingPrefix='pending-checkout-v1:';
const checkoutPriceId=(env,interval)=>interval==='monthly'?env.STRIPE_PLUS_MONTHLY_PRICE:env.STRIPE_PLUS_ANNUAL_PRICE;

async function verifyCheckoutPrice(stripe,env,interval,priceId){
 if(priceId!==checkoutPriceId(env,interval))throw Error('Pinned Checkout price no longer matches configuration');
 const price=await stripe.prices.retrieve(priceId);
 if(!price.active||price.currency!=='gbp'||price.unit_amount!==plusPrices[interval].amount||price.recurring?.interval!==(interval==='monthly'?'month':'year')||price.recurring?.interval_count!==1||price.tax_behavior!=='inclusive'||price.livemode!==(env.STRIPE_MODE==='live'))throw Error('Price configuration mismatch');
}

function pendingCheckout(value){
 if(!value.startsWith(pendingPrefix))return null;
 const intent=JSON.parse(value.slice(pendingPrefix.length));
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(intent.id)||!['monthly','annual'].includes(intent.interval)
   ||typeof intent.price!=='string'||typeof intent.origin!=='string'||!Number.isSafeInteger(intent.trialEnd)||intent.trialEnd<0)throw Error('Invalid pending Checkout');
 return intent;
}

async function replaceCheckout(env,owner,row,value,until){
 return env.DB.prepare('UPDATE memberships SET checkout_session_id = ?, checkout_until = ? WHERE owner_id = ? AND stripe_customer_id = ? AND checkout_session_id IS ? AND checkout_until IS ? AND risk_hold = 0 RETURNING owner_id')
  .bind(value,until,owner,row.stripe_customer_id,row.checkout_session_id,row.checkout_until).first();
}

async function startCheckout(stripe,env,owner,url,interval,row,initialPrice){
 // Store the intent before contacting Stripe. Concurrent tabs elect one interval;
 // a lost response can be replayed using exactly the same key AND parameter values.
 let intent, marker, until;
 for(let attempt=0;attempt<4;attempt++){
  if(!row||row.risk_hold)throw Error('Checkout is not available for this account');
  const now=Date.now();
  if(row.checkout_session_id&&row.checkout_until>now){
   intent=pendingCheckout(row.checkout_session_id);
   if(intent){marker=row.checkout_session_id;until=row.checkout_until;break;}
   const existing=await stripe.checkout.sessions.retrieve(row.checkout_session_id);
   if(existing.status==='open')return memberJSON({url:existing.url});
   if(existing.status==='complete')return memberJSON({error:'Checkout is processing. Refresh plan status before trying again.'},409);
   if(existing.status!=='expired')throw Error('Unrecognised Checkout status');
  }
  intent={id:crypto.randomUUID(),interval,price:initialPrice,origin:url.origin,trialEnd:row.trial_ends_at>now+48*3600000?Math.floor(row.trial_ends_at/1000):0};
  marker=pendingPrefix+JSON.stringify(intent);
  until=(Math.floor(now/1000)+checkoutLifetimeSeconds)*1000;
  if(await replaceCheckout(env,owner,row,marker,until)){row={...row,checkout_session_id:marker,checkout_until:until};break;}
  row=await memberRow(env,owner);intent=null;
 }
 if(!intent||row.checkout_session_id!==marker||row.checkout_until!==until||intent.origin!==url.origin||until<=Date.now())throw Error('Checkout intent is unavailable');
 if(intent.interval!==interval||intent.price!==initialPrice)await verifyCheckoutPrice(stripe,env,intent.interval,intent.price);
 const subData={billing_mode:{type:'flexible'}};if(intent.trialEnd)subData.trial_end=intent.trialEnd;
 const identifier=Array.from(intent.id.slice(0,8),n=>String.fromCharCode(97+Number.parseInt(n,16))).join('');
 const session=await stripe.checkout.sessions.create({mode:'subscription',customer:row.stripe_customer_id,line_items:[{price:intent.price,quantity:1}],subscription_data:subData,success_url:`${intent.origin}/#plans`,cancel_url:`${intent.origin}/#plans`,expires_at:until/1000,integration_identifier:'physiosidekick_plus_'+identifier},{idempotencyKey:`physiosidekick-checkout-${await fingerprint(owner)}-${intent.id}`});
 if(!session.id||session.status!=='open'||!session.url||session.expires_at*1000!==until||until<=Date.now())throw Error('Checkout session is no longer open');
 if(!await replaceCheckout(env,owner,row,session.id,until)){
  const latest=await memberRow(env,owner);
  if(latest?.checkout_session_id!==session.id||latest.checkout_until!==until||latest.risk_hold)throw Error('Checkout state changed');
 }
 return memberJSON({url:session.url});
}

export async function billingAPI(request,env,clientFactory=stripeClient,qa={}){
 const url=new URL(request.url);
 if(request.method!=='POST')return memberJSON({error:'Use POST'},405);
 if(!['/api/billing/checkout','/api/billing/portal','/api/billing/webhook'].includes(url.pathname))return memberJSON({error:'Not found'},404);
 // Closing new sales must never prevent existing subscribers cancelling or
 // stop processing renewals, refunds and cancellation notifications.
 const available=url.pathname==='/api/billing/checkout'?billingReady(env):billingConfigured(env);
 if(!env.DB||!available)return memberJSON({error:'Paid subscriptions are not open yet. No payment has been taken.'},503);
 if(url.pathname==='/api/billing/webhook'){
  try{
   const stripe=clientFactory(env);
   const raw=await readBounded(request,1024*1024);
   const event=await stripe.webhooks.constructEventAsync(raw,request.headers.get('stripe-signature')||'',env.STRIPE_WEBHOOK_SECRET,300,Stripe.createSubtleCryptoProvider());
   if(event.livemode!==(env.STRIPE_MODE==='live'))return memberJSON({error:'Billing mode mismatch'},400);
   await verifyStripeAccount(stripe,env);
   await processBillingEvent(event,stripe,env);return memberJSON({received:true});
  }catch{return memberJSON({error:'Billing event could not be verified or processed. Retry delivery.'},400);}
 }
 const owner=signedOwner(request);if(!owner)return memberJSON({error:'Sign in before managing a subscription.'},401);
 if(!sameOrigin(request))return memberJSON({error:'Request origin does not match.'},403);
 let phase='membership_storage';
 try{
  let row=await memberRow(env,owner);
  if(url.pathname==='/api/billing/portal'){
   if(!row?.stripe_customer_id)return memberJSON({error:'No billing account is linked to this account.'},409);
   phase='account';const stripe=clientFactory(env);await verifyStripeAccount(stripe,env);
   phase='portal';const portal=await stripe.billingPortal.sessions.create({customer:row.stripe_customer_id,configuration:env.STRIPE_PORTAL_CONFIGURATION,return_url:`${url.origin}/#plans`});
   if(env.STRIPE_MODE==='test'&&/^[a-f0-9]{24}$/.test(qa.fixtureRun??'')&&owner==='billing-qa-'+qa.fixtureRun&&typeof qa.onPortalCreated==='function'){
    qa.onPortalCreated(portal,row.stripe_customer_id);
   }
   return memberJSON({url:portal.url});
  }
  if(url.pathname!=='/api/billing/checkout')return memberJSON({error:'Not found'},404);
  let body;try{body=JSON.parse(await readBounded(request,1024));}catch{return memberJSON({error:'Choose monthly or annual billing.'},400);}
  if(!['monthly','annual'].includes(body?.interval))return memberJSON({error:'Choose monthly or annual billing.'},400);
  if(row?.risk_hold)return memberJSON({error:'Your billing account needs review before another subscription.'},409);
  phase='account';const stripe=clientFactory(env);await verifyStripeAccount(stripe,env);
  phase='price';const priceId=checkoutPriceId(env,body.interval);
  await verifyCheckoutPrice(stripe,env,body.interval,priceId);
  if(!row){
   phase='membership_storage';
   // In an individual-account preview, an account may have closed while
   // Stripe's read-only checks were in flight. Do not recreate its billing row.
   if(env.ACCOUNT_MODE==='multi')await env.DB.prepare(`INSERT INTO memberships (owner_id)
     SELECT id FROM accounts WHERE id = ? AND disabled_at IS NULL ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id`).bind(owner).first();
   else await env.DB.prepare('INSERT INTO memberships (owner_id) VALUES (?) ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id').bind(owner).first();
   row=await memberRow(env,owner);
   if(!row||row.risk_hold)return memberJSON({error:'Your billing account needs review before another subscription.'},409);
  }
  if(!row.stripe_customer_id){
   phase='customer';
   const fixture=/^[a-f0-9]{24}$/.test(qa.fixtureRun??'')&&env.STRIPE_MODE==='test'&&owner==='billing-qa-'+qa.fixtureRun;
   const customer=await stripe.customers.create(fixture?{metadata:{sidekick_qa_run:qa.fixtureRun}}:{}, {idempotencyKey:`physiosidekick-customer-${await fingerprint(owner)}`});
   await env.DB.prepare('UPDATE memberships SET stripe_customer_id = ? WHERE owner_id = ? AND stripe_customer_id IS NULL RETURNING owner_id').bind(customer.id,owner).first();row=await memberRow(env,owner);
  }
  phase='subscription_lookup';const current=await reconcileCustomer(stripe,env,row.stripe_customer_id);row=await memberRow(env,owner);
  if(current.hasSubscription)return memberJSON({error:'You already have a subscription or payment in progress. Use Manage subscription.'},409);
  phase='checkout';return await startCheckout(stripe,env,owner,url,body.interval,row,priceId);
 }catch(error){
  if(env.STRIPE_MODE==='test'&&owner==='billing-qa-'+qa.fixtureRun&&typeof qa.onFailure==='function'){
   try{qa.onFailure(phase,error);}catch{}
  }
  return memberJSON({error:'Billing could not complete this request. No access has been granted; check plan status before retrying.'},503);}
}
