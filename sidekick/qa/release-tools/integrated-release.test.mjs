import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {integratedVersionForm} from '../../scripts/integrated-feature-version-metadata.mjs';
import {providerAssetHash,verifyDependencies,digest,featureSource} from '../../scripts/prepare-integrated-feature-release.mjs';
const root=process.env.INTEGRATED_RELEASE_PACKAGE;
assert.ok(root,'Set INTEGRATED_RELEASE_PACKAGE to the verified local package.');
const record=JSON.parse(await readFile(join(root,'release.json'))),manifest=JSON.parse(await readFile(join(root,'manifest-plan.json'))).requestBody;
const moduleBytes=await readFile(join(root,'candidate.mjs'));
const config={compatibility_date:'2026-11-30',compatibility_flags:[],assets:{run_worker_first:true}};
const bindings=[{name:'ASSETS',type:'assets'},{name:'DB',type:'d1',id:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd'},
 {name:'PREVIEW_LOGIN_LIMITER',type:'ratelimit'},{name:'PREVIEW_PASSWORD',type:'secret_text',text:'must-not-be-copied'},
 {name:'PREVIEW_SESSION_SECRET',type:'secret_text'},{name:'ACCOUNT_MODE',type:'plain_text',text:'multi'},
 {name:'PLUS_BILLING_ENABLED',type:'plain_text',text:'false'},{name:'PLUS_MERCHANT_READY',type:'plain_text',text:'false'}];
const input={role:'candidate',moduleBytes,manifestRequest:manifest,configuration:config,bindings,completionToken:'fictional.jwt.only'};
test('offline version-only form pins the integrated pair and full manifest without copying secrets or IDs',async()=>{
 assert.equal(record.featureSource,featureSource);assert.equal(digest(moduleBytes),record.candidateSHA256);
 const form=integratedVersionForm(input),metadata=JSON.parse(await form.get('metadata').text());
 assert.equal(form.get(metadata.main_module).size,moduleBytes.length);assert.ok(!Object.hasOwn(metadata,'keep_assets'));
 assert.equal(metadata.assets.jwt,'fictional.jwt.only');assert.equal(metadata.assets.config.run_worker_first,true);
 assert.doesNotMatch(JSON.stringify(metadata),/must-not-be-copied|c8e0f027/);
 const floor=await readFile(join(root,'rollback-floor.mjs'));integratedVersionForm({...input,role:'rollback',moduleBytes:floor});
 assert.throws(()=>integratedVersionForm({...input,moduleBytes:floor}));
});
test('wrong or incomplete manifest, unaudited bytes and routing/runtime drift fail before a form is made',()=>{
 const incomplete=structuredClone(manifest);delete incomplete.manifest['/career-pathways.js'];
 for(const change of [{manifestRequest:incomplete},{moduleBytes:Buffer.from('unaudited')},{completionToken:'invalid'},
  {configuration:{...config,compatibility_flags:['nodejs_compat']}},{configuration:{...config,assets:{run_worker_first:false}}}])assert.throws(()=>integratedVersionForm({...input,...change}));
});
test('missing protected bindings, a different database and enabled pilots cannot be prepared',()=>{
 assert.throws(()=>integratedVersionForm({...input,bindings:bindings.filter(b=>b.name!=='PREVIEW_SESSION_SECRET')}));
 assert.throws(()=>integratedVersionForm({...input,bindings:bindings.map(b=>b.name==='DB'?{...b,id:'other'}:b)}));
 assert.throws(()=>integratedVersionForm({...input,bindings:[...bindings,{name:'LEARNING_PREFERENCE_SYNC',type:'plain_text',text:'true'}]}));
});
test('new manifest retains all 63 independently pinned provider hashes and adds exactly the required dependency',async()=>{
 const ledger=JSON.parse(await readFile('release/historical-asset-reconstruction-2026-12-06.json'));
 assert.equal(Object.keys(manifest.manifest).length,64);
 for(const [p,spec]of Object.entries(ledger.fallback.assets))assert.equal(providerAssetHash(await readFile(join(root,'full-assets',p)),p),spec.wranglerAssetHash);
 assert.equal(providerAssetHash(await readFile(join(root,'full-assets','career-pathways.js')),'/career-pathways.js'),manifest.manifest['/career-pathways.js'].hash);
});
test('dependency completeness rejects an actual missing imported module',async()=>{
 const incomplete=structuredClone(manifest.manifest);delete incomplete['/career-pathways.js'];
 await assert.rejects(verifyDependencies(join(root,'effective-candidate'),incomplete),/Unsealed browser dependency/);
});
