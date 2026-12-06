// Offline engineering comparison only, no network calls or repo/build changes.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const [input,out]=process.argv.slice(2);assert.ok(input&&out&&process.argv.length===4);
const sha=b=>createHash('sha256').update(b).digest('hex');
const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
const from=(s,T)=>new T(Uint8Array.from(Buffer.from(s,'base64')).buffer);
const rawHash='94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f';
const contextHash='1108a691e4618233efce88049556ca1df773196e106632f2b7bc9a9aacad1ecf';
const read=async(name,expected)=>{
 const b=await readFile(join(input,name));assert.equal(sha(b),expected);return JSON.parse(gunzipSync(b).toString());
};
const raw=await read('shoulder-review.json.gz',rawHash),context=await read('native-context.json.gz',contextHash);
const unit=.001,maxDisplacement=.16;
const quantise=x=>Math.round(x/unit);
function measure(p,f,d){
 const totals={rawArea:0,trialArea:0,rawVolume:0,trialVolume:0,bad:0};
 const point=(index,axis,trial)=>p[index*3+axis]+(trial?d[index*3+axis]*unit:0);
 function face(a,b,c,trial){
  const ux=point(b,0,trial)-point(a,0,trial),uy=point(b,1,trial)-point(a,1,trial),uz=point(b,2,trial)-point(a,2,trial);
  const vx=point(c,0,trial)-point(a,0,trial),vy=point(c,1,trial)-point(a,1,trial),vz=point(c,2,trial)-point(a,2,trial);
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  return {x,y,z,area:Math.hypot(x,y,z)/2,volume:(point(a,0,trial)*x+point(a,1,trial)*y+point(a,2,trial)*z)/6};
 }
 for(let k=0;k<f.length;k+=3){
  const a=f[k],b=f[k+1],c=f[k+2],old=face(a,b,c,false),v=face(a,b,c,true);
  totals.rawArea+=old.area;totals.trialArea+=v.area;totals.rawVolume+=old.volume;totals.trialVolume+=v.volume;
  if(v.area<=1e-8||old.x*v.x+old.y*v.y+old.z*v.z<=0)totals.bad++;
 }
 return totals;
}
function compare(p,f){
 const n=p.length/3,k=new Float64Array(f.length);
 const pair=(a,b)=>a<b?a*n+b:b*n+a;
 for(let i=0;i<f.length;i+=3){
  const a=f[i],b=f[i+1],c=f[i+2];k[i]=pair(a,b);k[i+1]=pair(b,c);k[i+2]=pair(c,a);
 }
 k.sort();
 const degree=new Uint32Array(n),fixed=new Uint8Array(n),a=[],b=[];
 let open=0,nonManifold=0;
 for(let i=0;i<k.length;){
  let j=i+1;while(j<k.length&&k[j]===k[i])j++;
  const u=Math.floor(k[i]/n),v=k[i]-u*n;
  a.push(u);b.push(v);degree[u]++;degree[v]++;
  if(j-i!==2){fixed[u]=fixed[v]=1;if(j-i===1)open++;else nonManifold++;}
  i=j;
 }
 const work=Float64Array.from(p),sum=new Float64Array(p.length);
 function step(factor){
  sum.fill(0);
  for(let i=0;i<a.length;i++){
   const x=a[i]*3,y=b[i]*3;
   sum[x]+=work[y];sum[x+1]+=work[y+1];sum[x+2]+=work[y+2];
   sum[y]+=work[x];sum[y+1]+=work[x+1];sum[y+2]+=work[x+2];
  }
  for(let i=0;i<n;i++){
   if(fixed[i]||!degree[i])continue;
   for(let c=0;c<3;c++){
    const j=i*3+c;work[j]+=factor*(sum[j]/degree[i]-work[j]);
   }
  }
 }
 // Fixed four Taubin-style pairs. Clamp after filtering, then measure
 // the encoded displacement, not an unrounded intermediate.
 for(let pass=0;pass<4;pass++){step(.48);step(-.50);}
 const d=new Int16Array(p.length),distances=new Float64Array(n);
 for(let i=0;i<n;i++){
  const j=i*3,x=work[j]-p[j],y=work[j+1]-p[j+1],z=work[j+2]-p[j+2];
  const r=Math.min(1,.159/Math.max(1e-9,Math.hypot(x,y,z)));
  d[j]=quantise(r*x);d[j+1]=quantise(r*y);d[j+2]=quantise(r*z);
  distances[i]=unit*Math.hypot(d[j],d[j+1],d[j+2]);
  assert.ok(distances[i]<=maxDisplacement+1e-9);
 }
 const measured=measure(p,f,d);
 // Do not show a trial that flips or degenerates a face.
 if(measured.bad)throw Error('Trial rejected: flipped or degenerate faces');
 const closed=!open&&!nonManifold;
 distances.sort();
 return {d,receipt:{vertices:n,triangles:f.length/3,openEdges:open,nonManifoldEdges:nonManifold,
  maximumDisplacementMm:distances.at(-1),p95DisplacementMm:distances[Math.ceil(n*.95)-1],
  surfaceAreaChangePercent:100*(measured.trialArea/measured.rawArea-1),facesRemoved:0,
  sourceVoxelsChanged:0,volumeProxy:closed?{beforeMm3:Math.abs(measured.rawVolume),
   afterMm3:Math.abs(measured.trialVolume),changePercent:100*(Math.abs(measured.trialVolume)/Math.abs(measured.rawVolume)-1)}:null,
  volumeLimitation:closed?'signed-volume diagnostic only; closed edge topology does not exclude intersection':'volume not reported: open or non-manifold edge topology'}};
}
const variants={},models={};
const objects=raw.meshes.map(m=>[String(m.id),from(m.position,Float32Array),from(m.indices,Uint32Array)]);
objects.push(['bone',Float32Array.from(from(context.bone.positionGrid,Int16Array),x=>x*context.halfVoxelMm),from(context.bone.indices,Uint32Array)]);
for(const [id,p,f] of objects){
 try{const test=compare(p,f);variants[id]=b64(test.d);models[id]=test.receipt;}
 catch(e){models[id]={rejected:true,reason:e.message};}
}
assert.ok(variants.bone&&Object.keys(variants).length>=4,'Not enough processing trials passed');
const variant=gzipSync(JSON.stringify({kind:'alvar-v4-shape-trial',rawHash,contextHash,unit,variants}),{level:9,mtime:0});
const receipt={geometryPreserved:true,clinicalApproval:false,variantAssetSha256:sha(variant),variantBytes:variant.length,rawHash,contextHash,
 method:'4 bounded two-pass surface-smoothing iterations; original face indices, fixed exceptional edges',models};
await writeFile(join(out,'v4-surfaces.json.gz'),variant,{flag:'wx'});
await writeFile(join(out,'v4-surfaces-receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(receipt));
