// Shared isolated acceptance journey. Creates only fictional account rows.
import assert from 'node:assert/strict';
import {issueOperatorGrant,revokeOperatorGrant,operatorGrantReceipt} from './operator-grants.js';
import {QA_TARGET} from './passkey-operator-workflow.js';
import {passkeyRouter} from '../worker/passkeys.js';
const key=()=>crypto.randomUUID();
export async function checkOperatorGrants(db){
 const checks=[],now=Date.now();
 async function fixture(){const id='recipient-fixture-'+key();await db.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?)').bind(id,id+'@example.invalid','Fictional operator fixture','member','preserved-hash','preserved-salt',now,now).run();return id;}
 function request(accountId,time){const requestId=key(),channels=[{kind:'email',subject:accountId,destinationRef:'fixture-email',verificationRef:'fixture-email-record',verifiedAt:time-86400000,available:true,controlDomain:'email'},{kind:'verified-callback',subject:accountId,destinationRef:'fixture-phone',verificationRef:'fixture-phone-record',verifiedAt:time-86400000,available:true,controlDomain:'telephone'}];return {requestId,accountId,email:accountId+'@example.invalid',requestedAt:time-1,target:QA_TARGET,channels,identity:{accountId,checkedAt:time,evidenceRef:'fixture-identity'},approval:{accountId,requestId,expiresAt:time+900000,channels:channels.map(c=>c.destinationRef)}};}
 const id=await fixture(),before=await db.prepare('SELECT * FROM accounts WHERE id=?').bind(id).first();
 const contenders=await Promise.allSettled([issueOperatorGrant(db,request(id,now),now),issueOperatorGrant(db,request(id,now),now)]);
 assert.equal(contenders.filter(r=>r.status==='fulfilled').length,1);const grant=contenders.find(r=>r.status==='fulfilled').value;
 assert.equal((await db.prepare('SELECT count(*) n FROM operator_grant_jobs WHERE account_id=?').bind(id).first()).n,1);assert.equal((await db.prepare('SELECT count(*) n FROM passkey_migration_grants WHERE account_id=?').bind(id).first()).n,1);checks.push('Concurrent issuance commits exactly one durable job and one actual app grant');
 const env={DB:db,PASSKEY_INTEGRATION:'disposable-v1',PASSKEY_ASSISTED_ENROLLMENT:'qa-v1',PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PASSKEY_ORIGIN:QA_TARGET.realm,PASSKEY_RP_ID:new URL(QA_TARGET.realm).hostname,PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})}};
 const redeem=()=>passkeyRouter(new Request(QA_TARGET.realm+'/api/account/passkeys/assist',{method:'POST',headers:{origin:QA_TARGET.realm,'content-type':'application/json'},body:JSON.stringify({email:id+'@example.invalid',firstCode:grant.firstCode,secondCode:grant.secondCode})}),env);
 assert.equal((await redeem()).status,200);assert.equal((await redeem()).status,403);checks.push('Issued pair redeems through actual app handler once into enrollment-only access');
 const legacy='legacy-'+key();await db.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)').bind(legacy,id,now-60000,now+3600000,now).run();
 assert.equal((await revokeOperatorGrant(db,grant.jobId,now+1)).revoked,true);
 assert.equal((await db.prepare('SELECT count(*) n FROM account_sessions s JOIN passkey_sessions k ON k.token_hash=s.token_hash WHERE s.account_id=? AND s.revoked_at IS NULL').bind(id).first()).n,0);
 assert.equal((await db.prepare('SELECT revoked_at FROM account_sessions WHERE token_hash=?').bind(legacy).first()).revoked_at,null);
 assert.deepEqual(await db.prepare('SELECT * FROM accounts WHERE id=?').bind(id).first(),before);checks.push('Transactional revocation clears current enrollment authority and preserves legacy session/account');
 const fresh=await issueOperatorGrant(db,request(id,now+2),now+2);await revokeOperatorGrant(db,grant.jobId,now+3);assert.equal((await operatorGrantReceipt(db,fresh.jobId)).grantPresent,true);checks.push('Stale revocation cannot affect a freshly authorized reissue');
 await revokeOperatorGrant(db,fresh.jobId,now+4);
 const unknown=await fixture();await db.prepare('INSERT INTO passkey_migration_grants VALUES(?,?,?,?,?)').bind(unknown,'X'.repeat(43),QA_TARGET.realm,now,now+900000).run();await assert.rejects(issueOperatorGrant(db,request(unknown,now),now));checks.push('Unowned pre-existing grant is never overwritten');
 const verified=await fixture(),protectedGrant=await issueOperatorGrant(db,request(verified,now),now);
 await db.prepare("INSERT INTO passkey_accounts(account_id,user_handle,mode,epoch,created_at) VALUES(?,?,'legacy',0,?)").bind(verified,key(),now).run();
 await db.prepare("INSERT INTO passkey_credentials(id,account_id,public_key,counter,device_type,backed_up,transports,created_at,last_used_at) VALUES(?,?,?,0,'multiDevice',1,'[]',?,?)").bind(key(),verified,'fictional-key',now,now).run();
 assert.equal((await revokeOperatorGrant(db,protectedGrant.jobId,now+5)).reviewRequired,true);await assert.rejects(issueOperatorGrant(db,request(verified,now+6),now+6));checks.push('Verified access cannot be reset, overwritten or revoked by operator reissue');
 const expiring=await fixture(),expires=await issueOperatorGrant(db,request(expiring,now),now);await assert.rejects(issueOperatorGrant(db,request(expiring,now+900001),now+900001));assert.equal((await operatorGrantReceipt(db,expires.jobId)).state,'issued');await revokeOperatorGrant(db,expires.jobId,now+900001);checks.push('Expired jobs retain durable lock until actual scoped revocation');
 const output=JSON.stringify(await operatorGrantReceipt(db,fresh.jobId));assert.ok(!output.includes(fresh.firstCode)&&!output.includes(fresh.secondCode)&&!output.includes(id));checks.push('Public operator receipt excludes codes, proof digests and account identifiers');
 return {passed:true,checks:checks.length,details:checks};
}
