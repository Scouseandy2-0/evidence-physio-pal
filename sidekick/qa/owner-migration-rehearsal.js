import {scopePlan,migrationState,applyNextMigration,schemaFingerprint} from './owner-migration.js';
const prefix='owner_migration_r1_';
const expect=(value,label)=>{if(!value)throw Error(label);};
async function refused(fn,label){let failed=false;try{await fn();}catch{failed=true;}expect(failed,label);}
export async function rehearseOwnerMigration(DB,sourcePlan){
 const plan=scopePlan(sourcePlan,prefix),checks=[];
 const before=await schemaFingerprint(DB);
 const occupied=await DB.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name GLOB 'owner_migration_r1_*'").first();expect(occupied.n===0,'Rehearsal namespace occupied; preserve it for inspection');
 await DB.batch([
  DB.prepare('CREATE TABLE '+prefix+'accounts(id TEXT PRIMARY KEY,password_hash TEXT,email TEXT,role TEXT,disabled_at INTEGER,updated_at INTEGER)'),
  DB.prepare('CREATE TABLE '+prefix+'account_sessions(token_hash TEXT PRIMARY KEY,account_id TEXT,revoked_at INTEGER)'),
  DB.prepare('CREATE TABLE '+prefix+'workspaces(owner_id TEXT PRIMARY KEY,data TEXT)'),
  DB.prepare('INSERT INTO '+prefix+"accounts VALUES('fictional-owner','unchanged','fiction@example.invalid','owner',NULL,1)"),
  DB.prepare('INSERT INTO '+prefix+"account_sessions VALUES('fictional-session','fictional-owner',NULL)"),
  DB.prepare('INSERT INTO '+prefix+"workspaces VALUES('fictional-owner','fictional-record')")
 ]);
 const baseline=JSON.stringify(await DB.prepare('SELECT * FROM '+prefix+'accounts').first());
 await refused(()=>applyNextMigration(DB,plan,{prefix,fault:true}),'First D1 batch must roll back');
 expect((await migrationState(DB,plan,prefix)).completed===0,'First migration partial state');checks.push('0010 schema and journal roll back atomically on interruption');
 expect((await applyNextMigration(DB,plan,{prefix})).completed===1,'0010 completion');checks.push('0010 additive schema and hash journal commit together');
 // A new call reconstructs state solely from D1, with no process-local progress.
 await refused(()=>applyNextMigration(DB,plan,{prefix,fault:true}),'Second D1 batch must roll back');
 expect((await migrationState(DB,plan,prefix)).completed===1,'0011 partial state');checks.push('0011 ALTER and trigger replacement roll back without losing 0010');
 expect((await applyNextMigration(DB,plan,{prefix})).completed===2,'0011 completion');checks.push('Fresh invocation resumes only the next exact pinned migration');
 expect((await applyNextMigration(DB,plan,{prefix})).changed===false,'Replay changed schema');checks.push('Completed journal replay is a no-op');
 await DB.prepare('UPDATE '+prefix+"journal SET sha256='unexpected' WHERE position=1").run();
 await refused(()=>applyNextMigration(DB,plan,{prefix}),'Journal drift accepted');
 await DB.prepare('UPDATE '+prefix+'journal SET sha256=? WHERE position=1').bind(plan.steps[1].sha256).run();checks.push('Unknown journal checksum is refused');
 await DB.prepare('CREATE INDEX '+prefix+'passkey_unreviewed ON '+prefix+'passkey_accounts(epoch)').run();
 await refused(()=>applyNextMigration(DB,plan,{prefix}),'Schema drift accepted');
 await DB.prepare('DROP INDEX '+prefix+'passkey_unreviewed').run();checks.push('Unexpected schema object is refused');
 expect(JSON.stringify(await DB.prepare('SELECT * FROM '+prefix+'accounts').first())===baseline,'Legacy account mutated');
 expect((await DB.prepare('SELECT data FROM '+prefix+'workspaces').first()).data==='fictional-record','Workspace mutated');
 expect((await DB.prepare('SELECT revoked_at FROM '+prefix+'account_sessions').first()).revoked_at===null,'Session mutated');checks.push('Additive migration preserves fictional credentials, sessions and records');
 await DB.prepare('INSERT INTO '+prefix+"passkey_accounts(account_id,user_handle,mode,created_at) VALUES('fictional-owner','fictional-handle','passkey',1)").run();
 await refused(()=>DB.prepare('UPDATE '+prefix+"passkey_accounts SET mode='legacy'").run(),'Password downgrade accepted');checks.push('Passkey downgrade trigger still refuses legacy policy');
 const tables=['passkey_sessions','passkey_challenges','passkey_credentials','passkey_accounts','account_sessions','accounts','workspaces','journal'];
 await DB.batch(tables.map(n=>DB.prepare('DROP TABLE '+prefix+n)));
 expect((await DB.prepare("SELECT COUNT(*) n FROM sqlite_master WHERE name GLOB 'owner_migration_r1_*'").first()).n===0,'Cleanup incomplete');
 expect(await schemaFingerprint(DB)===before,'Unrelated QA state changed');checks.push('Only owned fictional objects removed; unrelated QA state unchanged');
 return {revision:'owner-schema-r1',passed:true,checks:checks.length,details:checks,namespaceClean:true,unrelatedQaStatePreserved:true,migrationFiles:sourcePlan.steps.map(s=>({file:s.file,sha256:s.sha256})),mainChanged:false,scope:'Exact 0010/0011 SQL with identifier-only namespacing on existing disposable D1. No main migration, provider restore, app/device retest or message.'};
}
