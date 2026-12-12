// Real local workerd D1 service, not hosted Cloudflare and not a SQLite-only mock.
import assert from 'node:assert/strict';import {readFile,writeFile,mkdtemp} from 'node:fs/promises';import {tmpdir} from 'node:os';import {resolve,join} from 'node:path';import {DatabaseSync} from 'node:sqlite';import {createRequire} from 'node:module';import {randomUUID} from 'node:crypto';
import {billingMigrationPlan,billingBaselineFiles,applyBillingMigrationLocal} from './candidates/billing-migration-local.mjs';
assert.equal(process.version,'v24.22.3');const require=createRequire(resolve(process.env.SIDEKICK_D1_TOOLS,'package.json')),{Miniflare,convertV4MiniflareOptions}=require('miniflare');const proposal=resolve(process.argv[2]),out=resolve(process.argv[3]);
const plan=await billingMigrationPlan(resolve('.'),await readFile(join(proposal,'drizzle/0013_billing_reliability.sql'),'utf8')),source=new DatabaseSync(':memory:');
for(const file of billingBaselineFiles)source.exec(await readFile('drizzle/'+file,'utf8'));
const ddl=source.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type='table' DESC,type,name").all().map(r=>r.sql);source.close();
const dir=await mkdtemp(join(tmpdir(),'psk-d1-billing-')),checks=[];const options={rootPath:dir,modules:true,script:'export default {fetch(){return new Response(null,{status:404});}}',compatibilityDate:'2026-11-30',d1Databases:Object.fromEntries(Array.from({length:9},(_,i)=>['DB'+i,randomUUID()])),outboundService:()=>{throw Error('External network forbidden');}};let runtime;
try{
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 for(let i=0;i<9;i++){
  const DB=await runtime.getD1Database('DB'+i);await DB.batch([...ddl.map(q=>DB.prepare(q)),DB.prepare('CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)'),...billingBaselineFiles.map(name=>DB.prepare('INSERT INTO d1_migrations(name) VALUES(?)').bind(name))]);
  if(i<8){const proxy={prepare:q=>DB.prepare(q),batch:async work=>{const fault=DB.prepare('INSERT INTO fictional_nonexistent_table VALUES(1)');const items=[...work];items.splice(i,0,fault);return DB.batch(items);}};await assert.rejects(applyBillingMigrationLocal(proxy,plan,{fictionalFixture:'fictional-billing-d1'}));assert.equal((await DB.prepare("SELECT count(*) n FROM sqlite_master WHERE name IN ('billing_event_claims','billing_reconciliation_state','billing_schema_migrations')").first()).n,0);assert.equal((await DB.prepare("SELECT count(*) n FROM pragma_table_info('memberships') WHERE name='reconciliation_revision'").first()).n,0);assert.equal((await DB.prepare('SELECT count(*) n FROM d1_migrations').first()).n,11);checks.push('Local workerd D1 batch failure at '+i+' rolls back DDL and both journals');}
  const applied=await applyBillingMigrationLocal(DB,plan,{fictionalFixture:'fictional-billing-d1'});assert.equal(applied.changed,true);assert.equal((await applyBillingMigrationLocal(DB,plan,{fictionalFixture:'fictional-billing-d1'})).changed,false);
 }
 checks.push('Each failed D1 batch can retry successfully; complete schema and checksum make repeated migration a no-op');
 await writeFile(out,JSON.stringify({checks,cases:checks.length,runtime:require('miniflare/package.json').version,realLocalD1:true,hosted:false,cloudflareLoginAttempts:0,realProviderRequests:0},null,2)+'\n');console.log(JSON.stringify({checks:checks.length,realLocalD1:true,hosted:false}));
}finally{await runtime?.dispose();}
