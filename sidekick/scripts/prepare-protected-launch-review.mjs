// Local release review only: old learning artifact remains intact.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {transform} from 'esbuild';
import {loadPinnedProtectedResearch} from './load-pinned-protected-research.mjs';
import {decodeProtectedAsset} from './audit-protected-research-assets.mjs';
import {sha256} from './protected-preview-release.mjs';

function delta(old,out) {
 const width=32,stride=16,dict=new Map(),parts=[];
 const bin=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
 for(let i=0;i+width<=old.length;i+=stride){
  const key=old.toString('latin1',i,i+width);if(!dict.has(key))dict.set(key,i);
 }
 let pos=0,start=0;
 const literals=()=>{if(pos>start)parts.push(bin(0x80000000+pos-start),out.subarray(start,pos));};
 while(pos+width<=out.length){
  const from=dict.get(out.toString('latin1',pos,pos+width));
  if(from===undefined){pos++;continue;}
  literals();let n=width;
  while(from+n<old.length&&pos+n<out.length&&old[from+n]===out[pos+n])n++;
  parts.push(bin(n),bin(from));pos+=n;start=pos;
 }
 pos=out.length;literals();return Buffer.concat(parts);
}

const [out,mode]=process.argv.slice(2);
assert(out&&[undefined,'--pinned'].includes(mode)&&process.argv.length<=4,'Use a fresh output directory.');
const scratch=await mkdtemp(join(tmpdir(),'psk-launch-seal-'));
const reviewedManifestHash='8cc850266ddd339d97a1de719bd1bf81513cdbb9ca52be6e06449196b4de4a40';
const pinRoot='release/non-anatomy-launch-review-2026-12-06/';
const learningHash='9f9364ff6e4b1e55e6d225bc0ab4a51eaf7c53b72c6e580700da3c0c12840ad7';
const marker='Cq.fetch=protectedUsabilityBatch(Cq.fetch.bind(Cq),';
try {
 execFileSync(process.execPath,['scripts/prepare-protected-learning-cycle.mjs',join(scratch,'learning'),'--pinned']);
 const prior=await readFile(join(scratch,'learning/learning-cycle-review.mjs'));
 assert.equal(sha256(prior),learningHash);
 const text=prior.toString(),index=text.lastIndexOf(marker),at=index+marker.length,end=text.lastIndexOf(');');
 assert.ok(index>0&&end>at);
 const policies=JSON.parse(text.slice(at,end)),base=policies['/app.js'];
 const {assets}=await loadPinnedProtectedResearch();
 const upstream=assets['app.js'],before=decodeProtectedAsset(upstream,base);
 let policy;
 if(mode){
  policy=JSON.parse(await readFile(pinRoot+'app-policy.json','utf8'));
 }else{
  const asset=await readFile('web/app.js','utf8');
  const lastChange='3a9c9d053aa811c68588b92ad540d52e70bfb3d9';
  const priorBranch=execFileSync('git',['show',lastChange+'^:sidekick/web/app.js'],{encoding:'utf8'});
  const frozen=execFileSync('git',['show',lastChange+':sidekick/web/app.js'],{encoding:'utf8'});
  const keys=[['function plans(){',' document.querySelector(\'#refresh-plan\')'],["  else if (learnTab === 'anatomy')","  else if (learnTab === 'sources')"],['function about() {','function render() {']];
  function section(s,l,r){
   const a=s.indexOf(l),b=s.indexOf(r,a+l.length);
   assert.ok(a>=0&&b>a&&s.indexOf(l,a+l.length)<0,'Scope anchor mismatch');
   return s.slice(a,b);
  }
  let patched=before.toString();
  for(const [l,r] of keys){
   const old=section(priorBranch,l,r),oldPinned=section(patched,l,r),next=section(frozen,l,r);
   assert.equal(section(asset,l,r),next,'Offer copy branch changed; review explicitly.');
   assert.equal(oldPinned,old,'Sealed candidate differs at proposed scope; no substitution.');
   assert.notEqual(old,next);
   patched=patched.replace(old,()=>next);
  }
  const bytes=Buffer.from(patched);
  policy={...base,after:sha256(bytes),afterBytes:bytes.length,transfer:gzipSync(delta(upstream,bytes),{level:9,mtime:0}).toString('base64')};
 }
 const app=decodeProtectedAsset(upstream,policy);
 assert.equal(policy.before,base.before);assert.equal(policy.beforeBytes,base.beforeBytes);
 assert.match(app.toString(),/Interactive anatomy is not part of the planned paid launch/);
 assert.doesNotMatch(app.toString(),/with interactive anatomy and the current learning library/);
 await transform(app.toString(),{loader:'js',format:'esm',target:'es2022'});
 policies['/app.js']=policy;
 const bytes=Buffer.from(text.slice(0,at)+JSON.stringify(policies)+text.slice(end));
 const compressedBytes=gzipSync(bytes).length;
 assert.ok(compressedBytes<3*1024*1024);
 const manifest={kind:'offline-protected-non-anatomy-launch-review',deploymentAllowed:false,priorLearningSha256:learningHash,
  lastRecordedHostedVersion:'49165ebf-543b-4a10-be51-1a5bab44eb19',asset:{path:'/app.js',before:sha256(before),after:sha256(app)},
  worker:{sha256:sha256(bytes),bytes:bytes.length},compressedBytes,
  unchanged:['authentication, backend, flags and bindings','all other browser asset policies','no migrations or actual rollout']};
 if(mode){
  const sealed=await readFile(pinRoot+'manifest.json');
  assert.equal(sha256(sealed),reviewedManifestHash,'Pinned launch manifest did not match');
  // gzip output size depends on the platform's zlib. Keep the local size
  // ceiling above and verify every other receipt field, including exact bytes.
  const {compressedBytes: recordedCompression,...pinnedIdentity}=JSON.parse(sealed);
  const {compressedBytes: measuredCompression,...actualIdentity}=manifest;
  assert.ok(Number.isInteger(recordedCompression)&&recordedCompression>0&&recordedCompression<3*1024*1024);
  assert.ok(Number.isInteger(measuredCompression)&&measuredCompression>0);
  assert.deepEqual(actualIdentity,pinnedIdentity);
 }
 await mkdir(out,{mode:0o700});
 for(const [file,data] of [['non-anatomy-launch-review.mjs',bytes],['app-policy.json',JSON.stringify(policy)+'\n'],
   ['manifest.json',JSON.stringify(manifest,null,2)+'\n']])await writeFile(join(out,file),data,{mode:0o600,flag:'wx'});
 console.log(JSON.stringify(manifest));
}finally{await rm(scratch,{recursive:true,force:true});}
