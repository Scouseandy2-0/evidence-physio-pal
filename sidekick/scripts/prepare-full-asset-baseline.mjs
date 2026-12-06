// Reproduce the versioned backing inventory and check the exact overlay separately.
// Purely local: never deploys, calls a provider, reads credentials or changes anatomy.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,cp,lstat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {build} from 'esbuild';
import {parseHTML} from 'linkedom';
import {createLocalFallbackManifest} from './check-historical-asset-provenance.mjs';
import {buildMainScopedPromotion} from './prepare-main-scoped-promotion.mjs';
import {buildMainTypedRollbackFloor} from './prepare-main-typed-rollback-floor.mjs';

const [history,directory]=process.argv.slice(2).map(x=>resolve(x));
assert.equal(process.argv.length,4);
assert.equal(process.version,'v24.22.3');
const source='2d5a81a01efa0e7a1866a9ea1a2af284a698456b';
assert.equal(execFileSync('git',['rev-parse','HEAD'],{cwd:history,encoding:'utf8'}).trim(),source);
const model=JSON.parse(await readFile(new URL('../release/historical-asset-reconstruction-2026-12-06.json',import.meta.url)));
const hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(await readFile(join(history,'sidekick','package-lock.json'))),model.fallback.lockfileSHA256);
const web=join(history,'sidekick','web');
const canonicalNotice=gunzipSync(Buffer.from(await readFile(new URL('../release/full-baseline-export-notices-v1.gz.b64',import.meta.url),'ascii'),'base64'),{maxOutputLength:131072});
assert.equal(hash(canonicalNotice),model.fallback.assets['/export-third-party.txt'].sha256);
await mkdir(directory,{mode:0o700});
const assets=join(directory,'full-assets');
await cp(web,assets,{recursive:true,errorOnExist:true,force:false,verbatimSymlinks:true});
const noticePath=join(assets,'export-third-party.txt');
assert.ok((await lstat(noticePath)).isFile());
await writeFile(noticePath,canonicalNotice);
const plan=await createLocalFallbackManifest(assets);
const {code,receipt}=await buildMainScopedPromotion();
const pin=JSON.parse(await readFile(new URL('../release/full-asset-baseline-v1.json',import.meta.url)));
assert.equal(hash(JSON.stringify(plan.requestBody)),pin.assetManifestSha256);
assert.equal(hash(code),pin.candidateSHA256);
const {code:floor}=await buildMainTypedRollbackFloor();
assert.equal(hash(floor),pin.typedRollbackSHA256);
const effective=join(directory,'effective-candidate');
await cp(assets,effective,{recursive:true,errorOnExist:true,force:false,verbatimSymlinks:true});
const marker='const b=Object.freeze(';
const tail=code.toString().slice(code.toString().lastIndexOf(marker)+marker.length);
const overlay=JSON.parse(tail.slice(0,tail.indexOf(');\n const direct=')));
assert.equal(Object.keys(overlay).length,32);
for(const [path,[,encoded]] of Object.entries(overlay)){
 const bytes=gunzipSync(Buffer.from(encoded,'base64'),{maxOutputLength:3*1024*1024});
 assert.equal(hash(bytes),receipt.files[path.slice(1)]?.sha256);
 assert.ok(plan.requestBody.manifest[path],'Unknown overlay path '+path);
 await writeFile(join(effective,path.slice(1)),bytes);
}
for(const root of [assets,effective]){
 const pagePaths=Object.keys(plan.requestBody.manifest).filter(p=>p.endsWith('.html'));
 const sameOrigin=(ref,base='/')=>{
  const target=new URL(ref,'https://asset-baseline.invalid'+base);
  if(target.origin!=='https://asset-baseline.invalid')return;
  if(!target.pathname.match(/\.[a-z0-9]+$/i))return;
  assert.ok(plan.requestBody.manifest[target.pathname], 'Missing local dependency '+target.pathname);
 };
 for(const path of pagePaths){
  const {document}=parseHTML(await readFile(join(root,path),'utf8'));
  for(const n of document.querySelectorAll('script[src],link[href],img[src],source[src],a[download][href]')){
   sameOrigin(n.getAttribute('src')??n.getAttribute('href'),path);
  }
 }
 const appManifest=JSON.parse(await readFile(join(root,'manifest.webmanifest')));
 for(const icon of appManifest.icons)sameOrigin(icon.src);
 const js=await build({absWorkingDir:root,entryPoints:['app.js','account.js'],outdir:'_audit',
  write:false,bundle:true,platform:'browser',format:'esm',logLevel:'silent',metafile:true});
 for(const input of Object.keys(js.metafile.inputs)){
  assert.ok(plan.requestBody.manifest['/'+input],'Unsealed browser module '+input);
 }
 console.log('LOCAL DEPENDENCIES CHECKED: '+Object.keys(js.metafile.inputs).length+' browser modules; HTML asset references and manifest icons.');
}
await writeFile(join(directory,'manifest-plan.json'),JSON.stringify(plan,null,2)+'\n',{flag:'wx',mode:0o600});
await writeFile(join(directory,'candidate.mjs'),code,{flag:'wx',mode:0o600});
await writeFile(join(directory,'rollback-floor.mjs'),floor,{flag:'wx',mode:0o600});
console.log('FULL BASELINE PREPARED: 63 backing files, 32 overlays, exact typed rollback. No hosted operation.');
