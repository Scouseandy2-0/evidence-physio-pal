import {activationCandidate,deploymentBillingGate} from './billing-activation.js';
import {billingSchemaReady,billingSchedulerReadyForPurchase,billingSignal,inspectActivation,withBillingScheduler} from './billing-ops-health.js';
import Stripe from 'stripe';
import {billingReady,billingWebhookConfigured,billingPortalConfigured,memberJSON,signedOwner,sameOrigin,memberRow,membershipFor} from './membership.js';
import {plusPrices} from '../web/plans.js';
import {billingOpsEnabled,durableBillingEvent,runBillingReconciliation} from './billing-ops-reconcile.js';
import {captureCancellationNotice} from './billing-cancellation-notices.js';
const idOf=x=>typeof x==='string'?x:x?.id;
const stripeClient=env=>new Stripe(env.STRIPE_SECRET_KEY,{apiVersion:'2026-11-18.endive',httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:1,timeout:10000});
async function verifyStripeAccount(stripe,env){const account=await stripe.accounts.retrieve();if(account.id!==env.STRIPE_ACCOUNT_ID)throw Error('Stripe account does not match this app.');}
const acceptedTypes=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused','customer.subscription.resumed','invoice.paid','invoice.payment_failed','charge.dispute.created','charge.refunded','radar.early_fraud_warning.created']);
async function fingerprint(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');}
async function readBounded(request,limit){const reader=request.body?.getReader();if(!reader)throw Error('Missing body');let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();throw Error('Request too large');}chunks.push(value);}const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}return new TextDecoder().decode(bytes);}
async function readSubscriptionEntitlement(stripe,env,customer,strict=false){
 const subscriptions=await stripe.subscriptions.list({customer,status:'all',limit:100,expand:['data.latest_invoice']});
 if(subscriptions.has_more!==false||!Array.isArray(subscriptions.data)||subscriptions.data.length>100)throw Error('Unexpected subscription volume');
 let until=0,hasSubscription=false;
 for(const sub of subscriptions.data){
  if(!sub||!Array.isArray(sub.items?.data)||sub.items.has_more===true||
     (strict&&(!sub.id||!sub.customer||typeof sub.livemode!=='boolean'||sub.items.has_more!==false))||
     (sub.customer!=null&&idOf(sub.customer)!==customer)||
     (typeof sub.livemode==='boolean'&&sub.livemode!==(env.STRIPE_MODE==='live')))
   throw Error('Subscription readback was incomplete or did not match.');
  const relevant=(sub.items?.data||[]).some(item=>[env.STRIPE_PLUS_MONTHLY_PRICE,env.STRIPE_PLUS_ANNUAL_PRICE].includes(idOf(item.price)));
  if(relevant&&!['canceled','incomplete_expired'].includes(sub.status))hasSubscription=true;
  if(activationCandidate&&strict&&relevant&&['past_due','unpaid'].includes(sub.status))
   throw Error('A renewal failure is not proof that an earlier paid term ended.');
  if(sub.status!=='active'||sub.pause_collection)continue;
  const invoice=sub.latest_invoice;
  // Do not grant from the return URL, unpaid/incomplete Checkout or an active
  // status without a paid invoice for the configured product/price.
  if(strict&&relevant&&(!invoice||typeof invoice==='string'||typeof invoice.status!=='string'||idOf(invoice.customer)!==customer||invoice.livemode!==(env.STRIPE_MODE==='live')||idOf(invoice.parent?.subscription_details?.subscription??invoice.subscription)!==sub.id))throw Error('Invoice readback is incomplete');
  if(activationCandidate&&strict&&relevant&&invoice.status!=='paid')
   throw Error('Current paid-period coverage has not been established.');
  if(!invoice||typeof invoice==='string'||invoice.status!=='paid')continue;
  for(const item of sub.items?.data||[]){
   if(![env.STRIPE_PLUS_MONTHLY_PRICE,env.STRIPE_PLUS_ANNUAL_PRICE].includes(idOf(item.price)))continue;
   const periodEnd=item.current_period_end??sub.current_period_end;
   if(!Number.isSafeInteger(periodEnd)||periodEnd<=0||!Number.isSafeInteger(periodEnd*1000))
    throw Error('Stripe did not confirm a valid paid period.');
   if(activationCandidate&&strict){
    const periodStart=item.current_period_start,lines=invoice.lines;
    if(!Number.isSafeInteger(periodStart)||periodStart>=periodEnd||!item.id||!lines||lines.has_more!==false||
       !Array.isArray(lines.data)||!lines.data.some(line=>{
        const detail=line?.parent?.subscription_item_details;
        return line?.parent?.type==='subscription_item_details'&&detail?.subscription===sub.id&&detail.subscription_item===item.id&&
         detail.proration===false&&line.pricing?.type==='price_details'&&idOf(line.pricing.price_details?.price)===idOf(item.price)&&
         line.currency==='gbp'&&line.period?.start===periodStart&&line.period?.end===periodEnd;
       }))throw Error('Paid recurring period must be independently linked to the configured item.');
   }
   until=Math.max(until,periodEnd*1000);
  }
 }
 return {paidUntil:until,hasSubscription,subscriptions:subscriptions.data};
}
export async function reconcileCustomer(stripe,env,customer,event){
 const checked=Date.now(),row=await env.DB.prepare('SELECT * FROM memberships WHERE stripe_customer_id = ?').bind(customer).first();if(!row)return {hasSubscription:false};
 const {paidUntil:until,hasSubscription,subscriptions}=await readSubscriptionEntitlement(stripe,env,customer,activationCandidate);
 await env.DB.prepare('UPDATE memberships SET paid_until = ?, checked_at = ? WHERE owner_id = ? AND stripe_customer_id = ? AND risk_hold = 0 AND checked_at <= ? RETURNING owner_id').bind(until,checked,row.owner_id,customer,checked).first();
 if(event)await captureCancellationNotice(env,event,row,customer,subscriptions,checked);
 return {hasSubscription};
}
export async function scheduledBillingOperations(env,clientFactory=stripeClient,options={}){
 return withBillingScheduler(env,async()=>{
  if(!billingOpsEnabled(env))return {enabled:false,settled:0,retried:0,review:0};
  if(!env.DB||!billingWebhookConfigured(env))throw Error('Billing reconciliation not configured');
  const stripe=clientFactory(env);await verifyStripeAccount(stripe,env);
  return runBillingReconciliation(env,customer=>readSubscriptionEntitlement(stripe,env,customer,true),options);
 });
}
async function queueVerifiedBillingEvent(event,stripe,env){
 if(!acceptedTypes.has(event.type))return 'ignored';
 const object=event.data?.object;let customer=idOf(object?.customer);
 if(['charge.dispute.created','radar.early_fraud_warning.created'].includes(event.type)){
  const chargeId=idOf(object?.charge);
  if(typeof chargeId!=='string'||!/^ch_[a-zA-Z0-9_]+$/.test(chargeId))throw Error('Charge reference not recognised');
  const read=await stripe.charges.retrieve(chargeId);
  if(read.id!==chargeId||read.livemode!==event.livemode)throw Error('Charge identity mismatch');
  customer=idOf(read.customer);
 }
 const hold=event.type==='charge.dispute.created'||event.type==='radar.early_fraud_warning.created'||(event.type==='charge.refunded'&&object?.refunded===true);
 return durableBillingEvent(env,event,customer,hold);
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
 if(price.id!==priceId||(env.STRIPE_MODE==='live'&&idOf(price.product)!=='physiosidekick_plus')||!price.active||price.currency!=='gbp'||price.unit_amount!==plusPrices[interval].amount||price.recurring?.interval!==(interval==='monthly'?'month':'year')||price.recurring?.interval_count!==1||price.tax_behavior!=='inclusive'||price.livemode!==(env.STRIPE_MODE==='live'))throw Error('Price configuration mismatch');
}

