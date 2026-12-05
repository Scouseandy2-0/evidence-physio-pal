// Offline checks for the two actual builds, never the hosted Worker. Link
// references are resolved but external links and provider APIs are never read.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {parseHTML} from 'linkedom';

const origin='https://delivery-fixture.example.invalid';
const scope='local-paired-delivery-assets';
const disclosures=['/support.html','/privacy.html','/storage.html','/terms.html','/cancellation.html'];
const namedReleaseAssets=['/app.js','/sync.js','/help.js','/portfolio-exports.js'];
const mimes={html:'text/html',css:'text/css',js:'text/javascript',svg:'image/svg+xml',png:'image/png',
 webmanifest:'application/manifest+json',woff:'font/woff',woff2:'font/woff2'};
const bombLimit=8*1024*1024;
const pathPattern=/^\/(?:[a-z0-9][a-z0-9.\/-]{0,179})?$/i;
const validPath=path=>typeof path==='string'&&pathPattern.test(path)&&
 (path==='/'||!path.endsWith('/')&&!path.slice(1).split('/').some(x=>x===''||x==='.'||x==='..'));
const keyset=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const fail=(good,why,path='')=>{if(!good)throw new Error(why+(path?' '+path:''));};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const extension=path=>path.slice(path.lastIndexOf('.')+1);
const mimeFor=path=>path==='/'?mimes.html:path==='/favicon.ico'?mimes.svg:mimes[extension(path)];
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
function localLink(value,from){
 fail(typeof value==='string'&&value.length>0&&value.length<=1024,'INVALID_LOCAL_REFERENCE',from);
 let url;try{url=new URL(value,origin+from);}catch{throw Error('INVALID_LOCAL_REFERENCE '+from);}
 fail(url.origin===origin&&!url.username&&!url.password&&!url.search&&validPath(url.pathname),'UNEXPECTED_LOCAL_ASSET_URL',from);
 return url;
}
function assetPath(value,from){
 const url=localLink(value,from);
 fail(!url.hash&&!!mimeFor(url.pathname),'UNEXPECTED_LOCAL_ASSET_URL',from);
 return url.pathname;
}
async function limitedBytes(response,path){
 const body=response.body;
 if(!body)return Buffer.alloc(0);
 const reader=body.getReader(),parts=[];
 let total=0;
 try{
  for(;;){
   let chunk;try{chunk=await reader.read();}catch{throw Error('ASSET_READ_FAILED '+path);}
   if(chunk.done)break;
   total+=chunk.value.byteLength;
   fail(total<=bombLimit,'ASSET_RESPONSE_TOO_LARGE',path);
   parts.push(Buffer.from(chunk.value));
  }
  return Buffer.concat(parts,total);
 }finally{await reader.cancel().catch(()=>{});}
}
function pngMatches(bytes,width,height){
 return bytes.length>=33&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&
  bytes.readUInt32BE(8)===13&&bytes.subarray(12,16).toString()==='IHDR'&&
  bytes.readUInt32BE(16)===width&&bytes.readUInt32BE(20)===height;
}
function manifestIcons(body){
 let manifest;try{manifest=JSON.parse(decode(body));}catch{throw Error('INSTALL_MANIFEST_INVALID');}
 fail(manifest?.id==='/'&&manifest.scope==='/'&&manifest.start_url==='/#home'&&manifest.display==='standalone'&&
  manifest.name==='PhysioSidekick'&&manifest.short_name==='PhysioSidekick','INSTALL_MANIFEST_SCOPE_DRIFT');
 fail(Array.isArray(manifest.icons)&&manifest.icons.length===2,'INSTALL_ICON_SET_INVALID');
 const sizes=new Set();
 const icons=manifest.icons.map(icon=>{
  const size=icon?.sizes,match=typeof size==='string'?size.match(/^(192|512)x\1$/):null;
  fail(match&&icon.type===mimes.png&&icon.purpose==='any'&&!sizes.has(size),'INSTALL_ICON_SET_INVALID');
  sizes.add(size);
  return {path:assetPath(icon.src,'/manifest.webmanifest'),size:Number(match[1])};
 });
 fail(new Set(icons.map(icon=>icon.path)).size===icons.length,'INSTALL_ICON_SET_INVALID');
 return icons;
}
function htmlFor(bytes,path){
 const {document}=parseHTML(decode(bytes));
 fail(document.querySelector('title')&&document.querySelector('main'),'DOCUMENT_SHELL_INVALID',path);
 return document;
}
async function stylesInPackage(entryPoints,readAsset){
 const paths=new Set();
 await build({entryPoints,bundle:true,write:false,format:'esm',outdir:'unused-css-delivery-proof',
  logLevel:'silent',platform:'browser',plugins:[{name:'paired-static-css',setup(api){
   api.onResolve({filter:/.*/},args=>{
    const importer=args.importer||'/';
    if(args.kind==='url-token'&&/^data:image\/(?:svg\+xml|png|webp|gif)[;,]/i.test(args.path))
     return {path:args.path,external:true};
    const path=assetPath(args.path,importer);
    fail(args.kind==='url-token'?['png','svg','woff','woff2'].includes(extension(path)):extension(path)==='css',
      'UNSUPPORTED_STYLESHEET_DEPENDENCY',importer);
    return {path,namespace:'served-css'};
   });
   api.onLoad({filter:/.*/,namespace:'served-css'},async args=>{
    paths.add(args.path);
    return {contents:await readAsset(args.path),loader:extension(args.path)==='css'?'css':'file'};
   });
 }}]});
 return [...paths].sort();
}

