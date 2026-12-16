import test from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {resolve}from'node:path';
import {inspectSuccessor,proposedRequest,pins} from '../scripts/prepare-successor-acceptance-request.mjs';
const folder=process.env.PSK_EXISTING_SUCCESSOR_PACKAGE;
const retention=JSON.parse(await readFile('qa/evidence/r6-owner-retention-until-2026-12-21.json'));
const receipt=JSON.parse(await readFile('qa/evidence/readiness-pair-final-2026-12-15.json'));
const identity={releaseSHA256:pins.release,moduleSets:{candidate:pins.candidate,rollback:pins.rollback}};
const input=()=>({identity:structuredClone(identity),retention:structuredClone(retention),localReceipt:structuredClone(receipt),window:{start:'2026-12-16T19:00:00Z',normalUntil:'2026-12-16T19:45:00Z',protectiveUntil:'2026-12-16T20:00:00Z'},now:Date.parse('2026-12-16T01:00:00Z')});
test('approval preparation cannot grant execution, recreate resources, activate optional features or bypass old-runner mismatch',()=>{
 const r=proposedRequest(input());assert.equal(r.executable,false);assert.equal(r.window.approved,false);assert.equal(r.readOnlyReconciliation.approved,false);assert.equal(r.hostedAcceptance.approved,false);assert.equal(r.resources.observedCurrentState,null);assert.equal(r.credentialPolicy.requestedNow,false);assert.equal(r.hostedAcceptance.resourceCreation,false);assert.equal(r.hostedAcceptance.resourceDeletion,false);assert.equal(r.rollback.databaseRestore,false);assert.ok(r.executionHold.some(x=>x.includes('68/41')));assert.equal(r.resources.retainUntil,'2026-12-21T16:54:00Z');
});
test('another account, same-name replacement, changed ownership timestamp/tag, or bound database is refused',()=>{
 for(const mutate of [r=>r.retention.account='671951196d158c64338d275cbf853653',r=>r.retention.worker.id='a'.repeat(32),r=>r.retention.worker.createdOn='2026-12-14T16:54:12.141504Z',r=>r.retention.worker.ownershipTag='other',r=>r.retention.database.id='4ba4483b-fd98-4b1b-84d6-269021c1d895',r=>r.retention.database.name='same-name-replacement',r=>r.retention.database.requiredState='bound']){const r=input();mutate(r);assert.throws(()=>proposedRequest(r));}
});
test('expired/oversized execution windows and retention extensions cannot be manufactured',()=>{
 for(const mutate of [r=>r.now=Date.parse(r.window.start),r=>r.window.normalUntil='2026-12-16T19:46:00Z',r=>r.window.protectiveUntil='2026-12-16T20:01:00Z',r=>r.window.protectiveUntil='2026-12-21T17:00:00Z',r=>r.retention.retainUntil='2026-12-22T16:54:00Z']){const r=input();mutate(r);assert.throws(()=>proposedRequest(r));}
});
test('old sealed floor identity, failed/incomplete receipt or hosted substitution is refused',()=>{
 for(const mutate of [r=>r.identity.moduleSets.rollback='238c29356ea4c1c03da0fbcfe55983d80e9eb7c2be32d0a44de1797d49ce35ce',r=>r.localReceipt.checks[0].result='failed',r=>r.localReceipt.checks.pop(),r=>r.localReceipt.hosted=true,r=>r.localReceipt.realNetworkAttempts=1,r=>r.localReceipt.releaseSHA256='0'.repeat(64)]){const r=input();mutate(r);assert.throws(()=>proposedRequest(r));}
});
test('actual existing successor package is verified without rebuilding or mutating it',{skip:!folder},async()=>{
 const r=await inspectSuccessor(folder);assert.equal(r.filesChecked,221);assert.equal(r.backing,69);assert.equal(r.overlaysPerVariant,42);
});
test('tampered manifest, effective asset, or wrong role Worker cannot form a request',{skip:!folder},async()=>{
 for(const suffix of ['manifest-plan.json','candidate-assets/workspace-capacity.js','rollback/protected-core.mjs'])await assert.rejects(inspectSuccessor(folder,async p=>p.endsWith('/'+suffix)?Buffer.from('tampered'):readFile(p)));
});

test('closing a route or logging cannot be represented as restoring an unbound retained database',()=>{const r=proposedRequest(input());assert.equal(r.closure.routeClosureProvesUnbound,false);assert.equal(r.closure.separateBindingDispositionRequired,true);assert.equal(r.closure.deleteResources,false);assert.ok(r.executionHold.some(x=>x.includes('post-run binding disposition')));assert.equal(r.executable,false);});
test('unexpected extra files cannot be admitted as the exact saved package',{skip:!folder},async()=>{await assert.rejects(inspectSuccessor(folder,readFile,async p=>p===resolve(folder)?[...await readdir(p),'unexpected.mjs']:readdir(p)));});
