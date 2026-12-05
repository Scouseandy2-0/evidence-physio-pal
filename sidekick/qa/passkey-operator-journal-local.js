// Local durability rehearsal only. No Worker imports this, no provider adapters,
// no remote D1, and no raw proof or contact destination in the SQLite journal.
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID } from 'node:crypto';
import { preflight, QA_TARGET } from './passkey-operator-workflow.js';
import { GRANT_TTL_MS, migrationProof } from '../worker/passkey-assistance.js';

const accountPattern = /^operator-fixture(?:-[a-z0-9]{1,24})?$/;
const openStates = new Set(['issued', 'delivering', 'delivered']);
const publicState = row => row && ({jobId:row.id,state:row.state,expiresAt:row.expires_at,
  confirmedChannels:row.confirmed});
const insert = `
  INSERT INTO passkey_migration_grants(account_id,proof_hash,realm,created_at,expires_at)
  SELECT a.id,?,?,?,? FROM accounts a LEFT JOIN passkey_accounts p ON p.account_id=a.id
  WHERE a.id=? AND a.email=? AND a.disabled_at IS NULL AND COALESCE(p.mode,'legacy')='legacy'
    AND NOT EXISTS (SELECT 1 FROM passkey_credentials c WHERE c.account_id=a.id AND c.last_used_at IS NOT NULL)
  ON CONFLICT(account_id) DO NOTHING RETURNING account_id`;