export async function inspectDeliveryPackage(request){
 const seen=new Map();
 async function readAsset(path,{anonymous=false}={}){
  if(seen.has(path))return seen.get(path).body;
  const mime=mimeFor(path);
  fail(validPath(path)&&mime,'UNKNOWN_DELIVERY_ASSET_PATH');
  const response=await request(path,'GET',{anonymous});
  fail(response.status===200,'DELIVERY_ASSET_NOT_AVAILABLE',path);
  fail(response.headers.get('content-type')?.split(';',1)[0].toLowerCase()===mime,'DELIVERY_ASSET_MIME_DRIFT',path);
  fail(response.headers.get('x-content-type-options')==='nosniff','DELIVERY_ASSET_HEADER_DRIFT',path);
  fail(!response.headers.has('location')&&!response.headers.has('set-cookie'),'UNEXPECTED_DELIVERY_ASSET_SIDE_EFFECT',path);
  const body=await limitedBytes(response,path);
  fail(body.length>0,'DELIVERY_ASSET_EMPTY',path);
  const head=await request(path,'HEAD',{anonymous});
  fail(head.status===response.status&&head.headers.get('content-type')===response.headers.get('content-type')&&
   head.headers.get('cache-control')===response.headers.get('cache-control')&&
   head.headers.get('x-content-type-options')===response.headers.get('x-content-type-options')&&
   !head.headers.has('set-cookie')&&!head.headers.has('location')&&(await limitedBytes(head,path)).length===0,'DELIVERY_ASSET_HEAD_DRIFT',path);
  seen.set(path,{record:{path,mime,bytes:body.length,sha256:hash(body)},body});
  return body;
 }

 const shell=htmlFor(await readAsset('/'),'/');
 const oneLink=(selector,label)=>{
  const links=[...shell.querySelectorAll(selector)];
  fail(links.length===1,'INSTALL_SHELL_LINK_INVALID',label);
  return assetPath(links[0].getAttribute('href'),'/');
 };
 const manifest=oneLink('link[rel="manifest"][href]','manifest');
 fail(manifest==='/manifest.webmanifest','INSTALL_SHELL_LINK_INVALID','manifest');
 const touch=oneLink('link[rel="apple-touch-icon"][href]','touch icon');
 const favicon=oneLink('link[rel="icon"][href]','icon');
 for(const {path,size} of [...manifestIcons(await readAsset(manifest,{anonymous:true})),{path:touch,size:180}]){
  fail(pngMatches(await readAsset(path,{anonymous:true}),size,size),'INSTALL_ICON_DIMENSIONS_DRIFT',path);
 }
 const vector=await readAsset(favicon,{anonymous:true});
 fail(/<svg(?:\s|>)/i.test(decode(vector)),'INSTALL_VECTOR_ASSET_INVALID',favicon);
 for(const [alias,file] of [['/favicon.ico',favicon],['/apple-touch-icon.png',touch],['/apple-touch-icon-precomposed.png',touch]]){
  fail((await readAsset(alias,{anonymous:true})).equals(await readAsset(file,{anonymous:true})),
    'INSTALL_ICON_ALIAS_DRIFT',alias);
 }

 const pages=new Map([['/',shell]]);
 for(const path of disclosures) pages.set(path,htmlFor(await readAsset(path),path));
 for(const path of ['/support.html','/privacy.html','/terms.html'])
  fail([...shell.querySelectorAll('footer a[href]')].some(e=>e.getAttribute('href')===path),'MISSING_SHELL_SUPPORT_ROUTE',path);
 const css=new Set();
 for(const [page,dom] of pages){
  const styles=[...dom.querySelectorAll('link[rel="stylesheet"][href]')];
  fail(styles.length>0,'MISSING_DOCUMENT_STYLESHEET',page);
  for(const element of styles)css.add(assetPath(element.getAttribute('href'),page));
  for(const link of dom.querySelectorAll('a[href]')){
   const value=link.getAttribute('href');
   let url;try{url=new URL(value,origin+page);}catch{throw Error('INVALID_DOCUMENT_LINK '+page);}
   if(url.origin!==origin){
    fail(['https:','mailto:'].includes(url.protocol),'UNEXPECTED_DOCUMENT_LINK_PROTOCOL',page);
    continue; // never request the destination
   }
   const local=localLink(value,page);
   const target=pages.get(local.pathname);
   fail(!!target,'UNKNOWN_PACKAGED_DOCUMENT_LINK',page);
   if(local.hash&&!(local.pathname==='/'&&local.hash==='#home')){
    let fragment;try{fragment=decodeURIComponent(local.hash.slice(1));}catch{throw Error('INVALID_DOCUMENT_FRAGMENT '+page);}
    fail(fragment&&target.getElementById(fragment),'MISSING_PACKAGED_DOCUMENT_FRAGMENT',page);
   }
  }
 }
 const styles=await stylesInPackage([...css].sort(),readAsset);
 for(const path of namedReleaseAssets)await readAsset(path);
 return {assets:[...seen.values()].map(x=>x.record).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0),
   documents:[...pages.keys()],styles};
}

