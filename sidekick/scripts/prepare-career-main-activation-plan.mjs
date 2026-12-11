// Offline decision manifest only: no cloud client, bundling, upload or SQL execution.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const hash=x=>createHash('sha256').update(x).digest('hex');
export const mainDB='c8e0f027-6af8-420a-891d-5a6bd80b1fbd';
const currentPin='2026697dd69713ca36099c5d20d3aa38642fd1d48685dcedbf2cf4f6a82a2b9f';
const corrected='9f8ec0fafe53a658053b786ff1aad4ebc816bb0e7af9aea116b4a79c27ccc013';
export function careerActivationPlan({recordBytes,hosted,local,modules,schemaBytes,targetDB=mainDB}){
 assert.equal(targetDB,mainDB);assert.equal(hash(recordBytes),currentPin);const record=JSON.parse(recordBytes);
 assert.equal(hosted.hostedVerified,true);assert.equal(hosted.rollbackTransitionVerified,true);
 assert.equal(hosted.manifest.workerModuleSHA256,corrected);assert.equal(hosted.cleanup.workerRemoved,true);assert.equal(hosted.cleanup.databaseRemoved,true);
 assert.equal(hash(schemaBytes),'7e5eedf485863f6d3284786866b75df4ab873093474e966f7787e24428894d04');
 assert.deepEqual(Object.keys(modules).sort(),['career-api.mjs','protected-core.mjs']);
 assert.equal(hash(modules['protected-core.mjs']),corrected);
 assert.equal(hash(modules['career-api.mjs']),hosted.manifest.careerAPISHA256);
 assert.equal(hash(modules['career-api.mjs']),record.variants.candidate.modules['career-api.mjs'].sha256);
 for(const [path,spec]of Object.entries(hosted.manifest.assets))assert.equal(record.variants.candidate.overlays[path].sha256,spec.sha256);
 // Prove every embedded asset remains the accepted current 33-overlay set.
 const source=modules['protected-core.mjs'].toString(),marker='const b=Object.freeze(',begin=source.lastIndexOf(marker)+marker.length,end=source.indexOf(');\n const direct=',begin);
 assert.ok(begin>=marker.length&&end>begin);const packed=JSON.parse(source.slice(begin,end));assert.equal(Object.keys(packed).length,33);
 const overlays=Object.fromEntries(Object.entries(packed).map(([path,[type,base64]])=>{const b=gunzipSync(Buffer.from(base64,'base64'));return[path,{type,bytes:b.length,sha256:hash(b)}];}));
 assert.deepEqual(overlays,record.variants.candidate.overlays);
 assert.equal(local.exactModuleRehearsal.localVerified,true);
 assert.deepEqual(local.exactModuleRehearsal.exactModules.rollback,record.variants.rollback.modules);
 assert.ok(local.exactModuleRehearsal.checks.some(x=>x.includes('optional preference export')));
 const entry="export { default } from './protected-core.mjs';\n";
 return {kind:'held-career-main-activation-decision',deployableRelease:false,providerCalls:0,mainChangesExecuted:false,
  target:{worker:'physiosidekick-preview',accountId:'671951196d158c64338d275cbf853653',databaseName:'physiosidekick-preview-db',databaseId:mainDB},
  current:{candidate:'8e5e9152-beda-46c1-8514-1da1b4c9df39',rollback:'8a1c5c2e-549b-4434-9157-b684f9aaf0eb',manifestPin:currentPin,entryForcesSyncOff:true,flagsOnlyActivationPossible:false},
  proposedSchema:{table:'account_career_preferences',sha256:hash(schemaBytes),sql:schemaBytes.toString(),preflight:['Read sqlite_master, PRAGMA table_info and foreign_key_list for this exact table; stop on unexpected existing shape.','Confirm the existing accounts id key and enabled-account reader compatibility; do not export account identities.'],existingAccountUpdates:0,automaticPreferenceBackfill:false,automaticBrowserImport:false},
  proposedCandidate:{modules:{'index.mjs':{bytes:Buffer.byteLength(entry),sha256:hash(entry),source:entry},...Object.fromEntries(Object.entries(modules).map(([n,b])=>[n,{bytes:b.length,sha256:hash(b)}]))},bindingDelta:{CAREER_PREFERENCE_SYNC:{type:'plain_text',text:'true'}},existing15Bindings:'Strictly inherit without reading or replacing secrets.',otherOptionalFlags:'Unchanged/off',requiresNewVersion:true},
  assets:{backingManifestSHA256:record.manifestSHA256,backingPaths:64,overrides:33,allCurrentOverlayHashesEqualAcceptedPilot:true,newFrontendBytes:0,historicalEquivalenceClaimed:false},
  rollback:{reuseExistingVersion:'8a1c5c2e-549b-4434-9157-b684f9aaf0eb',exactModules:record.variants.rollback.modules,forcesSyncOffEvenWithTrueBinding:true,preserveSchemaAndRows:true,dropTable:false,databaseRestore:false,compatibilityEvidence:'Accepted exact-module local rehearsal preserved/exported existing advanced choice and cascaded member deletion; closed hosted pilot separately verified same-D1 preferences with flags-off corrected core.',evidenceLimit:'No new main database or hosted current-floor career-row exercise is claimed.'},
  releaseApproach:'Prepare and verify one new exact candidate from copied accepted corrected modules plus the small opt-in entry; retain the existing compatible floor rather than uploading it again. The inactive candidate may carry the explicit true flag; the serving forced-off release remains off until separately approved promotion.',
  accountControl:{initialChoice:'empty choice, revision zero without a stored row',choiceAllowlist:['','student','professional','advanced'],clearing:'new-revision empty tombstone',conflicts:'conditional write; explicit readback without write retry',accountIsolation:'server-authenticated account plus account/revision echo',exportAndDeletion:'existing account export reader and account foreign-key cascade',recordScope:'pathway and revision only; no workspace, role, entitlement or credentials'},
  consumption:{storage:'at most one small indexed preference row per participating account',writes:'one bounded conditional statement per explicit save/clear',backgroundPolling:false,paidInfrastructure:false,capacityGuaranteeClaimed:false},
  separateOwnerApprovals:['Exact additive schema on the named main D1 only.','Exact candidate preparation/staging with the explicit candidate-only career flag; reuse accepted pilot evidence, no repeat pilot.','Resulting exact-ID protected promotion and career activation with controlled fictional acceptance/cleanup.'],
  otherPreferencePilots:'Library/learning/bookmark/CPD preference implementations remain held behind their own flags/schema/hosted gates; no bundled activation.',
  acceptedArtifactsRebuilt:false,closedHostedPilotRepeated:false,additionalSpendGBP:0};
}
export async function prepareCareerActivationPlan(pilot,output){
 const read=p=>readFile(new URL('../'+p,import.meta.url));
 const result=careerActivationPlan({recordBytes:await read('release/nonanatomy-core-2026-12-11.json'),hosted:JSON.parse(await read('qa/evidence/career-sync-hosted-complete-2026-12-11.json')),local:JSON.parse(await read('qa/evidence/nonanatomy-core-local-2026-12-11.json')),schemaBytes:await read('db/career-preferences-pilot.sql'),modules:Object.fromEntries(await Promise.all(['protected-core.mjs','career-api.mjs'].map(async n=>[n,await readFile(join(pilot,'candidate',n))])))});
 await writeFile(output,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){assert.equal(process.argv.length,4);const p=await prepareCareerActivationPlan(resolve(process.argv[2]),resolve(process.argv[3]));console.log(JSON.stringify({kind:p.kind,deployableRelease:p.deployableRelease,providerCalls:p.providerCalls,mainChangesExecuted:p.mainChangesExecuted,rollbackReused:p.rollback.reuseExistingVersion,overlays:p.assets.overrides}));}
