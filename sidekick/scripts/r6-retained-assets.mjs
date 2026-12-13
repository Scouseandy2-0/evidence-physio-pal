// Owner-process asset handoff only. Does not fetch, log or persist credentials.
import {readFile} from 'node:fs/promises';import {join} from 'node:path';
import {digest,requireProof as need} from './r6-operational-io.mjs';
import {RETAINED} from './r6-retained-anchors.mjs';
const jwt=x=>typeof x==='string'&&/^[A-Za-z0-9._~-]{20,16384}$/.test(x);
export async function sealedAssets(sealed,record){
 const bytes=await readFile(join(sealed,'manifest-plan.json'));need(digest(bytes)==='8de9f66e516ab82f3c4a846fc298d638bd2e6aa9089c1238b44d2af878fbfbfc','SEALED_MANIFEST_MISMATCH');
 const body=JSON.parse(bytes).requestBody;need(Object.keys(body.manifest).length===68&&digest(JSON.stringify(body))===record.manifestSHA256,'EXACT_68_ASSET_MANIFEST_REQUIRED');
 const byHash=new Map();for(const [path,spec]of Object.entries(body.manifest)){const raw=await readFile(join(sealed,'full-assets',path));need(raw.length===spec.size&&digest(raw)===record.backing[path]?.sha256&&/^[a-f0-9]{32}$/.test(spec.hash),'ASSET_BYTES_MISMATCH');if(byHash.has(spec.hash))need(byHash.get(spec.hash).bytes.equals(raw),'ASSET_HASH_COLLISION');else byHash.set(spec.hash,{bytes:raw,path});}
 return {body,byHash,manifestSHA256:record.manifestSHA256};
}
export function validateBuckets(value,assets){
 need(value&&jwt(value.jwt)&&Array.isArray(value.buckets)&&value.buckets.length<=68,'ASSET_SESSION_HOLD');const seen=new Set();
 for(const bucket of value.buckets){need(Array.isArray(bucket)&&bucket.length>0&&bucket.length<=68,'ASSET_BUCKET_HOLD');for(const hash of bucket){need(assets.byHash.has(hash)&&!seen.has(hash),'ASSET_BUCKET_HASH_HOLD');seen.add(hash);}}
 return {buckets:value.buckets.map(x=>[...x]),requestedFiles:seen.size};
}
export function assetForm(hashes,assets){
 const form=new FormData();for(const hash of hashes){const {bytes,path}=assets.byHash.get(hash),ext=path.split('.').pop(),type=({js:'application/javascript',html:'text/html',css:'text/css',json:'application/json',svg:'image/svg+xml',png:'image/png',ico:'image/x-icon',txt:'text/plain',md:'text/plain'})[ext]??'application/octet-stream';form.append(hash,new Blob([bytes.toString('base64')],{type}),hash);}return form;
}
export async function uploadSealedAssets({assets,request,journal,now,cutoff}){
 let session,completion;const issuedBefore=now();
 try{
  await journal('asset_session','intent',{manifestSHA256:assets.manifestSHA256});
  session=await request({op:'asset_session',method:'POST',path:'/accounts/'+RETAINED.account+'/workers/scripts/'+RETAINED.worker+'/assets-upload-session',body:assets.body,credential:'worker'});
  const plan=validateBuckets(session,assets);await journal('asset_session','ack',{buckets:plan.buckets.length,files:plan.requestedFiles,manifestSHA256:assets.manifestSHA256});
  const localDeadline=Math.min(cutoff,issuedBefore+3600000);need(now()<localDeadline,'ASSET_SESSION_EXPIRED');
  if(!plan.buckets.length)completion=session.jwt;
  for(const [i,bucket]of plan.buckets.entries()){
   need(now()<localDeadline,'ASSET_SESSION_EXPIRED');await journal('asset_bucket_'+i,'intent',{hashes:bucket});
   const result=await request({op:'asset_bucket_'+i,method:'POST',path:'/accounts/'+RETAINED.account+'/workers/assets/upload?base64=true',body:assetForm(bucket,assets),credential:'asset',assetToken:session.jwt});
   need(now()<localDeadline,'ASSET_SESSION_EXPIRED');if(i===plan.buckets.length-1){need(jwt(result?.jwt),'ASSET_COMPLETION_MISSING');completion=result.jwt;}else need(result?.jwt==null,'UNEXPECTED_EARLY_ASSET_COMPLETION');
   await journal('asset_bucket_'+i,'ack',{files:bucket.length});
  }
  need(jwt(completion),'ASSET_COMPLETION_MISSING');await journal('assets_complete','intent',null);await journal('assets_complete','ack',{manifestSHA256:assets.manifestSHA256});
  return {completionJWT:completion,expiresAt:Math.min(cutoff,now()+3600000),manifestSHA256:assets.manifestSHA256,requestedFiles:plan.requestedFiles,buckets:plan.buckets.length,providerResidualJWTLifetimeMs:3600000};
 }finally{session=null;completion=null;}
}
