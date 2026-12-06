// Offline only. It cannot deploy and never reads a live asset inventory or
// secret. Retains exact archived auth, account, billing, and anatomy handling.
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {gzipSync as stableGzip} from 'fflate';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {assetSet} from './prepare-private-beta-local-fixture.mjs';
import {sha256} from './protected-preview-release.mjs';
import {buildMainTypedRollbackFloor} from './prepare-main-typed-rollback-floor.mjs';

const label='__pskNonAnatomyPromotion20261206';
const anchor='if(r.pathname==="/api/paper")return dA(t,e);if(r.pathname==="/api/research")return __pskResearchRelease20261205.search(t,e);';
const newRoutes='if(r.pathname==="/api/paper")return '+label+'.paper(t,e);if(r.pathname==="/api/research")return '+label+'.research(t,e);';
const assetAnchor='let o=new URL(t.url);o.pathname=KA[o.pathname]||o.pathname;let n=sm[o.pathname]';
const assetPatch='let o=new URL(t.url);o.pathname=KA[o.pathname]||o.pathname;const pinnedAsset='+label+'.asset(o.pathname,t.method);if(pinnedAsset)return pinnedAsset;let n=sm[o.pathname]';
const heldAssets=/^(?:anatomy(?:[-.]|$)|muscles(?:[-.]|$)|skeleton\b|regional-anatomy\b)/;
const publicBranding=/^(?:icon[-.]|manifest\.)/;
const footer=['support','privacy','storage','terms','cancellation'];
const type={js:'text/javascript',html:'text/html',css:'text/css',txt:'text/plain'};
// The normal notice generator scans all installed packages, including OS-specific
// optional/dev packages. The released export JS and lockfile have exact pins;
// serve the reviewed notice bytes paired with that release, not host-local text.
async function readScopedAsset(name){
 if(name!=='export-third-party.txt')return readFile('web/'+name);
 const archive=await readFile(new URL('../release/main-scoped-export-notices-2026-12-06.gz.b64',import.meta.url),'ascii');
 const raw=gunzipSync(Buffer.from(archive,'base64'),{maxOutputLength:128*1024});
 assert.equal(raw.length,103821,'Sealed export notice length changed');
 assert.equal(sha256(raw),'49b83ca6e55c328d05827f291ab16027a5237fa432165ca2cd830fd37afee446','Sealed export notice hash changed');
 return raw;
}

