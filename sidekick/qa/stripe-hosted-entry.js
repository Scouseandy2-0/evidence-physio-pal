import { billingAPI } from '../worker/billing.js';
import { billingReady, membershipAPI } from '../worker/membership.js';

const SANDBOX_ACCOUNT = 'acct_1UgcxcJJqY1gvwew';
const WINDOW_MS = 4 * 60 * 60 * 1000;
const tokenPattern = /^[a-f0-9]{64}$/;
const runPattern = /^[a-f0-9]{24}$/;
const routes = new Set(['/api/billing/checkout', '/api/billing/portal', '/api/billing/webhook', '/api/membership']);
const security = {'cache-control':'no-store, private','x-content-type-options':'nosniff',
  'x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer',
  'content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"};
const json = (body,status=200) => Response.json(body,{status,headers:security});
const unavailable = () => json({error:'Disposable billing fixture unavailable.'},404);

function sameToken(a,b){
  if(!tokenPattern.test(a) || !tokenPattern.test(b)) return false;
  let difference=0;
  for(let i=0;i<64;i++) difference |= a.charCodeAt(i)^b.charCodeAt(i);
  return difference===0;
}

function correctScope(url,env,now) {
  if(typeof env.QA_RUN_ID!=='string'||!runPattern.test(env.QA_RUN_ID))return false;
  const expectedOrigin='https://physiosidekick-billing-qa-'+env.QA_RUN_ID.slice(0,12)+'.theconfidentphysio.workers.dev';
  const deadline=Number(env.QA_DEADLINE_MS);
  return env.QA_MODE==='stripe-hosted-fixture-v1' && env.QA_ORIGIN===expectedOrigin && url.origin===expectedOrigin &&
    Number.isSafeInteger(deadline) && now<deadline && deadline-now<=WINDOW_MS &&
    env.STRIPE_MODE==='test' && env.STRIPE_ACCOUNT_ID===SANDBOX_ACCOUNT &&
    billingReady(env) && /^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_WEBHOOK_SECRET) &&
    env.ACCOUNT_MODE==='multi' && env.PREVIEW_OWNER_ID==='unused-fixture-admin' &&
    tokenPattern.test(env.QA_CONTROLLER_TOKEN??'') && tokenPattern.test(env.QA_DB_MARKER??'') &&
    env.QA_CONTROLLER_TOKEN!==env.QA_DB_MARKER;
}

const allowedTypes=new Set(['StripePermissionError','StripeAuthenticationError','StripeInvalidRequestError',
 'StripeIdempotencyError','StripeConnectionError','StripeAPIError','StripeRateLimitError','StripeCardError']);
const allowedCodes=new Set(['parameter_unknown','parameter_missing','resource_missing','parameter_invalid_integer',
 'api_key_expired','account_invalid','idempotency_key_in_use','payment_method_unactivated','checkout_session_expired']);
const allowedParams=new Set(['integration_identifier','expires_at','billing_mode','subscription_data',
 'subscription_data[billing_mode]','subscription_data[billing_mode][type]','line_items','customer','configuration','price']);
export function safeStripeDiagnostic(phase,error){
 const allowedPhases=new Set(['membership_storage','account','price','customer','subscription_lookup','checkout','portal']);
 const safe={phase:allowedPhases.has(phase)?phase:'checkout',type:allowedTypes.has(error?.type)?error.type:'internal'};
 if(Number.isInteger(error?.statusCode)&&error.statusCode>=400&&error.statusCode<=599)safe.httpStatus=error.statusCode;
 if(allowedCodes.has(error?.code))safe.code=error.code;
 if(allowedParams.has(error?.param))safe.param=error.param;
 return safe;
}

export function createStripeHostedFixture({ clock=Date.now, billing=billingAPI, membership=membershipAPI }={}) {
  return {async fetch(request,env){
    const url=new URL(request.url);
    if(!correctScope(url,env,clock()))return unavailable();
    if(url.pathname==='/' && request.method==='GET'){
      return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><title>PhysioSidekick billing test</title><main id="plans"><h1>PhysioSidekick sandbox return</h1><p>Test mode only. Returning here does not grant paid access.</p></main></html>',
        {headers:{...security,'content-type':'text/html; charset=utf-8'}});
    }
    if(!routes.has(url.pathname))return unavailable();
    if(env.QA_PORTAL_ONLY==='true'&&['/api/billing/checkout','/api/billing/webhook'].includes(url.pathname))return unavailable();
    const webhook=url.pathname==='/api/billing/webhook';
    if(webhook){
      if(request.method!=='POST'||!request.headers.has('stripe-signature'))return unavailable();
    }else{
      const token=request.headers.get('authorization')??'';
      if(!token.startsWith('Bearer ')||!sameToken(token.slice(7),env.QA_CONTROLLER_TOKEN))return unavailable();
      if(url.pathname!=='/api/membership'&&(request.method!=='POST'||request.headers.get('origin')!==url.origin||
          request.headers.get('sec-fetch-site')==='cross-site'))return unavailable();
      if(url.pathname==='/api/membership'&&request.method!=='GET')return unavailable();
    }
    try{
      const marker=await env.DB?.prepare('SELECT marker FROM billing_qa_guard WHERE run_id = ?').bind(env.QA_RUN_ID).first();
      if(!marker||!sameToken(marker.marker,env.QA_DB_MARKER))return unavailable();
      // Drop caller-supplied identity. The sole identity is a new, fictional fixture.
      const headers=new Headers(request.headers);
      headers.delete('authorization');
      headers.delete('cookie');
      headers.delete('oai-authenticated-user-id');
      headers.delete('oai-authenticated-user-email');
      if(!webhook){
        headers.set('oai-authenticated-user-id','billing-qa-'+env.QA_RUN_ID);
        headers.set('oai-authenticated-user-email','billing-fixture@example.invalid');
      }
      const scoped=new Request(request,{headers});
      if(url.pathname==='/api/membership')return await membership(scoped,env);
      if(webhook)return await billing(scoped,env);
      let diagnostic, portalReceipt;
      const response=await billing(scoped,env,undefined,{fixtureRun:env.QA_RUN_ID,
        onPortalCreated:(session,customer)=>{
          if(session?.object==='billing_portal.session'&&session.livemode===false&&
            typeof customer==='string'&&/^cus_[A-Za-z0-9_]+$/.test(customer)&&
            session.customer===customer&&session.configuration===env.STRIPE_PORTAL_CONFIGURATION&&
            session.return_url===url.origin+'/#plans'){
            portalReceipt={url:session.url,customer};
          }
        },
        onFailure:(phase,error)=>{diagnostic=safeStripeDiagnostic(phase,error);}});
      if(url.pathname==='/api/billing/portal'&&response.status===200){
        const body=await response.json();
        if(!portalReceipt||typeof body.url!=='string'||body.url!==portalReceipt.url)
          return json({error:'Stripe did not confirm the exact sandbox portal session.'},502);
        return json({url:body.url,sandboxVerified:true,customer:portalReceipt.customer});
      }
      if(response.status!==503||!diagnostic)return response;
      return json({error:'Sandbox billing handler could not complete the request.',diagnostic},503);
    }catch{return unavailable();}
  }};
}
export default createStripeHostedFixture();