// Opening new live sales requires the exact approved existing portal policy.
// This read-only provider check does not gate existing customers' management
// or webhook processing. A mismatch stops a new purchase before any write.
async function verifyLivePortalForSales(stripe,env){
 if(env.STRIPE_MODE!=='live')return;
 const portal=await stripe.billingPortal.configurations.retrieve(env.STRIPE_PORTAL_CONFIGURATION);
 const f=portal?.features,profile=portal?.business_profile,origin=env.STRIPE_BILLING_ORIGIN;
 if(portal?.id!==env.STRIPE_PORTAL_CONFIGURATION||portal.object!=='billing_portal.configuration'||portal.livemode!==true||portal.active!==true||
  portal.login_page?.enabled!==false||portal.default_return_url!==origin+'/#plans'||
  profile?.terms_of_service_url!==origin+'/terms.html'||profile?.privacy_policy_url!==origin+'/privacy.html'||
  f?.invoice_history?.enabled!==true||f?.payment_method_update?.enabled!==true||
  f?.subscription_cancel?.enabled!==true||f.subscription_cancel.mode!=='at_period_end'||f.subscription_cancel.proration_behavior!=='none'||
  f.subscription_update?.enabled!==false)throw Error('Customer portal does not match the approved purchase policy');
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
   if(intent){if(intent.trialEnd!==0)throw Error('Legacy trial-converting Checkout needs operator reconciliation');marker=row.checkout_session_id;until=row.checkout_until;break;}
   const existing=await stripe.checkout.sessions.retrieve(row.checkout_session_id,
    ...(activationCandidate?[{expand:['line_items']}]:[]));
   if(existing.status==='open'){
    if(activationCandidate){
     const lines=existing.line_items;
     const matching=existing.id===row.checkout_session_id&&existing.mode==='subscription'&&
      existing.livemode===(env.STRIPE_MODE==='live')&&idOf(existing.customer)===row.stripe_customer_id&&
      existing.success_url===url.origin+'/#plans'&&existing.cancel_url===url.origin+'/#plans'&&
      existing.expires_at*1000===row.checkout_until&&lines?.has_more===false&&Array.isArray(lines.data)&&
      lines.data.length===1&&lines.data[0]?.quantity===1&&idOf(lines.data[0].price)===initialPrice&&
      (interval!=='annual'||deploymentBillingGate(env,url.origin).annual);
     let trusted=false;try{const linked=new URL(existing.url);trusted=linked.origin==='https://checkout.stripe.com'&&!linked.username&&!linked.password;}catch{}
     if(!matching||!trusted)return memberJSON({error:'An earlier Checkout is still open. Wait for it to expire before choosing a different plan.'},409);
    }
    return memberJSON({url:existing.url});
   }
   if(existing.status==='complete')return memberJSON({error:'Checkout is processing. Refresh plan status before trying again.'},409);
   if(existing.status!=='expired')throw Error('Unrecognised Checkout status');
  }
  intent={id:crypto.randomUUID(),interval,price:initialPrice,origin:url.origin,trialEnd:0};
  marker=pendingPrefix+JSON.stringify(intent);
  until=(Math.floor(now/1000)+checkoutLifetimeSeconds)*1000;
  if(await replaceCheckout(env,owner,row,marker,until)){row={...row,checkout_session_id:marker,checkout_until:until};break;}
  row=await memberRow(env,owner);intent=null;
 }
 if(!intent||row.checkout_session_id!==marker||row.checkout_until!==until||intent.origin!==url.origin||until<=Date.now())throw Error('Checkout intent is unavailable');
 if(activationCandidate&&intent.interval==='annual'&&!deploymentBillingGate(env,url.origin).annual)throw Error('Annual checkout is not approved');
 if(intent.interval!==interval||intent.price!==initialPrice){
  if(activationCandidate)return memberJSON({error:'An earlier Checkout is pending. Wait for it to expire before selecting a different plan.'},409);
  await verifyCheckoutPrice(stripe,env,intent.interval,intent.price);
 }
 // The 14-day app trial is cardless and separate. An explicit paid order is
 // a paid subscription now, not a Stripe trial that later auto-converts.
 const subData={billing_mode:{type:'flexible'}};
 const identifier=Array.from(intent.id.slice(0,8),n=>String.fromCharCode(97+Number.parseInt(n,16))).join('');
 const session=await stripe.checkout.sessions.create({mode:'subscription',customer:row.stripe_customer_id,line_items:[{price:intent.price,quantity:1}],subscription_data:subData,...(env.STRIPE_MODE==='live'?{consent_collection:{terms_of_service:'required'}}:{}),success_url:`${intent.origin}/#plans`,cancel_url:`${intent.origin}/#plans`,expires_at:until/1000,integration_identifier:'physiosidekick_plus_'+identifier},{idempotencyKey:`physiosidekick-checkout-${await fingerprint(owner)}-${intent.id}`});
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
 const checkout=url.pathname==='/api/billing/checkout',portal=url.pathname==='/api/billing/portal';
 if(checkout)inspectActivation(env,url.origin);
 const available=checkout?billingReady(env,url.origin):portal?billingPortalConfigured(env,url.origin):billingWebhookConfigured(env);
 if(!env.DB||!available)return memberJSON({error:checkout
  ?'Paid subscriptions are not open yet. No payment has been taken by this request.'
  :portal?'Subscription management is temporarily unavailable. Existing renewals are not cancelled. Contact support@physiosidekick.com.'
  :'Billing event processing is temporarily unavailable. Retry delivery.'},503);
 if(activationCandidate&&(checkout||url.pathname==='/api/billing/webhook')&&
    (!billingOpsEnabled(env)||!await billingSchemaReady(env))){
  billingSignal(env,'schema_incompatible');
  return memberJSON({error:'Billing processing is temporarily unavailable. Retry later.'},503);
 }
 if(activationCandidate&&checkout&&!await billingSchedulerReadyForPurchase(env)){
  billingSignal(env,'scheduler_failed');
  return memberJSON({error:'New purchases are temporarily unavailable. Existing subscriptions are unchanged.'},503);
 }
 if(url.pathname==='/api/billing/webhook'){
  try{
   const stripe=clientFactory(env);
   const raw=await readBounded(request,1024*1024);
   const event=await stripe.webhooks.constructEventAsync(raw,request.headers.get('stripe-signature')||'',env.STRIPE_WEBHOOK_SECRET,300,Stripe.createSubtleCryptoProvider());
   if(event.livemode!==(env.STRIPE_MODE==='live')){billingSignal(env,'provider_scope_mismatch');return memberJSON({error:'Billing mode mismatch'},400);}
   await verifyStripeAccount(stripe,env);
   if(billingOpsEnabled(env)){
    if(event.account!=null&&event.account!==env.STRIPE_ACCOUNT_ID)return memberJSON({error:'Billing account mismatch'},400);
    try{const receipt=await queueVerifiedBillingEvent(event,stripe,env);if(receipt==='unlinked-review')billingSignal(env,'reconciliation_review');}catch{billingSignal(env,'webhook_retry');return memberJSON({error:'Billing event could not be stored. Retry delivery.'},503);}
   }else await processBillingEvent(event,stripe,env);
   return memberJSON({received:true});
  }catch{billingSignal(env,'webhook_rejected');return memberJSON({error:'Billing event could not be verified or processed. Retry delivery.'},400);}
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
  if(activationCandidate&&body.interval==='annual'&&!deploymentBillingGate(env,url.origin).annual)return memberJSON({error:'Annual purchases are not open.'},403);
  if(row?.risk_hold)return memberJSON({error:'Your billing account needs review before another subscription.'},409);
  phase='account';const stripe=clientFactory(env);await verifyStripeAccount(stripe,env);
  phase='price';const priceId=checkoutPriceId(env,body.interval);
  await verifyCheckoutPrice(stripe,env,body.interval,priceId);
  phase='portal_policy';await verifyLivePortalForSales(stripe,env);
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
  phase='subscription_lookup';
  // The fenced queue is the single entitlement writer in the successor.
  // Checkout checks for existing subscriptions but does not write paid state.
  if(activationCandidate){
   const unlinkedRisk=await env.DB.prepare(`SELECT event_id FROM psk_billing_unlinked_event
     WHERE merchant=? AND mode=? AND customer=? AND review_hold=1 LIMIT 1`)
     .bind(env.STRIPE_ACCOUNT_ID,env.STRIPE_MODE,row.stripe_customer_id).first();
   if(unlinkedRisk)return memberJSON({error:'Your billing account needs review before another subscription.'},409);
  }
  const current=activationCandidate?await readSubscriptionEntitlement(stripe,env,row.stripe_customer_id,true):
   await reconcileCustomer(stripe,env,row.stripe_customer_id);
  row=await memberRow(env,owner);
  if(current.hasSubscription)return memberJSON({error:'You already have a subscription or payment in progress. Use Manage subscription.'},409);
  phase='checkout';return await startCheckout(stripe,env,owner,url,body.interval,row,priceId);
 }catch(error){
  if(env.STRIPE_MODE==='test'&&owner==='billing-qa-'+qa.fixtureRun&&typeof qa.onFailure==='function'){
   try{qa.onFailure(phase,error);}catch{}
  }
  return memberJSON({error:'Billing could not complete this request. No access has been granted; check plan status before retrying.'},503);}
}
