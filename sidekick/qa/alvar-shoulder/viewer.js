import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';

const $=id=>document.getElementById(id);
const colours=[0x14798b,0x9550a1,0xbb5935,0x3648af];
const allowed=new Map([[121,'Right supraspinatus'],[56,'Right infraspinatus'],[107,'Right subscapularis'],[123,'Right teres minor']]);
const status=value=>{$('status').textContent=value;};
let loaded=[], active=121, isolated=false, renderer, camera, controls, scene, frame, home;
const hidden=new Set();
const decode=(encoded,Type)=>{
 if(typeof encoded!=='string'||encoded.length>18*1024*1024)throw Error('Invalid field size');
 return new Type(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer);
};
const animate=()=>{if(renderer)renderer.render(scene,camera);};
const available=model=>!hidden.has(model.id)&&(!isolated||active===model.id);
function display(){
 $('structure').value=String(active);
 $('isolate').setAttribute('aria-pressed',String(isolated));
 $('toggle').textContent=hidden.has(active)?'Show selected':'Hide selected';
 for(const model of loaded){
  if(model.object){
   model.object.visible=available(model);
   model.object.material.emissive.set(model.id===active?colours[model.colour]:0);
   model.object.material.emissiveIntensity=model.id===active?.42:0;
  }
 }
 const visible=loaded.filter(available).length;
 const selected=allowed.get(active)+', source ID '+active;
 $('selected').textContent=renderer?selected+(available(loaded.find(m=>m.id===active))?' shown.':' hidden.')+
  ' '+visible+' of '+loaded.length+' labels visible.':selected+'. 3D unavailable; selected catalogue entry only.';
 animate();
}
function showSlice(slice) {
 if(!Number.isInteger(slice.height)||!Number.isInteger(slice.width)||slice.width<1||slice.height<1||
   slice.width*slice.height>500000)throw Error('Invalid context slice');
 const values=decode(slice.data,Uint8Array);
 if(values.length!==slice.width*slice.height||values.some(v=>v>5))throw Error('Invalid context data');
 const cv=$('slice');cv.width=slice.width;cv.height=slice.height;
 const c=cv.getContext('2d');
 if(!c)return;
 const image=c.createImageData(cv.width,cv.height),palette=[0x11273e,0xf3f6fb,...colours];
 const present=new Set(values);
 for(let i=0;i<values.length;i++){
  const color=palette[values[i]],j=4*i;
  image.data.set([(color>>16)&255,(color>>8)&255,color&255,255],j);
 }
 c.putImageData(image,0,0);$('slice-figure').hidden=false;
 $('slice-caption').textContent='Native plane '+slice.index+'. Labelled here: '+
  (present.has(1)?'generic bone tissue; ':'')+loaded.filter((m,i)=>present.has(i+2)).map(m=>m.name).join(', ')+'.';
}
function attachView(){
 try {renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});}
 catch {return false;}
 renderer.setClearColor(0xe9f3fe);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 frame=$('scene');frame.append(renderer.domElement);
 renderer.domElement.addEventListener('webglcontextlost',ev=>{
  ev.preventDefault();cameraControls(false);status('3D paused after graphics context loss. Reload this page to retry. The source labels and tissue slice remain available.');
 });
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(42,1,.5,5000);controls=new OrbitControls(camera,renderer.domElement);
 controls.enablePan=false;controls.addEventListener('change',animate);
 scene.add(new THREE.HemisphereLight(0xffffff,0x7991a9,2.4));
 const key=new THREE.DirectionalLight(0xffffff,2.2);key.position.set(250,400,350);scene.add(key);
 const bounds=new THREE.Box3();
 for(const model of loaded){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(model.position,3));
  g.setIndex(new THREE.BufferAttribute(model.indices,1)); g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:colours[model.colour],roughness:.85,side:THREE.DoubleSide}));
  mesh.userData.sourceId=model.id;model.object=mesh;scene.add(mesh);bounds.union(new THREE.Box3().setFromObject(mesh));
 }
 const sphere=bounds.getBoundingSphere(new THREE.Sphere());
 home={target:sphere.center.clone(),position:sphere.center.clone().add(new THREE.Vector3(.9,.48,1.65).normalize().multiplyScalar(sphere.radius*3.8))};
 controls.minDistance=sphere.radius*.5;controls.maxDistance=sphere.radius*9;
 resetView();
 const resize=()=>{
  const {width,height}=frame.getBoundingClientRect();
  if(width&&height){camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false);animate();}
 };
 new ResizeObserver(resize).observe(frame);resize();
 renderer.domElement.addEventListener('click',event=>{
  // OrbitControls' drag must not accidentally change selection.
  if(!pointer||Math.hypot(event.clientX-pointer[0],event.clientY-pointer[1])>6)return;
  const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),camera);
  const hit=ray.intersectObjects(loaded.filter(available).map(item=>item.object),false)[0];
  if(hit){active=hit.object.userData.sourceId;display();}
 });
 let pointer;
 renderer.domElement.addEventListener('pointerdown',event=>{pointer=[event.clientX,event.clientY];});
 return true;
}
function resetView(){
 controls.target.copy(home.target);camera.position.copy(home.position);controls.update();animate();
}
function rotate(polar,azimuth){
 const offset=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
 offset.theta+=azimuth;offset.phi+=polar;offset.makeSafe();
 camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(offset));controls.update();animate();
}
function zoom(factor){
 const offset=camera.position.clone().sub(controls.target);
 offset.setLength(THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance));
 camera.position.copy(controls.target).add(offset);controls.update();animate();
}
function cameraControls(on){
 for(const b of $('camera').querySelectorAll('button'))b.disabled=!on;
}
$('structure').onchange=event=>{active=Number(event.target.value);display();};
$('toggle').onclick=()=>{if(hidden.delete(active)){}else hidden.add(active);display();};
$('isolate').onclick=()=>{isolated=!isolated;if(isolated)hidden.delete(active);display();};
$('all').onclick=()=>{isolated=false;hidden.clear();display();};
$('left').onclick=()=>rotate(0,-.3);$('right').onclick=()=>rotate(0,.3);
$('up').onclick=()=>rotate(-.25,0);$('down').onclick=()=>rotate(.25,0);
$('zoom-in').onclick=()=>zoom(.8);$('zoom-out').onclick=()=>zoom(1.25);$('reset').onclick=resetView;
$('load').onclick=async()=>{
 $('load').disabled=true;status('Loading the local fixture…');
 try{
  const r=await fetch('./shoulder-review.json.gz',{cache:'no-store',credentials:'omit',redirect:'error'});
  if(!r.ok||!r.body)throw Error('No local dataset was prepared');
  const reader=r.body.pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,text='';
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   bytes+=value.length;if(bytes>32*1024*1024){await reader.cancel();throw Error('Dataset exceeds the reviewer cut limit');}
   text+=decoder.decode(value,{stream:true});
  }
  const data=JSON.parse(text+decoder.decode());
  if(data.version!=='alvar-17.0.0'||data.licence!=='CC BY-SA 4.0'||!Array.isArray(data.meshes)||data.meshes.length!==4)throw Error('Unrecognised cut');
  loaded=data.meshes.map(({id,name,position,indices},colour)=>{
   if(allowed.get(id)!==name)throw Error('Unrecognised source ID');
   const p=decode(position,Float32Array),f=decode(indices,Uint32Array);
   if(!p.length||p.length%3||!f.length||f.length%3||p.some(x=>!Number.isFinite(x)||Math.abs(x)>5000)||
      f.some(i=>i>=p.length/3))throw Error('Invalid source geometry');
   return {id,name,position:p,indices:f,colour};
  });
  if(new Set(loaded.map(m=>m.id)).size!==4)throw Error('Duplicate label');
  $('structure').replaceChildren(...loaded.map(m=>new Option(m.name,String(m.id))));
  $('legend').replaceChildren(...loaded.map(m=>{const li=document.createElement('li');li.textContent=m.name+' · Alvar '+m.id;return li;}));
  showSlice(data.tissueContext);
  const webgl=attachView();cameraControls(webgl);$('controls').hidden=false;
  $('selected').setAttribute('data-mode',webgl?'webgl':'labels-only');
  if(!webgl)for(const id of ['isolate','toggle','all'])$(id).disabled=true;
  display();
  status(webgl?'Local unreviewed geometry loaded.':'3D is unavailable. Use the source label list and tissue slice.');
  $('structure').focus();
 }catch{
  $('load').disabled=false;status('Dataset unavailable or invalid. Build the local review kit and reload. No model is assumed.');
 }
};
