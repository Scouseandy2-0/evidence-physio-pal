import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {database} from './helpers/passkey-db.js';
import {checkOperatorGrants} from '../qa/check-operator-grants.js';
import {issueOperatorGrant} from '../qa/operator-grants.js';
import {QA_TARGET} from '../qa/passkey-operator-workflow.js';
function fixture(t){const db=database({assistedMigration:true});t.after(()=>db.sql.close());db.sql.exec(readFileSync('qa/schema/operator-grants.sql','utf8'));return db;}
test('integrated issuer actual grant/redemption/revocation journey',async t=>{assert.equal((await checkOperatorGrants(fixture(t))).checks,8);});
test('audit failure rolls back job and grant; malformed or missing evidence fails before writes',async t=>{
 const db=fixture(t),now=Date.now(),id='recipient-fixture-'+crypto.randomUUID(),requestId=crypto.randomUUID();
 db.sql.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?)').run(id,id+'@example.invalid','Fixture','member','hash','salt',now,now);
 const channels=[{kind:'email',subject:id,destinationRef:'email-ref',verificationRef:'email-record',verifiedAt:now-86400000,available:true,controlDomain:'email'},{kind:'verified-callback',subject:id,destinationRef:'phone-ref',verificationRef:'phone-record',verifiedAt:now-86400000,available:true,controlDomain:'phone'}];
 const r={accountId:id,email:id+'@example.invalid',requestId,requestedAt:now-1,target:QA_TARGET,identity:{accountId:id,evidenceRef:'identity',checkedAt:now},channels,approval:{accountId:id,requestId,expiresAt:now+900000,channels:channels.map(c=>c.destinationRef)}};
 db.sql.exec("CREATE TRIGGER audit_failure BEFORE INSERT ON operator_grant_audit BEGIN SELECT RAISE(ABORT,'private-fault'); END;");
 await assert.rejects(issueOperatorGrant(db,r,now),/GRANT_ISSUANCE_REFUSED/);
 for(const table of ['operator_grant_jobs','passkey_migration_grants'])assert.equal(db.sql.prepare('SELECT count(*) n FROM '+table).get().n,0);
 for(const input of [null,{...r,email:42},{...r,target:{...QA_TARGET,realm:'https://main.invalid'}},{...r,approval:null}])await assert.rejects(issueOperatorGrant(db,input,now));
});
