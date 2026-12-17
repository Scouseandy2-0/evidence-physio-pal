import {activationCandidate,deploymentBillingGate} from './billing-activation.js';
const enabled=env=>env?.BILLING_TELEMETRY_V1==='true';
const events=new Set(['webhook_rejected','webhook_retry','provider_scope_mismatch','scheduler_failed','schema_incompatible','unexpected_activation','reconciliation_settled','reconciliation_backlog','reconciliation_review','refund_review','notice_review','unlinked_event_review']);
const schema='psk_billing_ops_schema_v1';
export function billingSignal(env,event){
 if(enabled(env)&&events.has(event))console.warn('psk_billing_signal',event);
}
export function inspectActivation(env,origin){
 if(!activationCandidate)return;
 const state=deploymentBillingGate(env,origin);
 if((state.sales&&env.PLUS_BILLING_ENABLED==='true'&&env.PLUS_MERCHANT_READY==='true'&&env.BILLING_EXPECT_PURCHASES!=='enabled')||
    (state.trial&&env.PUBLIC_PLUS_TRIAL_ENABLED==='true'&&env.BILLING_EXPECT_TRIALS!=='enabled'))billingSignal(env,'unexpected_activation');
}
export async function billingSchemaReady(env){
 try{return (await env.DB.prepare('SELECT version FROM '+schema+' WHERE id=1').bind().first())?.version===1;}catch{return false;}
}
export async function billingSchedulerReadyForPurchase(env,now=Date.now()){
 if(env?.BILLING_RECONCILE_SCHEDULER_V1!=='enabled')return false;
 try{
  const r=await env.DB.prepare(`SELECT last_completed,backlog,review,healthy FROM psk_billing_ops_heartbeat
    WHERE merchant=? AND mode=?`).bind(env.STRIPE_ACCOUNT_ID,env.STRIPE_MODE).first();
  return Number.isSafeInteger(r?.last_completed)&&r.last_completed<=now&&now-r.last_completed<=600000&&
   Number.isSafeInteger(r.backlog)&&r.backlog>=0&&r.backlog<=32&&r.review===0&&r.healthy===1;
 }catch{return false;}
}
export async function withBillingScheduler(env,run,now=Date.now){
 if(!activationCandidate)return run();
 // Pausing this worker deliberately leaves signed webhook intake and portal intact.
 if(env?.STRIPE_BILLING_OPERATIONS_V1!=='true'||env?.BILLING_RECONCILE_SCHEDULER_V1!=='enabled')return {enabled:false};
 try{
  if(!await billingSchemaReady(env)){billingSignal(env,'schema_incompatible');throw Error('Billing schema incompatible');}
  const result=await run();
  if(result.review)billingSignal(env,'reconciliation_review');
  if(result.settled)billingSignal(env,'reconciliation_settled');
  const metrics=await env.DB.prepare(`SELECT count(*) AS backlog, min(ready_at) AS oldest,
    sum(needs_review) AS review FROM (SELECT ready_at,needs_review FROM billing_ops_reconcile
    WHERE merchant=? AND mode=? AND generation>settled ORDER BY ready_at LIMIT 1001)`)
   .bind(env.STRIPE_ACCOUNT_ID,env.STRIPE_MODE).first();
  if(metrics?.review)billingSignal(env,'reconciliation_review');
  if(metrics?.oldest!=null&&now()-metrics.oldest>=900000)billingSignal(env,'reconciliation_backlog');
  const manual=await env.DB.prepare(`SELECT
    EXISTS(SELECT 1 FROM billing_refund_case WHERE provider_account=? AND json_extract(snapshot,'$.payment.mode')=?
      AND (json_extract(snapshot,'$.state') IN ('pending','review') OR
        (json_type(snapshot,'$.attempt')='object' AND json_extract(snapshot,'$.state')<>'succeeded'))) AS refund,
    EXISTS(SELECT 1 FROM psk_billing_notice_delivery WHERE state IN ('unknown','overdue')
        OR (state='claimed' AND lease_until<=?)) AS notice,
    EXISTS(SELECT 1 FROM psk_billing_unlinked_event WHERE merchant=? AND mode=?) AS unlinked`)
   .bind(env.STRIPE_ACCOUNT_ID,env.STRIPE_MODE,now(),env.STRIPE_ACCOUNT_ID,env.STRIPE_MODE).first();
  if(manual?.refund)billingSignal(env,'refund_review');
  if(manual?.notice)billingSignal(env,'notice_review');
  if(manual?.unlinked)billingSignal(env,'unlinked_event_review');
  await env.DB.prepare(`INSERT INTO psk_billing_ops_heartbeat(merchant,mode,last_completed,backlog,review,healthy)
    VALUES(?,?,?,?,?,?) ON CONFLICT(merchant,mode) DO UPDATE SET last_completed=excluded.last_completed,backlog=excluded.backlog,review=excluded.review,healthy=excluded.healthy
    WHERE excluded.last_completed>=last_completed`)
   .bind(env.STRIPE_ACCOUNT_ID,env.STRIPE_MODE,now(),metrics?.backlog??0,metrics?.review??0,Number(!result.retried&&!result.review&&!metrics?.review&&!manual?.unlinked)).run();
  return result;
 }catch(error){billingSignal(env,'scheduler_failed');throw error;}
}
