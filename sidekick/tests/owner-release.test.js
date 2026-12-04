import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {verifyOwnerRelease} from '../scripts/verify-owner-release.mjs';
import {scopePlan,applyNextMigration} from '../qa/owner-migration.js';
test('reviewed owner artifacts/evidence match; main execution remains disabled',async()=>{
 const result=await verifyOwnerRelease();assert.equal(result.integrityPassed,true);assert.equal(result.mainDeploymentAllowed,false);
 const plan=JSON.parse(await readFile('qa/deploy/owner-migration-plan.json','utf8'));
 await assert.rejects(()=>applyNextMigration({},plan,{allowMain:true}),/disabled/);
 assert.throws(()=>scopePlan(plan,'accounts_'),/Unreviewed namespace/);
});
test('changed SQL or missing CPU evidence cannot inherit owner release acceptance',async()=>{
 const sql=await verifyOwnerRelease((p,e)=>p==='drizzle/0011_passkey_recovery_resume.sql'?'changed':readFile(p,e));assert.ok(sql.errors.some(x=>x.startsWith('MIGRATION_DRIFT')));
 const evidence=await verifyOwnerRelease(async(p,e)=>{const text=await readFile(p,e);if(p==='docs/owner-transition-hosted-r2-2026-12-04.json'){const r=JSON.parse(text);delete r.cpuMsByStage.activate;return JSON.stringify(r);}return text;});assert.ok(evidence.errors.includes('HOSTED_EVIDENCE_INCOMPLETE'));
});
