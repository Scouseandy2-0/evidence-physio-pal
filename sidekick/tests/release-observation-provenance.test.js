import test from 'node:test';
import assert from 'node:assert/strict';
import {access,mkdtemp,mkdir,readFile,writeFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,basename} from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {checkReleaseObservation,loadRehearsal,writeRehearsalArtifacts,sha256} from '../scripts/protected-preview-release.mjs';
import {previewDeltaOrientation,previewReleaseDelta} from '../scripts/review-preview-source-delta.mjs';

const rehearsal=await loadRehearsal();
const {manifest}=rehearsal;
const versionRef=x=>({version:x.version,sourceSha256:x.sourceSha256});
const policy=()=>({target:manifest.target,origin:manifest.origin,incumbent:versionRef(manifest.rollback),candidate:versionRef(manifest.accepted)});
const now=Date.parse('2026-12-05T14:00:00Z');
const settings={accountMode:'multi',assetsBinding:'ASSETS',billingEnabled:false,cronCount:0,
 databaseId:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd',dbBinding:'DB',merchantReady:false,previewUrls:false,rateLimiterNamespace:'76030191'};
function observation(phase='staged'){
 const p=policy(),active=phase==='after'?p.candidate:p.incumbent;
 return {worker:p.target,origin:p.origin,observedAt:new Date(now).toISOString(),
  active:[{...active,percent:100}],savedVersion:['staged','after'].includes(phase)?{...p.candidate,ready:true}:null,
  settings:{...settings},smokeChecksPassed:phase==='after'||phase==='rollback'};
}
const check=(p=policy(),o=observation(),phase='staged')=>checkReleaseObservation({policy:p,observation:o,phase,now});
async function temp(t,prefix){
 const root=await mkdtemp(join(tmpdir(),prefix));t.after(()=>rm(root,{force:true,recursive:true}));return root;
}
test('manually observed policy and receipt schemas reject extras, wrong value types, and merged field spellings',()=>{
 const p=policy();
 assert.equal(check(p).readbackMatchesPlan,true);
 assert.throws(()=>check({...p,additional:'not in receipt'}),/INVALID_RELEASE_PLAN/);
 assert.throws(()=>check({...p,candidate:{...p.candidate,readback:'not in receipt'}}),/INVALID_RELEASE_PLAN/);
 assert.throws(()=>check({...p,candidate:{...p.candidate,version:[p.candidate.version]}}),/INVALID_RELEASE_PLAN/);
 const {active,observedAt,...rest}=observation();
 assert.throws(()=>check(p,{...rest,'active,observedAt':{active,observedAt}}),/OBSERVATION_NOT_SANITISED/);
});
test('fresh observations require a real UTC timestamp, not timezone variants or calendar normalization',()=>{
 for(const time of ['2026-12-05T14:00:00+00:00','2026-12-05 14:00:00Z','2026-12-05T14:00:01Z',
  '2026-12-05T13:54:59Z',now])
  assert.throws(()=>check(policy(),{...observation(),observedAt:time}),/STALE_PROVIDER_OBSERVATION/);
 const invalid='2026-11-31T00:00:00Z';
 assert.throws(()=>checkReleaseObservation({policy:policy(),observation:{...observation(),observedAt:invalid},
  phase:'staged',now:Date.parse('2026-12-01T00:00:00Z')}),/STALE_PROVIDER_OBSERVATION/);
 assert.equal(check(policy(),{...observation(),observedAt:'2026-12-05T13:55:00Z'}).readbackMatchesPlan,true);
});
test('post-promotion active and saved readbacks must identify the same version, not just a matching prefix',()=>{
 const p=policy(),o=observation('after'),prefix=p.candidate.version;
 o.active[0].version=prefix+'-1111-1111-1111-111111111111';
 o.savedVersion.version=prefix+'-2222-2222-2222-222222222222';
 assert.throws(()=>check(p,o,'after'),/ACTIVE_SAVED_VERSION_MISMATCH/);
 o.savedVersion.version=o.active[0].version;
 assert.equal(check(p,o,'after').readbackMatchesPlan,true);
});
test('preparation receipt records exact verified candidate and rollback files, never overwriting an existing folder',async t=>{
 const folder=join(await temp(t,'psk-release-pair-'),'new');
 const report={mode:'local-artifacts',hostedRead:false,hostedWrite:false};
 const receipt=await writeRehearsalArtifacts(folder,rehearsal,report);
 assert.equal(receipt.readbackVerified,true);
 assert.equal(receipt.artifacts.length,2);
 for(const item of receipt.artifacts){
  const path=join(folder,item.file),bytes=await readFile(path);
  assert.equal(bytes.length,item.bytes);assert.equal(sha256(bytes),item.sha256);
  assert.equal((await stat(path)).mode&0o777,0o600);
 }
 assert.deepEqual(JSON.parse(await readFile(join(folder,'receipt.json'),'utf8')),receipt);
 await assert.rejects(writeRehearsalArtifacts(folder,rehearsal,report),e=>e.code==='EEXIST');
});
test('corrupt output readback or wrong requested bytes can never produce a complete receipt',async t=>{
 const folder=join(await temp(t,'psk-release-invalid-'),'new');
 const report={mode:'local-artifacts'};
 const readback=async name=>basename(name)==='compatible-rollback.mjs'?Buffer.from('fictional short write'):readFile(name);
 await assert.rejects(writeRehearsalArtifacts(folder,rehearsal,report,{mkdir,writeFile,readFile:readback}),/WRITTEN_ARTIFACT_CHECKSUM_MISMATCH/);
 await assert.rejects(access(join(folder,'receipt.json')),e=>e.code==='ENOENT');
 const absent=folder+'-absent',wrong={...rehearsal,code:Buffer.from('wrong artifact')};
 await assert.rejects(writeRehearsalArtifacts(absent,wrong,report),/ARTIFACT_CHECKSUM_MISMATCH/);
 await assert.rejects(access(absent),e=>e.code==='ENOENT');
});
test('actual local Git ancestry identifies forward, reverse and divergent source comparisons independently of path scope',async t=>{
 const cwd=await temp(t,'psk-delta-ancestry-'),opt={cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']};
 const git=(...args)=>execFileSync('git',args,opt).trim();
 git('init','-q','-b','main');git('config','user.name','Fictional release QA');git('config','user.email','qa@example.invalid');
 const record=async text=>{
  await mkdir(join(cwd,'sidekick','web'),{recursive:true});
  await writeFile(join(cwd,'sidekick','web','fixture.js'),text);
  git('add','sidekick/web/fixture.js');git('commit','-qm','Fictional QA snapshot');
  return git('rev-parse','HEAD');
 };
 const base=await record('first'),forward=await record('second');
 git('checkout','-qb','alternate',base);
 const alternate=await record('different');
 const options={run:args=>execFileSync('git',args,opt),ancestryRunner:args=>spawnSync('git',args,opt)};
 const normal=previewReleaseDelta(base,forward,options);
 assert.equal(normal.namedAssetOnly,'sidekick/web/fixture.js');assert.equal(normal.ancestry,'forward-ancestry-confirmed');
 assert.equal(normal.baseIsAncestor,true);assert.equal(normal.releaseApproved,false);
 for(const [from,to,orientation] of [[forward,base,'reversed-ancestry-confirmed'],[alternate,forward,'diverged-or-unrelated-history']]){
  const report=previewReleaseDelta(from,to,options);
  assert.equal(report.ancestry,orientation);assert.equal(report.baseIsAncestor,false);assert.equal(report.releaseApproved,false);
 }
});
test('incomplete shallow ancestry is not labelled divergence',()=>{
 const a='a'.repeat(40),b='b'.repeat(40);
 const run=args=>args[0]==='merge-base'?{status:1}:{status:0,stdout:'true\n'};
 assert.equal(previewDeltaOrientation(a,b,{run}),'ancestry-unknown-in-shallow-checkout');
 assert.throws(()=>previewDeltaOrientation(a,b,{run:()=>({status:128})}),/LOCAL_COMMIT_ANCESTRY_UNAVAILABLE/);
});
