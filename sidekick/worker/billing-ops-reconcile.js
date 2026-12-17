import {activationCandidate} from './billing-activation.js';
// Internal operational adapter. Never calls Stripe directly or exposes a new HTTP entry.
export const billingOpsEnabled=env=>env?.STRIPE_BILLING_OPERATIONS_V1==='true';
const identifier=(s,p)=>typeof s==='string'&&s.startsWith(p)&&s.length>p.length&&s.length<128&&/^[a-zA-Z0-9_]+$/.test(s);
const stamp=n=>Number.isSafeInteger(n)&&n>=0&&n<=8640000000000000;
const actor=env=>{
 const merchant=env?.STRIPE_ACCOUNT_ID,mode=env?.STRIPE_MODE;
 if(!identifier(merchant,'acct_')||!['test','live'].includes(mode))throw Error('Billing scope invalid');
 return [merchant,mode];
};
const member=(env,customer)=>env.DB.prepare('SELECT owner_id FROM memberships WHERE stripe_customer_id=?').bind(customer).first();
const rowBy=(env,eventId)=>env.DB.prepare('SELECT customer,owner_id,event_type,review_hold FROM billing_ops_event WHERE merchant=? AND mode=? AND event_id=?').bind(...actor(env),eventId).first();

export async function durableBillingEvent(env,event,customer,reviewHold,now=Date.now()){
 if(!billingOpsEnabled(env))throw Error('Billing reconciliation disabled');
 const keys=actor(env);
 if(!identifier(event.id,'evt_')||!identifier(customer,'cus_')||event.livemode!==(env.STRIPE_MODE==='live')||
    (event.account!=null&&event.account!==env.STRIPE_ACCOUNT_ID)||!stamp(now))throw Error('Event scope mismatch');
 const linked=await member(env,customer);
 if(activationCandidate){
  // Evidence received before a local link is never silently discarded or
  // assigned to a later owner. A canonical prior exception is sticky.
  const exception=await env.DB.prepare(`SELECT customer,event_type,review_hold FROM psk_billing_unlinked_event
      WHERE merchant=? AND mode=? AND event_id=?`).bind(...actor(env),event.id).first();
  const hold=Number(reviewHold===true);
  if(exception){
   if(exception.customer!==customer||exception.event_type!==event.type||exception.review_hold!==hold)throw Error('Exception scope mismatch');
   return 'unlinked-review';
  }
  if(!linked){
   const prior=await rowBy(env,event.id);
   if(prior)throw Error('Known event lost its owner link');
   const saved=await env.DB.prepare(`INSERT INTO psk_billing_unlinked_event(merchant,mode,event_id,customer,event_type,review_hold,observed)
     SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM memberships WHERE stripe_customer_id=?)
     AND NOT EXISTS (SELECT 1 FROM billing_ops_event WHERE merchant=? AND mode=? AND event_id=?)
     ON CONFLICT(merchant,mode,event_id) DO UPDATE SET observed=psk_billing_unlinked_event.observed
     WHERE customer=excluded.customer AND event_type=excluded.event_type AND review_hold=excluded.review_hold RETURNING event_id`)
     .bind(...actor(env),event.id,customer,event.type,hold,now,customer,...actor(env),event.id).first();
   if(!saved)throw Error('Exception could not be durably associated');
   return 'unlinked-review';
  }
 }
 if(!linked)return 'unlinked';
 const hold=Number(reviewHold===true),args=[...keys,event.id,customer,linked.owner_id,event.type,hold,now,linked.owner_id,customer,...keys,customer,linked.owner_id,
  ...(activationCandidate?[...keys,event.id]:[])];
 const noException=activationCandidate?`AND NOT EXISTS(SELECT 1 FROM psk_billing_unlinked_event WHERE merchant=? AND mode=? AND event_id=?)`:'';
 const inserted=await env.DB.prepare(`INSERT INTO billing_ops_event(merchant,mode,event_id,customer,owner_id,event_type,review_hold,observed)
   SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM memberships WHERE owner_id=? AND stripe_customer_id=?)
   AND NOT EXISTS(SELECT 1 FROM billing_ops_reconcile WHERE merchant=? AND mode=? AND customer=? AND owner_id<>?)
   ${noException}
   ON CONFLICT(merchant,mode,event_id) DO NOTHING RETURNING event_id`).bind(...args).first();
 if(inserted)return 'queued'; // Trigger and receipt land together, before acknowledgement.
 const prior=await rowBy(env,event.id);
 if(!prior||prior.customer!==customer||prior.owner_id!==linked.owner_id||prior.event_type!==event.type||prior.review_hold!==hold||
    (await member(env,customer))?.owner_id!==linked.owner_id)
   throw Error('Event could not be durably associated');
 return 'duplicate';
}
export async function runBillingReconciliation(env,readSnapshot,{clock=Date.now,limit=8}={}){
 if(!billingOpsEnabled(env))return {enabled:false,settled:0,retried:0,review:0};
 if(!Number.isSafeInteger(limit)||limit<1||limit>20)throw Error('Sweep bound invalid');
 const now=clock();if(!stamp(now))throw Error('Clock invalid');
 const keys=actor(env);
 const noRiskException=activationCandidate?`AND NOT EXISTS(SELECT 1 FROM psk_billing_unlinked_event e
   WHERE e.merchant=billing_ops_reconcile.merchant AND e.mode=billing_ops_reconcile.mode AND e.customer=billing_ops_reconcile.customer AND e.review_hold=1)`:'';
 // Only already linked members. Bounded, due-order scan so missed events repair without receipt replay.
 await env.DB.prepare(`INSERT INTO billing_ops_reconcile(merchant,mode,customer,owner_id,ready_at,due_at)
   SELECT ?,?,m.stripe_customer_id,m.owner_id,?,? FROM memberships m
   LEFT JOIN billing_ops_reconcile q ON q.merchant=? AND q.mode=? AND q.customer=m.stripe_customer_id
   WHERE m.stripe_customer_id IS NOT NULL AND q.customer IS NULL ORDER BY m.stripe_customer_id LIMIT ?
   ON CONFLICT DO NOTHING`).bind(...keys,now,now+86400000,...keys,limit).run();
 await env.DB.prepare(`UPDATE billing_ops_reconcile SET generation=generation+1,ready_at=?,due_at=?
   WHERE rowid IN (SELECT rowid FROM billing_ops_reconcile WHERE merchant=? AND mode=? AND due_at<=?
   AND generation=settled AND needs_review=0 ORDER BY due_at,customer LIMIT ?)`).bind(now,now+86400000,...keys,now,limit).run();
 await env.DB.prepare(`UPDATE billing_ops_reconcile SET needs_review=1
   WHERE rowid IN (SELECT rowid FROM billing_ops_reconcile WHERE merchant=? AND mode=? AND generation>settled
   AND lease_until<=? AND attempts>=5 AND needs_review=0 ORDER BY ready_at,customer LIMIT ?)`).bind(...keys,now,limit).run();
 // Quarantine ownership drift; never automatically move paid state or history to a different account.
 const drift=await env.DB.prepare(`UPDATE billing_ops_reconcile SET needs_review=1
   WHERE rowid IN (SELECT q.rowid FROM billing_ops_reconcile q WHERE q.merchant=? AND q.mode=? AND q.generation>q.settled
   AND q.lease_until<=? AND q.needs_review=0 AND NOT EXISTS(SELECT 1 FROM memberships m
     WHERE m.owner_id=q.owner_id AND m.stripe_customer_id=q.customer)
   ORDER BY q.ready_at,q.customer LIMIT ?)`).bind(...keys,now,limit).run();
 const result={enabled:true,settled:0,retried:0,review:Number(drift.meta?.changes??0)};
 for(let i=0;i<limit;i++){
  const at=clock(),lease=crypto.randomUUID();
  const q=await env.DB.prepare(`UPDATE billing_ops_reconcile SET lease=?,lease_until=?,attempts=attempts+1
     WHERE rowid=(SELECT rowid FROM billing_ops_reconcile WHERE merchant=? AND mode=? AND generation>settled
      AND lease_until<=? AND ready_at<=? AND needs_review=0 AND attempts<5
      AND EXISTS(SELECT 1 FROM memberships m WHERE m.owner_id=billing_ops_reconcile.owner_id AND m.stripe_customer_id=billing_ops_reconcile.customer)
      ORDER BY ready_at,customer LIMIT 1)
     RETURNING customer,owner_id,generation,attempts`).bind(lease,at+30000,...keys,at,at).first();
  if(!q)break;
  let snapshot=null;
  try{const linked=await member(env,q.customer);if(linked?.owner_id===q.owner_id)snapshot=await readSnapshot(q.customer);}catch{}
  const done=clock(),guard=[...keys,q.customer,q.owner_id,lease,done,q.generation];
  if(snapshot&&stamp(snapshot.paidUntil)){
   const committed=await env.DB.prepare(`UPDATE billing_ops_reconcile SET settled=generation,paid_snapshot=?,lease=NULL,lease_until=0,attempts=0,due_at=?
       WHERE merchant=? AND mode=? AND customer=? AND owner_id=? AND lease=? AND lease_until>? AND generation=?
       AND EXISTS(SELECT 1 FROM memberships m WHERE m.owner_id=billing_ops_reconcile.owner_id AND m.stripe_customer_id=billing_ops_reconcile.customer)
       ${noRiskException}
       RETURNING customer`).bind(snapshot.paidUntil,done+86400000,...guard).first();
   if(committed){result.settled++;continue;}
  }
  const failed=await env.DB.prepare(`UPDATE billing_ops_reconcile SET lease=NULL,lease_until=0,ready_at=?,needs_review=?
       WHERE merchant=? AND mode=? AND customer=? AND owner_id=? AND lease=? AND lease_until>? AND generation=?
       RETURNING needs_review`).bind(done+Math.min(300000,1000*2**q.attempts),Number(q.attempts>=5),...guard).first();
  if(failed){if(failed.needs_review)result.review++;else result.retried++;continue;}
  // A newer durable event won; release only this old worker's still-active lease.
  await env.DB.prepare(`UPDATE billing_ops_reconcile SET lease=NULL,lease_until=0,attempts=0
       WHERE merchant=? AND mode=? AND customer=? AND owner_id=? AND lease=? AND lease_until>? AND generation>?`).bind(...guard).run();
 }
 return result;
}
