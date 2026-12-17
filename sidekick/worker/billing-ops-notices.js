// Isolated operations prototype. No I/O, clock, credentials, recipients or transport.
// Times are UTC epoch milliseconds resolved upstream from the reviewed terms and
// authoritative liability/cancellation information. This is not a legal review.
const HOUR=3600000, DAY=24*HOUR, MAX=Date.UTC(2200,0,1);
const kinds=new Set(['monthly','annual']);
const t=(value,label)=>{if(!Number.isSafeInteger(value)||value<0||value>=MAX)throw new TypeError(label);return value;};
const id=(value,label)=>{if(typeof value!=='string'||!/^[A-Za-z0-9_.-]{1,96}$/.test(value))throw new TypeError(label);return value;};
const money=(value)=>{if(!Number.isSafeInteger(value)||value<=0)throw new TypeError('verified inclusive charge amount required');return value;};
const job=(contract,occurrence,type,dueAt,deadlineAt,variables)=>Object.freeze({
  key:JSON.stringify(['psk-notice-v1',contract,occurrence,type]),type,dueAt,deadlineAt,
  variables:Object.freeze({...variables})
});
function reviewedContract(input){
  if(input?.scope!=='reviewed-paid-consumer'||input.currency!=='GBP'||!kinds.has(input.interval))throw new TypeError('reviewed paid consumer contract required');
  return {contract:id(input.contractId,'contractId'),interval:input.interval,terms:id(input.termsVersion,'termsVersion')};
}
function leadWindow(window, earliestLead, latestLead, label){
  if(!window || !Number.isInteger(window.earliestDays)||!Number.isInteger(window.latestDays)||
     window.earliestDays!==earliestLead||window.latestDays!==latestLead)throw new TypeError(label);
}
function plannedReminder(contract,occurrence,reminderType,deadline,lastCancelAt,days,variables){
  const dueAt=lastCancelAt-days*DAY;
  if(dueAt<0 || dueAt>=deadline)throw new TypeError('invalid timing window');
  return job(contract,occurrence,reminderType,dueAt,deadline,variables);
}

// Reviewed windows are operational proposals, not fixed statutory intervals.
// Monthly applicability must be determined from the actual six-month liability
// sequence by the reviewed schedule producer, not inferred from Stripe cadence.
export function renewalReminders(contract, liability){
  const c=reviewedContract(contract);
  if(liability?.verified!==true||liability.cancellable!==true||liability.termsVersion!==c.terms)
    throw new TypeError('verified cancellable liability and matching disclosure required');
  const occurrence=id(liability.id,'liability id');
  const payableAt=t(liability.liabilityAt,'liabilityAt');
  const lastCancelAt=t(liability.cancelByAt,'cancelByAt');
  if(lastCancelAt>=payableAt)throw new TypeError('last cancellation cutoff must precede liability');
  const variables={currency:'GBP',inclusiveAmountPence:money(liability.amountPence),interval:c.interval,lastCancelAt,payableAt,termsVersion:c.terms};
  if(c.interval==='monthly'){
    if(liability.monthlySelection==='not-selected')return [];
    if(liability.monthlySelection!=='verified-six-month-liability'||!liability.selectionReference)throw new TypeError('reviewed monthly selection evidence required');
    id(liability.selectionReference,'monthly selection reference');
    leadWindow(liability.disclosedWindow,14,7,'matching reviewed monthly reminder window required');
    return [plannedReminder(c.contract,occurrence,'renewal-monthly',lastCancelAt-7*DAY,lastCancelAt,14,variables)];
  }
  if(liability.annualSequence!=='verified-annual'||!liability.selectionReference)throw new TypeError('reviewed annual sequence evidence required');
  id(liability.selectionReference,'annual selection reference');
  leadWindow(liability.earlyDisclosedWindow,35,28,'matching reviewed annual early window required');
  leadWindow(liability.disclosedWindow,14,7,'matching reviewed annual later window required');
  return [
    plannedReminder(c.contract,occurrence,'renewal-annual-early',lastCancelAt-28*DAY,lastCancelAt,35,variables),
    plannedReminder(c.contract,occurrence,'renewal-annual-later',lastCancelAt-7*DAY,lastCancelAt,14,variables),
  ];
}

export function renewalCoolingOffNotice(contract, occurrence){
  if(occurrence?.kind==='separate-no-card-trial')return [];
  const c=reviewedContract(contract);
  if(occurrence?.kind==='ordinary-monthly-renewal'&&c.interval==='monthly')return [];
  if(occurrence?.verified!==true||!['relevant-annual-renewal','relevant-concessionary-conversion'].includes(occurrence.kind)||
     (occurrence.kind==='relevant-annual-renewal'&&c.interval!=='annual'))
    throw new TypeError('verified relevant paid renewal required');
  const at=t(occurrence.effectiveAt,'effectiveAt'),end=t(occurrence.reviewedWindowEndAt,'reviewedWindowEndAt');
  const by=t(occurrence.reviewedNoticeDeadlineAt,'reviewedNoticeDeadlineAt');
  if(by<=at||end<=at||by>=end)throw new TypeError('chronological reviewed notice and cancellation dates required');
  return [job(c.contract,id(occurrence.id,'renewal id'),'renewal-cooling-off',at,by,
    {effectiveAt:at,provisionalCoolingOffWindowEndAt:end,termsVersion:c.terms})];
}

