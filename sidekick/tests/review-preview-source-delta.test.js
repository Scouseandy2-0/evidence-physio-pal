import assert from 'node:assert/strict';
import test from 'node:test';
import {categoryFor,parseNameStatus,previewSourceDelta,summarizeDelta} from '../scripts/review-preview-source-delta.mjs';

test('isolates a sync-only path from docs/QA without claiming the artifact is verified',()=>{
 const records=parseNameStatus('M\0sidekick/web/sync.js\0A\0sidekick/tests/sync.test.js\0M\0sidekick/docs/CURRENT-TODO-2026-12-04.md\0');
 const report=summarizeDelta(records);
 assert.equal(report.assessment,'asset-only-paths-not-artifact-verified');
 assert.equal(report.namedAssetOnly,'sidekick/web/sync.js');
 assert.equal(report.pairedReview,false);
 assert.equal(report.releaseApproved,false);
});

test('a rename into the static tree does not hide its prior Worker scope',()=>{
 const records=parseNameStatus('R100\0sidekick/worker/privacy.js\0sidekick/web/privacy-helper.js\0');
 const report=summarizeDelta(records);
 assert.equal(report.changedRecords,1);
 assert.equal(report.pairedReview,true);
 assert.deepEqual(report.reviewReasons,['worker-api']);
 assert.deepEqual(report.groups.map(g=>g.category),['worker-api','app-assets']);
});

test('unknown, schema and authentication paths require broader review',()=>{
 const report=summarizeDelta(parseNameStatus('A\0sidekick/drizzle/0013_pending.sql\0M\0sidekick/worker/passkey-policy.js\0M\0anything-else.conf\0'));
 assert.equal(report.assessment,'non-asset-review-required');
 assert.deepEqual(report.reviewReasons,['schema','account-and-recovery','unclassified']);
 assert.equal(categoryFor('sidekick/scripts/build.mjs'),'deployment-and-packaging');
 assert.equal(categoryFor('sidekick/worker/billing.js'),'billing-and-notices');
 assert.equal(categoryFor('sidekick/src/portfolio-exports.js'),'compiled-browser-source');
});

test('formats unambiguous NUL paths; malformed input or unsafe control characters stop',()=>{
 assert.deepEqual(parseNameStatus(''),[]);
 for(const raw of ['M\0sidekick/web/x.js','R93\0sidekick/web/x.js\0','M\0../settings\0','M\0notes\nline.md\0','U\0sidekick/web/app.js\0'])
  assert.throws(()=>parseNameStatus(raw));
});

test('only explicit distinct commit objects are accepted, with external diff and textconv disabled',()=>{
 const base='a'.repeat(40),next='b'.repeat(40),calls=[];
 const run=args=>{calls.push(args);return args[0]==='cat-file'?'commit\n':'M\0sidekick/web/app.js\0';};
 assert.equal(previewSourceDelta(base,next,{run}).namedAssetOnly,'sidekick/web/app.js');
 assert.deepEqual(calls[2],['diff','--no-ext-diff','--no-textconv','--name-status','-z','--find-renames',base,next,'--']);
 assert.throws(()=>previewSourceDelta('HEAD',next,{run}),/TWO_DISTINCT_FULL_COMMIT_IDS_REQUIRED/);
 assert.throws(()=>previewSourceDelta(base,base,{run}),/TWO_DISTINCT_FULL_COMMIT_IDS_REQUIRED/);
 assert.throws(()=>previewSourceDelta(base,next,{run:()=> 'tree\n'}),/COMMIT_OBJECT_REQUIRED/);
 assert.throws(()=>previewSourceDelta(base,next,{run:()=>{throw new Error('missing commit');}}),/LOCAL_COMMIT_DIFF_UNAVAILABLE/);
});
