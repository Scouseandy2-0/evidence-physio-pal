import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync,readFileSync,readdirSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { QA_TARGET } from '../qa/passkey-operator-workflow.js';
import { localOperatorJournal } from '../qa/passkey-operator-journal-local.js';
import { migrationProof } from '../worker/passkey-assistance.js';

const ACCOUNT='operator-fixture', EMAIL=ACCOUNT+'@example.invalid';
function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'psk-local-journal-'));
 const path=join(dir,'fictional.sqlite'), connections=[];
 const open=()=>{const sql=new DatabaseSync(path);connections.push(sql);return sql;};
 t.after(()=>{for(const sql of connections)sql.close();rmSync(dir,{recursive:true,force:true});});
 const sql=open();let now=1_796_400_000_000,seq=0;
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')&&!x.startsWith('0009')).sort())
  sql.exec(readFileSync(join('drizzle',file),'utf8'));
 sql.exec("CREATE TABLE local_operator_fixture_guard(label TEXT); INSERT INTO local_operator_fixture_guard VALUES ('fictional-recovery-journal-v1')");
 const make=sql.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,'Fictional','member','unchanged','unchanged',100000,1,1)");
 make.run(ACCOUNT,EMAIL);make.run('unrelated-fixture','unrelated@example.invalid');
 const journal=(db=sql)=>localOperatorJournal(db,{clock:()=>now});
 const request=()=>{const r={requestId:'job-'+ ++seq,accountId:ACCOUNT,email:EMAIL,requestedAt:now-1,target:QA_TARGET,
  identity:{accountId:ACCOUNT,evidenceRef:'fictional-check',checkedAt:now},
  channels:['email','verified-callback'].map((kind,i)=>({kind,subject:ACCOUNT,destinationRef:'opaque-'+i,
   verificationRef:'verified-'+i,verifiedAt:now-1000,controlDomain:'different-'+i,available:true}))};
  r.approval={requestId:r.requestId,accountId:ACCOUNT,expiresAt:now+120000,channels:r.channels.map(x=>x.destinationRef)};return r;};
 const counts=()=>({grants:sql.prepare('SELECT count(*) n FROM passkey_migration_grants').get().n,
  jobs:sql.prepare('SELECT count(*) n FROM local_operator_jobs').get().n});
 return {sql,open,journal,request,counts,advance:n=>{now+=n;}};
}
const sinks=(fn=()=>{})=>[0,1].map(i=>({simulated:true,async deliver(item){await fn(i,item);return {status:'delivered',receiptRef:'opaque-receipt-'+i};}}));

