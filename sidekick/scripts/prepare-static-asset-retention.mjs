// Offline plan builder. There is no account client, token input or deploy call.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {lstat,mkdir,readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const sha=b=>createHash('sha256').update(b).digest('hex');
const version=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const file=/^\/[A-Za-z\d._~@+-]+(?:\/[A-Za-z\d._~@+-]+)*$/;
const allowedConfig=new Set(['run_worker_first','html_handling','not_found_handling','base_path']);
export const disposablePrefix='physiosidekick-asset-retention-qa-';
export const incumbent='49165ebf-543b-4a10-be51-1a5bab44eb19';

export function staticRetentionMetadata({mainModule='index.js',configuration,bindings,annotation}){
 assert.match(mainModule,/^[a-zA-Z0-9_.-]+\.(?:js|mjs)$/);
 assert.equal(configuration.compatibility_date,'2026-11-30');
 assert.deepEqual(configuration.compatibility_flags,[]);
 // Do not silently default or discard any runtime setting. Placement is
 // supported by version multipart uploads; a new field requires review.
 assert.ok(Object.keys(configuration).every(k=>['compatibility_date','compatibility_flags','placement','assets'].includes(k)));
 assert.ok(Object.keys(configuration.assets).every(k=>allowedConfig.has(k)));
 assert.equal(configuration.assets.run_worker_first,true);
 assert.ok(Array.isArray(bindings)&&bindings.length&&bindings.some(x=>x.name==='ASSETS'&&x.type==='assets'));
 assert.equal(new Set(bindings.map(b=>b.name)).size,bindings.length);
 const pinned=bindings.map(({name,type})=>{
  assert.match(name,/^[A-Z_][A-Z0-9_]{0,80}$/);
  assert.ok(['assets','plain_text','json','d1','ratelimit','secret_text','secret_key','version_metadata'].includes(type));
  assert.ok(type!=='assets'||name==='ASSETS');
  return type==='assets'?{name,type}:{name,type:'inherit'};
 });
 assert.match(annotation,/^[\x20-\x7e]{1,90}$/);
 return {main_module:mainModule,keep_assets:true,
  compatibility_date:configuration.compatibility_date,compatibility_flags:configuration.compatibility_flags,
  ...(configuration.placement?{placement:configuration.placement}:{}),
  assets:{config:configuration.assets},bindings:pinned,annotations:{'workers/message':annotation}};
}

// For the legacy Version Upload API, strict binding inheritance uses the
// latest upload, NOT necessarily the active deployment. No named asset
// source is documented. Never prepare a main payload off an unproved latest.
export function assertMainRetentionSource({active,latest,evidence}) {
 assert.deepEqual(active,[{version_id:incumbent,percentage:100}]);
 assert.match(latest,version);
 assert.ok(evidence?.kind==='provider-verified-asset-set');
 assert.equal(evidence.incumbent,incumbent);
 assert.equal(evidence.latest,latest);
 assert.match(evidence.incumbentSet,/^[A-Za-z0-9_-]{16,128}$/);
 assert.equal(evidence.latestSet,evidence.incumbentSet);
 // This checks the shape of an offline input, not its authenticity. The
 // operator must verify it with Cloudflare before any proposed upload.
 return true;
}

export function createRetainedVersionForm(metadata,moduleBytes) {
 assert.equal(metadata.keep_assets,true);
 assert.ok(!Object.hasOwn(metadata.assets,'jwt'));
 assert.ok(Buffer.isBuffer(moduleBytes)&&moduleBytes.length>0&&moduleBytes.length<=8*1024*1024);
 const body=new FormData();
 body.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
 body.append(metadata.main_module,new Blob([moduleBytes],{type:'application/javascript+module'}),metadata.main_module);
 return body;
}

export async function fingerprintAssetTree(root) {
 const rows={};
 assert.ok((await lstat(root)).isDirectory(),'Use a directory, not a symlink.');
 async function walk(sub=''){
  for(const name of (await readdir(join(root,sub))).sort()){
   const rel=sub+'/'+name, disk=join(root,rel);
   assert.match(rel,file);
   assert.ok(!rel.split('/').some(x=>x==='.'||x==='..'));
   const stat=await lstat(disk);
   if(stat.isDirectory())await walk(rel);
   else{
    assert.ok(stat.isFile(),'Only ordinary files may be inventoried.');
    const bytes=await readFile(disk);
    assert.equal(bytes.length,stat.size);
    rows[rel]={sha256:sha(bytes),bytes:bytes.length};
   }
  }
 }
 await walk();
 return Object.fromEntries(Object.entries(rows).sort(([a],[b])=>a<b?-1:a>b?1:0));
}
export async function proveReconstructedTree(root,authoritative) {
 assert.ok(authoritative&&Object.keys(authoritative).length>0);
 assert.deepEqual(await fingerprintAssetTree(root),authoritative,
  'Missing, extra, or altered files compared with the independently verified incumbent inventory.');
}

