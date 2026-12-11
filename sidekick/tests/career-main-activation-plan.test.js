import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {careerActivationPlan} from '../scripts/prepare-career-main-activation-plan.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
// A source-only decision check, not another sync functional or hosted scenario.
const pilot=process.env.SIDEKICK_ACCEPTED_CAREER_PACKAGE;
function fixture(){assert.ok(pilot,'Provide the existing accepted package; never rebuild it for this test.');return{recordBytes:read('release/nonanatomy-core-2026-12-11.json'),hosted:JSON.parse(read('qa/evidence/career-sync-hosted-complete-2026-12-11.json')),local:JSON.parse(read('qa/evidence/nonanatomy-core-local-2026-12-11.json')),schemaBytes:read('db/career-preferences-pilot.sql'),modules:Object.fromEntries(['protected-core.mjs','career-api.mjs'].map(n=>[n,readFileSync(pilot+'/candidate/'+n)]))};}
test('activation planning retains the proven floor and identifies the forced-off entry and exact one-row schema',{skip:!pilot},()=>{
 const p=careerActivationPlan(fixture());assert.equal(p.deployableRelease,false);assert.equal(p.providerCalls,0);assert.equal(p.mainChangesExecuted,false);assert.equal(p.current.flagsOnlyActivationPossible,false);assert.equal(p.rollback.dropTable,false);assert.equal(p.rollback.reuseExistingVersion,'8a1c5c2e-549b-4434-9157-b684f9aaf0eb');assert.equal(p.assets.overrides,33);assert.equal(p.assets.newFrontendBytes,0);
});
test('planning rejects another database, tampered modules/schema or incomplete preservation evidence before any output',{skip:!pilot},()=>{
 for(const mutate of [x=>{x.targetDB='4ba4483b-fd98-4b1b-84d6-269021c1d895';},x=>{x.modules['protected-core.mjs']=Buffer.from('altered');},x=>{x.modules['career-api.mjs']=Buffer.from('altered');},x=>{x.schemaBytes=Buffer.from('DROP TABLE accounts;');},x=>{x.local.exactModuleRehearsal.localVerified=false;},x=>{x.hosted.hostedVerified=false;}]){const f=fixture();mutate(f);assert.throws(()=>careerActivationPlan(f));}
});
