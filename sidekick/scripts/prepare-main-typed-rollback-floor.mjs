// Offline release candidate only: reproduce the archived main Worker,
// replacing one workspace dispatch below existing login guards. No other
// code, credentials, assets, DB binding, policy, or migration is replaced.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
import {sha256} from './protected-preview-release.mjs';
import {loadPinnedProtectedResearch} from './load-pinned-protected-research.mjs';

const version='49165ebf-543b-4a10-be51-1a5bab44eb19';
const incumbentSHA='e3a56aad4af6d90934ae96fee8ce05d248eca072c6a9a4d7dea105b96fdaaf42';
const label='__pskTypedLearningRollbackFloor20261206';
const old='if(r.pathname==="/api/workspace")return __pskResearchRelease20261205.workspace(t,e);';
const updated='if(r.pathname==="/api/workspace")return '+label+'.workspace(t,e);';

export async function buildMainTypedRollbackFloor({verifyPin=true}={}){
 const {code:incumbent}=await loadPinnedProtectedResearch();
 assert.equal(sha256(incumbent),incumbentSHA);
 const source=incumbent.toString('utf8');
 assert.equal(source.split(old).length,2);
 assert.ok(!source.includes(label));
 const patched=source.replace(old,updated);
 assert.deepEqual(Buffer.from(patched.replace(updated,old)),incumbent);
 const contents=`import {workspaceAPI} from './worker/api.js';
 const wrapped=env=>Object.create(env,{DOI_WORKSPACE:{value:'false'},LEARNING_PREFERENCE_SYNC:{value:'false'},
 LIBRARY_PREFERENCE_SYNC:{value:'false'},PLUS_BILLING_ENABLED:{value:'false'},PLUS_MERCHANT_READY:{value:'false'}});
 export const workspace=(request,env)=>workspaceAPI(request,wrapped(env));`;
 const result=await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,write:false,format:'iife',
  globalName:label,minify:true,target:'es2022',metafile:true,legalComments:'none'});
 const inputs=Object.keys(result.metafile.inputs).sort();
 const permitted=new Set(['<stdin>','web/plans.js','web/workspace-data.js','web/learning-library.js','web/research.js','web/teaching.js','worker/api.js','worker/membership.js',
  'worker/learning-preferences.js','worker/library-preferences.js']);
 assert.ok(inputs.includes('worker/api.js')&&inputs.every(x=>permitted.has(x)),'Unexpected dependency in rollback scope: '+inputs.join(','));
 const body=result.outputFiles[0].text;
 assert.doesNotMatch(body,/scrypt-v1\$|password_iterations|PREVIEW_SESSION_SECRET|__Host-psk_|fetch\(/);
 const code=Buffer.from(patched+'\n;\n'+body);
 assert.ok(gzipSync(code).length<3*1024*1024,'Free build size exceeded');
 const receipt={kind:'offline-protected-typed-workspace-rollback-floor',incumbentVersion:version,incumbentSHA,
  floorSHA:sha256(code),bytes:code.length,inputModules:inputs,changedRoute:'/api/workspace',
  existingAuthRetained:true,changesAssets:false,migrations:false,deploymentAllowed:false};
 if(verifyPin){
  const pin=JSON.parse(await readFile(new URL('../release/main-typed-rollback-floor-2026-12-06.json',import.meta.url),'utf8'));
  assert.deepEqual(receipt,pin);
 }
 return {code,receipt};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const out=process.argv[2];
 assert.ok(out&&process.argv.length===3);
 const {code,receipt}=await buildMainTypedRollbackFloor();
 await mkdir(out,{mode:0o700});
 await Promise.all([writeFile(join(out,'rollback-floor.mjs'),code,{flag:'wx',mode:0o600}),
  writeFile(join(out,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600})]);
 console.log('OFFLINE ROLLBACK FLOOR PREPARED. No deployment authorised.');
}
