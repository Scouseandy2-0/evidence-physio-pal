// Offline only: preserve sealed authentication, rollback and all accepted artifacts.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir,cp,lstat,readdir} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {gzipSync as stableGzip} from 'fflate';
import {build} from 'esbuild';
import {digest,providerAssetHash,verifyDependencies} from './prepare-integrated-feature-release.mjs';

export const premiumPins=Object.freeze({
 careerManifest:'3a54fbf3d277638b262509fd2659645a263fd765686c6c7421ac3dedaf2fad9e',
 core:'9f8ec0fafe53a658053b786ff1aad4ebc816bb0e7af9aea116b4a79c27ccc013',
 api:'91c7d28c4e582ffd493bc244870aca07e3e0ec9f4e6f9d0725d6fda7d7c3c98a',
 lock:'fb782cbab2ad93baf0b77666e7efcf8ec96b8d5b5741ca21bea4aa229f56562f',
 liveVersion:'8e5e9152-beda-46c1-8514-1da1b4c9df39',rollbackVersion:'8a1c5c2e-549b-4434-9157-b684f9aaf0eb'
});
export const premiumAssets=['app.js','cancellation.html','help.js','index.html','information.css',
 'installation.html','internal-navigation.js','learning-documents.js','portfolio-exports.js',
 'privacy.html','references.js','research.js','storage.html','styles.css','support.html','terms.html'];
const addedAssets=['information.css','installation.html','internal-navigation.js','references.js'];
const researchInputs=['<stdin>','web/research.js','worker/crossref.js','worker/openalex.js',
 'worker/publication-access.js','worker/publication-budget.js','worker/provider-cooldown.js','worker/research.js'];
