// Internal fictional-QA issuer. No HTTP endpoint or delivery capability.
// Job ownership and real app grants are committed/revoked in the same D1 batch.
import {preflight,QA_TARGET} from './passkey-operator-workflow.js';
import {migrationProof} from '../worker/passkey-assistance.js';
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const code=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function validate(request,now){
 if(!request||typeof request.email!=='string'||!uuid.test(request.requestId||'')||!request.accountId?.startsWith('recipient-fixture-')||!uuid.test(request.accountId.slice(18))||!Number.isSafeInteger(now)||preflight(request,now).length)throw Error('OPERATOR_PREFLIGHT_REFUSED');
}
export async function issueOperatorGrant(db,request,now=Date.now()){
 validate(request,now);
 const expires=Math.min(now+900000,request.approval.expiresAt);
 if(expires-now<60000)throw Error('APPROVAL_WINDOW_TOO_SHORT');
 const id=crypto.randomUUID(),firstCode=code(),secondCode=code(),proof=await migrationProof(firstCode,secondCode);
 try{
  await db.batch([
   db.prepare(`INSERT INTO operator_grant_jobs(id,account_id,request_ref,proof_hash,epoch,issued_at,expires_at,state)
    SELECT ?,a.id,?,?,COALESCE(p.epoch,0),?,?,'issued' FROM accounts a LEFT JOIN passkey_accounts p ON p.account_id=a.id
    WHERE a.id=? AND a.email=? AND a.disabled_at IS NULL AND COALESCE(p.mode,'legacy')='legacy'
    AND NOT EXISTS(SELECT 1 FROM passkey_credentials WHERE account_id=a.id AND last_used_at IS NOT NULL)
    AND NOT EXISTS(SELECT 1 FROM passkey_migration_grants WHERE account_id=a.id)
    AND NOT EXISTS(SELECT 1 FROM operator_grant_jobs WHERE account_id=a.id AND state='issued')
    AND NOT EXISTS(SELECT 1 FROM operator_grant_jobs WHERE account_id=a.id AND issued_at>=?)
    ON CONFLICT DO NOTHING`).bind(id,request.requestId,proof,now,expires,request.accountId,request.email,request.identity.checkedAt),
   db.prepare(`INSERT INTO passkey_migration_grants(account_id,proof_hash,realm,created_at,expires_at)
    SELECT account_id,proof_hash,?,issued_at,expires_at FROM operator_grant_jobs WHERE id=?`).bind(QA_TARGET.realm,id),
   db.prepare("INSERT INTO operator_grant_audit(job_id,event,occurred_at) SELECT id,'issued',? FROM operator_grant_jobs WHERE id=?").bind(now,id)
  ]);
  if(!await db.prepare('SELECT id FROM operator_grant_jobs WHERE id=?').bind(id).first())throw Error('Refused');
 }catch{throw Error('GRANT_ISSUANCE_REFUSED');}
 // Caller must keep these only in ephemeral private transport memory. Never
 // serialize this object to receipts, logs, browser URLs, chat or GitHub.
 return {jobId:id,expiresAt:expires,firstCode,secondCode};
}
export async function revokeOperatorGrant(db,jobId,now=Date.now()){
 if(!uuid.test(jobId||'')||!Number.isSafeInteger(now))throw Error('INVALID_OPERATOR_JOB');
 // Each statement rechecks current job, epoch and absence of verified access.
 // Old callbacks cannot touch any later issue, legacy session or verified key.
 const eligible=`EXISTS(SELECT 1 FROM operator_grant_jobs j JOIN accounts a ON a.id=j.account_id
  LEFT JOIN passkey_accounts p ON p.account_id=a.id WHERE j.id=? AND j.state='issued' AND j.issued_at<=?
  AND a.id LIKE 'recipient-fixture-%' AND a.email=a.id||'@example.invalid'
  AND COALESCE(p.epoch,0)=j.epoch AND COALESCE(p.mode,'legacy')='legacy'
  AND NOT EXISTS(SELECT 1 FROM passkey_credentials c WHERE c.account_id=a.id AND c.last_used_at IS NOT NULL)
  AND NOT EXISTS(SELECT 1 FROM passkey_migration_grants g WHERE g.account_id=a.id AND g.proof_hash!=j.proof_hash))`;
 try{
  await db.batch([
   db.prepare(`DELETE FROM passkey_migration_grants WHERE (account_id,proof_hash) IN(SELECT account_id,proof_hash FROM operator_grant_jobs WHERE id=?) AND ${eligible}`).bind(jobId,jobId,now),
   db.prepare(`UPDATE account_sessions SET revoked_at=? WHERE token_hash IN(
    SELECT s.token_hash FROM account_sessions s JOIN passkey_sessions k ON k.token_hash=s.token_hash
    JOIN operator_grant_jobs j ON j.account_id=s.account_id WHERE j.id=? AND k.level='enroll'
    AND k.epoch=j.epoch AND s.created_at>=j.issued_at AND s.created_at<j.expires_at)
    AND revoked_at IS NULL AND ${eligible}`).bind(now,jobId,jobId,now),
   db.prepare(`DELETE FROM passkey_credentials WHERE account_id=(SELECT account_id FROM operator_grant_jobs WHERE id=?) AND last_used_at IS NULL AND created_at>=(SELECT issued_at FROM operator_grant_jobs WHERE id=?) AND ${eligible}`).bind(jobId,jobId,jobId,now),
   db.prepare(`DELETE FROM passkey_challenges WHERE account_id=(SELECT account_id FROM operator_grant_jobs WHERE id=?) AND purpose='register' AND ${eligible}`).bind(jobId,jobId,now),
   db.prepare(`UPDATE operator_grant_jobs SET state='revoked' WHERE id=? AND ${eligible}`).bind(jobId,jobId,now),
   db.prepare("INSERT INTO operator_grant_audit(job_id,event,occurred_at) SELECT id,'revoked',? FROM operator_grant_jobs WHERE id=? AND state='revoked' ON CONFLICT DO NOTHING").bind(now,jobId)
  ]);
  const row=await db.prepare('SELECT state FROM operator_grant_jobs WHERE id=?').bind(jobId).first();
  return {revoked:row?.state==='revoked',reviewRequired:row?.state!=='revoked'};
 }catch{throw Error('GRANT_REVOCATION_UNCONFIRMED');}
}
export async function operatorGrantReceipt(db,jobId){
 if(!uuid.test(jobId||''))throw Error('INVALID_OPERATOR_JOB');
 const row=await db.prepare(`SELECT j.id,j.state,j.expires_at,
  (SELECT count(*) FROM passkey_migration_grants g WHERE g.account_id=j.account_id AND g.proof_hash=j.proof_hash) AS grant_present
  FROM operator_grant_jobs j WHERE j.id=?`).bind(jobId).first();
 return row?{jobId:row.id,state:row.state,expiresAt:row.expires_at,grantPresent:row.grant_present===1}:null;
}
