import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFictionalDelivery,setupFictionalLedger,auditFictionalDelivery} from '../qa/cancellation-delivery-ledger.mjs';
const path=fileURLToPath(new URL('../qa/rehearse-cancellation-delivery.mjs',import.meta.url));
const run='a'.repeat(24), unrelated='b'.repeat(24);
function fixture(t){const db=new DatabaseSync(':memory:');t.after(()=>db.close());setupFictionalLedger(db);return db;}
test('restarted runner cannot re-attempt with the same fixture after an operator crash',t=>{
 const folder=mkdtempSync(join(tmpdir(),'psk-fictional-notice-'));
 t.after(()=>rmSync(folder,{recursive:true,force:true}));
 const file=join(folder,'fictional-ledger.sqlite');
 const initial=new DatabaseSync(file);
 try{setupFictionalLedger(initial);createFictionalDelivery(initial,run).attempt();}finally{initial.close();}
 const resumed=new DatabaseSync(file);
 try{
  const ledger=createFictionalDelivery(resumed,run);
  assert.throws(()=>ledger.attempt(),/DO_NOT_RETRY/);
  assert.equal(ledger.status(),'attempted');
  assert.equal(auditFictionalDelivery(resumed,run).reviewBeforeRetry,true);
  assert.equal(createFictionalDelivery(resumed,unrelated).status(),'not_attempted');
 }finally{resumed.close();}
});
test('acceptance and independent receipt are separate, irreversible transitions',t=>{
 const db=fixture(t),ledger=createFictionalDelivery(db,run);
 assert.throws(()=>ledger.recordIndependentReceipt(),/ACCEPTANCE_REQUIRED/);
 ledger.attempt();
 assert.throws(()=>ledger.recordProviderOutcome('delivered'),/OUTCOME_INVALID/);
 ledger.recordProviderOutcome('accepted');
 assert.equal(auditFictionalDelivery(db,run).providerAccepted,true);
 assert.equal(auditFictionalDelivery(db,run).independentReceipt,false);
 ledger.recordIndependentReceipt();
 assert.equal(auditFictionalDelivery(db,run).independentReceipt,true);
 assert.throws(()=>ledger.recordIndependentReceipt(),/ACCEPTANCE_REQUIRED/);
 assert.throws(()=>ledger.recordProviderOutcome('uncertain'),/OUTCOME_CONFLICT/);
});
test('uncertainty never counts as receipt and cannot trigger another attempt',t=>{
 const db=fixture(t),ledger=createFictionalDelivery(db,run);
 ledger.attempt();ledger.recordProviderOutcome('uncertain');
 assert.throws(()=>ledger.recordIndependentReceipt(),/ACCEPTANCE_REQUIRED/);
 assert.throws(()=>ledger.attempt(),/DO_NOT_RETRY/);
 assert.deepEqual(auditFictionalDelivery(db,run),{
  evidence:'fictional-local-only',status:'uncertain',attemptRecorded:true,providerAccepted:false,
  independentReceipt:false,reviewBeforeRetry:true,liveReleaseReady:false
 });
});
test('actual CLI modes emit a redacted receipt, distinct outcomes, and no launch pass',()=>{
 for(const mode of ['received','accepted','uncertain','interrupted']){
  const output=execFileSync(process.execPath,[path,mode],{encoding:'utf8'});
  assert.doesNotMatch(output,/@|gmail|sub_|aaaaaaaa|eeeeeeee|https?:/);
  const receipt=JSON.parse(output);
  assert.equal(receipt.status,mode==='interrupted'?'attempted':mode);
  assert.equal(receipt.independentReceipt,mode==='received');
  assert.equal(receipt.reviewBeforeRetry,mode==='uncertain'||mode==='interrupted');
  assert.equal(receipt.liveReleaseReady,false);
 }
 const result=spawnSync(process.execPath,[path,'--live'],{encoding:'utf8'});
 assert.notEqual(result.status,0);
 assert.match(result.stderr,/^STOP:/);
});
