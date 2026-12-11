// Offline release preparation only. No provider access, schema apply or upload.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {build} from 'esbuild';
import {patchCareerPilot,sha,pilotSource} from './prepare-career-sync-hosted.mjs';
import {verifyIntegratedPackage} from './prepare-integrated-hosted-fixture.mjs';
import {verifyDependencies} from './prepare-integrated-feature-release.mjs';
const disabledEntry=`import protectedApplication from './protected-core.mjs';
export default {fetch(request,env,ctx){
 const flagsOff=Object.create(env);
 Object.defineProperty(flagsOff,'CAREER_PREFERENCE_SYNC',{value:'false'});
 return protectedApplication.fetch(request,flagsOff,ctx);
}};
`;
export async function prepareNonAnatomyCore(sealedArg,outArg){
 assert.equal(process.version,'v24.22.3');const sealed=resolve(sealedArg),out=resolve(outArg);
 const base=await verifyIntegratedPackage(sealed),original=await readFile(join(sealed,'candidate.mjs'),'utf8');
 const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 const pinned=file=>execFileSync('git',['show',pilotSource+':sidekick/'+file]);
 for(const file of ['web/app.js','web/career-pathways.js','worker/career-preferences.js'])assert.equal(sha(await readFile(file)),sha(pinned(file)),'Unreviewed feature change: '+file);
 const lockBytes=await readFile('package-lock.json'),lock=JSON.parse(lockBytes),originalLock=JSON.parse(pinned('package-lock.json'));
 const parser=lock.packages['node_modules/css-what'];
 assert.equal(parser.version,'8.1.0');assert.equal(parser.dev,true);
 assert.equal(parser.resolved,'https://registry.npmjs.org/css-what/-/css-what-8.1.0.tgz');
 assert.equal(parser.integrity,'sha512-P7VMq265N8+Qgb8o6dPpyGgq4oPa8kLaLKOadQva5Tk+JwPALXRh9TIqN3U4moxXJIUFrMFbgqg9D54FuWpGgQ==');
 delete lock.packages['node_modules/css-what'];delete originalLock.packages['node_modules/css-what'];
 assert.deepEqual(lock,originalLock,'Only the reviewed dev-only css-what security patch may change this lock');
 const changes=Object.fromEntries(await Promise.all(['app.js','career-pathways.js'].map(async f=>['/'+f,await readFile('web/'+f)])));
 const api=await build({entryPoints:['worker/career-preferences.js'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',legalComments:'eof'});
 await mkdir(out,{mode:0o700});await cp(join(sealed,'full-assets'),join(out,'full-assets'),{recursive:true,force:false,errorOnExist:true});
 const put=(file,value)=>writeFile(join(out,file),typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
 const record={kind:'protected-nonanatomy-core-release',source,featureSource:pilotSource,sealedBaseSHA256:base.candidateSHA256,
  manifestSHA256:base.manifestSHA256,lockfileSHA256:sha(lockBytes),sealedLockfileSHA256:base.lockfileSHA256,node:process.version,backing:base.backing,
  reviewedToolOnlyDependency:{name:'css-what',from:'8.0.0',to:'8.1.0',browserAndWorkerModulesUnchangedByPatch:true},
  variants:{},schemaApplied:false,schemaRequiredForFlagsOff:false,careerSyncForcedOff:true,billingForcedOffBySealedBase:true,
  rejectedRawAuthIncluded:false,compatibleFloorIncludesCareerExport:true,historicalEquivalenceProved:false,
  localVerified:false,hostedVerified:false,stagingAllowed:false,promotionAllowed:false,anatomyProcessing:false};
 const assetManifest=JSON.parse(await readFile(join(sealed,'manifest-plan.json')));await put('manifest-plan.json',assetManifest);
 for(const role of ['rollback','candidate']){
  await mkdir(join(out,role),{mode:0o700});
  const code=patchCareerPilot(original,role==='candidate'?changes:{});
  const modules={'index.mjs':Buffer.from(disabledEntry),'protected-core.mjs':Buffer.from(code),'career-api.mjs':Buffer.from(api.outputFiles[0].contents)};
  for(const [file,bytes]of Object.entries(modules))await put(role+'/'+file,bytes);
  // Prove the entire module dependency graph is self-contained; never fetch.
  await build({entryPoints:[join(out,role,'index.mjs')],bundle:true,write:false,platform:'browser',format:'esm',target:'es2022',external:['node:crypto'],logLevel:'silent'});
  const effective=join(out,role+'-assets');await cp(join(out,'full-assets'),effective,{recursive:true,force:false,errorOnExist:true});
  const marker='const b=Object.freeze(',start=code.lastIndexOf(marker)+marker.length,end=code.indexOf(');\n const direct=',start),overlay=JSON.parse(code.slice(start,end));
  assert.equal(Object.keys(overlay).length,33);const hashes={};
  for(const [path,[type,encoded]]of Object.entries(overlay)){
   const bytes=gunzipSync(Buffer.from(encoded,'base64'),{maxOutputLength:3*1024*1024});await writeFile(join(effective,path),bytes);hashes[path]={type,bytes:bytes.length,sha256:sha(bytes)};
  }
  const dependencies=await verifyDependencies(effective,assetManifest.requestBody.manifest);
  record.variants[role]={mainModule:'index.mjs',modules:Object.fromEntries(Object.entries(modules).map(([f,b])=>[f,{bytes:b.length,sha256:sha(b)}])),overlays:hashes,dependencies};
 }
 assert.notEqual(record.variants.candidate.modules['protected-core.mjs'].sha256,record.variants.rollback.modules['protected-core.mjs'].sha256);
 assert.equal(record.variants.candidate.modules['index.mjs'].sha256,record.variants.rollback.modules['index.mjs'].sha256);
 assert.equal(record.variants.candidate.modules['career-api.mjs'].sha256,record.variants.rollback.modules['career-api.mjs'].sha256);
 await put('release.json',record);return record;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 assert.equal(process.argv.length,4);const r=await prepareNonAnatomyCore(process.argv[2],process.argv[3]);
 console.log(JSON.stringify({kind:r.kind,source:r.source,candidateModules:r.variants.candidate.modules,rollbackModules:r.variants.rollback.modules,backingFiles:Object.keys(r.backing).length,overrides:33,careerSyncForcedOff:true,hostedVerified:false,stagingAllowed:false}));
}
