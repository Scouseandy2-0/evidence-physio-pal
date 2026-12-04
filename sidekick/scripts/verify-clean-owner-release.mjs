// Read-only selected-release preflight; no provider access, migrations or secrets.
import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
export async function verifyCleanOwnerRelease(read=readFile){
 const manifest=JSON.parse(await read('release/owner-release-manifest.json','utf8')),errors=[];
 for(const source of manifest.sources)if(sha(await read(source.file))!==source.sha256)errors.push('SOURCE_DRIFT:'+source.file);
 if(manifest.sources.some(s=>/worker\/accounts\.js|password-kdf|preview\/auth\.js|^qa\//.test(s.file)))errors.push('UNACCEPTED_SOURCE_DEPENDENCY');
 for(const entry of manifest.artifacts)if(sha(await read('qa/deploy/'+entry.file))!==entry.sha256)errors.push('ARTIFACT_DRIFT:'+entry.file);
 if(sha(await read('release/baselines/guard.mjs'))!=='6ac337d9541af1185847f2785c2e5d755838a0c36cea85aea31cf20701553148')errors.push('GUARD_DRIFT');
 const block=JSON.parse(await read('docs/preview-source-promotion.json','utf8'));if(block.sourceBuildAllowed!==false)errors.push('DEFAULT_SOURCE_BLOCK_CHANGED');
 return {prepared:errors.length===0,errors,selectedOwnerReleaseOnly:true,defaultSourcePromotionAllowed:false,remoteActionPerformed:false,target:manifest.target};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){const result=await verifyCleanOwnerRelease();console.log(JSON.stringify(result));if(!result.prepared)process.exitCode=1;}