export function endOfContractNotice(contract, notice){
  const c=reviewedContract(contract);
  if(notice?.verified!==true||notice?.kind!=='ordinary-end')throw new TypeError('verified ordinary ending required; statutory cancellation separate');
  const at=t(notice.consumerNotifiedAt,'consumerNotifiedAt');
  const endAt=t(notice.effectiveEndAt,'effectiveEndAt');
  const by=notice.channel==='online'?t(at+DAY,'24-hour notice deadline'):
    notice.channel==='other'?t(notice.reviewedWorkingDayDeadlineAt,'reviewed working-day deadline'):NaN;
  if(!Number.isSafeInteger(by)||by<=at||endAt<at)throw new TypeError('valid timing, channel and effective end required');
  return [job(c.contract,id(notice.id,'cancellation id'),'ordinary-end-confirmation',at,by,
    {consumerNotifiedAt:at,effectiveEndAt:endAt,termsVersion:c.terms})];
}

export function paidOrderConfirmation(contract, acceptance){
  const c=reviewedContract(contract);
  if(acceptance?.providerPaidAndMatched!==true||acceptance?.agreedTermsVersion!==c.terms)
    throw new TypeError('verified charge and accepted matching terms required');
  const paidAt=t(acceptance.paidAt,'paidAt'),by=t(acceptance.reviewedConfirmationDeadlineAt,'reviewedConfirmationDeadlineAt');
  if(by<=paidAt)throw new TypeError('reviewed deadline follows verified acceptance');
  return [job(c.contract,id(acceptance.id,'acceptance id'),'paid-order-confirmation',paidAt,by,
    {paidAt,interval:c.interval,currency:'GBP',inclusiveAmountPence:money(acceptance.amountPence),termsVersion:c.terms})];
}

// Internal planner/staging API only; never pass request bodies directly. The
// trusted caller must establish source verification and exact reviewed terms.
// Side effects are confined to the explicitly supplied D1 staging binding.
const planners=Object.freeze({renewal:renewalReminders,coolingOff:renewalCoolingOffNotice,
  ordinaryEnd:endOfContractNotice,paidOrder:paidOrderConfirmation});

export async function planAndStoreBillingNotices(db,{kind,contract,event,recordedAt}){
  if(!Object.hasOwn(planners,kind))throw new TypeError('unsupported notice kind');
  const at=t(recordedAt,'recordedAt');
  const planned=planners[kind](contract,event);
  if(!planned.length)return [];
  const contractId=id(contract.contractId,'contractId');
  const sql=`INSERT INTO psk_billing_notice_plan
    (job_key,contract_id,notice_type,due_at,deadline_at,variables_json,recorded_at)
    VALUES (?1,?2,?3,?4,?5,?6,?7)
    ON CONFLICT(job_key) DO UPDATE SET variables_json=excluded.variables_json
    WHERE contract_id<>excluded.contract_id OR notice_type<>excluded.notice_type
       OR due_at<>excluded.due_at OR deadline_at<>excluded.deadline_at
       OR variables_json<>excluded.variables_json`;
  // D1 batch is atomic; the immutable migration trigger rejects conflicting
  // replays and rolls back the entire set, including the annual two-job plan.
  const result=await db.batch(planned.map(j=>db.prepare(sql).bind(j.key,contractId,j.type,
    j.dueAt,j.deadlineAt,JSON.stringify(j.variables),at)));
  if(result.length!==planned.length||result.some(r=>r.success!==true))
    throw new Error('NOTICE_PLAN_WRITE_UNPROVEN');
  return planned;
}

export async function readBillingNoticePlans(db,contractId,limit=50){
  const key=id(contractId,'contractId');
  if(!Number.isInteger(limit)||limit<1||limit>100)throw new TypeError('invalid notice query limit');
  const result=await db.prepare(`SELECT job_key,notice_type,due_at,deadline_at,variables_json,recorded_at
    FROM psk_billing_notice_plan WHERE contract_id=?1 ORDER BY due_at,job_key LIMIT ?2`)
    .bind(key,limit).all();
  if(result.success!==true||!Array.isArray(result.results))throw new Error('NOTICE_PLAN_READ_UNPROVEN');
  return result.results.map(r=>({key:r.job_key,type:r.notice_type,dueAt:r.due_at,
    deadlineAt:r.deadline_at,variables:JSON.parse(r.variables_json),recordedAt:r.recorded_at}));
}
