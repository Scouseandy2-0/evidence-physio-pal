// Offline reconciliation evidence. Never creates a deployable frontend.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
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
function reconstructAsset(name){
 const path='/'+name, policy=policies[path], original=matchHistorical(name,ui.assets[path].before);
 assert.equal(policy.before,ui.assets[path].before);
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
 assert.equal(sha256(bytes),ui.assets[path].after);
 return bytes;
}
const evidence={},mergeConflicts=[];
const base='1cd57e2ca06bd35789a639c604d4b2b59f780428';
function compare(name,incumbent){
 const tmp=mkdtempSync(join(tmpdir(),'psk-research-merge-'));
 try{
  const files=['incumbent','branch-baseline','proposed'].map(f=>join(tmp,f));
  for(const [i,data] of [incumbent,fromGit(base,name),read('web/'+name)].entries())writeFileSync(files[i],data);
  const merge=spawnSync('git',['merge-file','-p',...files],{maxBuffer:1048576});
  assert.ok(!merge.error&&merge.status!==null&&merge.status>=0&&merge.status<128,'Could not check three-way merge');
  if(merge.status>0)mergeConflicts.push(name);
 }finally{rmSync(tmp,{recursive:true,force:true});}
}
for(const name of ['app.js','research.js','paper-details.js','workspace-search.js']){
 const bytes=reconstructAsset(name);
 evidence[name]={before:sha256(bytes),bytes:bytes.length,archived:true};
 compare(name,bytes);
}
const portfolio=fromGit('668b979d7270086b60b563859557fe46e59ea9f3','portfolio.js');
assert.equal(sha256(portfolio),cpd.assets['/portfolio.js'].after);
evidence['portfolio.js']={before:sha256(portfolio),archived:true};
compare('portfolio.js',portfolio);
const sync=fromGit('7dd7e7c0ac303a4bd25b9647ffc342f4857b4cdc','sync.js');
assert.equal(sha256(sync),'f03d22b051bbbd11ec0cf16bf24bec3bb96ea38486802eebdc267da6dbdc0164');
evidence['sync.js']={before:sha256(sync),archived:true};
compare('sync.js',sync);
evidence['portfolio-exports.js']={before:cpd.assets['/portfolio-exports.js'].after,archived:true,generatedBundle:true};
console.log(JSON.stringify({scope:'archive evidence only; verify fresh signed-in bytes before any release',incumbent:receipt.lastVerifiedVersion,expected:evidence,
 withhold:['appraisal.js','learning-documents.js','workspace-data.js'],mergeConflicts,
 deploymentAllowed:false}));