export function compareDeliveryReceipts(base,candidate,allowed){
 const validate=value=>{
  fail(keyset(value,['scope','schemaVersion','hosted','assets','documents','styles'])&&value.scope===scope&&value.schemaVersion===1&&
   value.hosted===false&&Array.isArray(value.assets)&&Array.isArray(value.documents)&&Array.isArray(value.styles),'INVALID_DELIVERY_RECEIPT');
  const paths=new Map();
  for(const row of value.assets){
   fail(keyset(row,['path','mime','bytes','sha256'])&&validPath(row.path)&&mimeFor(row.path)===row.mime&&
    Number.isSafeInteger(row.bytes)&&row.bytes>0&&row.bytes<=bombLimit&&typeof row.sha256==='string'&&
    /^[a-f0-9]{64}$/.test(row.sha256)&&!paths.has(row.path),'INVALID_DELIVERY_RECEIPT');
   paths.set(row.path,row);
  }
  fail(paths.size>0&&value.documents.every(x=>validPath(x)&&paths.has(x))&&value.styles.every(x=>validPath(x)&&paths.has(x)),
   'INVALID_DELIVERY_RECEIPT');
  return paths;
 };
 const from=validate(base),to=validate(candidate);
 fail(Array.isArray(allowed)&&allowed.length>0&&allowed.every(x=>validPath(x)&&from.has(x))&&new Set(allowed).size===allowed.length,
  'INVALID_ALLOWED_DELIVERY_DELTA');
 fail(from.size===to.size&&[...from.keys()].every(path=>to.has(path)),'DELIVERY_GRAPH_CHANGED');
 fail(JSON.stringify(base.documents)===JSON.stringify(candidate.documents)&&JSON.stringify(base.styles)===JSON.stringify(candidate.styles),
  'DELIVERY_GRAPH_CHANGED');
 const changed=[...from.keys()].filter(path=>['sha256','bytes','mime'].some(k=>from.get(path)[k]!==to.get(path)[k])).sort();
 fail(changed.length===allowed.length&&changed.every(path=>allowed.includes(path)),'UNEXPECTED_DELIVERY_ASSET_DELTA');
 return {scope:'local-paired-delivery-delta',changed,hosted:false,releaseApproved:false};
}
export async function verifyDeliveryPair({standard,preview}){
 const left=await inspectDeliveryPackage(standard),right=await inspectDeliveryPackage(preview);
 fail(left.assets.length===right.assets.length&&JSON.stringify(left.documents)===JSON.stringify(right.documents)&&
  JSON.stringify(left.styles)===JSON.stringify(right.styles),'PAIRED_DELIVERY_GRAPH_DRIFT');
 for(let i=0;i<left.assets.length;i++)
  fail(JSON.stringify(left.assets[i])===JSON.stringify(right.assets[i]),'PAIRED_DELIVERY_ASSET_DRIFT',left.assets[i].path);
 return {scope,schemaVersion:1,hosted:false,...left};
}

