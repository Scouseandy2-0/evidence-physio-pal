// Offline evidence comparison, not an activation/upload authorisation.
import assert from 'node:assert/strict';
import {readFile,realpath} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {proveReconstructedTree} from './prepare-static-asset-retention.mjs';
const pin=JSON.parse(await readFile(new URL('../release/historical-asset-reconstruction-2026-12-06.json',import.meta.url),'utf8'));
export function compareLocatedManifests(report) {
 assert.equal(report?.schema,'physiosidekick-deployment-provenance-v1');
 const inputs=[...report.manifests??[],...([...report.receipts??[],...report.wrangler??[]]).flatMap(r=>r.loggedManifests??[])];
 assert.ok(inputs.length<=400);
 const matches=[];
 for(const [i,m] of inputs.entries()){
  if(m.unrecognisedAssetCount!==0||!m.assets||Object.keys(m.assets).length!==63)continue;
  for(const snapshot of [pin.original,pin.fallback]){
   if(Object.entries(snapshot.assets).every(([path,spec])=>{
    const x=m.assets[path];return x?.bytes===spec.bytes&&(x.hash===spec.sha256||x.hash===spec.wranglerAssetHash);
   }))matches.push({evidence:i+1,source:snapshot.source,assetPathsMatched:63});
  }
 }
 return {matches,providerVersionLineageProved:false,deploymentAllowed:false};
}
// Produce the exact provider request body from the sealed *local* baseline.
// This cannot establish retention or authorise an upload. The file fingerprints
// must be checked first so a near-match cannot silently become a release input.
export async function createLocalFallbackManifest(root){
 assert.equal(pin.providerInventoryVerified,false);
 assert.equal(pin.deploymentAllowed,false);
 const specs=Object.entries(pin.fallback.assets);
 assert.equal(specs.length,63);
 const files=Object.fromEntries(specs.map(([p,x])=>[p,{sha256:x.sha256,bytes:x.bytes}]));
 await proveReconstructedTree(root,files);
 const manifest=Object.fromEntries(specs.map(([p,x])=>{
  assert.match(x.wranglerAssetHash,/^[a-f0-9]{32}$/);
  assert.ok(Number.isSafeInteger(x.bytes)&&x.bytes>0);
  return [p,{hash:x.wranglerAssetHash,size:x.bytes}];
 }));
 return {source:pin.fallback.source,providerInventoryVerified:false,deploymentAllowed:false,
  requestBody:{manifest}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(await realpath(process.argv[1]).catch(()=>process.argv[1])).href){
 try{
  const [mode,path]=process.argv.slice(2);assert.equal(process.argv.length,4);
  if(mode==='--report'){
   const d=await readFile(path);assert.ok(d.length<=1048576);
   console.log(JSON.stringify(compareLocatedManifests(JSON.parse(d))));
  }else{
   assert.ok(['--fallback-tree','--plan-fallback-manifest'].includes(mode));
   const out=await createLocalFallbackManifest(path);
   if(mode==='--plan-fallback-manifest')console.log(JSON.stringify(out,null,2));
   else console.log('LOCAL FALLBACK TREE MATCHES: 63 pinned assets. Not proof of the live Worker inventory; nothing uploaded.');
  }
 }catch{
  console.error('STOP: local asset evidence does not match, or the input is unsupported. No uploads.');
  process.exitCode=1;
 }
}
