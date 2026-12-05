// Local reconstruct/rehearse only: this script has no provider client, secret
// reads or network/deploy operations. The last hosted receipt is evidence from
// the prior deployment, not a new check of what is serving right now.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync,gunzipSync} from 'node:zlib';
import {loadRehearsal,rehearseTransitions,sha256} from './protected-preview-release.mjs';

const prefix='release/appjs/2026-12-05-next-ten';
const asset='/app.js';
const candidateVersion='e8645bc5';
const rollbackVersion='8ea98d07';
const hex256=/^[a-f0-9]{64}$/;
const guard=(ok,code)=>{if(!ok)throw Error(code);};
const keys=(obj,fields)=>!!obj&&typeof obj==='object'&&!Array.isArray(obj)&&
 Object.keys(obj).sort().join(',')===[...fields].sort().join(',');
const assetPairs=value=>Array.isArray(value)&&value.every(pair=>Array.isArray(pair)&&pair.length===2&&
 pair.every(x=>typeof x==='string'&&x.length>0)&&pair[0]!==pair[1]);

export async function reconstructAppJsRehearsal(read=readFile) {
 const prior=await loadRehearsal(read);
 const receipt=JSON.parse(await read(prefix+'.receipt.json','utf8'));
 guard(keys(receipt,['schemaVersion','scope','target','origin','asset','patchSha256','transferSha256','addedAnchors','accepted','rollback'])&&
  receipt.schemaVersion===1&&receipt.scope==='protected-preview-appjs-only'&&
  receipt.origin===prior.manifest.origin&&receipt.target===prior.manifest.target&&receipt.asset===asset&&
  Number.isInteger(receipt.addedAnchors)&&receipt.addedAnchors>=1&&receipt.addedAnchors<=45,'APPJS_RECEIPT_SCOPE_DRIFT');
 guard(keys(receipt.accepted,['version','appendixSha256','sourceSha256'])&&
  receipt.accepted.version===candidateVersion&&hex256.test(receipt.accepted.appendixSha256)&&hex256.test(receipt.accepted.sourceSha256),
  'APPJS_ACCEPTED_RECEIPT_DRIFT');
 guard(keys(receipt.rollback,['version','sourceSha256'])&&receipt.rollback.version===rollbackVersion&&
  prior.manifest.accepted.version===rollbackVersion&&sha256(prior.code)===receipt.rollback.sourceSha256&&
  prior.manifest.accepted.sourceSha256===receipt.rollback.sourceSha256,'APPJS_ROLLBACK_RECEIPT_DRIFT');

 const patch=await read(prefix+'.patch.json');
 const transport=await read(prefix+'.patch-base64.txt','utf8');
 guard(hex256.test(receipt.patchSha256)&&sha256(patch)===receipt.patchSha256,'APPJS_PATCH_HASH_DRIFT');
 guard(hex256.test(receipt.transferSha256)&&sha256(transport)===receipt.transferSha256,'APPJS_TRANSFER_HASH_DRIFT');
 const anchors=JSON.parse(patch);
 guard(assetPairs(anchors)&&anchors.length===receipt.addedAnchors,'APPJS_ANCHOR_SHAPE_DRIFT');
 const encoded=transport.trim();
 guard(encoded.length>0&&encoded.length<=64*1024&&encoded.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(encoded),'APPJS_TRANSFER_ENCODING_DRIFT');
 const decoded=gunzipSync(Buffer.from(encoded,'base64'),{maxOutputLength:128*1024});
 guard(JSON.stringify(JSON.parse(decoded))===JSON.stringify(anchors),'APPJS_TRANSFER_PATCH_MISMATCH');

 // loadRehearsal has verified the baseline appendix, wrapper and backend.
 // Copy that asset transform and append only the pinned /app.js anchors.
 const original=JSON.parse(await read('release/usability/patch-input.json','utf8'));
 guard(keys(original.changes,['/app.js','/portfolio-exports.js'])&&assetPairs(original.changes[asset]),'APPJS_BASE_ASSET_ALLOWLIST_DRIFT');
 const input={...original,changes:{...original.changes,[asset]:[...original.changes[asset],...anchors]}};
 const wrapper=(await read('release/usability/overlay.mjs','utf8')).replace('export function usabilityAssets','function usabilityAssets');
 const appendix='\n;{\n'+wrapper+'\nCq.fetch=usabilityAssets(Cq.fetch.bind(Cq),'+JSON.stringify(input)+');\n}\n';
 guard(sha256(appendix)===receipt.accepted.appendixSha256,'APPJS_APPENDIX_HASH_DRIFT');
 const backend=await read('qa/deploy/owner-transition-main.mjs');
 guard(sha256(backend)===prior.manifest.backendSha256,'APPJS_BACKEND_HASH_DRIFT');
 const candidate=Buffer.concat([backend,Buffer.from(appendix)]);
 guard(sha256(candidate)===receipt.accepted.sourceSha256,'APPJS_WORKER_HASH_DRIFT');
 const compressedBytes=gzipSync(candidate).length;
 guard(compressedBytes<3*1024*1024,'APPJS_COMPRESSED_WORKER_TOO_LARGE');
 return {receipt,candidate,rollback:prior.code,input,compressedBytes};
}

async function main(args) {
 guard(args.length===1&&['--rehearse','--prepare'].includes(args[0]),'USE_REHEARSE_OR_PREPARE');
 const {receipt,candidate,rollback,input,compressedBytes}=await reconstructAppJsRehearsal();
 const report={scope:receipt.scope,mode:args[0]==='--prepare'?'local-artifacts':'local-rehearsal',
  installedEvidenceVersion:receipt.accepted.version,installedEvidenceSha256:sha256(candidate),
  rollbackVersion:receipt.rollback.version,rollbackSha256:sha256(rollback),compressedBytes,
  phases:rehearseTransitions(receipt),hostedRead:false,hostedWrite:false,defaultSourcePromotion:false};
 if(args[0]==='--prepare'){
  const folder=resolve('dist-appjs-rehearsal');
  await mkdir(folder,{mode:0o700});
  for(const [file,contents] of [
   ['incumbent-pinned.mjs',candidate],['compatible-rollback.mjs',rollback],
   ['incumbent-patch-input.json',JSON.stringify(input,null,2)+'\n'],['receipt.json',JSON.stringify(report,null,2)+'\n']
  ]) await writeFile(join(folder,file),contents,{mode:0o600,flag:'wx'});
 }
 console.log(JSON.stringify(report));
}

const invokedDirectly=()=>{
 try{return !!process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url);}catch{return false;}
};
if(invokedDirectly()){
 main(process.argv.slice(2)).catch(error=>{
  process.exitCode=1;
  const m=error?.message??'';
  console.error('STOP: '+(/^[A-Z_]+$/.test(m)?m:'APPJS_LOCAL_INPUT_UNAVAILABLE_OR_INVALID'));
 });
}
