// Isolated internal rehearsal. No SMTP, provider credentials, URLs or HTTP.
const VERSION='notice-draft-v1';
const titles=Object.freeze({
 'renewal-monthly':'Monthly subscription renewal reminder',
 'renewal-annual-early':'First annual subscription renewal reminder',
 'renewal-annual-later':'Second annual subscription renewal reminder',
 'renewal-cooling-off':'Renewal cooling-off information',
 'ordinary-end-confirmation':'Subscription cancellation confirmation',
 'paid-order-confirmation':'Subscription order confirmation',
});
const evidence=v=>typeof v==='string'&&/^fixture_[A-Za-z0-9_]{1,80}$/.test(v);
const time=v=>Number.isSafeInteger(v)&&v>=0&&v<Date.UTC(2200,0,1);
const fakeInstances=new WeakSet();
export function createFictionalNoticeTransport(outcomes=[]){
 const queue=[...outcomes],calls=[];
 const fake=Object.freeze({
  async send(input){calls.push({templateVersion:input.template.version,attemptKey:input.attemptKey});
   const value=queue.shift();if(value==='interrupt') throw Error('FICTIONAL_INTERRUPTION');
   return value==='accepted'?{state:'accepted',receipt:'fixture_receipt_'+calls.length}:{state:'unknown'};
  },
  calls:()=>calls.map(x=>({...x})),
 });
 fakeInstances.add(fake);
 return fake;
}
function template(plan){
 if(!Object.hasOwn(titles,plan.type))throw Error('NOTICE_TEMPLATE_UNREVIEWED');
 // Layout rehearsal only. Production durable terms, statutory wording and
 // exact accessible links must be independently approved before use.
 return Object.freeze({version:VERSION,subject:titles[plan.type],data:plan.variables,
  deliveryDeadline:plan.deadlineAt,fictional:true});
}
async function digest(input){
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input)))]
  .map(v=>v.toString(16).padStart(2,'0')).join('');
}
export async function rehearseBillingNotice(db,{contractId,jobKey,at,recipient,transport}){
 if(!fakeInstances.has(transport)||!time(at))throw Error('FICTIONAL_DELIVERY_ONLY');
 if(recipient?.verified!==true||recipient.contractId!==contractId||
    !evidence(recipient.reference)||!/^fixture_[a-z0-9]{1,50}@example\.invalid$/.test(recipient.address))
   throw Error('VERIFIED_FICTIONAL_RECIPIENT_REQUIRED');
 const row=await db.prepare('SELECT notice_type,due_at,deadline_at,variables_json FROM psk_billing_notice_plan WHERE contract_id=?1 AND job_key=?2').bind(contractId,jobKey).first();
 if(!row)throw Error('NOTICE_PLAN_NOT_FOUND');
 const plan={type:row.notice_type,dueAt:row.due_at,deadlineAt:row.deadline_at,variables:JSON.parse(row.variables_json)};
 if(at<plan.dueAt)return 'not-due';
 const rendered=template(plan);
 await db.prepare("INSERT INTO psk_billing_notice_delivery(job_key,state,template_version) VALUES (?1,'ready',?2) ON CONFLICT DO NOTHING").bind(jobKey,VERSION).run();
 await db.prepare("UPDATE psk_billing_notice_delivery SET state='unknown' WHERE job_key=?1 AND state='claimed' AND lease_until<=?2").bind(jobKey,at).run();
 if(at>=plan.deadlineAt){
  await db.prepare("UPDATE psk_billing_notice_delivery SET state='overdue' WHERE job_key=?1 AND state IN ('ready','retry-reviewed')").bind(jobKey).run();
  return 'deadline-passed';
 }
 const claim=await db.prepare("UPDATE psk_billing_notice_delivery SET state='claimed',generation=generation+1,lease_until=?2 WHERE job_key=?1 AND state IN ('ready','retry-reviewed') AND template_version=?3 RETURNING generation").bind(jobKey,Math.min(at+60_000,plan.deadlineAt),VERSION).first();
 if(!claim)return 'held';
 const attemptKey=await digest(JSON.stringify([jobKey,claim.generation,VERSION]));
 let response;try{response=await transport.send({attemptKey,template:rendered,address:recipient.address});}catch{response=null;}
 const receipt=response?.state==='accepted'&&evidence(response.receipt)?response.receipt:null;
 const state=receipt?'accepted':'unknown';
 const saved=await db.prepare("UPDATE psk_billing_notice_delivery SET state=?3,receipt_ref=?4 WHERE job_key=?1 AND generation=?2 AND state='claimed' RETURNING state").bind(jobKey,claim.generation,state,receipt).first();
 return saved?.state??'held';
}

export async function reconcileFictionalBillingNotice(db,{jobKey,generation,at,outcome,reviewReference}){
 if(!time(at)||!Number.isSafeInteger(generation)||generation<1||!evidence(reviewReference))
   throw Error('INDEPENDENT_FIXTURE_EVIDENCE_REQUIRED');
 // A new attempt is possible only after independently verified non-acceptance.
 // A positive receipt stays distinct from provider acceptance.
 const next=outcome==='independently-received'?'received':outcome==='independently-not-accepted'?'retry-reviewed':null;
 if(!next)throw Error('UNSUPPORTED_RECONCILIATION');
 const saved=await db.prepare(`UPDATE psk_billing_notice_delivery
  SET state=?3,review_ref=?4
  WHERE job_key=?1 AND generation=?2 AND
  ((?3='received' AND state IN ('unknown','accepted')) OR
  (?3='retry-reviewed' AND state='unknown' AND
  EXISTS (SELECT 1 FROM psk_billing_notice_plan WHERE job_key=?1 AND deadline_at>?5)))
  RETURNING state`).bind(jobKey,generation,next,reviewReference,at).first();
 return saved?.state??'held';
}
