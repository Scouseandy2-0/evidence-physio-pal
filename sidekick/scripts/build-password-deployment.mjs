// Reproducible public-code transport artifacts: no deployment, account IDs,
// credentials or user records. Used by the authenticated dashboard editor.
import {build} from 'esbuild';
import {readFile,writeFile,copyFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {embeddedAssets} from './build-preview.mjs';
await mkdir('qa/deploy',{recursive:true});
await build({entryPoints:['qa/password-ticket-entry.js'],bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto'],minify:true,outfile:'qa/deploy/password-qa.mjs'});
await copyFile('dist-preview/server/index.js','qa/deploy/preview-candidate.mjs');
await build({stdin:{contents:`import preview from './preview/entry.js'; export default {fetch(request,env,ctx){const rollback=Object.create(env);Object.defineProperty(rollback,'ACCOUNT_PASSWORD_UPGRADE',{value:'false',enumerable:true});return preview.fetch(request,rollback,ctx);}}`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto'],define:{PHYSIOSIDEKICK_EMBEDDED_ASSETS:JSON.stringify(embeddedAssets)},outfile:'qa/deploy/preview-compatible-rollback.mjs'});
await build({stdin:{contents:`import preview from './preview/entry.js'; import {withSecurityHeaders} from './worker/security.js'; export default {fetch(request,env,ctx){const path=new URL(request.url).pathname;if(request.method==='POST'&&(path==='/api/account'||path.startsWith('/api/account/')||path.startsWith('/__preview/account/')))return withSecurityHeaders(Response.json({error:'Account sign-in and password changes are briefly paused for a storage upgrade. Existing saved work remains available.'},{status:503,headers:{'cache-control':'no-store, private','retry-after':'60','x-robots-tag':'noindex, nofollow'}}));return preview.fetch(request,env,ctx);}}`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto'],define:{PHYSIOSIDEKICK_EMBEDDED_ASSETS:JSON.stringify(embeddedAssets)},outfile:'qa/deploy/preview-maintenance.mjs'});
const artifacts=[];
for(const file of ['password-qa.mjs','preview-candidate.mjs','preview-compatible-rollback.mjs','preview-maintenance.mjs']){
 const bytes=await readFile('qa/deploy/'+file);if(gzipSync(bytes).length>=3*1024*1024)throw Error('Artifact exceeds conservative Worker size gate');
 artifacts.push({file,bytes:bytes.length,gzipBytes:gzipSync(bytes).length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
await writeFile('qa/deploy/manifest.json',JSON.stringify({scope:'Code-only deployment artifacts; no credentials/user data; candidate is not proof of deployment',artifacts,embeddedTextPaths:Object.keys(embeddedAssets),anatomyAssetsChanged:false,liveBillingEnabled:false},null,2)+'\n');
console.log(JSON.stringify(artifacts));
