// Offline trusted-operator rehearsal. No issuer, provider, HTTP or hosted writes.
import {randomUUID} from 'node:crypto';
import {preflight} from './passkey-operator-workflow.js';
import {verifyCleanupReceipt} from './release-evidence.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function operatorLedger(sql){
 const transaction=action=>{sql.exec('BEGIN IMMEDIATE');try{const result=action();sql.exec('COMMIT');return result;}catch{sql.exec('ROLLBACK');throw Error('OPERATOR_LEDGER_REFUSED');}};
 const current=id=>sql.prepare('SELECT * FROM operator_jobs WHERE job_id=?').get(id);
 function change(job,state,now){
  if(now<job.checked_at||now<(sql.prepare('SELECT max(occurred_at) t FROM operator_audit WHERE job_id=?').get(job.job_id).t||0))throw Error('Clock moved backwards');
  const row=sql.prepare('UPDATE operator_jobs SET state=?,version=version+1 WHERE job_id=? AND version=? RETURNING *').get(state,job.job_id,job.version);
  if(!row)throw Error('Stale job');
  sql.prepare('INSERT INTO operator_audit(job_id,event,occurred_at,version) VALUES(?,?,?,?)').run(row.job_id,state,now,row.version);return row;
 }
 return {
  reserve(request,now=Date.now()){
   if(!Number.isSafeInteger(now)||!uuid.test(request?.requestId||'')||!/^recipient-fixture-[0-9a-f-]{36}$/.test(request?.accountId||'')||preflight(request,now).length)throw Error('OPERATOR_PREFLIGHT_REFUSED');
   return transaction(()=>{
    const previous=sql.prepare('SELECT max(checked_at) checked FROM operator_jobs WHERE account_ref=?').get(request.accountId);
    if(previous.checked!==null&&request.identity.checkedAt<=previous.checked)throw Error('Fresh identity required');
    const row={job_id:randomUUID(),account_ref:request.accountId,request_ref:request.requestId,checked_at:request.identity.checkedAt,expires_at:Math.min(now+900000,request.approval.expiresAt),state:'reserved',version:0};
    sql.prepare('INSERT INTO operator_jobs(job_id,account_ref,request_ref,checked_at,expires_at,state) VALUES(?,?,?,?,?,?)').run(row.job_id,row.account_ref,row.request_ref,row.checked_at,row.expires_at,row.state);
    sql.prepare("INSERT INTO operator_audit(job_id,event,occurred_at,version) VALUES(?,'reserved',?,0)").run(row.job_id,now);return row;
   });
  },
  advance(id,version,event,now=Date.now(),receipts=[]){
   if(!Number.isSafeInteger(now))throw Error('INVALID_TIME');
   return transaction(()=>{
    const job=current(id);if(!job||job.version!==version)throw Error('Stale job');
    if(!((job.state==='reserved'&&event==='delivering')||(job.state==='delivering'&&['delivered','needs_reconciliation'].includes(event))))throw Error('Invalid transition');
    if(now>=job.expires_at)return change(job,'needs_reconciliation',now);
    if(event==='delivered'&&(receipts.length!==2||new Set(receipts.map(r=>r.receiptRef)).size!==2||receipts.some((r,i)=>!uuid.test(r.receiptRef||'')||r.channel!==i||r.jobId!==id||r.status!=='delivered'||!Number.isSafeInteger(r.observedAt)||r.observedAt<job.checked_at||r.observedAt>now)))throw Error('Two confirmed receipts required');
    // delivered means two privately confirmed receipts, supplied by a trusted
    // test operator. This ledger does not verify a provider or mint authority.
    return change(job,event,now);
   });
  },
  reconcile(id,version,receipt,now=Date.now()){
   return transaction(()=>{
    const job=current(id);if(!job||job.version!==version||['completed','revoked'].includes(job.state)||!verifyCleanupReceipt(receipt,{accountRef:job.account_ref,jobId:id,now}).accepted)throw Error('Receipt refused');
    return change(job,receipt.outcome==='completed'?'completed':'revoked',now);
   });
  },
  expire(now=Date.now()){
   if(!Number.isSafeInteger(now))throw Error('INVALID_TIME');
   return transaction(()=>sql.prepare("SELECT * FROM operator_jobs WHERE expires_at<=? AND state IN ('reserved','delivering','delivered')").all(now).map(job=>change(job,'needs_reconciliation',now)).length);
  },
  receipt(id){const row=current(id);return row?{jobId:row.job_id,state:row.state,version:row.version,expiresAt:row.expires_at}:null;}
 };
}