const oldDispatch='if(r.pathname==="/api/research")return __pskNonAnatomyPromotion20261206.research(t,e);';
const nextDispatch='if(r.pathname==="/api/research")return __pskPremiumResearch20261211.research(t,e);';
const separator='\n;\n// premium-research-only-20261211\n';
export const premiumEntry=`import protectedApplication from './protected-core.mjs';
export default {fetch(request,env,ctx){
 const flagsOff=Object.create(env);
 for(const name of ['CAREER_PREFERENCE_SYNC','OPENALEX_PILOT','CROSSREF_DOI_STATUS'])
  Object.defineProperty(flagsOff,name,{value:'false'});
 return protectedApplication.fetch(request,flagsOff,ctx);
}};
`;
export function premiumOverlayLocation(source){
 const marker='const b=Object.freeze(',at=source.lastIndexOf(marker);assert.ok(at>=0,'Embedded asset map missing');
 const start=at+marker.length,end=source.indexOf(');\n const direct=',start);assert.ok(end>start);
 return {start,end,packed:JSON.parse(source.slice(start,end))};
}
export function patchPremiumCore(original,assets,addon){
 assert.equal(digest(original),premiumPins.core,'Sealed core pin mismatch');
 const source=original.toString(),{start,end,packed}=premiumOverlayLocation(source);
 assert.equal(Object.keys(packed).length,33);assert.equal(source.split(oldDispatch).length,2);
 assert.ok(!source.includes('__pskPremiumResearch20261211'));
 assert.deepEqual(Object.keys(assets).sort(),premiumAssets.map(p=>'/'+p).sort());
 const next={...packed};
 for(const [path,bytes]of Object.entries(assets)){
  const ext=extname(path),type=ext==='.css'?'text/css':ext==='.html'?'text/html':'text/javascript';
  next[path]=[type,Buffer.from(stableGzip(bytes,{level:9,mtime:0})).toString('base64')];
 }
 const encoded=JSON.stringify(Object.fromEntries(Object.entries(next).sort(([a],[b])=>a<b?-1:a>b?1:0)));
 const withAssets=source.slice(0,start)+encoded+source.slice(end),patched=withAssets.replace(oldDispatch,nextDispatch);
 const reversed=patched.replace(nextDispatch,oldDispatch);
 assert.deepEqual(Buffer.from(reversed.slice(0,start)+source.slice(start,end)+reversed.slice(start+encoded.length)),original,
  'Unexpected non-asset/authentication modification');
 assert.doesNotMatch(addon,/scrypt-v1\$|password_iterations|PREVIEW_SESSION_SECRET|__Host-psk_/);
 assert.match(addon,/var __pskPremiumResearch20261211=/);
 const code=Buffer.from(patched+separator+addon);assert.ok(gzipSync(code).length<3*1024*1024,'Free-tier gzip limit');
 return {code,overlays:next,authenticationBytesPreserved:true};
}
async function inventory(root,expected){
 assert.deepEqual((await readdir(root)).sort(),Object.keys(expected).map(p=>p.slice(1)).sort());
 const result={};
 for(const path of Object.keys(expected).sort()){
  assert.ok((await lstat(join(root,path))).isFile(),'Unexpected asset type');
  const bytes=await readFile(join(root,path)),spec=expected[path];
  assert.equal(bytes.length,spec.bytes);assert.equal(digest(bytes),spec.sha256);
  const hash=providerAssetHash(bytes,path);assert.equal(hash,spec.providerHash);
  result[path]={bytes:bytes.length,sha256:digest(bytes),providerHash:hash};
 }
 return result;
}
export async function preparePremiumRelease(baseArg,rollbackArg,outArg){
 assert.equal(process.version,'v24.22.3');
 const base=resolve(baseArg),floor=resolve(rollbackArg),out=resolve(outArg);
 const baseBytes=await readFile(join(base,'release.json'));assert.equal(digest(baseBytes),premiumPins.careerManifest);
 const baseline=JSON.parse(baseBytes),lock=await readFile('package-lock.json');assert.equal(digest(lock),premiumPins.lock);
 const original=await readFile(join(base,'candidate/protected-core.mjs'));
 const api=await readFile(join(base,'candidate/career-api.mjs'));assert.equal(digest(api),premiumPins.api);
 const inherited=await inventory(join(base,'full-assets'),baseline.backing);
 const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 assert.equal(execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim(),'','Save source before pinning');
 const research=await build({stdin:{contents:"export {researchAPI as research} from './worker/research.js';",resolveDir:process.cwd()},
  bundle:true,write:false,format:'iife',globalName:'__pskPremiumResearch20261211',minify:true,target:'es2022',metafile:true,legalComments:'none'});
 assert.deepEqual(Object.keys(research.metafile.inputs).sort(),[...researchInputs].sort(),'Research dependency drift');
 const document=await build({entryPoints:['src/portfolio-exports.js'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof'});
 const assets=Object.fromEntries(await Promise.all(premiumAssets.map(async p=>['/'+p,
  p==='portfolio-exports.js'?Buffer.from(document.outputFiles[0].contents):await readFile('web/'+p)])));
 const {code,overlays}=patchPremiumCore(original,assets,research.outputFiles[0].text);
 await mkdir(out,{mode:0o700});
 const put=(p,data)=>writeFile(join(out,p),typeof data==='string'||Buffer.isBuffer(data)?data:JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});
 await cp(join(base,'full-assets'),join(out,'full-assets'),{recursive:true,force:false,errorOnExist:true});
 for(const name of addedAssets)await put('full-assets/'+name,assets['/'+name]);
 await cp(join(out,'full-assets'),join(out,'candidate-assets'),{recursive:true,force:false,errorOnExist:true});
 const hashes={};
 for(const [path,[type,encoded]]of Object.entries(overlays)){
  const bytes=gunzipSync(Buffer.from(encoded,'base64'),{maxOutputLength:3*1024*1024});
  await writeFile(join(out,'candidate-assets',path),bytes);hashes[path]={type,bytes:bytes.length,sha256:digest(bytes)};
 }
 const backing={...inherited};
 for(const name of addedAssets){const bytes=assets['/'+name];backing['/'+name]={bytes:bytes.length,sha256:digest(bytes),providerHash:providerAssetHash(bytes,'/'+name)};}
 const sortedBacking=Object.fromEntries(Object.entries(backing).sort(([a],[b])=>a<b?-1:a>b?1:0));
 assert.equal(Object.keys(backing).length,68);assert.equal(Object.keys(overlays).length,38);
 const requestBody={manifest:Object.fromEntries(Object.entries(sortedBacking).map(([p,s])=>[p,{hash:s.providerHash,size:s.bytes}]))};
 const effective=Object.fromEntries(await Promise.all(Object.keys(backing).sort().map(async p=>{
  const b=await readFile(join(out,'candidate-assets',p));return[p,{bytes:b.length,sha256:digest(b)}];
 })));
 const modules={'index.mjs':Buffer.from(premiumEntry),'protected-core.mjs':code,'career-api.mjs':api},variants={};
 for(const role of ['candidate','rollback']){
  await mkdir(join(out,role),{mode:0o700});const specs={};
  for(const file of Object.keys(modules)){
   const bytes=role==='candidate'?modules[file]:await readFile(join(floor,file));
   if(role==='rollback')assert.deepEqual({bytes:bytes.length,sha256:digest(bytes)},baseline.rollbackModules[file],'Rollback changed');
   await put(role+'/'+file,bytes);specs[file]={bytes:bytes.length,sha256:digest(bytes)};
  }
  await build({entryPoints:[join(out,role,'index.mjs')],bundle:true,write:false,platform:'browser',format:'esm',target:'es2022',external:['node:crypto'],logLevel:'silent'});
  variants[role]={mainModule:'index.mjs',modules:specs};
 }
 const dependencies=await verifyDependencies(join(out,'candidate-assets'),requestBody.manifest);
 const sourcePaths=[...new Set([...premiumAssets.filter(p=>p!=='portfolio-exports.js').map(p=>'web/'+p),
  ...researchInputs.filter(p=>p!=='<stdin>'),'src/portfolio-exports.js','scripts/prepare-premium-refinement-release.mjs','package-lock.json'])].sort();
 const sources=Object.fromEntries(await Promise.all(sourcePaths.map(async p=>[p,digest(await readFile(p))])));
 const record={kind:'premium-nonanatomy-flags-off-release',source,node:process.version,baseManifestSHA256:premiumPins.careerManifest,
  baseCoreSHA256:premiumPins.core,lockfileSHA256:digest(lock),toolingLockSHA256:digest(await readFile('qa/release-tools/package-lock.json')),
  baseVersion:premiumPins.liveVersion,rollbackVersion:premiumPins.rollbackVersion,variants,
  manifestSHA256:digest(JSON.stringify(requestBody)),backing:sortedBacking,effectiveCandidate:effective,overlays:hashes,
  sourceSHA256:sources,dependencies,researchInputs,authenticationBytesPreserved:true,old64BackingAssetsUnchanged:true,
  careerSyncForcedOff:true,openAlexForcedOff:true,crossrefForcedOff:true,billingUnchangedAndDisabled:true,schemaChanges:false,
  rollbackScope:'Existing typed workspace records; flags off; no new schema or provider activation.',
  historicalEquivalenceProved:false,localVerified:false,hostedVerified:false,stagingAllowed:false,promotionAllowed:false};
 await put('manifest-plan.json',{requestBody});await put('release.json',record);return record;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 assert.equal(process.argv.length,5,'BASE_CAREER_PACKAGE EXISTING_ROLLBACK_MODULE_FOLDER NEW_OUTPUT');
 const r=await preparePremiumRelease(...process.argv.slice(2));
 console.log(JSON.stringify({source:r.source,manifestSHA256:r.manifestSHA256,modules:r.variants.candidate.modules,backing:68,overlays:38,hostedVerified:false}));
}
