// Main-specific runner: no HTTP route, no default migrations, no credentials.
// Each additive migration, private hash journal and existing D1 journal entry are
// committed in one D1 batch. An ambiguous state is refused without repair.
import {migrationState} from './owner-migration.js';
const journal='owner_auth_migration_journal';
const legacy=['0000_good_kate_bishop.sql','0001_clean_lilith.sql','0002_goofy_ken_ellis.sql','0003_accounts.sql','0004_owner_guards.sql','0005_owner_recovery.sql','0006_owner_email_recovery.sql','0007_account_login_budgets.sql','0008_publication_budgets.sql'];
function journalView(DB){return {prepare(sql){const statement=DB.prepare(sql.replace(/\bjournal\b/g,journal));return {first:()=>statement.first(),all:()=>statement.all(),bind:(...args)=>statement.bind(...args.map(v=>v==='journal'?journal:v))};}};}
export async function mainMigrationPreflight(DB,plan){
 const state=await migrationState(journalView(DB),plan);
 const entries=(await DB.prepare('SELECT name FROM d1_migrations ORDER BY id').all()).results.map(r=>r.name);
 const expected=[...legacy,...plan.steps.slice(0,state.completed).map(s=>s.file)];
 if(JSON.stringify(entries)!==JSON.stringify(expected))throw Error('Main D1 journal differs');
 const continuity=await DB.prepare("SELECT count(*) n,sum(CASE WHEN id='preview-owner' AND role='owner' AND recovery_code_hash IS NOT NULL THEN 1 ELSE 0 END) owner FROM accounts WHERE disabled_at IS NULL").first();
 if(continuity.n!==1||continuity.owner!==1)throw Error('Main owner continuity differs');
 if(state.completed){const activity=await DB.prepare('SELECT (SELECT count(*) FROM passkey_accounts)+(SELECT count(*) FROM passkey_credentials)+(SELECT count(*) FROM passkey_sessions)+(SELECT count(*) FROM passkey_challenges) n').first();if(activity.n!==0)throw Error('Enrollment already started; do not run schema installer');}
 return state;
}
export async function applyMainOwnerMigration(DB,plan,{fault=false}={}){
 const state=await mainMigrationPreflight(DB,plan);if(!state.remaining)return {completed:state.completed,changed:false};
 const step=plan.steps[state.completed];
 const batch=[DB.prepare('CREATE TABLE IF NOT EXISTS '+journal+'(position INTEGER PRIMARY KEY,file TEXT NOT NULL UNIQUE,sha256 TEXT NOT NULL)'),...step.statements.map(s=>DB.prepare(s)),DB.prepare('INSERT INTO '+journal+' VALUES(?,?,?)').bind(state.completed,step.file,step.sha256),DB.prepare('INSERT INTO d1_migrations(name) VALUES(?)').bind(step.file)];
 if(fault)batch.push(DB.prepare('INSERT INTO owner_auth_forced_missing VALUES(1)'));
 await DB.batch(batch);return {...await mainMigrationPreflight(DB,plan),changed:true};
}