export async function buildMainScopedPromotion({verifyPin=true}={}){
 execFileSync(process.execPath,['scripts/verify-private-beta-candidate.mjs','--protected-hosted-qa'],{stdio:'pipe'});
 const {code:floor,receipt:f}=await buildMainTypedRollbackFloor();
 const source=floor.toString('utf8');
 assert.ok(!source.includes(label));
 assert.equal(source.split(anchor).length,2);
 assert.equal(source.split(assetAnchor).length,2);
 const patched=source.replace(anchor,newRoutes).replace(assetAnchor,assetPatch);
 assert.deepEqual(Buffer.from(patched.replace(newRoutes,anchor).replace(assetPatch,assetAnchor)),floor);
 const {outputFiles:[shared],metafile}=await build({stdin:{contents:`import {researchAPI} from './worker/research.js';
  import {paperAPI} from './worker/paper.js';
  const safe=env=>Object.create(env,{DOI_WORKSPACE:{value:'false'},OPENALEX_PILOT:{value:'false'},
    CROSSREF_DOI_STATUS:{value:'false'},LEARNING_PREFERENCE_SYNC:{value:'false'},LIBRARY_PREFERENCE_SYNC:{value:'false'},
    PLUS_BILLING_ENABLED:{value:'false'},PLUS_MERCHANT_READY:{value:'false'}});
  export const paper=(req,env)=>paperAPI(req,safe(env));
  export const research=(req,env)=>researchAPI(req,safe(env));`,resolveDir:process.cwd()},
  bundle:true,write:false,format:'iife',globalName:label+'API',minify:true,target:'es2022',metafile:true,legalComments:'none'});
 const inputModules=Object.keys(metafile.inputs).sort();
 assert.ok(inputModules.every(x=>x==='<stdin>'||/^worker\/(?:research|paper|crossref|openalex|publication-access|publication-budget)\.js$/.test(x)||x==='web/research.js'),
  'Scoped publication handler acquired a dependency outside the approved paths: '+inputModules.join(','));
 assert.doesNotMatch(shared.text,/scrypt-v1\$|password_iterations|PREVIEW_SESSION_SECRET|__Host-psk_|STRIPE_WEBHOOK_SECRET/);
 const files={},packed={};
 for(const [name,content] of [...await assetSet(readScopedAsset)].sort(([a],[b])=>a.localeCompare(b))){
  if(heldAssets.test(name)||publicBranding.test(name))continue;
  const mime=type[name.split('.').at(-1)];assert.ok(mime&&content.length<=3*1024*1024);
  files[name]={sha256:sha256(content),bytes:content.length};
  packed['/'+name]=[mime,Buffer.from(stableGzip(content,{level:9,mtime:0})).toString('base64')];
 }
 for(const slug of footer)assert.ok(packed['/'+slug+'.html'],'Missing help or policy document');
 // Deploy hashes pin uncompressed bytes rather than platform-dependent gzip
 // transfer representation. The exact sealed Worker hash is additionally
 // required by the receipt below; other builds fail closed.
 const suffix=`\nconst ${label}=(()=>{
 const b=Object.freeze(${JSON.stringify(packed)});
 const direct=Object.freeze(${JSON.stringify(Object.fromEntries(footer.map(x=>['/'+x,'/'+x+'.html'])))});
 const assets=(p,method)=>{
  const entry=b[Object.hasOwn(direct,p)?direct[p]:p];
  if(!Object.hasOwn(b,Object.hasOwn(direct,p)?direct[p]:p))return null;
  const headers={'content-type':entry[0]+'; charset=utf-8','cache-control':'no-store, private','vary':'Cookie','x-content-type-options':'nosniff'};
  if(method==='HEAD')return new Response(null,{headers});
  const compressed=Uint8Array.from(atob(entry[1]),c=>c.charCodeAt(0));
  return new Response(new Response(compressed).body.pipeThrough(new DecompressionStream('gzip')),{headers});
 };
 return {asset:assets,paper:${label}API.paper,research:${label}API.research};
})();\n`;
 const code=Buffer.from(patched+'\n;\n'+shared.text+suffix);
 assert.ok(gzipSync(code).length<3*1024*1024,'Free build size exceeded');
 const receipt={kind:'offline-main-scoped-non-anatomy-promotion',incumbent:f.incumbentVersion,rollbackSHA:f.floorSHA,
  workerSHA:sha256(code),bytes:code.length,changedRoutes:['/api/workspace','/api/research','/api/paper','signed-in selected static assets'],
  files,inputModules,authAndAccountRoutesRetained:true,anatomyAndUnlistedAssetsFallThrough:true,
  noSchemaChanges:true,optionalFlagsOff:true,deploymentAllowed:false};
 if(verifyPin){
  const pin=JSON.parse(await readFile(new URL('../release/main-scoped-promotion-2026-12-06.json',import.meta.url),'utf8'));
  assert.deepEqual(receipt,pin);
 }
 return {code,receipt};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 assert.equal(process.argv.length,3);const out=process.argv[2];
 const {code,receipt}=await buildMainScopedPromotion();
 const {code:rollback}=await buildMainTypedRollbackFloor();
 await mkdir(out,{mode:0o700});
 await Promise.all([writeFile(join(out,'candidate.mjs'),code,{flag:'wx',mode:0o600}),
  writeFile(join(out,'rollback-floor.mjs'),rollback,{flag:'wx',mode:0o600}),
  writeFile(join(out,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600})]);
 console.log('LOCAL SCOPED CANDIDATE AND ROLLBACK PREPARED. Nothing hosted or deployed.');
}
