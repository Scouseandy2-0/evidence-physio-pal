import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {database} from './helpers/passkey-db.js';
import {sendRecoverySms,rehearseRecoverySms,twilioRecoveryPayload} from '../worker/sms-recovery.js';
const secret='fictional-budget-hmac-key-32-characters-only';
function fixture(t){const db=database({assistedMigration:true});t.after(()=>db.sql.close());db.sql.exec(readFileSync('qa/schema/sms-recovery-budget.sql','utf8'));return db;}
function example(now=Date.now(),index=1){const recipient={accountId:'fixture-'+index,phone:'+447700900'+String(index).padStart(3,'0'),destinationRef:'fictional-mobile-'+index,verified:true,verificationRef:'fictional-established-record',verifiedAt:now-86400000};const request={jobId:crypto.randomUUID(),accountId:recipient.accountId,purpose:'assisted-setup',requestedAt:now-1000,identityRef:'fictional-identity-record',identityCheckedAt:now,code:'F'.repeat(43),expiresAt:now+900000};request.approval={jobId:request.jobId,destinationRef:recipient.destinationRef,expiresAt:now+600000};return {request,recipient,now};}
const mock=deliver=>({simulated:true,deliver});
test('live SMS stays disabled even with caller-supplied enable flags or credentials',async()=>{const result=await sendRecoverySms({SMS_ENABLED:'true',token:'unused'});assert.equal(result.accepted,false);assert.equal(result.reason,'SMS_DISABLED_PENDING_APPROVED_ACTIVATION');});
test('only established UK mobile setup/recovery requests with current identity and exact approval pass',()=>{
 for(const change of [e=>e.request.purpose='login',e=>e.request.purpose='marketing',e=>e.recipient.verified=false,e=>e.recipient.verifiedAt=e.now,e=>e.recipient.phone='+15550000001',e=>e.recipient.phone='+447000000001',e=>e.recipient.phone='+447600000001',e=>e.request.identityCheckedAt=undefined,e=>e.request.approval.destinationRef='different',e=>e.request.expiresAt=e.now-1]){const e=example();change(e);assert.throws(()=>twilioRecoveryPayload(e.request,e.recipient,'PhysioSide',e.now));}
 const e=example(),body=twilioRecoveryPayload(e.request,e.recipient,'PhysioSide',e.now);assert.ok(body.get('Body').length<=160);assert.equal(body.get('ContentRetention'),'discard');assert.equal(body.get('AddressRetention'),'obfuscate');assert.equal(body.get('ValidityPeriod'),'900');
});
test('mock-only boundary and missing budget storage fail before transport',async t=>{const db=fixture(t),e=example();let calls=0;await assert.rejects(rehearseRecoverySms({db,budgetSecret:secret,...e,adapter:{simulated:false,deliver:()=>calls++}}));db.sql.exec('DROP TABLE sms_recovery_attempts');const result=await rehearseRecoverySms({db,budgetSecret:secret,...e,adapter:mock(()=>calls++)});assert.equal(result.reason,'BUDGET_UNAVAILABLE');assert.equal(calls,0);});
test('concurrent requests obey the shared daily cap and duplicate jobs never resend',async t=>{const db=fixture(t),now=Date.now();let calls=0;const adapter=mock(async()=>{calls++;return {status:'delivered'};});const entries=Array.from({length:16},(_,i)=>example(now,i+1));const results=await Promise.all(entries.map(e=>rehearseRecoverySms({db,budgetSecret:secret,adapter,...e})));assert.equal(results.filter(r=>r.delivered).length,10);assert.equal(calls,10);await rehearseRecoverySms({db,budgetSecret:secret,adapter,...entries[0]});assert.equal(calls,10);});
test('per-number cooldown and daily cap cannot be bypassed by changing account IDs',async t=>{const db=fixture(t),now=Date.now(),adapter=mock(async()=>({status:'delivered'}));assert.equal((await rehearseRecoverySms({db,budgetSecret:secret,adapter,...example(now)})).delivered,true);assert.equal((await rehearseRecoverySms({db,budgetSecret:secret,adapter,...example(now+1000)})).accepted,false);assert.equal((await rehearseRecoverySms({db,budgetSecret:secret,adapter,...example(now+60000)})).delivered,true);const e=example(now+120000);e.request.accountId='another-fixture';e.recipient.accountId=e.request.accountId;assert.equal((await rehearseRecoverySms({db,budgetSecret:secret,adapter,...e})).accepted,false);});
test('monthly cap survives UTC day changes',async t=>{const db=fixture(t),start=Date.UTC(2026,11,1);let delivered=0;for(let i=0;i<51;i++){const e=example(start+Math.floor(i/10)*86400000,i+1);const result=await rehearseRecoverySms({db,budgetSecret:secret,adapter:mock(async()=>({status:'delivered'})),...e});if(result.delivered)delivered++;}assert.equal(delivered,50);});
test('queued and unknown outcomes never claim delivery; failures consume budget and leak no body or number',async t=>{const db=fixture(t),now=Date.now();for(const [i,state] of ['accepted','failed','throw'].entries()){const e=example(now,i+1);const result=await rehearseRecoverySms({db,budgetSecret:secret,...e,adapter:mock(async()=>{if(state==='throw')throw Error('private-provider-payload');return {status:state};})});assert.equal(result.delivered,false);const encoded=JSON.stringify(result);assert.ok(!encoded.includes(e.request.code)&&!encoded.includes(e.recipient.phone));}assert.equal(db.sql.prepare('SELECT COUNT(*) n FROM sms_recovery_attempts').get().n,3);const columns=db.sql.prepare('PRAGMA table_info(sms_recovery_attempts)').all().map(c=>c.name);assert.ok(!columns.includes('phone')&&!columns.includes('body')&&!columns.includes('code'));});

test('missing budget key and failed receipt storage never report successful delivery',async t=>{
 const db=fixture(t),e=example();let calls=0;
 const adapter=mock(async()=>{calls++;return {status:'delivered'};});
 await assert.rejects(rehearseRecoverySms({db,budgetSecret:'',adapter,...e}),/BUDGET_SECRET_REQUIRED/);
 assert.equal(calls,0);
 const failingReceipt={prepare(sql){if(sql.startsWith('UPDATE'))throw Error('private-storage-error');return db.prepare(sql);}};
 const result=await rehearseRecoverySms({db:failingReceipt,budgetSecret:secret,adapter,...e});
 assert.equal(calls,1);assert.equal(result.reason,'RECEIPT_UNCONFIRMED');assert.equal(result.delivered,false);
 const row=db.sql.prepare('SELECT status FROM sms_recovery_attempts WHERE job_id=?').get(e.request.jobId);
 assert.equal(row.status,'reserved');
 await rehearseRecoverySms({db,budgetSecret:secret,adapter,...e});assert.equal(calls,1);
});
