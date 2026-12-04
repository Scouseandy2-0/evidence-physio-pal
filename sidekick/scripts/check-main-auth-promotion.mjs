// Production deployment interlock. Read-only; no hosted calls or secret reads.
import {readFile} from 'node:fs/promises';
import {verifyArtifacts} from './verify-passkey-release-artifacts.mjs';
export async function mainAuthPromotion(read=readFile){
 const status=JSON.parse(await read('docs/preview-source-promotion.json','utf8'));
 const integrity=await verifyArtifacts(read);
 const errors=[...integrity.errors];
 if(status.sourceBuildAllowed!==true)errors.push('SOURCE_PROMOTION_BLOCKED');
 // A separate owner candidate and installer now exist, with bounded QA evidence.
 // They do not authorize the default source build. Publishing optional owner
 // setup and personally proving the main-RP credential are distinct gates; the
 // source still contains rejected KDF code. A flag change cannot approve it.
 errors.push('MAIN_AUTH_RELEASE_NOT_ACCEPTED');
 return {allowed:false,errors:[...new Set(errors)],normalPreviewChanged:false};
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 try{console.log(JSON.stringify(await mainAuthPromotion()));}catch{console.log(JSON.stringify({allowed:false,errors:['RELEASE_EVIDENCE_UNAVAILABLE'],normalPreviewChanged:false}));}
 process.exitCode=1;
}
