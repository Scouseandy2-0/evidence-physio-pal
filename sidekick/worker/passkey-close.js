// Candidate-only self-service closure, reached through the gated passkey router.
// Delete authorization is rechecked inside the same transaction as cleanup.
import {billingClosurePredicate} from './membership.js';
import {publicationSubject} from './publication-budget.js';
export async function closePasskeyAccount(env,ctx,now=Date.now()){
 if(!ctx?.account_id||!ctx.token_hash||!ctx.credential_id||ctx.level!=='passkey'||ctx.mode!=='passkey')return false;
 if(typeof env.DB?.batch!=='function')throw Error('Transactional storage required');
 const id=ctx.account_id,tombstone='deleted:'+crypto.randomUUID(),subject=await publicationSubject(id);
 const gone='NOT EXISTS(SELECT 1 FROM accounts WHERE id=?)';
 const statements=[
  // The last-owner trigger is authoritative even under simultaneous closure.
  // Billing-linked accounts need a separate settled-billing workflow first.
  env.DB.prepare(`DELETE FROM accounts WHERE id=? AND disabled_at IS NULL
   AND EXISTS(SELECT 1 FROM passkey_accounts p JOIN passkey_sessions k ON k.account_id=p.account_id
     JOIN account_sessions s ON s.token_hash=k.token_hash JOIN passkey_credentials c ON c.id=k.credential_id AND c.account_id=p.account_id
     WHERE p.account_id=accounts.id AND p.mode='passkey' AND p.epoch=? AND k.epoch=p.epoch
     AND k.token_hash=? AND s.account_id=p.account_id AND s.revoked_at IS NULL AND s.expires_at>?
     AND k.level='passkey' AND k.authenticated_at>? AND c.last_used_at IS NOT NULL)
   AND NOT EXISTS(SELECT 1 FROM memberships m WHERE m.owner_id=accounts.id AND ${billingClosurePredicate})`)
   .bind(id,ctx.epoch,ctx.token_hash,now,now-300000,now),
  // Account deletion and its passkey triggers run first. If authorization did
  // not delete the account, every following cleanup statement is a no-op.
  env.DB.prepare(`DELETE FROM publication_budgets WHERE subject_hash=? AND ${gone}`).bind(subject,id),
  env.DB.prepare(`DELETE FROM workspaces WHERE owner_id=? AND ${gone}`).bind(id,id),
  env.DB.prepare(`DELETE FROM memberships WHERE owner_id=? AND ${gone}`).bind(id,id),
  env.DB.prepare(`DELETE FROM account_sessions WHERE account_id=? AND ${gone}`).bind(id,id),
  env.DB.prepare(`DELETE FROM account_invites WHERE created_by=? AND used_at IS NULL AND ${gone}`).bind(id,id),
  env.DB.prepare(`UPDATE account_invites SET email=NULL,used_by=NULL WHERE used_by=? AND ${gone}`).bind(id,id),
  env.DB.prepare(`UPDATE account_invites SET created_by=? WHERE created_by=? AND used_at IS NOT NULL AND ${gone}`).bind(tombstone,id,id),
  env.DB.prepare(`UPDATE privacy_requests SET owner_id=?,contact_email='',status='closed',updated_at=?,closed_at=COALESCE(closed_at,?),open_key=NULL WHERE owner_id=? AND ${gone}`).bind(tombstone,now,now,id,id)
 ];
 try{const results=await env.DB.batch(statements);// D1 includes trigger effects in changes; a successful single-account
 // deletion may report more than one change. Zero means no authorized delete.
 return Number(results[0]?.meta?.changes)>0;}
 catch(error){if([error?.message,error?.cause?.message].some(s=>String(s||'').includes('PSK_LAST_ACTIVE_OWNER')))return false;throw error;}
}