// A and B deliberately differ at the same path and each owns a unique
// path. A successful response to one shared path cannot substitute for
// all expected presence, absence and fingerprint checks.
export function inferRetainedSet({A,B},observed) {
 for(const [s,expected,exclusive] of [['A',A,B],['B',B,A]]){
  const all=Object.keys(expected).every(p=>observed[p]?.status===200&&observed[p]?.sha256===expected[p].sha256);
  const absent=Object.keys(exclusive).filter(p=>!Object.hasOwn(expected,p)).every(p=>observed[p]?.status===404);
  if(all&&absent)return s;
 }
 throw Error('Neither complete fixture inventory matched.');
}

async function prepareFixture(dir){
 await mkdir(dir,{mode:0o700});
 const worker=disposablePrefix+randomBytes(6).toString('hex');
 const gate=randomBytes(32).toString('base64url');
 const source=label=>`export default {async fetch(req,env){
  const u=new URL(req.url);
  if(req.method!=='GET'||!/^[-_A-Za-z0-9]{43}$/.test(env.QA_GATE??'')||req.headers.get('authorization')!=='Bearer '+env.QA_GATE||
     !['/shared.txt','/a-only.txt','/b-only.txt','/marker','/version'].includes(u.pathname))
   return new Response(null,{status:404,headers:{'cache-control':'no-store'}});
  const r=u.pathname==='/version'?Response.json({id:env.QA_VERSION?.id??null,label:'${label}'}):
   u.pathname==='/marker'?new Response('${label}'):await env.ASSETS.fetch(req);
  const h=new Headers(r.headers);h.set('cache-control','private, no-store');h.set('x-robots-tag','noindex');
  return new Response(r.body,{status:r.status,headers:h});
 }};\n`;
 const put=(p,content)=>writeFile(join(dir,p),content,{flag:'wx',mode:0o600});
 for(const label of ['A','B','C'])await put(label+'.mjs',source(label));
 for(const label of ['A','B']){
  await mkdir(join(dir,label),{mode:0o700});
  await put(label+'/shared.txt','retention-shared-'+label+'\n');
  await put(label+'/'+label.toLowerCase()+'-only.txt','retention-only-'+label+'\n');
  await put(label+'.json',JSON.stringify({name:worker,main:'./'+label+'.mjs',workers_dev:false,preview_urls:false,
   compatibility_date:'2026-11-30',compatibility_flags:[],observability:{enabled:false},version_metadata:{binding:'QA_VERSION'},
   assets:{directory:'./'+label,binding:'ASSETS',run_worker_first:true}},null,2));
 }
 const configuration={compatibility_date:'2026-11-30',compatibility_flags:[],assets:{run_worker_first:true}};
 const metadata=staticRetentionMetadata({mainModule:'C.mjs',configuration,
  bindings:[{name:'ASSETS',type:'assets'},{name:'QA_GATE',type:'secret_text'},{name:'QA_VERSION',type:'version_metadata'}],annotation:'Disposable explicit asset-retention probe'});
 createRetainedVersionForm(metadata,Buffer.from(source('C')));
 await put('C-metadata.json',JSON.stringify(metadata,null,2));
 await put('secrets.json',JSON.stringify({QA_GATE:gate}));
 await put('plan.json',JSON.stringify({worker,routeInitiallyOff:true,mainWriteAllowed:false,trafficChangeAllowed:false,
  A:await fingerprintAssetTree(join(dir,'A')),B:await fingerprintAssetTree(join(dir,'B'))},null,2));
 console.log('OFFLINE FIXTURE PREPARED: two distinct asset sets and explicit version retention metadata. No remote operation.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 assert.equal(process.argv.length,4);assert.equal(process.argv[2],'--prepare-fictional');
 await prepareFixture(process.argv[3]);
}
