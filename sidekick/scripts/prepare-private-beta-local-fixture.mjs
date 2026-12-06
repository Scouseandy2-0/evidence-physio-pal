// Local artifact preparation only. No Wrangler file, deploy command, network
// call, provider credentials or seed for an existing account is produced.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {parseHTML} from 'linkedom';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {requiredAssets} from './check-private-beta-qa-receipt.mjs';
import {studentUnits,learningPacks} from '../web/learning-library.js';

const root=new URL('../',import.meta.url);
const fixtureOrigin='https://physiosidekick-fixture.example.invalid';
const pinned=JSON.parse(await readFile(new URL('release/private-beta-hosted-preflight-2026-12-06.json',root),'utf8'));
const fileName=/^[a-z0-9][a-z0-9.-]{0,79}\.(?:js|css|html|webmanifest|svg|png|txt)$/;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const assetURL=(name,from='/')=>{
 assert.ok(name.startsWith('/')||name.startsWith('./')||name.startsWith('../'),'Only local app module references are allowed.');
 const u=new URL(name,fixtureOrigin+from);
 assert.equal(u.origin,fixtureOrigin);
 assert.ok(!u.search&&!u.hash&&fileName.test(u.pathname.slice(1)));
 return u.pathname;
};
const readWeb=name=>readFile(new URL('web/'+name,root));
export async function assetSet(readAsset=readWeb,pins=pinned){
 const assets=new Map();
 const include=async path=>{
  const name=path.slice(1);
  assert.match(name,fileName);
  if(!assets.has(name)){
   const b=await readAsset(name);
   assert.ok(b.length>0&&b.length<=3*1024*1024,'Unexpected asset length.');
   assets.set(name,b);
  }
  return assets.get(name);
 };
 const {document}=parseHTML((await include('/index.html')).toString('utf8'));
 const scripts=[...document.querySelectorAll('script[type="module"][src]')].map(e=>assetURL(e.getAttribute('src')));
 assert.ok(scripts.length>0);
 for(const link of document.querySelectorAll('link[rel="stylesheet"][href]'))await include(assetURL(link.getAttribute('href')));
 await build({entryPoints:scripts,bundle:true,write:false,outdir:'unused-local-fixture',platform:'browser',format:'esm',logLevel:'silent',
  plugins:[{name:'local-fixture-assets',setup(api){
   api.onResolve({filter:/.*/},args=>{
    const path=assetURL(args.path,args.importer||'/');
    if(path==='/anatomy-viewer.js'){
     assert.equal(args.kind,'dynamic-import');
     return {path,external:true};
    }
    return{path,namespace:'fixture-app'};
   });
   api.onLoad({filter:/\.js$/,namespace:'fixture-app'},async args=>({contents:await include(args.path),loader:'js'}));
  }}]});
 for(const name of ['support.html','privacy.html','storage.html','cancellation.html','terms.html','manifest.webmanifest',
   'icon.svg','icon-180.png','icon-192.png','icon-512.png','export-third-party.txt'])await include('/'+name);
 for(const name of requiredAssets){
  const asset=assets.get(name);
  assert.ok(asset&&hash(asset)===pins.files['web/'+name]?.sha256,'Separate candidate asset did not match its pin.');
 }
 return assets;
}

