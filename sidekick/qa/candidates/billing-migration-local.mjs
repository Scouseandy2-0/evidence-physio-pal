// Isolated proposal, not imported by an application or deployment entry.
// D1 batch owns the transaction. Never run the mixed migration directory.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
export const billingBaselineFiles=['0000_good_kate_bishop.sql','0001_clean_lilith.sql','0002_goofy_ken_ellis.sql','0003_accounts.sql','0004_owner_guards.sql','0005_owner_recovery.sql','0006_owner_email_recovery.sql','0007_account_login_budgets.sql','0008_publication_budgets.sql','0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql'];
const sha=s=>createHash('sha256').update(s).digest('hex');
const tables=['memberships','billing_events','billing_event_claims','billing_reconciliation_state','billing_schema_migrations'];
const ledgerDDL='CREATE TABLE billing_schema_migrations (name TEXT PRIMARY KEY NOT NULL, sha256 TEXT NOT NULL, applied_at INTEGER NOT NULL)';
const migrationName='0013_billing_reliability.sql';
const shape=sql=>tables.flatMap(name=>sql.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE tbl_name=? AND sql IS NOT NULL ORDER BY type,name").all(name));
export async function billingMigrationPlan(app,proposalSQL){
 assert.equal(typeof proposalSQL,'string');const sql=new DatabaseSync(':memory:');
 try{
  const sources=[];for(const name of billingBaselineFiles){const text=await readFile(app+'/drizzle/'+name,'utf8');sql.exec(text);sources.push({name,sha256:sha(text)});}
  const before=shape(sql),statements=proposalSQL.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean);assert.equal(statements.length,4);assert.ok(statements.every(s=>s.endsWith(';')));
  for(const statement of statements)sql.exec(statement);sql.exec(ledgerDDL);
  return {kind:'fictional-billing-additive-migration-review',name:migrationName,sqlSHA256:sha(proposalSQL),baseline:sources,before,after:shape(sql),statements:[...statements,ledgerDDL],ledgerDDL,forbiddenMigration:'0009_password_rehash.sql',hostedApplyAllowed:false};
 }finally{sql.close();}
}
export {applyBillingMigrationLocal} from './billing-migration-runtime.js';
