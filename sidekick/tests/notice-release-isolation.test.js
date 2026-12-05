import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {loadRehearsal} from '../scripts/protected-preview-release.mjs';

const root = new URL('../',import.meta.url);
const text = path => readFileSync(new URL(path,root),'utf8');
const schema = 'qa/billing-cancellation-notice-schema.sql';
const migrationFiles = readdirSync(new URL('drizzle/',root)).filter(f=>f.endsWith('.sql')).sort();
const noticeName = /^billing_cancel_notice/;

test('normal deployment migrations and Wrangler bindings cannot opt in to fixture notices',async()=>{
 const config = JSON.parse(text('wrangler.jsonc'));
 assert.equal(config.d1_databases.length,1);
 assert.equal(config.d1_databases[0].migrations_dir,'drizzle');
 for(const file of migrationFiles)
  assert.doesNotMatch(text('drizzle/'+file),/billing_cancel_notice/i,file);
 for(const key of Object.keys(config.vars??{}))
  assert.doesNotMatch(key,/STRIPE_BILLING_NOTICE/i,key);
 assert.equal(config.vars.PLUS_BILLING_ENABLED,'false');
 assert.equal(config.vars.PLUS_MERCHANT_READY,'false');
 const baseline = await loadRehearsal(async (path,encoding) => readFileSync(new URL(path,root),encoding));
 for(const worker of [baseline.code,baseline.rollback])
  assert.doesNotMatch(worker.toString(),/billing_cancel_notice|STRIPE_BILLING_NOTICE_QA/);
});

test('local fixture notice schema is additive and cannot alter incumbent account/billing data',()=>{
 const db = new DatabaseSync(':memory:');
 try {
  // Use only the stable base, not the mixed/unapproved auth migrations.
  for(const file of migrationFiles.filter(f=>Number(f.slice(0,4))<=8)) db.exec(text('drizzle/'+file));
  db.exec(`
   INSERT INTO accounts (id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at)
     VALUES ('owner-fixture','fictional@example.invalid','Fictional owner','owner','fixture-hash','fixture-salt',1000,10,11);
   INSERT INTO workspaces (owner_id,data,revision,updated_at)
     VALUES ('owner-fixture','{"fictional":true}',7,'2026-12-05');
   INSERT INTO memberships (owner_id,stripe_customer_id,paid_until)
     VALUES ('owner-fixture','cus_fictional',10000);
   INSERT INTO billing_events(event_id,received_at) VALUES ('evt_fictional_baseline',31);
   INSERT INTO privacy_requests(id,owner_id,contact_email,kind,received_at,updated_at)
     VALUES ('privacy-fixture','owner-fixture','fictional@example.invalid','access',22,23);
  `);
  const readSchema = () => db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE sql IS NOT NULL ORDER BY name").all();
  const namesBefore = readSchema();
  const tablesBefore = namesBefore.filter(obj=>obj.type==='table').map(obj=>obj.name);
  const data = () => tablesBefore.map(table=>db.prepare('SELECT * FROM "'+table.replaceAll('"','""')+'"').all());
  const records = data();
  db.exec(text(schema));
  const namesAfter=readSchema();
  const added=namesAfter.filter(obj=>!namesBefore.some(before=>before.name===obj.name));
  assert.ok(added.some(obj=>obj.type==='table'&&obj.name==='billing_cancel_notices'));
  assert.ok(added.every(obj=>noticeName.test(obj.name)&&noticeName.test(obj.tbl_name)),'nonfixture schema change');
  assert.deepEqual(namesAfter.filter(obj=>!noticeName.test(obj.name)),namesBefore);
  assert.deepEqual(data(),records);
  const run = '0'.repeat(24);
  db.prepare(`INSERT INTO billing_cancel_notice_state (fixture_run,subscription_id,source_event_id,provider_revision,scheduled_end)
    VALUES (?, 'sub_fixture', 'evt_fixture', 8030, 10000)`).run(run);
  assert.equal(db.prepare('SELECT status FROM billing_cancel_notices').get()?.status,'pending');
  // Rollback-compatible assumptions: the normal table layouts and reads remain
  // identical even while an isolated fixture has queued an intent.
  assert.deepEqual(data(),records);
 } finally {
  db.close();
 }
});