function adapterSource(files){
 const learning=[
  ...studentUnits.filter(unit=>unit.id!=='anatomy-evidence').map(unit=>'/api/learning/unit/'+unit.id),
  ...learningPacks.map(pack=>'/api/learning/pack/'+pack.id)
 ];
 for(const path of learning)assert.match(path,/^\/api\/learning\/(?:unit|pack)\/[a-z0-9-]+$/);
 return `import candidate from './candidate.mjs';
const origin=${JSON.stringify(fixtureOrigin)};
const files=new Set(${JSON.stringify(files.map(name=>'/'+name))});
const alias=new Set(['/apple-touch-icon.png','/apple-touch-icon-precomposed.png','/favicon.ico']);
const units=new Set(${JSON.stringify(learning)});
const loginPages=new Set(['/__preview/login','/__preview/account/login']);
const methods={
 '/':['GET','HEAD'],
 '/__preview/login':['GET','POST'], '/__preview/logout':['POST'],
 '/__preview/account/login':['GET','POST'],
 '/api/account':['GET'], '/api/account/login':['POST'], '/api/account/logout':['POST'],
 '/api/account/export':['GET'], '/api/account/delete':['POST'],
 '/api/workspace':['GET','PUT'], '/api/membership':['GET']
};
const deny=()=>new Response(null,{status:404,headers:{'cache-control':'no-store, private','x-robots-tag':'noindex, nofollow'}});
export default {async fetch(request,env,ctx){
 const u=new URL(request.url);
 if(env?.LOCAL_FIXTURE_ONLY!=='true'||u.origin!==origin) return deny();
 const staticFile=files.has(u.pathname)||alias.has(u.pathname);
 if(u.search&&!(loginPages.has(u.pathname)&&request.method==='GET'&&
   [...u.searchParams.keys()].length===1&&u.searchParams.has('next')))return deny();
 if(!(staticFile?['GET','HEAD'].includes(request.method):
   units.has(u.pathname)?request.method==='GET':
   Object.hasOwn(methods,u.pathname)&&methods[u.pathname].includes(request.method)))return deny();
 const fixture={PREVIEW_PASSWORD:env.PREVIEW_PASSWORD,PREVIEW_SESSION_SECRET:env.PREVIEW_SESSION_SECRET,
  DB:env.DB,ASSETS:env.ASSETS,PREVIEW_LOGIN_LIMITER:env.PREVIEW_LOGIN_LIMITER,
  ACCOUNT_MODE:'multi',ACCOUNT_PASSWORD_UPGRADE:'false',PLUS_BILLING_ENABLED:'false',
  PLUS_MERCHANT_READY:'false',OPENALEX_PILOT:'false',DOI_WORKSPACE:'false',
  LEARNING_PREFERENCE_SYNC:'false',LIBRARY_PREFERENCE_SYNC:'false'};
 return candidate.fetch(request,fixture,ctx);
}};\n`;
}

export async function prepareLocalFixture(destination,{protectedHostedQA=false}={}){
 assert.equal(pinned.deploymentAllowed,false);
 assert.ok(typeof destination==='string'&&destination.length>0);
 const dir=resolve(destination);
 // Verify before creating the output directory. Never replace an existing bundle.
 execFileSync(process.execPath,[fileURLToPath(new URL('./verify-private-beta-candidate.mjs',import.meta.url)),protectedHostedQA?'--protected-hosted-qa':'--hosted-preflight'],{stdio:'pipe'});
 const candidate=await readFile(new URL('dist-preview/server/index.js',root));
 const assets=await assetSet();
 const adapter=adapterSource([...assets.keys()].sort());
 const manifest={kind:'private-beta-local-fixture',origin:fixtureOrigin,localOnly:true,deploymentAllowed:false,
  hostedVerified:false,candidateSHA:hash(candidate),adapterSHA:hash(adapter),
  assets:Object.fromEntries([...assets].sort(([a],[b])=>a.localeCompare(b)).map(([name,b])=>[name,{sha256:hash(b),bytes:b.length}]))};
 await mkdir(dir,{mode:0o700});await mkdir(join(dir,'assets'),{mode:0o700});
 const put=(path,bytes)=>writeFile(join(dir,path),bytes,{mode:0o600,flag:'wx'});
 await Promise.all([put('candidate.mjs',candidate),put('adapter.mjs',adapter),
  put('manifest.json',JSON.stringify(manifest,null,2)+'\n'),...[...assets].map(([name,bytes])=>put('assets/'+name,bytes))]);
 return manifest;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  assert.equal(process.argv.length,3);
  const manifest=await prepareLocalFixture(process.argv[2]);
  console.log(JSON.stringify({localOnly:true,deploymentAllowed:false,candidateSHA:manifest.candidateSHA,assetCount:Object.keys(manifest.assets).length}));
 }catch{
  console.error('STOP: Could not prepare the pinned local fixture. No deployment requested.');
  process.exitCode=1;
 }
}
