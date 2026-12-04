// Production deployment interlock. Read-only; no hosted calls or secret reads.
import {readFile} from 'node:fs/promises';
import {verifyArtifacts} from './verify-passkey-release-artifacts.mjs';
export async function mainAuthPromotion(read=readFile){
 const status=JSON.parse(await read('docs/preview-source-promotion.json','utf8'));
 const integrity=await verifyArtifacts(read);
 const errors=[...integrity.errors];
 if(status.sourceBuildAllowed!==true)errors.push('SOURCE_PROMOTION_BLOCKED');
 // No main-realm candidate, exact migration plan or accepted live operator
 // workflow exists. A dashboard flag or changing the JSON boolean cannot
 // manufacture those acceptances. Replace this explicit gate only with the
 // separately reviewed, pinned release plan and migration runner.
 errors.push('MAIN_AUTH_RELEASE_NOT_ACCEPTED');
 return {allowed:false,errors:[...new Set(errors)],normalPreviewChanged:false};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 try{console.log(JSON.stringify(await mainAuthPromotion()));}catch{console.log(JSON.stringify({allowed:false,errors:['RELEASE_EVIDENCE_UNAVAILABLE'],normalPreviewChanged:false}));}
 process.exitCode=1;
}
