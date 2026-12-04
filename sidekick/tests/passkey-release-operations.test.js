import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {operatorLedger} from '../qa/operator-ledger.js';
import {QA_TARGET} from '../qa/passkey-operator-workflow.js';
import {verifyCleanupReceipt,assessContinuity} from '../qa/release-evidence.js';
import {verifyArtifacts} from '../scripts/verify-passkey-release-artifacts.mjs';
function fixture(t){const dir=mkdtempSync(join(tmpdir(),'sidekick-ledger-')),path=join(dir,'ledger.sqlite');const first=new DatabaseSync(path);first.exec(readFileSync('qa/schema/operator-ledger.sql','utf8'));const second=new DatabaseSync(path);t.after(()=>{first.close();second.close();rmSync(dir,{recursive:true,force:true});});return {first,second,a:operatorLedger(first),b:operatorLedger(second)};}
function request(now,accountId='recipient-fixture-'+randomUUID()){
 const requestId=randomUUID(),channels=[{kind:'email',subject:accountId,destinationRef:'private-email-ref',verificationRef:'earlier-email',verifiedAt:now-86400000,available:true,controlDomain:'email'},{kind:'verified-callback',subject:accountId,destinationRef:'private-callback-ref',verificationRef:'earlier-phone',verifiedAt:now-86400000,available:true,controlDomain:'telephone'}];
 return {requestId,accountId,email:accountId+'@example.invalid',requestedAt:now-1,target:QA_TARGET,identity:{accountId,evidenceRef:'private-evidence',checkedAt:now},channels,approval:{requestId,accountId,expiresAt:now+900000,channels:channels.map(c=>c.destinationRef)}};
}
function receipt(job,now,outcome='revoked'){return {target:QA_TARGET,accountRef:job.account_ref,jobId:job.job_id,observedAt:now,outcome,remaining:{grants:0,unrevokedSessions:0,credentials:0,challenges:0,enrollmentAuthority:0},unrelatedBefore:'a'.repeat(64),unrelatedAfter:'a'.repeat(64),accountFieldsPreserved:true,serverVerifiedSignIn:true,serverVerifiedActivation:true,serverVerifiedGrantConsumption:true};}
test('two independent DB connections and restarted operators share one durable account lock',t=>{
 const {a,b,first,second}=fixture(t),now=Date.now(),r=request(now),job=a.reserve(r,now);
 assert.throws(()=>b.reserve(request(now+1,r.accountId),now+1),/REFUSED/);
 assert.equal(operatorLedger(second).receipt(job.job_id).state,'reserved');assert.equal(first.prepare('SELECT count(*) n FROM operator_jobs').get().n,1);
});
test('expired/uncertain work retains its lock until a scoped cleanup receipt; reissue needs fresh identity and approval',t=>{
 const {a,b}=fixture(t),now=Date.now(),r=request(now),job=a.reserve(r,now);
 assert.equal(a.expire(now+900000),1);assert.throws(()=>b.reserve(request(now+900001,r.accountId),now+900001));
 let current=a.receipt(job.job_id);assert.equal(current.state,'needs_reconciliation');
 a.reconcile(job.job_id,current.version,receipt(job,now+900001),now+900001);
 assert.throws(()=>a.reserve(r,now+900002));
 const replacement=b.reserve(request(now+900002,r.accountId),now+900002);assert.notEqual(replacement.job_id,job.job_id);
 assert.throws(()=>a.advance(job.job_id,current.version,'delivering',now+900003));
});
test('stale callbacks, accepted-only and repeated receipt references cannot mark delivery',t=>{
 const {a,b}=fixture(t),now=Date.now(),job=a.reserve(request(now),now),started=a.advance(job.job_id,0,'delivering',now+1);
 assert.throws(()=>b.advance(job.job_id,0,'delivered',now+2));
 assert.throws(()=>a.advance(job.job_id,started.version,'delivered',now+2));
 const receipts=[0,1].map(channel=>({channel,jobId:job.job_id,status:'delivered',receiptRef:randomUUID(),observedAt:now+1}));
 receipts[1].status='accepted';assert.throws(()=>a.advance(job.job_id,started.version,'delivered',now+2,receipts));receipts[1].status='delivered';
 const duplicate=structuredClone(receipts);duplicate[1].receiptRef=duplicate[0].receiptRef;assert.throws(()=>a.advance(job.job_id,started.version,'delivered',now+2,duplicate));
 assert.equal(a.advance(job.job_id,started.version,'delivered',now+2,receipts).state,'delivered');
 assert.throws(()=>a.advance(job.job_id,started.version,'needs_reconciliation',now+3));
});
test('terminal jobs cannot reopen, time cannot move backwards, and audit failure rolls back state',t=>{
 const {a,first}=fixture(t),now=Date.now(),job=a.reserve(request(now),now);
 assert.throws(()=>a.advance(job.job_id,0,'delivering',now-1));
 first.exec("CREATE TRIGGER fail_audit BEFORE INSERT ON operator_audit WHEN NEW.event='delivering' BEGIN SELECT RAISE(ABORT,'fixture-fault'); END;");
 assert.throws(()=>a.advance(job.job_id,0,'delivering',now+1));assert.equal(a.receipt(job.job_id).version,0);
 a.reconcile(job.job_id,0,receipt(job,now+1),now+1);assert.throws(()=>a.advance(job.job_id,1,'delivering',now+900001));
});
test('ledger preflight rejects unverified/new contacts and stores no contacts, proofs or raw errors',t=>{
 const {a,first}=fixture(t),now=Date.now(),r=request(now);r.channels[1].verifiedAt=now;assert.throws(()=>a.reserve(r,now));
 const valid=request(now);a.reserve(valid,now);
 const stored=JSON.stringify({jobs:first.prepare('SELECT * FROM operator_jobs').all(),audit:first.prepare('SELECT * FROM operator_audit').all()});
 assert.ok(!stored.includes(valid.email)&&!stored.includes('private-email-ref')&&!stored.includes('private-evidence'));
 assert.throws(()=>a.reserve({...valid,target:{...QA_TARGET,databaseId:'main'}},now));
});
test('completion verification requires fresh scoped server evidence and all authority cleared',()=>{
 const now=Date.now(),job={job_id:randomUUID(),account_ref:'recipient-fixture-'+randomUUID()},good=receipt(job,now,'completed'),options={accountRef:job.account_ref,jobId:job.job_id,now};
 assert.equal(verifyCleanupReceipt(good,options).accepted,true);
 for(const mutate of [r=>r.target={...QA_TARGET,databaseId:'main'},r=>r.jobId=randomUUID(),r=>r.observedAt=now+1,r=>r.observedAt=now-300001,r=>r.remaining.grants=1,r=>r.remaining.challenges=null,r=>r.unrelatedAfter='b'.repeat(64),r=>r.serverVerifiedActivation=false,r=>r.accountFieldsPreserved=false]){const r=structuredClone(good);mutate(r);assert.equal(verifyCleanupReceipt(r,options).accepted,false);}
 assert.equal(verifyCleanupReceipt({done:true},options).accepted,false);
});
test('all existing active accounts need verified same-realm access; possible continuity paths remain pending',()=>{
 const now=Date.now(),realm=QA_TARGET.realm,owner={ref:'opaque-owner',role:'owner',disabled:false,passkeyRealm:realm,verifiedAt:now,recoveryAcknowledged:true};
 assert.equal(assessContinuity([owner],{realm,now}).allVerified,true);
 for(const member of [{ref:'opaque-member',role:'member',disabled:false},{ref:'opaque-member',role:'member',disabled:false,activeLegacySession:true,existingEmergencyCodeSaved:true},{ref:'opaque-member',role:'member',disabled:false,passkeyRealm:'https://wrong.invalid',verifiedAt:now,recoveryAcknowledged:true}])assert.equal(assessContinuity([owner,member],{realm,now}).allVerified,false);
 assert.equal(assessContinuity([{...owner,disabled:true}],{realm,now}).allVerified,false);
 assert.equal(assessContinuity([owner,{...owner}],{realm,now}).allVerified,false);
 assert.equal(assessContinuity([{...owner,verifiedAt:now+1}],{realm,now}).allVerified,false);
});
test('integrity verifier pins accepted bytes and main block, refusing altered bytes, manifest, target or promotion flag',async()=>{
 assert.equal((await verifyArtifacts()).integrityPassed,true);
 for(const kind of ['bytes','hash','target','promotion']){
  const read=async(path,encoding)=>{
   const raw=await readFile(path,encoding);
   if(kind==='bytes'&&path.endsWith('passkey-recipient-qa.mjs'))return Buffer.concat([raw,Buffer.from('changed')]);
   if(path.endsWith('passkey-recipient-manifest.json')&&['hash','target'].includes(kind)){const data=JSON.parse(raw);if(kind==='hash')data.sha256='0'.repeat(64);else data.targetDatabase='main';return JSON.stringify(data);}
   if(kind==='promotion'&&path.endsWith('preview-source-promotion.json'))return JSON.stringify({sourceBuildAllowed:true});return raw;
  };
  assert.equal((await verifyArtifacts(read)).integrityPassed,false);
 }
});
