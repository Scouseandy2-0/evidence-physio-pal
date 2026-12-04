// Allowlisted additive schema runner. This module has no production HTTP route.
// Journal and each migration are one D1 batch. Unexplained/partial/drifted schema
// is refused, never repaired or dropped by inference.
const normalize=s=>s.replace(/[\s`";]+/g,'').toLowerCase();
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
export function scopePlan(plan,prefix=''){
 if(prefix&&!/^owner_migration_r1_$/.test(prefix))throw Error('Unreviewed namespace');
 const names=new Set(['accounts','account_sessions','journal',...plan.steps.flatMap(s=>s.schema.flatMap(o=>[o.name,o.tbl_name]))]);
 const replace=s=>s.replace(/\b[a-zA-Z_][a-zA-Z_0-9]*\b/g,id=>names.has(id)?prefix+id:id);
 return {...plan,steps:plan.steps.map(s=>({...s,statements:s.statements.map(replace),schema:s.schema.map(o=>({...o,name:replace(o.name),tbl_name:replace(o.tbl_name),sql:replace(o.sql)}))}))};
}
export async function migrationState(DB,plan,prefix=''){
 const journal=prefix+'journal',known=await DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").bind(journal).first();
 const rows=known?(await DB.prepare('SELECT file,sha256 FROM '+journal+' ORDER BY position').all()).results:[];
 if(rows.length>plan.steps.length||rows.some((r,i)=>r.file!==plan.steps[i].file||r.sha256!==plan.steps[i].sha256))throw Error('Migration journal differs');
 const pattern=prefix+'passkey_*';
 const schema=(await DB.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name GLOB ? ORDER BY type,name").bind(pattern).all()).results;
 const expected=rows.length?plan.steps[rows.length-1].schema:[];
 const clean=items=>items.map(o=>[o.type,o.name,o.tbl_name,normalize(o.sql)]);
 if(JSON.stringify(clean(schema))!==JSON.stringify(clean(expected)))throw Error('Migration schema differs');
 return {completed:rows.length,remaining:plan.steps.length-rows.length};
}
export async function applyNextMigration(DB,plan,{prefix='',fault=false,allowMain=false}={}){
 if(!prefix&&!allowMain)throw Error('Main migration execution is disabled');
 if(prefix!=='owner_migration_r1_')throw Error('Main migration execution is disabled');
 const state=await migrationState(DB,plan,prefix);if(!state.remaining)return {completed:state.completed,changed:false};
 const step=plan.steps[state.completed];
 // Every statement must mention only reviewed schema objects. No account data
 // mutation is part of these migrations; trigger bodies retain original logic.
 const batch=[DB.prepare('CREATE TABLE IF NOT EXISTS '+prefix+'journal(position INTEGER PRIMARY KEY,file TEXT NOT NULL UNIQUE,sha256 TEXT NOT NULL)'),...step.statements.map(s=>DB.prepare(s)),DB.prepare('INSERT INTO '+prefix+'journal VALUES(?,?,?)').bind(state.completed,step.file,step.sha256)];
 if(fault)batch.push(DB.prepare('INSERT INTO '+prefix+'forced_missing_table VALUES(1)'));
 await DB.batch(batch);
 return {...await migrationState(DB,plan,prefix),changed:true};
}
export async function schemaFingerprint(DB){
 const names=['accounts','account_sessions','workspaces','passkey_accounts','passkey_credentials','passkey_sessions','passkey_challenges'];
 const data=[];
 for(const name of names){const rows=(await DB.prepare('SELECT * FROM '+name+' ORDER BY 1').all()).results;data.push([name,rows]);}
 // Never return raw contents, IDs, tokens or private hashes to the report.
 return digest(JSON.stringify(data));
}
