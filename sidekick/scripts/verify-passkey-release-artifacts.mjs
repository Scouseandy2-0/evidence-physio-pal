// Integrity/readiness report only; no deployment, D1, credentials or network.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
export async function verifyArtifacts(read=readFile){
 const json=async path=>JSON.parse(await read(path,'utf8'));
 const recipient=await json('qa/deploy/passkey-recipient-manifest.json'),maintenance=await json('qa/deploy/passkey-maintenance-manifest.json'),guard=await json('docs/preview-source-promotion.json');
 const expected={
  'passkey-recipient-qa.mjs':'b9c42b20b2eab450f9157c305281d6e268d2a387a25fb6d18723fb260508733a',
  'passkey-safe-maintenance.mjs':'86ece0b50341fec3a87aaf451e2d05fb2c00dba2f1c2ade8d4d6f80c34a3a82e'
 };
 const errors=[];
 for(const [manifest,name] of [[recipient,'passkey-recipient-qa.mjs'],[maintenance,'passkey-safe-maintenance.mjs']]){
  if(manifest.file!==name){errors.push('ARTIFACT_PATH_MISMATCH');continue;}
  const content=await read('qa/deploy/'+name),hash=createHash('sha256').update(content).digest('hex');
  if(hash!==expected[name]||manifest.sha256!==hash||manifest.bytes!==content.length)errors.push('ARTIFACT_INTEGRITY_FAILED');
  if(gzipSync(content).length>=3*1024*1024)errors.push('FREE_SIZE_GATE_FAILED');
 }
 if(recipient.targetWorker!=='physiosidekick-signin-qa-8762a559982e'||recipient.targetDatabase!=='4ba4483b-fd98-4b1b-84d6-269021c1d895'||recipient.liveIssuance!==false||recipient.deliveryReadyByDefault!==false||recipient.cronAdded!==false)errors.push('QA_BOUNDARY_FAILED');
 if(guard.sourceBuildAllowed!==false)errors.push('PROMOTION_BLOCK_CHANGED');
 return {integrityPassed:errors.length===0,errors:[...new Set(errors)],mainPromotionAllowed:false,scope:'Pinned existing QA artifacts only; no new source, CPU, delivery or migration acceptance'};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){try{const result=await verifyArtifacts();console.log(JSON.stringify(result));if(!result.integrityPassed)process.exitCode=1;}catch{console.log(JSON.stringify({integrityPassed:false,errors:['EVIDENCE_UNAVAILABLE'],mainPromotionAllowed:false}));process.exitCode=1;}}
