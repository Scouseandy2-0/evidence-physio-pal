// Read the previously verified release bytes, not locally re-compressed code.
// Offline only. Every compressed and reconstructed piece is checked.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {incumbentResearchAssets} from './audit-protected-research-assets.mjs';
import {applyScopedResearchDispatch} from './prepare-protected-research-backend.mjs';
import {reconstructProtectedExport} from './prepare-protected-research-browser.mjs';
import {reconstructProtectedHistory} from './verify-protected-history.mjs';
import {sha256} from './protected-preview-release.mjs';

const directory=new URL('../release/research-combined-2026-12-05/',import.meta.url);
const manifestSHA='6b99c56f28d8c401546a86a0c94c9841033ae643fbc27eaf9eb87ed20d3b0149';
const candidateSHA='e3a56aad4af6d90934ae96fee8ce05d248eca072c6a9a4d7dea105b96fdaaf42';
export async function loadPinnedProtectedResearch(){
 const raw=await readFile(new URL('manifest.json',directory));
 assert.equal(sha256(raw),manifestSHA,'Pinned package manifest did not match');
 const manifest=JSON.parse(raw), appendix=manifest.compressedAppendix;
 assert.equal(manifest.kind,'pinned-flag-off-research-release');
 assert.equal(manifest.deploymentAllowed,false);
 assert.equal(appendix.file,'flags-off-appendix.gz');
 const compressed=await readFile(new URL(appendix.file,directory));
 assert.equal(compressed.length,appendix.bytes);
 assert.equal(sha256(compressed),appendix.sha256);
 const tail=gunzipSync(compressed,{maxOutputLength:200000});
 assert.equal(tail.length,appendix.expandedBytes);
 assert.equal(sha256(tail),appendix.expandedSha256);
 const {source:base,receipt}=reconstructProtectedHistory();
 assert.equal(receipt.lastVerifiedVersion,manifest.incumbent);
 assert.equal(sha256(base),manifest.incumbentSha256);
 const code=Buffer.concat([Buffer.from(applyScopedResearchDispatch(base)),tail]);
 assert.equal(code.length,manifest.bundles['research-flags-off.mjs'].bytes);
 assert.equal(sha256(code),candidateSHA,'Pinned Worker did not match');
 assert.equal(sha256(code),manifest.bundles['research-flags-off.mjs'].sha256);
 const {files:assets}=incumbentResearchAssets();
 assets['portfolio-exports.js']=await reconstructProtectedExport();
 assert.deepEqual(Object.keys(assets).sort(),Object.keys(manifest.assets).sort());
 for(const [name,bytes] of Object.entries(assets)){
  const expected=manifest.assets[name];
  assert.equal(bytes.length,expected.beforeBytes,'Wrong incumbent asset length '+name);
  assert.equal(sha256(bytes),expected.before,'Wrong incumbent asset digest '+name);
 }
 return {code,assets,receipt:manifest};
}