async function builtPair(){
 const {default:standard}=await import('../dist/server/index.js');
 const {default:preview}=await import('../dist-preview/server/index.js');
 const env={PREVIEW_PASSWORD:'fictional-delivery-gate-password',
  PREVIEW_SESSION_SECRET:'fictional-delivery-local-session-secret-for-tests',
  PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
  ASSETS:{async fetch(request){
   const path=new URL(request.url).pathname.replace(/^\/$/,'/index.html');
   fail(validPath(path)&&!!mimeFor(path),'INVALID_FIXTURE_ASSET_PATH');
   let bytes;try{bytes=await readFile(new URL('../web'+path,import.meta.url));}
   catch{ return new Response(null,{status:404}); }
   return new Response(request.method==='HEAD'?null:bytes,{headers:{'content-type':mimeFor(path)}});
  }}
 };
 const login=await preview.fetch(new Request(origin+'/__preview/login',{method:'POST',
  headers:{origin,'content-type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({password:env.PREVIEW_PASSWORD,next:'/'})}),env,{});
 const cookies=login.headers.getSetCookie();
 fail(login.status===303&&cookies.length===1,'FICTIONAL_PREVIEW_GATE_NOT_READY');
 const cookie=cookies[0].split(';',1)[0];
 return {standard:(path,method)=>standard.fetch(new Request(origin+path,{method}),{},{}),
  preview:(path,method,{anonymous=false}={})=>preview.fetch(new Request(origin+path,{method,headers:anonymous?{}:{cookie}}),env,{})};
}
async function main(args){
 const compare=args[0]==='--compare';
 fail(args.length===0||compare&&args.length>=4&&args.length%2===0,'USE_COMPARE_RECEIPT_AND_ALLOW_PATHS');
 const allowed=[];
 if(compare){
  fail(typeof args[1]==='string'&&args[1]&&!args[1].startsWith('--'),'PRESENT_LOCAL_RECEIPT_REQUIRED');
  for(let i=2;i<args.length;i+=2){
   fail(args[i]==='--allow'&&validPath(args[i+1]),'USE_COMPARE_RECEIPT_AND_ALLOW_PATHS');
   allowed.push(args[i+1]);
  }
 }
 const result=await verifyDeliveryPair(await builtPair());
 if(compare){
  const base=JSON.parse(await readFile(args[1],'utf8'));
  console.log(JSON.stringify(compareDeliveryReceipts(base,result,allowed),null,2));
 }else console.log(JSON.stringify(result,null,2));
}
function direct(){try{return !!process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url);}catch{return false;}}
if(direct())main(process.argv.slice(2)).catch(error=>{
 process.exitCode=1;
 const message=error.message??'';
 console.error('STOP: '+(/^[A-Z_]+(?: (?:\/[a-zA-Z0-9_.-]*)+)?$/.test(message)?message:'LOCAL_PAIRED_DELIVERY_CHECK_FAILED'));
});
