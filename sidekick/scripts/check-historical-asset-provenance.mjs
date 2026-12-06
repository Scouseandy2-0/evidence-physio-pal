// Offline evidence comparison, not an activation/upload authorisation.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [mode,path]=process.argv.slice(2);assert.equal(process.argv.length,4);
  if(mode==='--report'){
   const d=await readFile(path);assert.ok(d.length<=1048576);
   console.log(JSON.stringify(compareLocatedManifests(JSON.parse(d))));
  }else{
   assert.equal(mode,'--fallback-tree');assert.equal(pin.providerInventoryVerified,false);
   const files=Object.fromEntries(Object.entries(pin.fallback.assets).map(([p,x])=>[p,{sha256:x.sha256,bytes:x.bytes}]));
   await proveReconstructedTree(path,files);
   console.log('LOCAL FALLBACK TREE MATCHES: 63 pinned assets. Not proof of the live Worker inventory; nothing uploaded.');
  }
 }catch{
  console.error('STOP: local asset evidence does not match, or the input is unsupported. No uploads.');
  process.exitCode=1;
 }
}
