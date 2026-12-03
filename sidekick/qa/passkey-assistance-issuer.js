// QA/operator-side primitive only. This module has no HTTP route or delivery
// mechanism and must not be imported by the public Worker bundle.
import {randomBytes} from 'node:crypto';
import {GRANT_TTL_MS,migrationProof} from '../worker/passkey-assistance.js';

export async function issueFictionalMigrationGrant(db,{accountId,email,realm,now=Date.now()}){
  // Until independent operator/identity workflows are accepted, this helper
  // cannot prepare a grant for a real address or the main preview realm.
  if(typeof accountId!=='string'||!accountId||typeof email!=='string'||!email.endsWith('@example.invalid')||
      !['https://passkey-app-fixture.invalid','https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev'].includes(realm)||
      !Number.isSafeInteger(now))throw new Error('Only fictional grants in the disposable realm are supported');
  const firstCode=randomBytes(32).toString('base64url'),secondCode=randomBytes(32).toString('base64url');
  const proof=await migrationProof(firstCode,secondCode);
  const row=await db.prepare(`INSERT INTO passkey_migration_grants(account_id,proof_hash,realm,created_at,expires_at)
    SELECT a.id,?,?,?,? FROM accounts a LEFT JOIN passkey_accounts p ON p.account_id=a.id
    WHERE a.id=? AND a.email=? AND a.disabled_at IS NULL AND COALESCE(p.mode,'legacy')='legacy'
    AND NOT EXISTS(SELECT 1 FROM passkey_credentials c WHERE c.account_id=a.id AND c.last_used_at IS NOT NULL)
    ON CONFLICT(account_id) DO UPDATE SET proof_hash=excluded.proof_hash,realm=excluded.realm,
      created_at=excluded.created_at,expires_at=excluded.expires_at RETURNING account_id`)
    .bind(proof,realm,now,now+GRANT_TTL_MS,accountId,email).first();
  if(!row)throw new Error('No eligible fictional account');
  return {email,firstCode,secondCode};
}
