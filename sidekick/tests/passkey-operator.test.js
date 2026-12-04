import test from 'node:test';
import assert from 'node:assert/strict';
import {database} from './helpers/passkey-db.js';
import {preflight,rehearsalOperator,QA_TARGET} from '../qa/passkey-operator-workflow.js';
import preview from '../preview/entry.js';
import {createSession} from '../preview/auth.js';
function request(){const now=Date.now();return {requestId:crypto.randomUUID(),accountId:'operator-fixture',email:'operator-fixture@example.invalid',requestedAt:now-1000,target:QA_TARGET,identity:{accountId:'operator-fixture',evidenceRef:'fictional-id-record',checkedAt:now},channels:[{kind:'email',subject:'operator-fixture',destinationRef:'fictional-email-record',verificationRef:'fictional-email-verification',verifiedAt:now-86400000,controlDomain:'mail',available:true},{kind:'sms',subject:'operator-fixture',destinationRef:'fictional-mobile-record',verificationRef:'fictional-mobile-verification',verifiedAt:now-86400000,controlDomain:'mobile',available:true}]};}
function approved(r){r.approval={requestId:r.requestId,accountId:r.accountId,expiresAt:Date.now()+600000,channels:r.channels.map(c=>c.destinationRef)};return r;}
function fixture(t){const DB=database({assistedMigration:true});t.after(()=>DB.sql.close());DB.sql.exec("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES ('operator-fixture','operator-fixture@example.invalid','Fictional operator check','member','unchanged','unchanged',100000,1,1)");return {DB,operator:rehearsalOperator(DB)};}
test('preflight blocks missing identity, new/unavailable/shared channels and unapproved delivery',()=>{
 assert.ok(preflight(request()).includes('EXACT_DELIVERY_APPROVAL_REQUIRED'));
 for(const change of [r=>r.identity.evidenceRef='',r=>r.channels[1].verifiedAt=Date.now(),r=>r.channels[1].available=false,r=>r.channels[1].kind='email',r=>r.channels[1].controlDomain='mail',r=>r.channels[1].verificationRef=r.channels[0].verificationRef,r=>r.target={...QA_TARGET,databaseId:'main-db'}]){const r=approved(request());change(r);assert.ok(preflight(r).length>0,'Preflight must refuse unsafe delivery');}
});
test('blocked preflight creates no grant and performs no delivery',async t=>{const {DB,operator}=fixture(t);await assert.rejects(operator.issue(request()));assert.equal(DB.sql.prepare('SELECT count(*) n FROM passkey_migration_grants').get().n,0);});
test('separate simulated channel delivery feeds actual redemption once without returning codes',async t=>{
 const {DB,operator}=fixture(t),r=approved(request()),before=DB.sql.prepare('SELECT * FROM accounts').all(),captured=[];
 const job=await operator.issue(r);const result=await operator.deliver(job,[0,1].map(i=>({simulated:true,async deliver(item){captured[i]=item.code;return {status:'delivered',receiptRef:'fictional-receipt-'+i};}})));
 assert.ok(result.ready);assert.ok(captured[0]!==captured[1],'Independent proofs');assert.equal(job.codes,null);assert.ok(!JSON.stringify(result).includes(captured[0]),'Sanitized operator receipt');
 const origin=QA_TARGET.realm,env={DB,ACCOUNT_MODE:'multi',PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',PASSKEY_INTEGRATION:'disposable-v1',PASSKEY_ASSISTED_ENROLLMENT:'qa-v1',PASSKEY_ORIGIN:origin,PASSKEY_RP_ID:new URL(origin).hostname,PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:'fictional-preview-password-only',PREVIEW_SESSION_SECRET:'fictional-session-secret-long-enough-only',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})}};
 const cookie='__Host-psk_preview='+await createSession(env.PREVIEW_SESSION_SECRET);
 const redeem=()=>preview.fetch(new Request(origin+'/api/account/passkeys/assist',{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify({email:r.email,firstCode:captured[0],secondCode:captured[1]})}),env,{});
 assert.equal((await redeem()).status,200);assert.equal((await redeem()).status,403);assert.deepEqual(DB.sql.prepare('SELECT * FROM accounts').all(),before);await operator.revoke(job);assert.equal(DB.sql.prepare('SELECT count(*) n FROM account_sessions WHERE revoked_at IS NULL').get().n,0);captured.fill(null);
});
test('partial delivery and accepted-but-not-delivered receipts revoke the grant; raw provider errors suppressed',async t=>{
 const {DB,operator}=fixture(t);for(const status of ['accepted','exception']){const r=approved(request());r.identity.checkedAt+=1;const job=await operator.issue(r,r.identity.checkedAt);const result=await operator.deliver(job,[{simulated:true,deliver:async()=>({status:'delivered',receiptRef:'first'})},{simulated:true,deliver:async()=>{if(status==='exception')throw Error('sensitive provider payload');return {status:'accepted',receiptRef:'queued'};}}]);assert.equal(result.ready,false);assert.equal(job.codes,null);assert.equal(DB.sql.prepare('SELECT count(*) n FROM passkey_migration_grants').get().n,0);}});
test('expiry, explicit revocation and independently approved reissue invalidate older operator authority',async t=>{
 const {DB,operator}=fixture(t),r=approved(request()),job=await operator.issue(r);await operator.revoke(job);assert.equal(DB.sql.prepare('SELECT count(*) n FROM passkey_migration_grants').get().n,0);
 await assert.rejects(operator.issue(r),/FRESH_REISSUE/);const next=approved(request());next.identity.checkedAt=Date.now()+2;const replacement=await operator.issue(next,Date.now()+2);await assert.rejects(operator.revoke(job),/STALE_OPERATOR/);
 const outcome=await operator.deliver(replacement,[],replacement.expiresAt);assert.equal(outcome.ready,false);assert.equal(DB.sql.prepare('SELECT count(*) n FROM passkey_migration_grants').get().n,0);
});
test('live adapters are refused and an unknown existing grant cannot be silently overwritten',async t=>{
 const {DB,operator}=fixture(t),job=await operator.issue(approved(request()));let called=false;
 await assert.rejects(operator.deliver(job,[{simulated:false,deliver:()=>{called=true;}},{simulated:true}]),/LIVE_DELIVERY/);assert.equal(called,false);
 const next=approved(request());next.identity.checkedAt=Date.now()+5;await operator.issue(next,Date.now()+5);
 await assert.rejects(rehearsalOperator(DB).issue(approved(request())),/EXISTING_GRANT_REQUIRES_OPERATOR_RECEIPT/);
});
