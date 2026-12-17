import './export-notices.mjs';
import { build } from 'esbuild';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-pdf-security-renderer.mjs','--check'],{stdio:'inherit'});
import { readFileSync, mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
const activation=process.argv[2]==='--billing-activation-review'&&process.argv.length===3;
const reviewOnly=activation||(process.argv[2]==='--billing-off-review'&&process.argv.length===3);
if(process.argv.length>2&&!reviewOnly)throw Error('Unknown build mode');
if(!reviewOnly){
 await import('./build-learning-library.mjs');
 await import('./build-business-pages.mjs');
 await import('./fetch-anatomy-model.mjs');
}
if(!reviewOnly)await build({ entryPoints: ['src/anatomy-viewer.js'], bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, legalComments: 'eof', outfile: 'web/anatomy-viewer.js' });
await build({ entryPoints: ['src/portfolio-exports.js'], bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, legalComments: 'eof', outfile: 'web/portfolio-exports.js' });
const types = { 'references.js':'text/javascript', 'internal-navigation.js':'text/javascript', 'information.css':'text/css', 'installation.html':'text/html', 'index.html': 'text/html', 'styles.css': 'text/css', 'app.js': 'text/javascript', 'career-pathways.js': 'text/javascript', 'edit-drafts.js': 'text/javascript', 'support.html': 'text/html', 'privacy.html':'text/html', 'storage.html':'text/html', 'terms.html':'text/html', 'cancellation.html':'text/html', 'plans.js': 'text/javascript', 'learning-library.js': 'text/javascript', 'appraisal.js': 'text/javascript', 'teaching.js': 'text/javascript', 'study.js': 'text/javascript', 'portfolio.js': 'text/javascript', 'learning-documents.js': 'text/javascript', 'portfolio-exports.js': 'text/javascript', 'export-third-party.txt': 'text/plain', 'reading.js': 'text/javascript', 'help.js': 'text/javascript', 'navigation-diagnostics.js': 'text/javascript', 'tab-navigation.js': 'text/javascript', 'lifecycle-saves.js': 'text/javascript', 'backup.js': 'text/javascript', 'readiness.js': 'text/javascript', 'learning-packs.js': 'text/javascript', 'student-units.js': 'text/javascript', 'workspace-search.js': 'text/javascript', 'anatomy-practice.js': 'text/javascript', 'anatomy.js': 'text/javascript', 'regional-anatomy.js': 'text/javascript', 'anatomy-details.js': 'text/javascript', 'anatomy-inventory.js': 'text/javascript', 'muscles-catalog.js': 'text/javascript', 'muscles.glb': 'model/gltf-binary', 'muscles-manifest.json': 'application/json', 'anatomy-coverage.md': 'text/plain', 'muscles-upstream-attribution.md': 'text/plain', 'muscles-upstream-provenance.md': 'text/plain', 'muscles-source-license.txt': 'text/plain', 'muscles-upstream-code-license.txt': 'text/plain', 'anatomy-catalog.js': 'text/javascript', 'anatomy-viewer.js': 'text/javascript', 'skeleton.glb': 'model/gltf-binary', 'anatomy-upstream-attribution.md': 'text/plain', 'anatomy-upstream-provenance.md': 'text/plain', 'anatomy-source-license.txt': 'text/plain', 'anatomy-third-party.txt': 'text/plain', 'manifest.webmanifest': 'application/manifest+json', 'icon-180.png': 'image/png', 'icon-192.png': 'image/png', 'icon-512.png': 'image/png', 'paper-details.js': 'text/javascript', 'research.js': 'text/javascript', 'content.js': 'text/javascript', 'sync.js': 'text/javascript', 'trial.js': 'text/javascript', 'workspace-data.js': 'text/javascript', 'account.js': 'text/javascript', 'icon.svg': 'image/svg+xml' };
if(reviewOnly){
 for(const name of ['skeleton.glb','muscles.glb','anatomy-viewer.js','student-units.js','learning-packs.js'])delete types[name];
 // Include the signed-in UI's newer runtime modules while keeping draft content
 // source and unbundled passkey code out of public static resolution.
 for(const name of readdirSync('web')){
  if(/^[a-z0-9-]+\.js$/.test(name)&&!['anatomy-viewer.js','student-units.js','learning-packs.js','passkey-client.js'].includes(name))types[name]='text/javascript';
 }
}
const assets = Object.fromEntries(Object.entries(types).map(([path, type]) => [`/${path}`, { type, binary: /\.(png|glb)$/.test(path), body: readFileSync(`web/${path}`, /\.(png|glb)$/.test(path) ? 'base64' : 'utf8') }]));
// All assets are bundled into the Worker; no independent static hosting is needed.
const out=activation?'dist-billing-activation-review':reviewOnly?'dist-billing-off-review':'dist';
rmSync(out, { recursive: true, force: true }); mkdirSync(out+'/server', { recursive: true });
const entry = `import { withSecurityHeaders } from './worker/security.js';
import { recordServiceFailure } from './worker/operations.js';
import { workspaceAPI } from './worker/api.js';
import { privacyAPI } from './worker/privacy.js';
import { membershipAPI,anatomyAccess,protectedAnatomyAssets } from './worker/membership.js';
import { billingAPI,scheduledBillingOperations } from './worker/billing.js';
import { learningLibraryAPI } from './worker/learning-library.js';
import { researchAPI } from './worker/research.js';
import { paperAPI } from './worker/paper.js';
const assets = ${JSON.stringify(assets)};
async function handleRequest(request, env) {
  const url = new URL(request.url);
  if(['/api/privacy-requests','/api/privacy-admin'].includes(url.pathname))return privacyAPI(request,env);
  if(url.pathname.startsWith('/api/learning/'))return learningLibraryAPI(request,env);
  if(url.pathname.startsWith('/api/billing/'))return billingAPI(request,env);
  if(url.pathname.startsWith('/api/membership'))return membershipAPI(request,env);
  if(protectedAnatomyAssets.has(url.pathname)){const denied=await anatomyAccess(request,env);if(denied)return denied;}
  if (url.pathname === '/api/paper') return paperAPI(request, env);
  if (url.pathname === '/api/research') return researchAPI(request, env);
  if (url.pathname.startsWith('/api/')) return workspaceAPI(request,env);
  if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
  const assetPath=({'/':'/index.html','/apple-touch-icon.png':'/icon-180.png','/apple-touch-icon-precomposed.png':'/icon-180.png','/favicon.ico':'/icon.svg'})[url.pathname] || url.pathname;
  const asset=assets[assetPath];
  if(!asset)return new Response('Not found',{status:404});
  return new Response(request.method==='HEAD'?null:asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body,{headers:{'content-type':asset.type+(asset.binary?'':'; charset=utf-8'),'cache-control':'no-store, private','vary':'Cookie','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin'}});
}
export default { async fetch(request,env) { return withSecurityHeaders(recordServiceFailure(request,await handleRequest(request,env))); }, async scheduled(_controller,env){ await scheduledBillingOperations(env); } };`;
await build({ stdin: { contents: entry, resolveDir: process.cwd(), sourcefile: 'generated-worker.js' }, bundle: true, format: 'esm', platform: 'browser', target: 'es2022', define:{PHYSIOSIDEKICK_REVIEW_PURCHASES_OFF:reviewOnly&&!activation?'true':'false',PHYSIOSIDEKICK_ACTIVATION_CANDIDATE:activation?'true':'false'}, outfile: out+'/server/index.js' });
if(!reviewOnly){ mkdirSync(out+'/.openai',{recursive:true});writeFileSync(out+'/.openai/hosting.json',readFileSync('.openai/hosting.json')); }
console.log('Built Worker with account API and embedded app assets.');
