// Isolated D1 transaction prototype. No Worker route or delivery adapter.
import {randomBytes,randomUUID} from 'node:crypto';
import {preflight,QA_TARGET} from '../passkey-operator-workflow.js';
import {migrationProof,GRANT_TTL_MS} from '../../worker/passkey-assistance.js';
export const operatorD1Schema=[`CREATE TABLE candidate_operator_jobs (
 id TEXT PRIMARY KEY NOT NULL, request_id TEXT UNIQUE NOT NULL, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 proof_hash TEXT NOT NULL, issued_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('issued','revoked','review'))
)`,`CREATE UNIQUE INDEX candidate_operator_one_open ON candidate_operator_jobs(account_id) WHERE state!='revoked'`];
const publicRow=r=>r&&({jobId:r.id,state:r.state,expiresAt:r.expires_at});
export async function operatorD1Local(DB,{clock=Date.now}={}){
 if((await DB.prepare('SELECT label FROM local_operator_fixture_guard').first())?.label!=='fictional-recovery-journal-v1')throw Error('FICTIONAL_FIXTURE_REQUIRED');
 const memory=new Map(),get=id=>DB.prepare('SELECT * FROM candidate_operator_jobs WHERE id=?').bind(id).first();
 const validate=r=>{if(!/^operator-fixture(?:-[a-z0-9]{1,24})?$/.test(r.accountId)||r.email!==r.accountId+'@example.invalid'||!/^[a-zA-Z0-9_-]{1,80}$/.test(r.requestId||''))throw Error('FICTIONAL_IDENTITY_REQUIRED');const reasons=preflight(r,clock());if(reasons.length)throw Error(reasons.join(','));};
 async function issue(input){
  const r=structuredClone(input);validate(r);const codes=[randomBytes(32).toString('base64url'),randomBytes(32).toString('base64url')],proof=await migrationProof(...codes),id=randomUUID(),now=clock(),expires=now+GRANT_TTL_MS;validate(r);
  const eligibility=`SELECT a.id FROM accounts a LEFT JOIN passkey_accounts p ON p.account_id=a.id
   WHERE a.id=? AND a.email=? AND a.disabled_at IS NULL AND COALESCE(p.mode,'legacy')='legacy'
   AND NOT EXISTS(SELECT 1 FROM passkey_credentials c WHERE c.account_id=a.id AND c.last_used_at IS NOT NULL)
   AND NOT EXISTS(SELECT 1 FROM candidate_operator_jobs j WHERE j.account_id=a.id AND (j.state!='revoked' OR j.issued_at>=?))`;
  try{
   await DB.batch([
    DB.prepare(`INSERT INTO passkey_migration_grants(account_id,proof_hash,realm,created_at,expires_at) SELECT a.id,?,?,?,? FROM (${eligibility}) a WHERE 1 ON CONFLICT(account_id) DO NOTHING`).bind(proof,QA_TARGET.realm,now,expires,r.accountId,r.email,r.identity.checkedAt),
    DB.prepare(`INSERT INTO candidate_operator_jobs(id,request_id,account_id,proof_hash,issued_at,expires_at,state)
     SELECT ?,?,?,?,?,?,'issued' FROM passkey_migration_grants WHERE account_id=? AND proof_hash=? AND realm=? AND expires_at=?`).bind(id,r.requestId,r.accountId,proof,now,expires,r.accountId,proof,QA_TARGET.realm,expires)
   ]);
   const row=await get(id);if(!row)throw Error('OPEN_OR_UNKNOWN_GRANT_REQUIRES_REVIEW');memory.set(id,codes);return publicRow(row);
  }catch(e){codes.fill(null);throw e;}
 }
 async function reconcile(id){
  memory.get(id)?.fill(null);memory.delete(id);const row=await get(id);if(!row||row.state!=='issued')return publicRow(row);
  const safe=`SELECT 1 FROM accounts a LEFT JOIN passkey_accounts p ON p.account_id=a.id WHERE a.id=? AND a.email=? AND a.disabled_at IS NULL AND COALESCE(p.mode,'legacy')='legacy'
    AND NOT EXISTS(SELECT 1 FROM passkey_credentials c WHERE c.account_id=a.id AND c.last_used_at IS NOT NULL)`;
  await DB.batch([
   DB.prepare(`UPDATE candidate_operator_jobs SET state='revoked' WHERE id=? AND proof_hash=? AND state='issued' AND EXISTS(${safe})
    AND EXISTS(SELECT 1 FROM passkey_migration_grants WHERE account_id=? AND proof_hash=? AND realm=? AND expires_at=?)`).bind(id,row.proof_hash,row.account_id,row.account_id+'@example.invalid',row.account_id,row.proof_hash,QA_TARGET.realm,row.expires_at),
   DB.prepare(`DELETE FROM passkey_migration_grants WHERE account_id=? AND proof_hash=? AND realm=? AND expires_at=? AND EXISTS(SELECT 1 FROM candidate_operator_jobs WHERE id=? AND state='revoked')`).bind(row.account_id,row.proof_hash,QA_TARGET.realm,row.expires_at,id),
   DB.prepare("UPDATE candidate_operator_jobs SET state='review' WHERE id=? AND state='issued'").bind(id)
  ]);return publicRow(await get(id));
 }
 return {issue,reconcile,state:async id=>publicRow(await get(id)),lookup:async accountId=>{if(!/^operator-fixture(?:-[a-z0-9]{1,24})?$/.test(accountId))throw Error('FICTIONAL_IDENTITY_REQUIRED');return publicRow(await DB.prepare('SELECT * FROM candidate_operator_jobs WHERE account_id=? ORDER BY issued_at DESC LIMIT 1').bind(accountId).first());}};
}
