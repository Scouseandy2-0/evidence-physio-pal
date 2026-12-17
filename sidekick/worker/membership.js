import {inspectActivation} from './billing-ops-health.js';
import {activationCandidate,deploymentBillingGate} from './billing-activation.js';
import {plusAccess} from '../web/plans.js';
// A billing reference may outlive paid access; do not treat zero entitlement as settled billing.
export const billingClosurePredicate='(stripe_customer_id IS NOT NULL OR checkout_session_id IS NOT NULL OR COALESCE(paid_until,0)>? OR risk_hold<>0)';
export const memberHeaders={'content-type':'application/json; charset=utf-8','cache-control':'no-store, private','vary':'Cookie','x-content-type-options':'nosniff'};
export const memberJSON=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:memberHeaders});
export const signedOwner=request=>request.headers.get('oai-authenticated-user-id')&&request.headers.get('oai-authenticated-user-email')?request.headers.get('oai-authenticated-user-id'):null;
export const sameOrigin=request=>request.headers.get('origin')===new URL(request.url).origin&&request.headers.get('sec-fetch-site')!=='cross-site';
export async function memberRow(env,owner){return owner&&env.DB?env.DB.prepare('SELECT * FROM memberships WHERE owner_id = ?').bind(owner).first():null;}
// Live account and catalogue bindings are not included in this source export.
// Do not replace these merely because an equivalent price or a default portal exists.
const liveBillingPins=Object.freeze({
 STRIPE_ACCOUNT_ID:'',
 STRIPE_PLUS_MONTHLY_PRICE:'',
 STRIPE_PLUS_ANNUAL_PRICE:'',
 STRIPE_PORTAL_CONFIGURATION:''
});
const validId=(value,prefix)=>typeof value==='string'&&value.length>prefix.length&&value.length<128&&value.startsWith(prefix)&&/^[A-Za-z0-9_]+$/.test(value);
const pinned=(env,key,prefix)=>validId(env[key],prefix)&&(env.STRIPE_MODE==='live'?env[key]===liveBillingPins[key]:env[key]!==liveBillingPins[key]);
export function billingCredentialsConfigured(env){
 const mode=env.STRIPE_MODE,key=env.STRIPE_SECRET_KEY;
 return (mode==='test'||mode==='live')&&typeof key==='string'&&
  (mode==='live'?/^rk_live_[A-Za-z0-9_]+$/.test(key):/^(rk|sk)_test_[A-Za-z0-9_]+$/.test(key))&&
  pinned(env,'STRIPE_ACCOUNT_ID','acct_');
}
function billingCatalogueConfigured(env){
 return pinned(env,'STRIPE_PLUS_MONTHLY_PRICE','price_')&&pinned(env,'STRIPE_PLUS_ANNUAL_PRICE','price_')&&
  env.STRIPE_PLUS_MONTHLY_PRICE!==env.STRIPE_PLUS_ANNUAL_PRICE;
}
export function billingWebhookConfigured(env){
 return billingCredentialsConfigured(env)&&billingCatalogueConfigured(env)&&validId(env.STRIPE_WEBHOOK_SECRET,'whsec_');
}
export function billingOriginMatches(env,origin){
 if(env.STRIPE_MODE!=='live')return env.STRIPE_MODE==='test';
 const configured=env.STRIPE_BILLING_ORIGIN;
 if(typeof configured!=='string')return false;
 try{
  const url=new URL(configured);
  return url.protocol==='https:'&&url.origin===configured&&(origin===undefined||origin===configured);
 }catch{return false;}
}
// A portal session should remain possible even if event delivery or the sales
// catalogue is temporarily misconfigured. The converse also holds.
export function billingPortalConfigured(env,origin){
 return billingCredentialsConfigured(env)&&pinned(env,'STRIPE_PORTAL_CONFIGURATION','bpc_')&&billingOriginMatches(env,origin);
}
export function billingConfigured(env){return billingWebhookConfigured(env)&&billingPortalConfigured(env);}
const purchasesPinnedOff=true; // Public source-only snapshot: purchases and trials cannot be enabled.
export function billingReady(env,origin){
 if(purchasesPinnedOff||(activationCandidate&&!deploymentBillingGate(env,origin).sales))return false;
 return env.PLUS_BILLING_ENABLED==='true'&&env.PLUS_MERCHANT_READY==='true'&&billingConfigured(env)&&billingOriginMatches(env,origin);
}
// Only the protected entry may set this internal lane marker, after its usual gate.
export const protectedTrialLane=Symbol('protectedPreviewTrial');
const dayMs=86400000;
function parseTrialInstant(value){
 const time=typeof value==='string'?Date.parse(value):NaN;
 return Number.isFinite(time)&&new Date(time).toISOString()===value?time:NaN;
}
export function trialStartsOpen(request,env,now=Date.now()){
 if(purchasesPinnedOff)return false;
 if(!activationCandidate&&env[protectedTrialLane]===true)return true;
 if(activationCandidate&&!deploymentBillingGate(env,new URL(request.url).origin).trial)return false;
 if(env.PUBLIC_PLUS_TRIAL_ENABLED!=='true')return false;
 const origin=env.PUBLIC_PLUS_TRIAL_ORIGIN;
 let configured;try{configured=new URL(origin);}catch{return false;}
 if(configured.protocol!=='https:'||configured.origin!==origin||configured.origin!==new URL(request.url).origin)return false;
 const start=parseTrialInstant(env.PUBLIC_PLUS_TRIAL_START_UTC),end=parseTrialInstant(env.PUBLIC_PLUS_TRIAL_END_UTC);
 return end>start&&end-start<=30*dayMs&&now>=start&&now<end;
}
export async function membershipFor(request,env,now=Date.now()){
 const owner=signedOwner(request),email=request.headers.get('oai-authenticated-user-email')?.toLowerCase();
 const admin=(env.PLUS_OWNER_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 const row=await memberRow(env,owner);
 let membership={kind:'free',expiresAt:null};
 if(owner&&(env.ACCOUNT_MODE==='multi'
 ? owner===env.PREVIEW_OWNER_ID
 : admin.includes(email)))membership={kind:'owner',expiresAt:null};
 else if(!row?.risk_hold){
  if(Number(row?.paid_until)>now)membership={kind:'paid',expiresAt:Number(row.paid_until)};
  else if(Number(row?.trial_ends_at)>now)membership={kind:'trial',expiresAt:Number(row.trial_ends_at)};
 }
 return {...membership,canStartTrial:trialStartsOpen(request,env,now)&&!!env.DB&&!!owner&&!row?.trial_started_at&&!row?.stripe_customer_id&&!row?.risk_hold&&membership.kind==='free',trialUsed:!!row?.trial_started_at,billingEnabled:!!env.DB&&billingReady(env,new URL(request.url).origin),...(activationCandidate?{billingAnnualEnabled:!!env.DB&&billingReady(env,new URL(request.url).origin)&&deploymentBillingGate(env,new URL(request.url).origin).annual}:{}),billingManageable:!!env.DB&&billingPortalConfigured(env,new URL(request.url).origin),hasBillingAccount:!!row?.stripe_customer_id};
}
export async function membershipAPI(request,env){
 const url=new URL(request.url),owner=signedOwner(request);
 if(url.pathname==='/api/membership'&&request.method==='GET'){
  try{return memberJSON(await membershipFor(request,env));}catch{return memberJSON({error:'Plan status could not be verified. Existing records are still available.'},503);}
 }
 if(url.pathname!=='/api/membership/trial')return memberJSON({error:'Not found'},404);
 if(request.method!=='POST')return memberJSON({error:'Use POST'},405);
 if(!owner)return memberJSON({error:'Sign in to start your 14-day PhysioSidekick+ trial.'},401);
 if(!sameOrigin(request))return memberJSON({error:'Request origin does not match.'},403);
 inspectActivation(env,url.origin);
 if(!trialStartsOpen(request,env))return memberJSON({error:'New Sidekick+ trials are not available here. Existing records remain available.'},403);
 if(!env.DB)return memberJSON({error:'Plan storage is unavailable.'},503);
 try{
  const membership=await membershipFor(request,env);
  const now=Date.now();
  if(!trialStartsOpen(request,env,now))return memberJSON({error:'New Sidekick+ trials are not available here. Existing records remain available.'},403);
  if(plusAccess(membership)||!membership.canStartTrial)return memberJSON({error:'This account has already used its trial or has a membership.'},409);
  // The public cutoff and eligibility must hold at the database write, not
  // merely before an asynchronous read or while a remote write is queued.
  // Protected preview keeps its separately gated internal lane.
  const preview=!activationCandidate&&env[protectedTrialLane]===true;
  const clock=preview?'?':"CAST(strftime('%s','now') AS INTEGER)*1000+CAST(substr(strftime('%f','now'),4,3) AS INTEGER)";
  const accountGuard=env.ACCOUNT_MODE==='multi'?' AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND disabled_at IS NULL)':'';
  const args=[owner,14*dayMs,...(preview?[now]:[parseTrialInstant(env.PUBLIC_PLUS_TRIAL_START_UTC),parseTrialInstant(env.PUBLIC_PLUS_TRIAL_END_UTC)]),...(accountGuard?[owner]:[])];
  const row=await env.DB.prepare(`INSERT INTO memberships (owner_id,trial_started_at,trial_ends_at)
   SELECT ?, stamp, stamp+? FROM (SELECT ${clock} AS stamp)
   WHERE ${preview?'1':'stamp>=? AND stamp<?'}${accountGuard}
   ON CONFLICT(owner_id) DO UPDATE SET trial_started_at=excluded.trial_started_at,trial_ends_at=excluded.trial_ends_at
   WHERE memberships.trial_started_at IS NULL AND memberships.stripe_customer_id IS NULL AND memberships.risk_hold=0
    AND COALESCE(memberships.paid_until,0)<=excluded.trial_started_at
    AND COALESCE(memberships.trial_ends_at,0)<=excluded.trial_started_at
   RETURNING owner_id`).bind(...args).first();
  if(!row){
   if(!trialStartsOpen(request,env))return memberJSON({error:'New Sidekick+ trials are not available here. Existing records remain available.'},403);
   return memberJSON({error:'This account cannot start a trial.'},409);
  }
  return memberJSON(await membershipFor(request,env));
 }catch{return memberJSON({error:'The trial could not be started. No payment was taken.'},503);}
}
export const protectedAnatomyAssets=new Set(['/skeleton.glb','/muscles.glb','/anatomy-viewer.js','/student-units.js','/learning-packs.js']);
export async function anatomyAccess(request,env){
 try{if(plusAccess(await membershipFor(request,env)))return null;return memberJSON({error:'This preview resource is not available for your plan.'},403);}catch{return memberJSON({error:'Anatomy access could not be verified. Retry shortly.'},503);}
}
