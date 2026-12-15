// Offline only. Reuse the exact sealed security plane; replace only post-auth
// workspace/learning dispatches and the explicit browser overlay map.
import assert from 'node:assert/strict';import {readFile,writeFile,mkdir,cp,readdir,lstat} from 'node:fs/promises';import {resolve,join,extname} from 'node:path';import {pathToFileURL} from 'node:url';import {execFileSync} from 'node:child_process';import {gunzipSync,gzipSync} from 'node:zlib';import {gzipSync as stableGzip} from 'fflate';import {build} from 'esbuild';
import {verifyR6Package,r6Pin,sha} from './prepare-r6-hosted-fixture.mjs';import {premiumOverlayLocation} from './prepare-premium-refinement-release.mjs';import {providerAssetHash,verifyDependencies} from './prepare-integrated-feature-release.mjs';
const app=resolve(new URL('../',import.meta.url).pathname);
const rollbackPin='386c0f7e78601f8cec6fe35a1eefc4ff9c1090cc';
export const readinessAssets=['app.js','appraisal.js','content.js','harvard-ctr.js','learning-library.js','paper-details.js','research.js','styles.css','sync.js','teaching.js','workspace-capacity.js','workspace-data.js','references.js','study.js','index.html'];
const anchors=[['if(r.pathname==="/api/workspace")return __pskTypedLearningRollbackFloor20261206.workspace(t,e);','if(r.pathname==="/api/workspace")return __pskReadiness20261215.workspace(t,e);'],['if(r.pathname.startsWith("/api/learning/"))return iA(t,e);','if(r.pathname.startsWith("/api/learning/"))return __pskReadiness20261215.learning(t,e);']];
const entry=`import protectedApplication from './protected-core.mjs';
export default {fetch(request,env,ctx){
 const held=Object.create(env);
 for(const name of ['CAREER_PREFERENCE_SYNC','OPENALEX_PILOT','CROSSREF_DOI_STATUS','DOI_WORKSPACE','LIBRARY_PREFERENCE_SYNC','LEARNING_PREFERENCE_SYNC','PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY'])Object.defineProperty(held,name,{value:'false'});
 Object.defineProperty(held,'OPENALEX_REQUIRE_KEY',{value:'true'});
 return protectedApplication.fetch(request,held,ctx);
}};
`;
const sourceLabel=(full,candidate,rollback)=>{if(full.startsWith(candidate+'/'))return 'candidate/'+full.slice(candidate.length+1);if(full.startsWith(rollback+'/sidekick/'))return 'rollback/'+full.slice((rollback+'/sidekick/').length);const marker='/node_modules/',i=full.lastIndexOf(marker);assert.ok(i>=0,'Unexpected external build input: '+full);return 'dependencies/'+full.slice(i+marker.length);};
const sorted=object=>Object.fromEntries(Object.entries(object).sort(([a],[b])=>a<b?-1:a>b?1:0));
async function inventory(folder){const rows={};for(const n of (await readdir(folder)).sort()){assert.ok((await lstat(join(folder,n))).isFile(),'Unexpected asset entry');const b=await readFile(join(folder,n));rows['/'+n]={bytes:b.length,sha256:sha(b),providerHash:providerAssetHash(b,'/'+n)};}return rows;}
export async function prepareReadinessSuccessor(sealedArg,rollbackRootArg,outArg){
 assert.equal(process.version,'v24.24.0','Use the recorded local build runtime; no silent runtime substitution');
 const sealed=resolve(sealedArg),rollbackRoot=resolve(rollbackRootArg),out=resolve(outArg);
 assert.notEqual(out,sealed);assert.ok(!out.startsWith(sealed+'/'));
 const parent=await verifyR6Package(sealed);
 assert.equal(execFileSync('git',['rev-parse','HEAD'],{cwd:rollbackRoot,encoding:'utf8'}).trim(),rollbackPin);
 assert.equal(execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:rollbackRoot,encoding:'utf8'}).trim(),'','Rollback source must be clean');
 assert.equal(sha(await readFile(join(app,'package-lock.json'))),parent.lockfileSHA256);
 assert.equal(sha(await readFile(join(rollbackRoot,'sidekick/package-lock.json'))),parent.lockfileSHA256);
 const original=await readFile(join(sealed,'candidate/protected-core.mjs')),text=original.toString(),{start,end,packed}=premiumOverlayLocation(text);
 assert.equal(Object.keys(packed).length,41);
 for(const [from] of anchors)assert.equal(text.split(from).length,2,'Non-unique post-auth dispatch anchor');
 const addonPaths=new Set();
 await mkdir(out,{mode:0o700});await cp(join(sealed,'full-assets'),join(out,'full-assets'),{recursive:true,force:false,errorOnExist:true});
 const capacity=await readFile(join(app,'web/workspace-capacity.js'));assert.deepEqual(capacity,await readFile(join(rollbackRoot,'sidekick/web/workspace-capacity.js')),'Capacity ABI changed; review both versions');
 await writeFile(join(out,'full-assets/workspace-capacity.js'),capacity,{flag:'wx'});
 const backing=await inventory(join(out,'full-assets'));assert.equal(Object.keys(backing).length,69);for(const [path,spec]of Object.entries(parent.backing))assert.deepEqual(backing[path],spec,'Historical backing changed');
 const requestBody={manifest:sorted(Object.fromEntries(Object.entries(backing).map(([p,s])=>[p,{hash:s.providerHash,size:s.bytes}])))};
 const record={kind:'local-educational-readiness-successor',node:process.version,parentReleaseSHA256:r6Pin,rollbackSource:rollbackPin,source:execFileSync('git',['rev-parse','HEAD'],{cwd:app,encoding:'utf8'}).trim(),trackedSourceDirty:!!execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:app,encoding:'utf8'}).trim(),lockfileSHA256:parent.lockfileSHA256,backing,manifestSHA256:sha(JSON.stringify(requestBody)),variants:{},preservedSecurityPlane:{baseCoreSHA256:parent.variants.candidate.modules['protected-core.mjs'].sha256,reversiblePatch:true,unchangedAuthSessionsPasskeysOwnerRecovery:true,workspaceDispatchAfterSealedIdentityValidation:true},schemaChanges:false,old68BackingPreserved:true,optionalFeaturesForcedOff:true,privateCtrPublicActivation:false,anatomyChanged:false,localVerified:false,hostedVerified:false,nativeVerified:false,stagingAllowed:false,promotionAllowed:false,activationAuthorised:false,spendGBP:0};
 for(const role of ['candidate','rollback']){
  const sourceRoot=role==='candidate'?app:join(rollbackRoot,'sidekick');
  const renderer=await build({absWorkingDir:sourceRoot,entryPoints:['src/portfolio-exports.js'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof',metafile:true});
  const sourceFiles=new Map();const addInput=full=>sourceFiles.set(sourceLabel(full,app,rollbackRoot),full);for(const p of [...readinessAssets.map(p=>'web/'+p),...Object.keys(renderer.metafile.inputs)])addInput(resolve(sourceRoot,p));
  const assets={};for(const p of readinessAssets)assets['/'+p]=await readFile(join(sourceRoot,'web',p));assets['/portfolio-exports.js']=Buffer.from(renderer.outputFiles[0].contents);
  assert.ok(!assets['/index.html'].toString().includes('data-private-ctr-review="true"'));
  const bundle=await build({stdin:{contents:`export {workspaceAPI as workspace} from ${JSON.stringify(join(app,'worker/api.js'))};\nexport {learningLibraryAPI as learning} from ${JSON.stringify(join(sourceRoot,'worker/learning-library.js'))};`,resolveDir:app},absWorkingDir:app,bundle:true,write:false,format:'iife',globalName:'__pskReadiness20261215',platform:'browser',target:'es2022',minify:true,legalComments:'eof',metafile:true});
  for(const p of Object.keys(bundle.metafile.inputs)){if(p!=='<stdin>'){const full=resolve(app,p);assert.doesNotMatch(full,/\/(?:preview|accounts|passkeys|password-kdf|security)\//);assert.doesNotMatch(full,/\/(?:accounts|password-kdf|security|passkeys)\.js$/);addonPaths.add(sourceLabel(full,app,rollbackRoot));addInput(full);}}
  const next={...packed};for(const [path,bytes]of Object.entries(assets))next[path]=[path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript',Buffer.from(stableGzip(bytes,{level:9,mtime:0})).toString('base64')];
  const encoded=JSON.stringify(sorted(next));let patched=text.slice(0,start)+encoded+text.slice(end);for(const [from,to]of anchors)patched=patched.replace(from,to);
  let reversed=patched;for(const [from,to]of anchors)reversed=reversed.replace(to,from);assert.equal(reversed.slice(0,start)+text.slice(start,end)+reversed.slice(start+encoded.length),text,'Unexpected security-plane modification');
  const core=Buffer.from(patched+'\n;\n// local-readiness-post-auth-workspace-and-learning-20261215\n'+bundle.outputFiles[0].text);
  const modules={'index.mjs':Buffer.from(entry),'protected-core.mjs':core,'career-api.mjs':await readFile(join(sealed,'candidate/career-api.mjs'))};
  await mkdir(join(out,role));for(const [p,b]of Object.entries(modules))await writeFile(join(out,role,p),b,{flag:'wx'});
  const effective=join(out,role+'-assets');await cp(join(out,'full-assets'),effective,{recursive:true,force:false,errorOnExist:true});
  const overlays={};for(const [path,[type,encodedBytes]]of Object.entries(next)){const bytes=gunzipSync(Buffer.from(encodedBytes,'base64'));await writeFile(join(effective,path),bytes);overlays[path]={type,bytes:bytes.length,sha256:sha(bytes)};}
  const dependencies=await verifyDependencies(effective,{...requestBody.manifest,...overlays});assert.ok(dependencies.includes('workspace-capacity.js'));
  await build({entryPoints:[join(out,role,'index.mjs')],bundle:true,write:false,platform:'browser',format:'esm',target:'es2022',external:['node:crypto'],logLevel:'silent'});
  const compressedUpperBoundBytes=Object.values(modules).reduce((n,b)=>n+gzipSync(b).length,0);assert.ok(compressedUpperBoundBytes<3*1024*1024,'Internal compressed guard exceeded');
  record.variants[role]={mainModule:'index.mjs',source:role==='candidate'?record.source:rollbackPin,modules:Object.fromEntries(Object.entries(modules).map(([n,b])=>[n,{bytes:b.length,sha256:sha(b)}])),moduleSetSHA256:sha(JSON.stringify(Object.entries(modules).sort().map(([n,b])=>[n,sha(b),b.length]))),overlays,dependencies,compressedUpperBoundBytes,sourceSHA256:Object.fromEntries(await Promise.all([...sourceFiles].sort(([a],[b])=>a.localeCompare(b,'en')).map(async ([label,full])=>[label,sha(await readFile(full))])))};
 }
 assert.equal(record.variants.candidate.modules['index.mjs'].sha256,record.variants.rollback.modules['index.mjs'].sha256);
 record.postAuthAddonInputs=[...addonPaths].sort();await writeFile(join(out,'manifest-plan.json'),JSON.stringify({requestBody},null,2)+'\n',{flag:'wx'});await writeFile(join(out,'release.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'});return record;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){assert.equal(process.argv.length,5,'SEALED_R6 CLEAN_ROLLBACK_REPOSITORY NEW_OUTPUT');const r=await prepareReadinessSuccessor(...process.argv.slice(2));console.log(JSON.stringify({variants:Object.fromEntries(Object.entries(r.variants).map(([k,v])=>[k,{moduleSetSHA256:v.moduleSetSHA256,compressedUpperBoundBytes:v.compressedUpperBoundBytes}])),backing:Object.keys(r.backing).length,securityPlanePreserved:true,hosted:false}));}
