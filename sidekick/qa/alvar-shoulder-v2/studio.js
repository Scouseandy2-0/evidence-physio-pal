import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';

const $=id=>document.getElementById(id);
const published=new Map([
 [121,{name:'Right supraspinatus',colour:0xa4415c}],
 [56,{name:'Right infraspinatus',colour:0x8b5755}],
 [107,{name:'Right subscapularis',colour:0xb3583f}],
 [123,{name:'Right teres minor',colour:0x99577c}]
]);
const actualBase='94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f';
const sides={
 angle:['Anterior oblique',[-.83,.42,1.35],[0,1,0]],
 front:['Anterior',[0,0,1],[0,1,0]],back:['Posterior',[0,0,-1],[0,1,0]],
 right:['Right lateral',[-1,0,0],[0,1,0]],top:['Superior',[0,1,0],[0,0,-1]]
};
const rgba=c=>[(c>>16)&255,(c>>8)&255,c&255,255];
let layers=[],bone,active=121,isolated=false,scene,renderer,camera,controls,root,focus,extent,span;
let pressed=null,sceneLost=false,comparisonDeltas={},deltaScale=0;
const render=()=>{if(renderer&&!sceneLost)renderer.render(scene,camera);};
const say=message=>{$('status').textContent=message;};

function decode(encoded,Type,max=18*1024*1024){
 if(typeof encoded!=='string'||encoded.length>max)throw Error('Local geometry field exceeds its bound');
 return new Type(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer);
}
async function localCut(file,expected){
 const response=await fetch(file,{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Local file missing');
 const gz=await response.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',gz)),x=>x.toString(16).padStart(2,'0')).join('');
 if(gz.byteLength>12*1024*1024||hash!==expected)throw Error('Local file size or hash differs');
 const reader=new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const dec=new TextDecoder('utf-8',{fatal:true});
 let text='',n=0;
 for(;;){
  const {value,done}=await reader.read(); if(done)break;
  n+=value.byteLength;
  if(n>48*1024*1024){await reader.cancel();throw Error('Local data exceeds the decompression bound');}
  text+=dec.decode(value,{stream:true});
 }
 return JSON.parse(text+dec.decode());
}
function validateMesh(p,f){
 if(!p.length||p.length%3||!f.length||f.length%3||p.some(v=>!Number.isFinite(v)||Math.abs(v)>2000)||
   f.some(i=>i>=p.length/3))throw Error('Invalid local mesh');
}
function backwards(points,face){
 // Render-only dominant closed-surface winding test, not a topology repair.
 let signed6=0;
 for(let j=0;j<face.length;j+=3){
  const a=3*face[j],b=3*face[j+1],c=3*face[j+2];
  signed6+=points[a]*(points[b+1]*points[c+2]-points[b+2]*points[c+1])
    +points[a+1]*(points[b+2]*points[c]-points[b]*points[c+2])
    +points[a+2]*(points[b]*points[c+1]-points[b+1]*points[c]);
 }
 if(signed6>=0)return face;
 const corrected=face.slice();
 for(let j=0;j<face.length;j+=3){corrected[j+1]=face[j+2];corrected[j+2]=face[j+1];}
 return corrected;
}
function mesh(p,f,colour,verifyWinding){
 validateMesh(p,f);
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(p.slice(),3));
 g.setIndex(new THREE.BufferAttribute(verifyWinding?backwards(p,f):f,1));
 g.computeVertexNormals();g.computeBoundingSphere();
 const o=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:colour,roughness:.76,metalness:0,side:THREE.DoubleSide}));
 o.material.forceSinglePass=true;
 return o;
}
function setOpacity(object,value){
 object.material.opacity=value;
 const translucent=value<1;
 if(object.material.transparent!==translucent){object.material.transparent=translucent;object.material.needsUpdate=true;}
 object.material.depthWrite=!translucent;
}
function display(){
 const visible=layers.filter(x=>x.visible&&(!isolated||x.id===active));
 $('isolate').setAttribute('aria-pressed',String(isolated));
 for(const m of layers){
  m.button.setAttribute('aria-pressed',String(m.id===active));m.check.checked=m.visible;
  m.out.value=m.opacity+'%';
  if(m.object){
   m.object.visible=visible.includes(m);
   m.object.material.emissive.setHex(m.id===active?m.colour:0x000000);
   m.object.material.emissiveIntensity=m.id===active?.21:0;
   setOpacity(m.object,m.opacity/100);
  }
 }
 if(bone){
  bone.visible=$('bone-visible').checked;setOpacity(bone,Number($('bone-opacity').value)/100);
  $('bone-output').value=$('bone-opacity').value+'%';
 }
 const current=layers.find(m=>m.id===active);
 $('selected').textContent=current.name+' · Alvar '+active+
  (renderer?(visible.includes(current)?' shown. ':' hidden. ')+visible.length+' of 4 muscle layers visible.':' · source label only; 3D unavailable.');
 render();
}
function choose(id){
 if(!published.has(id))return;
 active=id;
 if(isolated)layers.find(m=>m.id===active).visible=true;
 display();
}
function mountLayers(){
 for(const m of layers){
  const li=document.createElement('li');li.className='layer';
  const caption=document.createElement('div'),button=document.createElement('button');
  button.type='button';button.dataset.select=String(m.id);
  const chip=document.createElement('span');chip.className='dot';chip.style.setProperty('--swatch','#'+m.colour.toString(16).padStart(6,'0'));
  chip.setAttribute('aria-hidden','true');button.append(chip,document.createTextNode(m.name));
  button.onclick=()=>choose(m.id);
  const code=document.createElement('small');code.textContent='Source '+m.id;
  caption.append(button,code);li.append(caption);
  const checkLabel=document.createElement('label');checkLabel.className='check';
  const check=document.createElement('input');check.type='checkbox';check.checked=true;check.setAttribute('aria-label','Show '+m.name);
  checkLabel.append(check,document.createTextNode(' Visible'));li.append(checkLabel);
  check.onchange=()=>{m.visible=check.checked;display();};
  const range=document.createElement('label');range.className='range';range.textContent='Opacity';
  const slider=document.createElement('input');slider.type='range';slider.min='10';slider.max='100';slider.value='100';slider.id='opacity-'+m.id;
  slider.setAttribute('aria-label',m.name+' opacity');
  slider.oninput=()=>{m.opacity=Number(slider.value);display();};
  const out=document.createElement('output');out.setAttribute('for',slider.id);
  range.append(slider,out);li.append(range);$('layers').append(li);
  Object.assign(m,{button,check,slider,out});
 }
}
function nativeSlice(slice){
 const width=slice.width,height=slice.height;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>500000)return;
 const pixels=decode(slice.data,Uint8Array);
 if(pixels.length!==width*height||pixels.some(x=>x>5))return;
 const canvas=$('slice');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const colours=[0x15314b,0xe6d8c6,...layers.map(m=>m.colour)];
 const image=ctx.createImageData(width,height);
 for(let i=0;i<pixels.length;i++)image.data.set(rgba(colours[pixels[i]]),i*4);
 ctx.putImageData(image,0,0);$('slice-figure').hidden=false;
 const present=new Set(pixels);
 $('slice-caption').textContent='Source plane '+slice.index+'. Visible here: '+
  (present.has(1)?'unnamed bone tissue; ':'')+layers.filter((x,i)=>present.has(i+2)).map(x=>x.name).join(', ')+'.';
}
function setView(key){
 const [name,axis,up]=sides[key];
 camera.up.set(...up);camera.zoom=1;
 controls.target.copy(focus);
 camera.position.copy(focus).add(new THREE.Vector3(...axis).normalize().multiplyScalar(extent*3));
 controls.update();camera.updateProjectionMatrix();
 $('active-view').textContent=name;
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===key));
 scale();render();
}
function scale(){
 const bar=$('scale');
 if(!camera)return;
 bar.style.width=Math.max(24,20*$('scene').clientWidth*camera.zoom/(camera.right-camera.left))+'px';
 // The visual length is exact; hide the bar rather than round its length up.
 bar.hidden=20*$('scene').clientWidth*camera.zoom/(camera.right-camera.left)<24;
}
function controls3D(enabled){
 for(const section of ['camera','bone-panel','compare-panel'])$(section).disabled=!enabled;
 for(const m of layers){m.check.disabled=!enabled;m.slider.disabled=!enabled;}
 $('isolate').disabled=$('all').disabled=$('frame-selected').disabled=!enabled;
}
function orbit(){
 try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});}
 catch{return false;}
 scene=new THREE.Scene();root=new THREE.Group();scene.add(root);
 // File array [superior,anterior,right] is re-ordered by the data exporter.
 // Same coordinate-basis reflection for all layers; Three applies normal matrix/front-face parity.
 root.scale.x=-1;
 const bounds=new THREE.Box3();
 for(const m of layers){
  m.object=mesh(m.raw,m.faces,m.colour,true);m.object.userData.id=m.id;
  root.add(m.object);
 }
 if(bone){
  // Only outward faces: preserve open crop ends without showing ghosts through them.
  bone.material.side=THREE.FrontSide;
  root.add(bone);bone.renderOrder=-1;
 }
 root.updateMatrixWorld(true);bounds.setFromObject(root);
 const sphere=bounds.getBoundingSphere(new THREE.Sphere());
 focus=sphere.center.clone();extent=sphere.radius;span=extent*1.02;
 camera=new THREE.OrthographicCamera(-span,span,span,-span,.2,extent*7);
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.16;
 const hemi=new THREE.HemisphereLight(0xf9fcff,0x9d8a81,1.6);
 const lights=[hemi];
 for(const [colour,intensity,position] of [
  [0xfff2e2,2.6,[-260,350,360]],[0xcce7ff,1.35,[315,125,110]],[0xffeadf,2.1,[10,245,-300]]
 ]){
  const light=new THREE.DirectionalLight(colour,intensity);light.position.set(...position);lights.push(light);
 }
 scene.add(...lights);
 $('scene').append(renderer.domElement);
 controls=new OrbitControls(camera,renderer.domElement);
 controls.enablePan=false;controls.minZoom=.55;controls.maxZoom=3;
 controls.addEventListener('change',()=>{scale();render();});
 controls.addEventListener('start',()=>{
  $('active-view').textContent='Free orbit';
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));
 });
 const resize=()=>{
  const {width,height}=$('scene').getBoundingClientRect();if(!width||!height)return;
  const aspect=width/height,fit=span/Math.min(1,aspect);
  camera.left=-fit*aspect;camera.right=fit*aspect;camera.top=fit;camera.bottom=-fit;
  camera.updateProjectionMatrix();renderer.setSize(width,height,false);scale();render();
 };
 new ResizeObserver(resize).observe($('scene'));
 renderer.domElement.addEventListener('webglcontextlost',event=>{
  event.preventDefault();sceneLost=true;controls3D(false);$('scale').hidden=true;
  say('Graphics context lost. Reload to retry. Source labels and plane remain available.');
 });
 renderer.domElement.addEventListener('pointerdown',e=>{pressed=[e.clientX,e.clientY];});
 renderer.domElement.addEventListener('click',e=>{
  if(!pressed||Math.hypot(e.clientX-pressed[0],e.clientY-pressed[1])>6)return;
  const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
  const hit=ray.intersectObjects(layers.filter(m=>m.object.visible).map(m=>m.object))[0];
  if(hit)choose(hit.object.userData.id);
 });
 setView('angle');resize();
 return true;
}