export function localOperatorJournal(sql, {clock=Date.now}={}) {
  if (!(sql instanceof DatabaseSync)) throw Error('LOCAL_SQLITE_ONLY');
  // Test harness explicitly seeds this marker in its disposable DB. No migrations.
  if (sql.prepare("SELECT label FROM local_operator_fixture_guard LIMIT 1").get()?.label !== 'fictional-recovery-journal-v1')
    throw Error('FICTIONAL_LOCAL_DATABASE_REQUIRED');
  sql.exec(`CREATE TABLE IF NOT EXISTS local_operator_jobs (
    id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, account_id TEXT NOT NULL,
    proof_hash TEXT NOT NULL, issued_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('issued','delivering','delivered','revoked','review')),
    confirmed INTEGER NOT NULL DEFAULT 0 CHECK(confirmed BETWEEN 0 AND 2)
  );
  CREATE UNIQUE INDEX IF NOT EXISTS local_operator_one_open
   ON local_operator_jobs(account_id) WHERE state!='revoked';`);
  const memory=new Map();
  const tx=fn=>{
    sql.exec('BEGIN IMMEDIATE');
    try {const result=fn();sql.exec('COMMIT');return result;}
    catch(error){sql.exec('ROLLBACK');throw error;}
  };
  const get=id=>sql.prepare('SELECT * FROM local_operator_jobs WHERE id=?').get(id);
  const activeGrant=row=>sql.prepare(
    'SELECT account_id FROM passkey_migration_grants WHERE account_id=? AND proof_hash=? AND realm=? AND expires_at=?'
  ).get(row.account_id,row.proof_hash,QA_TARGET.realm,row.expires_at);
  const validated=(request,now)=>{
    let reasons;
    try {
      reasons=preflight(request,now);
      if (!accountPattern.test(request.accountId)||request.email!==request.accountId+'@example.invalid'||
          typeof request.requestId!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(request.requestId)||
          !Array.isArray(request.approval?.channels)||
          request.approval.channels.some((v,i)=>v!==request.channels[i]?.destinationRef)||
          request.approval.channels.length!==2) throw Error();
    } catch {throw Error('FICTIONAL_OR_EXACT_APPROVAL_REQUIRED');}
    if(reasons.length)throw Error(reasons.join(','));
  };

  async function issue(input) {
    const request=structuredClone(input);
    validated(request,clock());
    const codes=[randomBytes(32).toString('base64url'),randomBytes(32).toString('base64url')];
    const proof=await migrationProof(...codes);
    const now=clock(), id=randomUUID(), expires=now+GRANT_TTL_MS;
    validated(request,now);
    tx(()=>{
      const prior=sql.prepare('SELECT * FROM local_operator_jobs WHERE account_id=? ORDER BY issued_at DESC LIMIT 1').get(request.accountId);
      if(prior?.state && prior.state!=='revoked')throw Error('OPEN_JOB_REQUIRES_RECONCILIATION');
      if(prior && request.identity.checkedAt<=prior.issued_at)throw Error('FRESH_IDENTITY_REQUIRED');
      if(sql.prepare('SELECT id FROM local_operator_jobs WHERE request_id=?').get(request.requestId))throw Error('APPROVAL_ALREADY_USED');
      if(!sql.prepare(insert).get(proof,QA_TARGET.realm,now,expires,request.accountId,request.email))throw Error('NO_ELIGIBLE_UNCLAIMED_FIXTURE');
      sql.prepare('INSERT INTO local_operator_jobs(id,request_id,account_id,proof_hash,issued_at,expires_at,state) VALUES(?,?,?,?,?,?,?)')
        .run(id,request.requestId,request.accountId,proof,now,expires,'issued');
    });
    memory.set(id,{codes,request});
    return publicState(get(id));
  }

  // Restart/uncertain delivery: never resend. Delete only the exact unconsumed
  // grant when the account still has legacy authority and no verified key.
  // A consumed or changed grant may have enrollment state outside this lock;
  // do not infer success or revoke any sessions on that ambiguous path.
  function reconcile(id) {
    memory.get(id)?.codes.fill(null);
    memory.delete(id);
    return tx(()=>{
      const row=get(id);
      if(!row||!openStates.has(row.state))return publicState(row);
      const legacy=sql.prepare(`SELECT a.id FROM accounts a LEFT JOIN passkey_accounts p ON p.account_id=a.id
        WHERE a.id=? AND a.email=? AND COALESCE(p.mode,'legacy')='legacy'
        AND NOT EXISTS(SELECT 1 FROM passkey_credentials c WHERE c.account_id=a.id AND c.last_used_at IS NOT NULL)`)
        .get(row.account_id,row.account_id+'@example.invalid');
      const removed=legacy && sql.prepare('DELETE FROM passkey_migration_grants WHERE account_id=? AND proof_hash=? AND realm=? AND expires_at=?')
        .run(row.account_id,row.proof_hash,QA_TARGET.realm,row.expires_at).changes===1;
      sql.prepare('UPDATE local_operator_jobs SET state=? WHERE id=?').run(removed?'revoked':'review',id);
      return publicState(get(id));
    });
  }

  async function deliver(id,sinks) {
    const ephemeral=memory.get(id);
    if(!ephemeral)throw Error('NO_EPHEMERAL_PROOFS_RECONCILE_ONLY');
    const usable=(row,state)=>{
      const now=clock();
      validated(ephemeral.request,now);
      if(row?.state!==state||now>=row.expires_at||!activeGrant(row))throw Error('JOB_NOT_CURRENT');
    };
    if(get(id)?.state!=='issued')throw Error('JOB_NOT_ISSUED');
    try {
      if(!Array.isArray(sinks)||sinks.length!==2||sinks[0]===sinks[1]||sinks.some(x=>x?.simulated!==true||typeof x.deliver!=='function'))
        throw Error('SIMULATED_CHANNELS_ONLY');
      tx(()=>{usable(get(id),'issued');sql.prepare("UPDATE local_operator_jobs SET state='delivering' WHERE id=?").run(id);});
      const receipts=new Set();
      for(let i=0;i<2;i++){
        const row=get(id);usable(row,'delivering');
        const r=await sinks[i].deliver({code:ephemeral.codes[i],destinationRef:ephemeral.request.channels[i].destinationRef,expiresAt:row.expires_at});
        if(r?.status!=='delivered'||typeof r.receiptRef!=='string'||!r.receiptRef||receipts.has(r.receiptRef))throw Error('UNCONFIRMED_DELIVERY');
        receipts.add(r.receiptRef);
        tx(()=>{
          usable(get(id),'delivering');
          sql.prepare('UPDATE local_operator_jobs SET confirmed=?,state=? WHERE id=?').run(i+1,i===1?'delivered':'delivering',id);
        });
      }
      return publicState(get(id));
    } catch {return reconcile(id);}
    finally {ephemeral.codes.fill(null); memory.delete(id);}
  }
  return {issue,deliver,reconcile,receipt:id=>publicState(get(id))};
}
