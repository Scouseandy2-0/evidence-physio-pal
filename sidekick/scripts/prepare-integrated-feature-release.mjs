// Offline: one new static overlay set on the exact sealed, protected application.
// Never imports the branch's unaccepted authentication/KDF source or uploads anything.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdir,cp,lstat} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {gzipSync as stableGzip} from 'fflate';
import {blake3} from '../qa/release-tools/node_modules/@noble/hashes/esm/blake3.js';
import {build} from 'esbuild';
import {parseHTML} from 'linkedom';
import {createLocalFallbackManifest} from './check-historical-asset-provenance.mjs';
export const featureSource='060a7887a4a004d83c8f103c74056441be662433';
export const changedAssets=['app.js','career-pathways.js','paper-details.js','styles.css'];
export const digest=b=>createHash('sha256').update(b).digest('hex');
const readJSON=async url=>JSON.parse(await readFile(url,'utf8'));
const pin=await readJSON(new URL('../release/full-asset-baseline-v1.json',import.meta.url));
const historical=await readJSON(new URL('../release/historical-asset-reconstruction-2026-12-06.json',import.meta.url));
export function providerAssetHash(bytes,path){
 return Buffer.from(blake3(Buffer.from(bytes.toString('base64')+extname(path).slice(1)))).toString('hex').slice(0,32);
}
export function overlayLocation(code){
 const source=code.toString(),marker='const b=Object.freeze(',start=source.lastIndexOf(marker)+marker.length;
 assert.ok(start>=marker.length);
 const end=source.indexOf(');\n const direct=',start);assert.ok(end>start);
 const packed=JSON.parse(source.slice(start,end));assert.equal(Object.keys(packed).length,32);
 return {source,start,end,packed};
}
export async function verifyDependencies(root,manifest){
 for(const path of Object.keys(manifest).filter(p=>p.endsWith('.html'))){
  const {document}=parseHTML(await readFile(join(root,path),'utf8'));
  for(const n of document.querySelectorAll('script[src],link[href],img[src],source[src],a[download][href]')){
   const ref=n.getAttribute('src')??n.getAttribute('href'),u=new URL(ref,'https://release.invalid'+path);
   if(u.origin==='https://release.invalid'&&/\.[a-z0-9]+$/i.test(u.pathname))assert.ok(manifest[u.pathname],'Missing HTML dependency '+u.pathname);
  }
 }
 const webmanifest=JSON.parse(await readFile(join(root,'manifest.webmanifest')));
 for(const icon of webmanifest.icons)assert.ok(manifest[new URL(icon.src,'https://release.invalid').pathname]);
 const result=await build({absWorkingDir:root,entryPoints:['app.js','account.js'],outdir:'_unused-audit',write:false,bundle:true,
  platform:'browser',format:'esm',metafile:true,logLevel:'silent'});
 const modules=Object.keys(result.metafile.inputs).sort();
 for(const p of modules)assert.ok(manifest['/'+p],'Unsealed browser dependency '+p);
 return modules;
}
export async function prepareIntegratedRelease(sealedPackage,output){
 assert.equal(process.version,'v24.22.3');
 const base=resolve(sealedPackage),out=resolve(output);
 const candidate=await readFile(join(base,'candidate.mjs')),floor=await readFile(join(base,'rollback-floor.mjs'));
 assert.equal(digest(candidate),pin.candidateSHA256);assert.equal(digest(floor),pin.typedRollbackSHA256);
 await createLocalFallbackManifest(join(base,'full-assets')); // rejects extra/missing/changed files and symlinks
 const repo=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
 const fromSource=name=>execFileSync('git',['show',featureSource+':sidekick/'+name],{cwd:repo});
 const lockfileSHA256=digest(fromSource('package-lock.json'));
 assert.equal(lockfileSHA256,digest(execFileSync('git',['show','fcdb65b4c564193fb0fb05979e3da003bc0cca38:sidekick/package-lock.json'],{cwd:repo})),'Application dependency change since sealed code requires a separate review');
 const changes=execFileSync('git',['diff','--name-only','fcdb65b4c564193fb0fb05979e3da003bc0cca38',featureSource,'--','sidekick/web'],{cwd:repo,encoding:'utf8'}).trim().split('\n').map(p=>p.replace('sidekick/web/','')).sort();
 assert.deepEqual(changes,changedAssets);
 const {source,start,end,packed}=overlayLocation(candidate);
 const originalJSON=source.slice(start,end),next={...packed};
 for(const name of changedAssets){
  const bytes=fromSource('web/'+name);
  next['/'+name]=[name.endsWith('.css')?'text/css':'text/javascript',Buffer.from(stableGzip(bytes,{level:9,mtime:0})).toString('base64')];
 }
 const encoded=JSON.stringify(Object.fromEntries(Object.entries(next).sort(([a],[b])=>a<b?-1:a>b?1:0)));
 const code=Buffer.from(source.slice(0,start)+encoded+source.slice(end));
 assert.equal(code.toString().slice(0,start)+originalJSON+code.toString().slice(start+encoded.length),source,'Non-asset Worker bytes changed');
 assert.ok(gzipSync(code).length<3*1024*1024);
 await mkdir(out,{mode:0o700});
 await cp(join(base,'full-assets'),join(out,'full-assets'),{recursive:true,force:false,errorOnExist:true,verbatimSymlinks:true});
 await writeFile(join(out,'full-assets','career-pathways.js'),fromSource('web/career-pathways.js'),{flag:'wx',mode:0o600});
 await cp(join(out,'full-assets'),join(out,'effective-candidate'),{recursive:true,force:false,errorOnExist:true});
 const overlays={};
 for(const [path,[type,encodedBytes]]of Object.entries(next).sort()){
  const bytes=gunzipSync(Buffer.from(encodedBytes,'base64'),{maxOutputLength:3*1024*1024});
  overlays[path]={type,bytes:bytes.length,sha256:digest(bytes)};
  await writeFile(join(out,'effective-candidate',path),bytes);
 }
 const backing={},manifest={};
 for(const path of [...Object.keys(historical.fallback.assets),'/career-pathways.js'].sort()){
  assert.ok((await lstat(join(out,'full-assets',path))).isFile());
  const bytes=await readFile(join(out,'full-assets',path)),hash=providerAssetHash(bytes,path);
  if(historical.fallback.assets[path])assert.equal(hash,historical.fallback.assets[path].wranglerAssetHash);
  backing[path]={bytes:bytes.length,sha256:digest(bytes),providerHash:hash};manifest[path]={hash,size:bytes.length};
 }
 assert.equal(Object.keys(manifest).length,64);assert.equal(Object.keys(overlays).length,33);
 for(const path of Object.keys(overlays))assert.ok(backing[path]);
 const dependencies={candidate:await verifyDependencies(join(out,'effective-candidate'),manifest),rollback:await verifyDependencies(join(out,'full-assets'),manifest)};
 const requestBody={manifest};
 const record={kind:'integrated-protected-feature-release',featureSource,sealedSource:'fcdb65b4c564193fb0fb05979e3da003bc0cca38',
  sealedCandidateSHA256:pin.candidateSHA256,candidateSHA256:digest(code),rollbackSHA256:digest(floor),
  manifestSHA256:digest(JSON.stringify(requestBody)),lockfileSHA256,node:process.version,
  toolingLockSHA256:digest(await readFile(new URL('../qa/release-tools/package-lock.json',import.meta.url))),
  changedAssets,backing,overlays,dependencies,existing63BackingFilesUnchanged:true,
  onlyEmbeddedStaticMapChanged:true,authAndAPIsUnchanged:true,schemaChanges:false,optionalFlagsOff:true,
  compatibilityDate:'2026-11-30',workerFirstAssets:true,
  ownerScript:{sha256:digest(await readFile(new URL('../release/account-controls.js',import.meta.url))),embedded:true},
  priorCandidateInventoryEvidenceRetained:true,providerInventoryVerified:false,runtimeVerified:false,hostedVerified:false,deploymentAllowed:false};
 for(const [name,data]of [['candidate.mjs',code],['rollback-floor.mjs',floor],['manifest-plan.json',JSON.stringify({requestBody},null,2)+'\n'],['release.json',JSON.stringify(record,null,2)+'\n']])await writeFile(join(out,name),data,{flag:'wx',mode:0o600});
 return record;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 assert.equal(process.argv.length,4,'Use: prepare-integrated-feature-release.mjs SEALED_PACKAGE NEW_OUTPUT');
 const r=await prepareIntegratedRelease(process.argv[2],process.argv[3]);
 console.log(JSON.stringify({candidate:r.candidateSHA256,rollback:r.rollbackSHA256,backingFiles:64,overlays:33,hostedVerified:false,deploymentAllowed:false},null,2));
}