function turn(yaw){
 const offset=camera.position.clone().sub(controls.target);
 offset.applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
 camera.position.copy(controls.target).add(offset);
 $('active-view').textContent='Free orbit';document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed','false'));
 controls.update();render();
}
function frameSelected(){
 const selected=layers.find(m=>m.id===active);
 const sphere=new THREE.Box3().setFromObject(selected.object).getBoundingSphere(new THREE.Sphere());
 const offset=camera.position.clone().sub(controls.target);
 controls.target.copy(sphere.center);camera.position.copy(sphere.center).add(offset);
 camera.zoom=THREE.MathUtils.clamp(span/(Math.max(1,sphere.radius)*1.28),controls.minZoom,controls.maxZoom);
 camera.updateProjectionMatrix();controls.update();scale();render();
 say('Framed '+selected.name+' without rescaling the anatomy. Reset view restores the whole crop.');
}
function zoom(factor){
 camera.zoom=THREE.MathUtils.clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom);
 camera.updateProjectionMatrix();scale();render();
}
$('isolate').onclick=()=>{isolated=!isolated;if(isolated)layers.find(m=>m.id===active).visible=true;display();};
$('all').onclick=()=>{isolated=false;for(const m of layers)m.visible=true;display();};
$('frame-selected').onclick=frameSelected;
$('bone-visible').onchange=display;$('bone-opacity').oninput=display;
$('rotate-left').onclick=()=>turn(-.28);$('rotate-right').onclick=()=>turn(.28);
$('zoom-in').onclick=()=>zoom(1.25);$('zoom-out').onclick=()=>zoom(.8);$('reset').onclick=()=>setView('angle');
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>setView(b.dataset.view);
$('comparison').onchange=()=>{
 const smoothed=$('comparison').checked;
 for(const m of layers){
  const attr=m.object.geometry.attributes.position,values=attr.array,delta=comparisonDeltas[m.id];
  if(smoothed)for(let i=0;i<values.length;i++)values[i]=m.raw[i]+deltaScale*delta[i];else values.set(m.raw);
  attr.needsUpdate=true;m.object.geometry.computeVertexNormals();
 }
 $('mesh-state').textContent=smoothed?'Experimental vertex displacement ≤0.15 mm, not reviewed. No source voxels rewritten. Uncheck to restore exact raw coordinates.':'Raw muscle coordinates. Lighting and normals do not change the source geometry.';
 render();
};
$('load').onclick=async()=>{
 $('load').disabled=true;say('Loading checked local files…');
 try{
  const rr=await fetch('./native-context-receipt.json',{cache:'no-store',redirect:'error'});
  if(!rr.ok)throw Error('Missing receipt');
  const receipt=await rr.json();
  if(receipt.clinicalApproval!==false||receipt.v1AssetSHA256!==actualBase||!/^[a-f0-9]{64}$/.test(receipt.contextAssetSHA256))throw Error('Unexpected receipt');
  const [raw,context]=await Promise.all([localCut('./shoulder-review.json.gz',actualBase),localCut('./native-context.json.gz',receipt.contextAssetSHA256)]);
  if(raw.version!=='alvar-17.0.0'||context.kind!=='alvar-v17-native-context-v2'||context.baselineSha256!==actualBase||
     raw.meshes?.length!==4||!Number.isFinite(context.halfVoxelMm)||Math.abs(context.halfVoxelMm-.2558)>.001||
     context.deltaMm!==.0025)throw Error('Unexpected cut');
  deltaScale=context.deltaMm;
  const ids=new Set();
  layers=raw.meshes.map(m=>{
   if(ids.has(m.id)||published.get(m.id)?.name!==m.name)throw Error('Unexpected source ID');
   ids.add(m.id);
   const p=decode(m.position,Float32Array),f=decode(m.indices,Uint32Array);
   validateMesh(p,f);
   const delta=decode(context.comparison[String(m.id)],Int8Array);
   if(delta.length!==p.length)throw Error('Comparison length differs');
   for(let k=0;k<delta.length;k+=3)if(deltaScale*Math.hypot(delta[k],delta[k+1],delta[k+2])>.15001)throw Error('Comparison exceeds bound');
   comparisonDeltas[m.id]=delta;
   return {id:m.id,name:m.name,colour:published.get(m.id).colour,raw:p,faces:f,opacity:100,visible:true};
  });
  const grid=decode(context.bone.positionGrid,Int16Array),index=decode(context.bone.indices,Uint32Array);
  const points=Float32Array.from(grid,x=>x*context.halfVoxelMm);
  validateMesh(points,index);
  $('workspace').hidden=false;mountLayers();nativeSlice(raw.tissueContext);
  bone=mesh(points,index,0xe5d4bc,false);
  const ok=orbit();controls3D(ok);
  if(!ok){
   $('source-slice').open=true;
   $('scene-note').textContent='3D is unavailable on this device. Use the source plane and labels below.';
  }
  display();
  say(ok?'Local anatomy study loaded. Unreviewed geometry.':'Labels and source plane ready; no 3D renderer.');
  layers[0].button.focus();
 }catch(error){
  $('workspace').hidden=true;$('load').disabled=false;
  $('layers').replaceChildren();say('Unable to verify or load the local files. Check the folder and open via the server in START-HERE.txt.');
 }
};
