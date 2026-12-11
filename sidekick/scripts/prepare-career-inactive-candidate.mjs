// Copy the accepted corrected modules. No compile, compression or cloud operation.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,cp,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {careerActivationPlan} from './prepare-career-main-activation-plan.mjs';
import {hash} from './career-main-schema-guard.mjs';
export const careerCandidatePin='3a54fbf3d277638b262509fd2659645a263fd765686c6c7421ac3dedaf2fad9e';
export async function verifyCareerCandidate(folder){
 const bytes=await readFile(join(folder,'release.json'));assert.equal(hash(bytes),careerCandidatePin);const record=JSON.parse(bytes);
 assert.deepEqual((await readdir(join(folder,'candidate'))).sort(),Object.keys(record.modules).sort());
 for(const [n,spec]of Object.entries(record.modules)){const b=await readFile(join(folder,'candidate',n));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);}
 const manifest=JSON.parse(await readFile(join(folder,'manifest-plan.json')));assert.equal(hash(JSON.stringify(manifest.requestBody)),record.manifestSHA256);
 assert.deepEqual((await readdir(join(folder,'full-assets'))).sort(),Object.keys(record.backing).map(p=>p.slice(1)).sort());
 for(const [p,spec]of Object.entries(record.backing)){const b=await readFile(join(folder,'full-assets',p));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);}
 assert.equal(hash(await readFile(join(folder,'schema.sql'))),record.schemaSHA256);return record;
}
export async function prepareCareerCandidate({pilot,sealed,output}){
 const read=p=>readFile(new URL('../'+p,import.meta.url));
 const planBytes=await read('release/career-main-activation-plan-2026-12-11.json');assert.equal(hash(planBytes),'67b5323ae3de30d714b46e9db1110733f4a2c90a42566d3edbcef2569f5cfef8');const plan=JSON.parse(planBytes);
 const recordBytes=await readFile(join(sealed,'release.json')),prior=JSON.parse(recordBytes),schema=await read('db/career-preferences-pilot.sql');
 const modules=Object.fromEntries(await Promise.all(['protected-core.mjs','career-api.mjs'].map(async n=>[n,await readFile(join(pilot,'candidate',n))])));
 assert.deepEqual(careerActivationPlan({recordBytes,hosted:JSON.parse(await read('qa/evidence/career-sync-hosted-complete-2026-12-11.json')),local:JSON.parse(await read('qa/evidence/nonanatomy-core-local-2026-12-11.json')),schemaBytes:schema,modules}),plan);
 modules['index.mjs']=Buffer.from(plan.proposedCandidate.modules['index.mjs'].source);
 const manifest=JSON.parse(await readFile(join(sealed,'manifest-plan.json')));assert.equal(hash(JSON.stringify(manifest.requestBody)),prior.manifestSHA256);
 assert.deepEqual((await readdir(join(sealed,'full-assets'))).sort(),Object.keys(prior.backing).map(p=>p.slice(1)).sort());
 for(const [path,spec]of Object.entries(prior.backing)){const b=await readFile(join(sealed,'full-assets',path));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);}
 const release={kind:'protected-career-sync-inactive-candidate',decisionPlanSHA256:hash(planBytes),acceptedCoreManifestPin:plan.current.manifestPin,target:plan.target,baseVersion:plan.current.candidate,rollbackVersion:plan.rollback.reuseExistingVersion,rollbackModules:plan.rollback.exactModules,
  mainModule:'index.mjs',modules:Object.fromEntries(Object.entries(modules).sort(([a],[b])=>a.localeCompare(b)).map(([n,b])=>[n,{bytes:b.length,sha256:hash(b)}])),manifestSHA256:prior.manifestSHA256,backing:prior.backing,overlays:prior.variants.candidate.overlays,
  schemaSHA256:plan.proposedSchema.sha256,candidateOnlyBinding:plan.proposedCandidate.bindingDelta,existingBindingsInherited:15,otherOptionalFeaturesActivated:false,authSource:'unchanged accepted sealed authentication in corrected hosted pilot core',applicationRebuilt:false,closedHostedPilotRepeated:false,dependencyLockSHA256:prior.lockfileSHA256,activationAuthorised:false};
 await mkdir(output,{mode:0o700});await mkdir(join(output,'candidate'),{mode:0o700});
 for(const [name,bytes]of Object.entries(modules))await writeFile(join(output,'candidate',name),bytes,{flag:'wx',mode:0o600});
 await cp(join(sealed,'full-assets'),join(output,'full-assets'),{recursive:true,errorOnExist:true,force:false});
 await writeFile(join(output,'manifest-plan.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
 await writeFile(join(output,'schema.sql'),schema,{flag:'wx',mode:0o600});
 const bytes=Buffer.from(JSON.stringify(release,null,2)+'\n');await writeFile(join(output,'release.json'),bytes,{flag:'wx',mode:0o600});return {release,pin:hash(bytes)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){assert.equal(process.argv.length,5);const result=await prepareCareerCandidate({pilot:resolve(process.argv[2]),sealed:resolve(process.argv[3]),output:resolve(process.argv[4])});console.log(JSON.stringify({pin:result.pin,modules:result.release.modules,assets:64,overlays:33,applicationRebuilt:false}));}
