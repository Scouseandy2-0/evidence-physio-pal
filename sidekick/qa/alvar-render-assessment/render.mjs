import * as T from './three.module.js';
const dimensions=[630,420];
const data=await (await fetch('./teres-minor.json',{credentials:'omit'})).json();
const bytes=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const digest=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a)),c=>c.toString(16).padStart(2,'0')).join('');
const p=bytes(data.position),idx=bytes(data.indices);
if(await digest(p)!==data.positionSha256||await digest(idx)!==data.indexSha256)throw Error('Source buffer mismatch');
const xyz=new Float32Array(p.buffer),sourceFace=new Uint32Array(idx.buffer),face=sourceFace.slice();
let signed6=0;
for(let j=0;j<face.length;j+=3){
 const a=face[j]*3,b=face[j+1]*3,c=face[j+2]*3;
 signed6+=xyz[a]*(xyz[b+1]*xyz[c+2]-xyz[b+2]*xyz[c+1])
    +xyz[a+1]*(xyz[b+2]*xyz[c]-xyz[b]*xyz[c+2])
    +xyz[a+2]*(xyz[b]*xyz[c+1]-xyz[b+1]*xyz[c]);
}
if(signed6<0)for(let j=0;j<face.length;j+=3)[face[j+1],face[j+2]]=[face[j+2],face[j+1]];
const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setIndex(new T.BufferAttribute(face,1));
g.computeVertexNormals();g.computeBoundingSphere();
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setSize(...dimensions);renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const scene=new T.Scene(), group=new T.Group();scene.add(group);group.scale.x=-1;
const a=new T.MeshStandardMaterial({color:0x99577c,roughness:.76,metalness:0,side:T.DoubleSide,forceSinglePass:true});
const b=new T.MeshStandardMaterial({color:0x99577c,roughness:.78,metalness:0,side:T.DoubleSide,forceSinglePass:true});
const mask=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,forceSinglePass:true,toneMapped:false});
const mesh=new T.Mesh(g,a);group.add(mesh);
group.updateMatrixWorld(true);
const center=g.boundingSphere.center.clone().applyMatrix4(group.matrixWorld),radius=g.boundingSphere.radius;
const dist=radius*4, half=radius*1.10, aspect=dimensions[0]/dimensions[1];
const camera=new T.OrthographicCamera(-half*aspect,half*aspect,half,-half,.1,dist*3);
const dirs={posterior:new T.Vector3(0,.06,-1),oblique:new T.Vector3(-1,.48,-.68)};
const standard=new T.Group(),studio=new T.Group();scene.add(standard,studio);
standard.add(new T.HemisphereLight(0xf7fbff,0x8e7770,1.3));
for(const [color,intensity,position] of [
 [0xfff5e5,2.85,[-310,370,340]],[0xd7eaff,1.18,[350,135,115]],[0xffefe3,1.95,[-50,245,-330]]
]){
 const l=new T.DirectionalLight(color,intensity);l.position.set(...position);standard.add(l);
}
// Studio environment is purely geometric light panels; no textures or anatomical maps.
const lightRoom=new T.Scene();
lightRoom.background=new T.Color(0.13,0.15,0.18);
for(const [pos,width,height,intensity,tint] of [
 [[-5,7,-6],7,6,5.0,[1,.88,.80]],[[4,2,-4],5,7,2.0,[.77,.87,1]],[[1,5,6],7,3,3.0,[.88,.94,1]],[[0,-5,0],10,10,.20,[1,.75,.78]]
]){
 const l=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({
  color:new T.Color(tint[0]*intensity,tint[1]*intensity,tint[2]*intensity),side:T.DoubleSide}));
 l.position.set(...pos);l.lookAt(0,0,0);lightRoom.add(l);
}
const pmrem=new T.PMREMGenerator(renderer),env=pmrem.fromScene(lightRoom,.02,.1,100);
studio.add(new T.HemisphereLight(0xf8f9ff,0xa7817e,.82));
function capture(state){
 mesh.material=state==='mask'?mask:state==='baseline'?a:b;
 standard.visible=state==='baseline';studio.visible=state==='studio';
 scene.environment=state==='studio'?env.texture:null;scene.environmentIntensity=state==='studio'?.73:1;
 renderer.render(scene,camera);
 return renderer.domElement.toDataURL('image/png').split(',')[1];
}
const snapshots={};
for(const [name,direction] of Object.entries(dirs)){
 camera.position.copy(center).addScaledVector(direction.normalize(),dist);camera.lookAt(center);camera.updateMatrixWorld(true);
 const pose=camera.matrixWorld.toArray();
 const baseline=capture('baseline'),maskA=capture('mask'),trial=capture('studio'),maskB=capture('mask');
 if(maskA!==maskB||pose.some((v,k)=>v!==camera.matrixWorld.elements[k]))throw Error('A/B silhouette or camera changed');
 snapshots[name]={baseline,trial,mask:maskA,pose};
}
const normalsSha256=await digest(g.attributes.normal.array.buffer),renderIndexSha256=await digest(face.buffer);
const finalPos=await digest(xyz.buffer);
if(finalPos!==data.positionSha256||await digest(sourceFace.buffer)!==data.indexSha256)throw Error('Mesh changed in browser');
window.benchmark={snapshots,dimensions,center:center.toArray(),half,dist,poses:Object.fromEntries(Object.entries(dirs).map(([k,v])=>[k,v.toArray()])),
  vertices:xyz.length/3,triangles:face.length/3,sourcePositionSha256:finalPos,sourceIndexSha256:data.indexSha256,
  renderIndexSha256,normalsSha256,revision:T.REVISION,windingCorrected:signed6<0,
  renderer:renderer.getContext().getParameter(renderer.getContext().RENDERER)};
