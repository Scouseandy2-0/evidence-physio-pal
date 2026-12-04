// Read-only plan construction. No provider access and no default migrations.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const splitSql=sql=>[...sql.replace(/--[^\n]*/g,'').matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g)].map(m=>m[1].trim());
const sql=new DatabaseSync(':memory:');
sql.exec('CREATE TABLE accounts(id TEXT,password_hash TEXT,email TEXT,role TEXT,disabled_at INTEGER,updated_at INTEGER); CREATE TABLE account_sessions(token_hash TEXT,account_id TEXT,revoked_at INTEGER);');
const steps=[];
for(const file of ['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql']){
 const text=await readFile('drizzle/'+file,'utf8');sql.exec(text);
 const schema=sql.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name LIKE 'passkey_%' ORDER BY type,name").all();
 steps.push({file,sha256:sha(text),statements:splitSql(text),schema});
}
sql.close();
await writeFile('qa/deploy/owner-migration-plan.json',JSON.stringify({revision:'owner-schema-v1',steps,rejectedMigrations:['0009_password_rehash.sql','0012_passkey_assistance.sql'],mainApplyAllowed:false},null,2)+'\n');
console.log(JSON.stringify({steps:steps.map(s=>({file:s.file,sha256:s.sha256,statements:s.statements.length})),mainApplyAllowed:false}));
