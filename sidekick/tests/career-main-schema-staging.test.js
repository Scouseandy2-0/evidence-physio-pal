import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {database,schemaReadSQL,preferenceReadSQL,inspectBaseSchema,inspectCareerTable,assertCareerMainWrite} from '../scripts/career-main-schema-guard.mjs';
import {careerMainVersionForm} from '../scripts/career-main-version-form.mjs';
const schema=readFileSync(new URL('../db/career-preferences-pilot.sql',import.meta.url));
const query=(db,sql)=>sql.split(';').map(x=>x.trim()).filter(Boolean).map(s=>({success:true,results:db.prepare(s).all()}));
function fixture(){const db=new DatabaseSync(':memory:');db.exec("PRAGMA foreign_keys=ON;CREATE TABLE accounts(id TEXT PRIMARY KEY NOT NULL,disabled_at INTEGER);CREATE TABLE workspaces(owner_id TEXT PRIMARY KEY NOT NULL,data TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL);INSERT INTO accounts VALUES('fictional',NULL);INSERT INTO workspaces VALUES('fictional','{\"fictional\":true}',4,'2026-12-11');");return db;}
test('exact additive schema passes real SQLite metadata checks and leaves the pre-existing fictional records unchanged',()=>{
 const db=fixture();try{const before=inspectBaseSchema(query(db,schemaReadSQL)),record=db.prepare('SELECT * FROM workspaces').all();assert.equal(before.existingPreferenceTable,false);db.exec(schema.toString());const after=inspectBaseSchema(query(db,schemaReadSQL));assert.deepEqual(after.unchangedSchema,before.unchangedSchema);assert.deepEqual(after.accounts,before.accounts);assert.deepEqual(after.workspace,before.workspace);assert.deepEqual(db.prepare('SELECT * FROM workspaces').all(),record);assert.deepEqual(inspectCareerTable(query(db,preferenceReadSQL),schema),{shapeAndCascadeVerified:true,foreignKeysVerified:true,rows:0});}finally{db.close();}
});
test('schema preflight refuses an incompatible existing table or account key instead of repairing or replacing it',()=>{
 const db=fixture();try{db.exec('CREATE TABLE account_career_preferences(account_id TEXT PRIMARY KEY NOT NULL,choice TEXT NOT NULL,revision INTEGER NOT NULL)');assert.throws(()=>inspectCareerTable(query(db,preferenceReadSQL),schema));const before=db.prepare("SELECT sql FROM sqlite_master WHERE name='account_career_preferences'").get();assert.equal(db.prepare('SELECT count(*) n FROM accounts').get().n,1);assert.deepEqual(db.prepare("SELECT sql FROM sqlite_master WHERE name='account_career_preferences'").get(),before);
 const rows=query(db,schemaReadSQL);rows[1].results.find(x=>x.name==='id').type='INTEGER';assert.throws(()=>inspectBaseSchema(rows));}finally{db.close();}
});
test('main write gate refuses another database, destructive/backfill SQL, traffic changes and route/secret mutation',()=>{
 const p='/d1/database/'+database+'/query';for(const sql of [schemaReadSQL,preferenceReadSQL,schema.toString()])assert.doesNotThrow(()=>assertCareerMainWrite(p,'POST',{sql}));
 for(const sql of ['DROP TABLE accounts','DELETE FROM workspaces','INSERT INTO account_career_preferences SELECT id,\'student\',1 FROM accounts','ALTER TABLE accounts ADD anything TEXT',schema.toString()+'UPDATE accounts SET role=\'owner\';'])assert.throws(()=>assertCareerMainWrite(p,'POST',{sql}));
 assert.throws(()=>assertCareerMainWrite('/d1/database/4ba4483b-fd98-4b1b-84d6-269021c1d895/query','POST',{sql:schemaReadSQL}));
 for(const suffix of ['deployments','settings','subdomain','secrets'])assert.throws(()=>assertCareerMainWrite('/workers/scripts/physiosidekick-preview/'+suffix,'POST',{}));
 assert.throws(()=>assertCareerMainWrite(p,'DELETE',{}));
});
test('career candidate inherits the existing bindings, adds only its explicit flag, and rejects missing schema or altered code',async()=>{
 const names=JSON.parse(readFileSync(new URL('../qa/evidence/integrated-main-staging-context-2026-12-10.json',import.meta.url))).versions[0].bindings;
 const modules=Object.fromEntries(['career-api.mjs','index.mjs','protected-core.mjs'].map(n=>[n,Buffer.from('// Fictional '+n)]));
 const {createHash}=await import('node:crypto');const sha=x=>createHash('sha256').update(x).digest('hex');
 const manifestRequest={manifest:Object.fromEntries(Array.from({length:64},(_,i)=>['/fictional-'+i,{hash:'a'.repeat(32),size:1}]))};
 const record={kind:'protected-career-sync-inactive-candidate',target:{databaseId:database},schemaSHA256:'7e5eedf485863f6d3284786866b75df4ab873093474e966f7787e24428894d04',modules:Object.fromEntries(Object.entries(modules).map(([n,b])=>[n,{bytes:b.length,sha256:sha(b)}])),manifestSHA256:sha(JSON.stringify(manifestRequest))};
 const f={record,modules,manifestRequest,bindings:names,schemaVerified:true,completionToken:'fictional.complete.token',configuration:{compatibility_date:'2026-11-30',compatibility_flags:[],assets:{run_worker_first:true,base_path:'/'}}};
 const form=careerMainVersionForm(f),m=JSON.parse(await form.get('metadata').text());assert.equal(m.bindings.length,16);assert.deepEqual(m.bindings.filter(b=>b.name==='CAREER_PREFERENCE_SYNC'),[{name:'CAREER_PREFERENCE_SYNC',type:'plain_text',text:'true'}]);assert.equal(m.bindings.filter(b=>b.type==='inherit').length,14);
 assert.throws(()=>careerMainVersionForm({...f,schemaVerified:false}));assert.throws(()=>careerMainVersionForm({...f,bindings:[...names,{name:'OPENALEX_PILOT',type:'plain_text',text:'true'}]}));assert.throws(()=>careerMainVersionForm({...f,modules:{...modules,'index.mjs':Buffer.from('changed')}}));
});
