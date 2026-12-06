import {plusAccess} from '../web/plans.js';
// A billing reference may outlive paid access; do not treat zero entitlement as settled billing.
export const billingClosurePredicate='(stripe_customer_id IS NOT NULL OR checkout_session_id IS NOT NULL OR COALESCE(paid_until,0)>? OR risk_hold<>0)';
export const memberHeaders={'content-type':'application/json; charset=utf-8','cache-control':'no-store, private','vary':'Cookie','x-content-type-options':'nosniff'};
export const memberJSON=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:memberHeaders});
export const signedOwner=request=>request.headers.get('oai-authenticated-user-id')&&request.headers.get('oai-authenticated-user-email')?request.headers.get('oai-authenticated-user-id'):null;
export const sameOrigin=request=>request.headers.get('origin')===new URL(request.url).origin&&request.headers.get('sec-fetch-site')!=='cross-site';
export async function memberRow(env,owner){return owner&&env.DB?env.DB.prepare('SELECT * FROM memberships WHERE owner_id = ?').bind(owner).first():null;}
export function billingConfigured(env){return ['test','live'].includes(env.STRIPE_MODE)&&!!env.STRIPE_ACCOUNT_ID&&['rk_','sk_'].some(prefix=>env.STRIPE_SECRET_KEY?.startsWith(`${prefix}${env.STRIPE_MODE}_`))&&!!env.STRIPE_WEBHOOK_SECRET&&!!env.STRIPE_PLUS_MONTHLY_PRICE&&!!env.STRIPE_PLUS_ANNUAL_PRICE&&!!env.STRIPE_PORTAL_CONFIGURATION;}
export function billingReady(env){return billingConfigured(env)&&env.PLUS_BILLING_ENABLED==='true'&&env.PLUS_MERCHANT_READY==='true';}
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
 return {...membership,canStartTrial:!!owner&&!row?.trial_started_at&&!row?.stripe_customer_id&&!row?.risk_hold&&membership.kind==='free',trialUsed:!!row?.trial_started_at,billingEnabled:billingReady(env),billingManageable:billingConfigured(env),hasBillingAccount:!!row?.stripe_customer_id};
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
 if(!env.DB)return memberJSON({error:'Plan storage is unavailable.'},503);
 try{
  const membership=await membershipFor(request,env);if(plusAccess(membership)||!membership.canStartTrial)return memberJSON({error:'This account has already used its trial or has a membership.'},409);
  const now=Date.now(),end=now+14*86400000;
  // Unique owner and conditional UPDATE prevent parallel/repeated trial starts.
  if(env.ACCOUNT_MODE==='multi')await env.DB.prepare(`INSERT INTO memberships (owner_id)
    SELECT id FROM accounts WHERE id = ? AND disabled_at IS NULL ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id`).bind(owner).first();
  else await env.DB.prepare('INSERT INTO memberships (owner_id) VALUES (?) ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id').bind(owner).first();
  const row=await env.DB.prepare('UPDATE memberships SET trial_started_at = ?, trial_ends_at = ? WHERE owner_id = ? AND trial_started_at IS NULL AND stripe_customer_id IS NULL AND risk_hold = 0 RETURNING owner_id').bind(now,end,owner).first();
  if(!row)return memberJSON({error:'This account has already used its trial.'},409);
  return memberJSON(await membershipFor(request,env));
 }catch{return memberJSON({error:'The trial could not be started. No payment was taken.'},503);}
}
export const protectedAnatomyAssets=new Set(['/skeleton.glb','/muscles.glb','/anatomy-viewer.js','/student-units.js','/learning-packs.js']);
export async function anatomyAccess(request,env){
 try{if(plusAccess(await membershipFor(request,env)))return null;return memberJSON({error:'Interactive anatomy is included with PhysioSidekick+.'},403);}catch{return memberJSON({error:'Anatomy access could not be verified. Retry shortly.'},503);}
}
