// Local artifact preparation. Never deploys, reads credentials or changes config.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {build} from 'esbuild';
import {reconstructProtectedHistory} from './verify-protected-history.mjs';
import {sha256} from './protected-preview-release.mjs';

const expectedIncumbent='1e97cdfa820550b17d21ede93f2c61fed6b58715936a5845ed0b9e57c579d1e7';
const bundleName='__pskResearchRelease20261205';
const sourceFiles=['<stdin>','web/plans.js','web/research.js','web/workspace-data.js','worker/api.js',
 'worker/membership.js','worker/openalex.js','worker/publication-access.js','worker/publication-budget.js','worker/research.js'];
// These exact expressions are inside the existing gated app dispatcher.
// No path is intercepted before account/preview guards or identity injection.
const oldDispatch='if(r.pathname==="/api/research")return lA(t,e);if(r.pathname.startsWith("/api/"))return Zb(t,e);';
const newDispatch='if(r.pathname==="/api/research")return '+bundleName+'.search(t,e);'+
 'if(r.pathname==="/api/workspace")return '+bundleName+'.workspace(t,e);'+
 'if(r.pathname.startsWith("/api/"))return Zb(t,e);';

export function applyScopedResearchDispatch(incumbent){
 assert.equal(sha256(incumbent),expectedIncumbent);
 const text=incumbent.toString('utf8');
 assert.equal(text.split(oldDispatch).length,2,'Protected dispatch anchor changed');
 assert.ok(!text.includes(bundleName),'Conflicting binding');
 const patched=text.replace(oldDispatch,newDispatch);
 assert.deepEqual(Buffer.from(patched.replace(newDispatch,oldDispatch)),incumbent,'Unexpected incumbent modification');
 return patched;
}

export async function prepareProtectedResearchBackend(folder){
 const {source:incumbent,receipt:base}=reconstructProtectedHistory();
 assert.equal(base.lastVerifiedVersion,'c70efc94');
 const patched=applyScopedResearchDispatch(incumbent);
 async function packageMode(active){
  const contents=`import {workspaceAPI} from './worker/api.js';
import {researchAPI} from './worker/research.js';
const active=${active};
const allowed=env=>!active||env.PSK_RESEARCH_LOCAL_FIXTURE==='fictional-local-only';
const envFor=env=>Object.create(env,{
 DOI_WORKSPACE:{value:${JSON.stringify(active?'true':'false')}},
 OPENALEX_PILOT:{value:${JSON.stringify(active?'true':'false')}},
 OPENALEX_REQUIRE_KEY:{value:'true'},
 PLUS_BILLING_ENABLED:{value:'false'},
 PLUS_MERCHANT_READY:{value:'false'}
});
export const search=(request,env)=>allowed(env)?researchAPI(request,envFor(env)):new Response(null,{status:503});
export const workspace=(request,env)=>allowed(env)?workspaceAPI(request,envFor(env)):new Response(null,{status:503});
`;
  const buildResult=await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,write:false,format:'iife',
    globalName:bundleName,minify:true,target:'es2022',metafile:true,legalComments:'none'});
  assert.deepEqual(Object.keys(buildResult.metafile.inputs).sort(),[...sourceFiles].sort(),'Unexpected source dependency');
  const addon=buildResult.outputFiles[0].text;
  assert.doesNotMatch(addon,/scrypt-v1\$|password_iterations|PREVIEW_SESSION_SECRET|__Host-psk_/,'Authentication source entered overlay');
  const out=Buffer.from(patched+'\n;\n'+addon);
  assert.deepEqual(Buffer.from(out.toString().slice(0,patched.length).replace(newDispatch,oldDispatch)),incumbent);
  assert.ok(gzipSync(out).length<3*1024*1024);
  return out;
 }
 const flagsOff=await packageMode(false), rehearsalOnly=await packageMode(true);
 await mkdir(folder,{mode:0o700});
 for(const [file,bytes] of [['incumbent.mjs',incumbent],['backend-flags-off.mjs',flagsOff],
    ['DO-NOT-DEPLOY-active-local-fixture.mjs',rehearsalOnly]]){
   const path=join(folder,file);
   await writeFile(path,bytes,{mode:0o600,flag:'wx'});
   assert.deepEqual(await readFile(path),bytes);
 }
 const receipt={kind:'research-backend-only-local-hold',incumbentVersion:base.lastVerifiedVersion,incumbentSha256:expectedIncumbent,
   flagsOffSha256:sha256(flagsOff),activeLocalOnlySha256:sha256(rehearsalOnly),flagsOffGzipBytes:gzipSync(flagsOff).length,
   changedRoutes:['/api/research','/api/workspace'],existingAuthenticationBytesPreserved:true,sourceFiles,
   browserAssetsChanged:false,databaseMigrations:false,deploymentAllowed:false};
 await writeFile(join(folder,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{mode:0o600,flag:'wx'});
 return receipt;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 assert.equal(process.argv.length,3,'Specify a new private artifact directory');
 console.log(JSON.stringify(await prepareProtectedResearchBackend(process.argv[2])));
}
