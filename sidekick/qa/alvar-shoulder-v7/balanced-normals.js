// Separate render-only alternative. The mesh index and positions are never written.
const normalCache=new WeakMap();
function angleBalanced(geometry){
 const p=geometry.attributes.position.array,f=geometry.index.array;
 const a=new Float32Array(p.length);
 for(let j=0;j<f.length;j+=3){
  const i=f[j]*3,k=f[j+1]*3,m=f[j+2]*3;
  const ux=p[k]-p[i],uy=p[k+1]-p[i+1],uz=p[k+2]-p[i+2];
  const vx=p[m]-p[i],vy=p[m+1]-p[i+1],vz=p[m+2]-p[i+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  const length=Math.hypot(x,y,z);if(length<1e-12)continue;
  for(const [o,q,r] of [[i,k,m],[k,m,i],[m,i,k]]){
   const dot=(p[q]-p[o])*(p[r]-p[o])+(p[q+1]-p[o+1])*(p[r+1]-p[o+1])+(p[q+2]-p[o+2])*(p[r+2]-p[o+2]);
   const w=Math.atan2(length,dot)/length;
   a[o]+=x*w;a[o+1]+=y*w;a[o+2]+=z*w;
  }
 }
 const original=geometry.attributes.normal.array;
 for(let i=0;i<a.length;i+=3){
  const n=Math.hypot(a[i],a[i+1],a[i+2]);
  const aligned=n>1e-12&&(a[i]*original[i]+a[i+1]*original[i+1]+a[i+2]*original[i+2])>.5*n;
  // Preserve legacy output where the two normal estimates strongly disagree.
  if(!aligned){a[i]=original[i];a[i+1]=original[i+1];a[i+2]=original[i+2];}
  else{a[i]/=n;a[i+1]/=n;a[i+2]/=n;}
 }
 return new THREE.BufferAttribute(a,3);
}
function restoreDiagnosticNormals(invalidate=false){
 for(const layer of layers){
  const g=layer.object?.geometry, r=g&&normalCache.get(g);
  if(!r)continue;
  if(g.attributes.normal!==r.original)g.setAttribute('normal',r.original);
  if(invalidate)normalCache.delete(g);
 }
}
function updateDiagnosticNormals(){
 const input=$('balanced-normals');
 const permitted=edgeMode==='off'&&!surfaceActive;
 input.disabled=!permitted;
 if(!permitted||!input.checked){restoreDiagnosticNormals();return;}
 for(const layer of layers){
  const g=layer.object?.geometry;if(!g)continue;
  let entry=normalCache.get(g);
  if(!entry){entry={original:g.attributes.normal,alternative:angleBalanced(g)};normalCache.set(g,entry);}
  if(g.attributes.normal!==entry.alternative)g.setAttribute('normal',entry.alternative);
 }
}
