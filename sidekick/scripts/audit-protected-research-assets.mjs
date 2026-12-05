// Offline reconciliation evidence. Never creates a deployable frontend.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {sha256} from './protected-preview-release.mjs';
import {reconstructProtectedHistory} from './verify-protected-history.mjs';
const {receipt}=reconstructProtectedHistory();
assert.equal(receipt.lastVerifiedVersion,'c70efc94');
const read=(path)=>readFileSync(path);
const ui=JSON.parse(read('release/ui-batch-2026-12-05/manifest.json'));
const cpd=JSON.parse(read('release/cpd-pair-2026-12-05/manifest.json'));
const uiAppendix=Buffer.from(read('release/ui-batch-2026-12-05/appendix.b64.txt').toString(),'base64');
assert.equal(sha256(uiAppendix),ui.appendixSha256);
const text=uiAppendix.toString();
const marker='Cq.fetch=protectedUsabilityBatch(Cq.fetch.bind(Cq),';
assert.equal(text.split(marker).length,2);
const policies=JSON.parse(text.slice(text.indexOf(marker)+marker.length,text.lastIndexOf(');')));
const fromGit=(ref,asset)=>execFileSync('git',['show',ref+':sidekick/web/'+asset]);
function matchHistorical(name,expected){
 const refs=execFileSync('git',['log','--format=%H','HEAD','--','web/'+name],{encoding:'utf8'}).trim().split('\n');
 for(const ref of refs){
  const bytes=fromGit(ref,name);
  if(sha256(bytes)===expected)return bytes;
 }
 throw Error('Archive missing base for '+name);
}
export function decodeProtectedAsset(original,policy){
 assert.equal(sha256(original),policy.before);
 assert.equal(original.length,policy.beforeBytes);
 const delta=gunzipSync(Buffer.from(policy.transfer,'base64'),{maxOutputLength:6000000});
 const bytes=Buffer.alloc(policy.afterBytes);
 let cursor=0,pos=0;
 while(cursor<delta.length){
  const op=delta.readUInt32BE(cursor);cursor+=4;
  const size=op&0x7fffffff;assert.ok(size>0&&pos+size<=bytes.length);
  if(op>>>31){assert.ok(cursor+size<=delta.length);delta.copy(bytes,pos,cursor,cursor+size);cursor+=size;}
  else{const start=delta.readUInt32BE(cursor);cursor+=4;assert.ok(start+size<=original.length);original.copy(bytes,pos,start,start+size);}
  pos+=size;
 }
 assert.equal(pos,bytes.length);
 assert.equal(sha256(bytes),policy.after);
 return bytes;
}
function reconstructAsset(name){
 const path='/'+name,policy=policies[path];
 assert.equal(policy.before,ui.assets[path].before);
 assert.equal(policy.after,ui.assets[path].after);
 return decodeProtectedAsset(matchHistorical(name,policy.before),policy);
}
export const researchBranchBase='1cd57e2ca06bd35789a639c604d4b2b59f780428';
const received={
 'appraisal.js':['a88c80782ba6de6bf675cd30443e5f97d231e7ee','5aff49c2cd17379464c0b723c6df2e5cff45a0b5d366e5fe08c90c3005c2fb2d'],
 'learning-documents.js':['8dc1e2a56c50b9548335487ca3b1c6035df59660','75ebd1d69505c6e609928e11a7cd34211f54f789338f7535aa395200377366a6'],
 'workspace-data.js':['a88c80782ba6de6bf675cd30443e5f97d231e7ee','5b66e1dce20460b439515cfcd464acddd098aa95307f1f16f5fdaa1a0767596a']
};
export function incumbentResearchAssets(){
 const files={};
 for(const name of ['app.js','research.js','paper-details.js','workspace-search.js'])files[name]=reconstructAsset(name);
 files['portfolio.js']=fromGit('668b979d7270086b60b563859557fe46e59ea9f3','portfolio.js');
 assert.equal(sha256(files['portfolio.js']),cpd.assets['/portfolio.js'].after);
 files['sync.js']=fromGit('7dd7e7c0ac303a4bd25b9647ffc342f4857b4cdc','sync.js');
 assert.equal(sha256(files['sync.js']),'f03d22b051bbbd11ec0cf16bf24bec3bb96ea38486802eebdc267da6dbdc0164');
 for(const [name,[ref,hash]] of Object.entries(received)){
  files[name]=fromGit(ref,name);
  assert.equal(sha256(files[name]),hash);
 }
 return {files,exportBundle:cpd.assets['/portfolio-exports.js']};
}
export function compareResearchAsset(name,incumbent){
 const tmp=mkdtempSync(join(tmpdir(),'psk-research-merge-'));
 try{
  const files=['incumbent','branch-baseline','proposed'].map(f=>join(tmp,f));
  for(const [i,data] of [incumbent,fromGit(researchBranchBase,name),read('web/'+name)].entries())writeFileSync(files[i],data);
  const merge=spawnSync('git',['merge-file','-p','-L','served','-L','baseline','-L','research',...files],{encoding:'utf8',maxBuffer:1048576});
  assert.ok(!merge.error&&merge.status!==null&&merge.status>=0&&merge.status<128,'Could not check three-way merge');
  return {text:merge.stdout,conflicts:merge.status};
 }finally{rmSync(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {files,exportBundle}=incumbentResearchAssets(),expected={},mergeConflicts=[];
 for(const [name,bytes] of Object.entries(files)){
  expected[name]={before:sha256(bytes),bytes:bytes.length,archived:!received[name]};
  if(compareResearchAsset(name,bytes).conflicts)mergeConflicts.push(name);
 }
 expected['portfolio-exports.js']={before:exportBundle.after,bytes:exportBundle.afterBytes,archived:true,generatedBundle:true};
 console.log(JSON.stringify({scope:'archive and signed-in fingerprints; verify fresh signed-in bytes before release',
  incumbent:receipt.lastVerifiedVersion,expected,mergeConflicts,deploymentAllowed:false}));
}
