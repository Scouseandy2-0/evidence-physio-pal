// Parse the HTML and resolve imports from the actual response bodies in each
// built Worker. esbuild visits static and literal lazy module imports without
// executing UI code, contacting a service, or relying on hand-kept asset lists.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {parseHTML} from 'linkedom';

const origin = 'https://asset-fixture.example.invalid';
const files = new URL('../web/',import.meta.url);
const mime = new Map([['.html','text/html'],['.css','text/css'],['.js','text/javascript']]);
const extension = path => path.slice(path.lastIndexOf('.'));
const {default:standard} = await import('../dist/server/index.js');
const {default:preview} = await import('../dist-preview/server/index.js');
const publicEnv = {};
const previewEnv = {
 PREVIEW_PASSWORD:'fictional-gate-password-no-record',
 PREVIEW_SESSION_SECRET:'fictional-gate-secret-longer-than-32-characters',
 PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
 ASSETS:{
  async fetch(request) {
   const path = new URL(request.url).pathname.replace(/^\/$/,'/index.html');
   assert.match(path,/^\/[a-z0-9][a-z0-9.-]*\.(?:html|css|js)$/i,'unexpected asset fixture path');
   return new Response(await readFile(new URL(path.slice(1),files)),{headers:{'content-type':mime.get(extension(path))}});
  }
 }
};
const gate = await preview.fetch(new Request(origin+'/__preview/login',{
 method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},
 body:new URLSearchParams({password:previewEnv.PREVIEW_PASSWORD,next:'/'})
}),previewEnv,{});
assert.equal(gate.status,303);
const cookie = gate.headers.get('set-cookie').split(';')[0];

function assetPath(specifier, importer = '/') {
 assert.ok(specifier && (specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('/')),
  'browser asset reference must use a local path');
 const url = new URL(specifier,origin+importer);
 assert.equal(url.origin,origin,'browser asset reference must stay same-origin');
 assert.equal(url.search,'','unexpected cache key in asset path');
 assert.equal(url.hash,'');
 return url.pathname;
}

async function check(kind,worker,env,headers){
 // The paused paid anatomy viewer is a deliberate, separate entitlement and
 // not part of the free/onboarding app shell's deployable dependency graph.
 const excludedPaidViewer='/anatomy-viewer.js';
 const loaded = new Map();
 const fetchAsset = async (path, method='GET') => {
  const response = await worker.fetch(new Request(origin+path,{headers,method}),env,{});
  assert.equal(response.status,200,kind+' '+method+' '+path);
  assert.ok(response.headers.get('content-type')?.startsWith(mime.get(path==='/'?'.html':extension(path))),kind+' '+path+' MIME');
  assert.match(response.headers.get('cache-control')??'',/\bno-store\b/);
  assert.match(response.headers.get('vary')??'',/\bcookie\b/i);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  if (kind==='preview') assert.match(response.headers.get('x-robots-tag')??'',/\bnoindex\b/);
  const body=await response.text();
  if(method==='HEAD') assert.equal(body,'',kind+' '+path+' HEAD body');
  else {
   assert.ok(body.length>0,kind+' '+path+' empty response');
   loaded.set(path,createHash('sha256').update(body).digest('hex'));
  }
  return body;
 };
 const {document}=parseHTML(await fetchAsset('/'));
 const scripts=[...document.querySelectorAll('script[type="module"][src]')].map(el=>assetPath(el.getAttribute('src')));
 const styles=[...document.querySelectorAll('link[rel="stylesheet"][href]')].map(el=>assetPath(el.getAttribute('href')));
 assert.ok(scripts.length>0&&styles.length>0,'app shell must reference JS and CSS');
 for(const path of styles) await fetchAsset(path);
 await build({
  entryPoints:scripts,bundle:true,write:false,outdir:'unused-local-asset-verification',format:'esm',platform:'browser',logLevel:'silent',
  plugins:[{
   name:'packaged-worker-module-graph',
   setup(api){
    api.onResolve({filter:/.*/},args=>{
     const path=assetPath(args.path,args.importer||'/');
     if(path===excludedPaidViewer){
      assert.equal(args.kind,'dynamic-import','paid viewer must stay lazy and separate');
      return {path,external:true};
     }
     return {path,namespace:'worker-response'};
    });
    api.onLoad({filter:/.*/,namespace:'worker-response'},async args=>{
     assert.equal(extension(args.path),'.js','unexpected browser module extension');
     return {contents:await fetchAsset(args.path),loader:'js'};
    });
   }
  }]
 });
 // Validate headers-only semantics without extending the graph or making
 // any requests to external services.
 for(const path of ['/',...styles,...scripts]) await fetchAsset(path,'HEAD');
 for(const path of ['/help.js','/portfolio-exports.js','/workspace-data.js'])
  assert.ok(loaded.has(path),kind+' module graph should include '+path);
 return loaded;
}

const standardAssets=await check('standard',standard,publicEnv,{});
const previewAssets=await check('preview',preview,previewEnv,{cookie});
assert.deepEqual([...standardAssets.keys()].sort(),[...previewAssets.keys()].sort());
for(const [path,body] of standardAssets)
 assert.equal(previewAssets.get(path),body,'standard and preview build disagree on '+path);
console.log(JSON.stringify({scope:'both packaged Workers; served app shell and module graph only',assetsPerPackage:standardAssets.size,comparedBytes:true,local:true}));