test('only guarded local SQLite and exact fictional approval are accepted',async t=>{
 const a=setup(t),j=a.journal(),bare=new DatabaseSync(':memory:');t.after(()=>bare.close());
 assert.throws(()=>localOperatorJournal({}),/LOCAL_SQLITE/);
 assert.throws(()=>localOperatorJournal(bare));
 for(const mutate of [r=>r.email='real@example.test',r=>r.target={...r.target,realm:'https://preview.example.invalid'},
  r=>r.channels[1].controlDomain=r.channels[0].controlDomain,r=>r.approval.channels.reverse(),r=>delete r.approval]){
   const r=a.request();mutate(r);await assert.rejects(j.issue(r));
 }
 assert.deepEqual(a.counts(),{grants:0,jobs:0});
});
test('two independent connections cannot claim one account or overwrite another issuer’s grant',async t=>{
 const a=setup(t),j=a.journal(),second=a.journal(a.open());
 const all=await Promise.allSettled([j.issue(a.request()),second.issue(a.request())]);
 assert.equal(all.filter(x=>x.status==='fulfilled').length,1);
 assert.deepEqual(a.counts(),{grants:1,jobs:1});
 a.sql.prepare('INSERT INTO passkey_migration_grants VALUES (?,?,?,?,?)').run('unrelated-fixture','n'.repeat(43),QA_TARGET.realm,1,100);
 assert.equal(a.sql.prepare("SELECT proof_hash FROM passkey_migration_grants WHERE account_id='unrelated-fixture'").get().proof_hash,'n'.repeat(43));
});
test('grant and audit insertion are atomic under an injected storage failure',async t=>{
 const a=setup(t),j=a.journal();
 a.sql.exec("CREATE TRIGGER stop_job BEFORE INSERT ON local_operator_jobs BEGIN SELECT RAISE(ABORT,'fixture rollback'); END");
 await assert.rejects(j.issue(a.request()),/fixture rollback/);
 assert.deepEqual(a.counts(),{grants:0,jobs:0});
});
test('new connection cannot resend a lost pair; exact reconciliation requires fresh approval',async t=>{
 const a=setup(t),j=a.journal(),original=a.request(),job=await j.issue(original);
 const resumed=a.journal(a.open());let sent=0;
 await assert.rejects(resumed.deliver(job.jobId,sinks(()=>sent++)),/RECONCILE_ONLY/);
 await assert.rejects(resumed.issue(a.request()),/RECONCILIATION/);
 assert.equal(resumed.reconcile(job.jobId).state,'revoked');assert.equal(sent,0);
 assert.equal(a.counts().grants,0);
 await assert.rejects(resumed.issue(original),/FRESH_IDENTITY/);
 a.advance(5);assert.equal((await resumed.issue(a.request())).state,'issued');
});
test('delivery persists only a count and digest; the distinct pair matches the actual grant',async t=>{
 const a=setup(t),j=a.journal(),job=await j.issue(a.request()),proofs=[];
 const finished=await j.deliver(job.jobId,sinks((i,item)=>{proofs.push(item.code);assert.equal(item.destinationRef,'opaque-'+i);}));
 assert.equal(finished.state,'delivered');assert.equal(finished.confirmedChannels,2);assert.notEqual(proofs[0],proofs[1]);
 const row=a.sql.prepare('SELECT * FROM local_operator_jobs').get();
 assert.equal(row.proof_hash,await migrationProof(...proofs));
 assert.equal(row.proof_hash,a.sql.prepare('SELECT proof_hash FROM passkey_migration_grants').get().proof_hash);
 for(const code of proofs)assert.ok(!JSON.stringify({row,job,finished}).includes(code));
 assert.equal(a.journal(a.open()).receipt(job.jobId).confirmedChannels,2);
});
test('expired, duplicate or queued receipts revoke the pair; no second send after expiry',async t=>{
 const a=setup(t),j=a.journal();
 for(const status of ['expired','duplicate','accepted']){
  a.advance(100);
  let sent=0;
  const job=await j.issue(a.request());
  const pair=[0,1].map(i=>({simulated:true,async deliver(){
   sent++;if(status==='expired')a.advance(130000);
   return {status:status==='accepted'?'accepted':'delivered',receiptRef:'same'};
  }}));
  assert.equal((await j.deliver(job.jobId,pair)).state,'revoked');
  assert.equal(sent,status==='duplicate'?2:1);
  assert.equal(a.counts().grants,0);
 }
});
test('consumed or changed grants require review instead of touching sessions or issuing again',async t=>{
 const a=setup(t),j=a.journal(),job=await j.issue(a.request());
 const account=a.sql.prepare('SELECT * FROM accounts WHERE id=?').get(ACCOUNT);
 a.sql.prepare('UPDATE passkey_migration_grants SET proof_hash=? WHERE account_id=?').run('o'.repeat(43),ACCOUNT);
 assert.equal(j.reconcile(job.jobId).state,'review');
 assert.equal(a.sql.prepare('SELECT proof_hash FROM passkey_migration_grants').get().proof_hash,'o'.repeat(43));
 assert.deepEqual(a.sql.prepare('SELECT * FROM accounts WHERE id=?').get(ACCOUNT),account);
 a.advance(100);await assert.rejects(j.issue(a.request()),/RECONCILIATION/);
});
test('concurrent cancellation after the first send stops the second channel',async t=>{
 const a=setup(t),j=a.journal(),job=await j.issue(a.request()),other=a.journal(a.open());
 const hits=[];
 const finished=await j.deliver(job.jobId,sinks(i=>{hits.push(i);if(i===0)assert.equal(other.reconcile(job.jobId).state,'revoked');}));
 assert.deepEqual(hits,[0]);assert.equal(finished.state,'revoked');assert.equal(a.counts().grants,0);
});

test('an unknown pre-existing grant and a replayed approval are never overwritten',async t=>{
 const a=setup(t),j=a.journal(),r=a.request();
 a.sql.prepare('INSERT INTO passkey_migration_grants VALUES (?,?,?,?,?)').run(ACCOUNT,'u'.repeat(43),QA_TARGET.realm,1,100);
 await assert.rejects(j.issue(r),/NO_ELIGIBLE_UNCLAIMED_FIXTURE/);
 assert.equal(a.sql.prepare('SELECT proof_hash FROM passkey_migration_grants').get().proof_hash,'u'.repeat(43));
 assert.equal(a.counts().jobs,0);
 a.sql.exec('DELETE FROM passkey_migration_grants');
 const issued=await j.issue(r);
 j.reconcile(issued.jobId);
 a.advance(10);
 const replay=a.request();replay.requestId=r.requestId;replay.approval.requestId=r.requestId;
 await assert.rejects(j.issue(replay),/APPROVAL_ALREADY_USED/);
});
test('non-simulation sinks are never called and the unconsumed grant is revoked',async t=>{
 const a=setup(t),j=a.journal(),job=await j.issue(a.request());let called=false;
 const pair=sinks(()=>called=true);pair[1].simulated=false;
 assert.equal((await j.deliver(job.jobId,pair)).state,'revoked');
 assert.equal(called,false);assert.equal(a.counts().grants,0);
});
