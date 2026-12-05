// Offline QA only. Requires meshoptimizer 1.2.0, three r186 and
// three-mesh-bvh 0.9.10. No package runs in the staged browser.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {MeshoptSimplifier} from 'meshoptimizer';
import {MeshBVH} from 'three-mesh-bvh';
import {BufferGeometry,BufferAttribute,Vector3} from 'three';

const [input,output]=process.argv.slice(2);
assert.ok(input&&output&&process.argv.length===4);
const digest=b=>createHash('sha256').update(b).digest('hex');
const sourceGzip=await readFile(join(input,'native-context.json.gz'));
const sourceHash='1108a691e4618233efce88049556ca1df773196e106632f2b7bc9a9aacad1ecf';
assert.equal(digest(sourceGzip),sourceHash);
const v2=JSON.parse(gunzipSync(sourceGzip).toString());
assert.equal(v2.kind,'alvar-v17-native-context-v2');assert.equal(v2.halfVoxelMm,0.5116279069767442/2);
const bytes=s=>Uint8Array.from(Buffer.from(s,'base64')).buffer;
const grid=new Int16Array(bytes(v2.bone.positionGrid));
const source=new Uint32Array(bytes(v2.bone.indices));
const p=Float32Array.from(grid,x=>x*v2.halfVoxelMm);
const n=p.length/3;
assert.equal(n,553945);assert.equal(source.length/3,1105338);
const timeoutGuard=.35; // engineering screen only, not clinical tolerances
await MeshoptSimplifier.ready;

function topology(indices){
 const keys=new Float64Array(indices.length),parent=Uint32Array.from({length:n},(_,i)=>i),seen=new Uint8Array(n);
 const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 const joinIds=(a,b)=>{const x=root(a),y=root(b);if(x!==y)parent[y]=x;};
 const key=(a,b)=>a<b?a*n+b:b*n+a;
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2];assert.ok(a!==b&&b!==c&&a!==c);
  keys[i]=key(a,b);keys[i+1]=key(b,c);keys[i+2]=key(c,a);
  seen[a]=seen[b]=seen[c]=1;joinIds(a,b);joinIds(b,c);
 }
 const cc=new Map();
 const extreme=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
 for(let i=0;i<n;i++)if(seen[i]){
  const g=root(i);cc.set(g,(cc.get(g)||0)+1);
  for(let j=0;j<3;j++){const v=grid[i*3+j];extreme[j]=Math.min(extreme[j],v);extreme[j+3]=Math.max(extreme[j+3],v);}
 }
 keys.sort();const border=[];let irregular=0;
 for(let i=0;i<keys.length;){
  let j=i+1;while(j<keys.length&&keys[j]===keys[i])j++;
  if(j===i+1)border.push(keys[i]);if(j>i+2)irregular++;
  i=j;
 }
 return {surfaceComponents:cc.size,componentVertexCounts:[...cc.values()].sort((a,b)=>b-a),border,nonManifoldEdges:irregular,extreme};
}
const raw=topology(source);
assert.equal(raw.nonManifoldEdges,0);assert.equal(raw.border.length,2574);
function bvh(indices){
 const geometry=new BufferGeometry();
 geometry.setAttribute('position',new BufferAttribute(p,3));geometry.setIndex(new BufferAttribute(indices.slice(),1));
 return new MeshBVH(geometry,{indirect:true,maxLeafSize:12});
}
const baselineBVH=bvh(source);
function directed(from,to){
 let seed=0x5318ab;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/2**32;};
 const q=new Vector3(),out=[],target={};
 for(let i=0;i<3072;i++){
  const at=Math.floor(random()*from.length/3)*3;
  const j=3*from[at],k=3*from[at+1],l=3*from[at+2];
  let a=i<1024?0:random(),b=i<1024?0:random();if(a+b>1){a=1-a;b=1-b;}
  q.set(p[j]*(1-a-b)+a*p[k]+b*p[l],p[j+1]*(1-a-b)+a*p[k+1]+b*p[l+1],p[j+2]*(1-a-b)+a*p[k+2]+b*p[l+2]);
  const hit=to.closestPointToPoint(q,target,0,Infinity);
  assert.ok(hit&&Number.isFinite(hit.distance));out.push(hit.distance);
 }
 out.sort((a,b)=>a-b);
 return {points:out.length,p95Mm:out[Math.ceil(.95*out.length)-1],maximumSampledMm:out.at(-1)};
}
let selected;
for(const error of [.12,.08,.045]){
 const [idx,quadric]=MeshoptSimplifier.simplify(source,p,3,Math.floor(source.length*.31/3)*3,error,['LockBorder','ErrorAbsolute']);
 const t=topology(idx);
 if(t.nonManifoldEdges||t.surfaceComponents!==raw.surfaceComponents||
   t.border.length!==raw.border.length||t.border.some((x,i)=>x!==raw.border[i])||
   t.extreme.some((x,i)=>x!==raw.extreme[i]))continue;
 const rawToLite=directed(source,bvh(idx)),liteToRaw=directed(idx,baselineBVH);
 if(Math.max(rawToLite.maximumSampledMm,liteToRaw.maximumSampledMm)>timeoutGuard||
    Math.max(rawToLite.p95Mm,liteToRaw.p95Mm)>.15)continue;
 selected={idx,error,quadric,rawToLite,liteToRaw,t};break;
}
assert.ok(selected&&selected.idx.length<source.length*.8,'No validated materially smaller alternative; keep raw');
const compact=new Map(),indices=new Uint32Array(selected.idx.length),values=[];
for(let i=0;i<selected.idx.length;i++){
 const old=selected.idx[i];
 if(!compact.has(old)){
  compact.set(old,compact.size);const at=3*old;values.push(grid[at],grid[at+1],grid[at+2]);
 }
 indices[i]=compact.get(old);
}
const encode=x=>Buffer.from(x.buffer,x.byteOffset,x.byteLength).toString('base64');
const preview={kind:'alvar-v3-bone-light-review',sourceHash,halfVoxelMm:v2.halfVoxelMm,
 bone:{positionGrid:encode(Int16Array.from(values)),indices:encode(indices)}};
const compressed=gzipSync(JSON.stringify(preview),{level:9,mtime:0});
const receipt={sourceHash,assetHash:digest(compressed),bytes:compressed.length,rawBoneBytes:sourceGzip.length,
 rawTriangles:source.length/3,lightTriangles:indices.length/3,lightVertices:compact.size,
 exactOriginalRetainedVertices:true,sourceVoxelsChanged:0,borderEdgesUnchanged:raw.border.length,
 rawSurfaceComponents:raw.surfaceComponents,lightSurfaceComponents:selected.t.surfaceComponents,
 largestRawSurfaceGroups:raw.componentVertexCounts.slice(0,15),boundingGridExtentsUnchanged:true,
 newlyNonManifoldEdges:0,errorOptionMm:selected.error,quadricReportedMm:selected.quadric,
 sampleRawToLight:selected.rawToLite,sampleLightToRaw:selected.liteToRaw,
 anatomyReviewed:false,wholeBoneLabelsVerified:false,mayDeploy:false};
await writeFile(join(output,'lighter-bone.json.gz'),compressed,{flag:'wx'});
await writeFile(join(output,'lighter-bone-receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(receipt));
