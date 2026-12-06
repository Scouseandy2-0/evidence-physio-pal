import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import {notes,topicNames,anatomySources,functionContext} from './teaching-notes.js';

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
 right:['Right lateral',[-1,0,0],[0,1,0]],medial:['Medial',[1,0,0],[0,1,0]],
 top:['Superior',[0,1,0],[0,0,-1]],bottom:['Inferior',[0,-1,0],[0,0,1]]
};
const rgba=c=>[(c>>16)&255,(c>>8)&255,c&255,255];
let layers=[],bone,active=121,isolated=false,scene,renderer,camera,controls,root,focus,extent,span;
let pressed=null,sceneLost=false,mode='original',busy=false,hovered=null,lastTouch=null;
let flight=0,hoverDue=0,touchGesture=false;const touches=new Set();
const emphasisBlue=0x105bff,blueGlow=0x0745cf,mute=new THREE.Color(0x988c8e);
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
let surfaceTrial=null,surfaceActive=false,boneBase=null;
const v4SurfaceHash='cdd969f0539503f4e946f0974e6253356c0d6ad386e44fb74d1728aa9cebc877';
const naturalColours={121:0x9d493b,56:0x8a4338,107:0xa35042,123:0x7c3935};
const edgeHash='42766ad37711b53bd385e5c6025825057e9ae93a9512ec3cbd337ac8f81b0e42';
const edgeSelect=$('edge-view');
let edgeMode='off', edgeVariants=null;
const splitEdge=()=>edgeMode!=='off'&&edgeMode!=='single';
function edgePaneWidth(w){return splitEdge()?Math.floor(w/2):w;}
let muscleFocus,wholeFocus,muscleSpan,wholeSpan,resizeFit,shownTeaching;
const originalBoneHash='1108a691e4618233efce88049556ca1df773196e106632f2b7bc9a9aacad1ecf';
const lightBoneHash='ca7cfbcc4ed9875d2d1b55fb1ce6a1e6efa65b320c5599dc86b2d7eee6c5cde4';
const render=()=>{
 if(!renderer||sceneLost)return;
 const m=new THREE.Matrix4().makeRotationFromQuaternion(camera.quaternion.clone().invert());
 const flip=new THREE.Matrix4().makeScale(1,-1,1);
 m.premultiply(flip).multiply(flip);
 $('cube').style.transform='matrix3d('+m.elements.join(',')+')';
 const layer=layers.find(m=>m.id===107);
 if(!splitEdge()||!edgeVariants){renderer.render(scene,camera);return;}
 const {x:w,y:h}=renderer.getSize(new THREE.Vector2()), pane=edgePaneWidth(w);
 const saved=layer.object.geometry;
 try{
  renderer.clear();
  renderer.setScissorTest(true);
  layer.object.geometry=edgeVariants.raw;
  renderer.setViewport(0,0,pane,h);renderer.setScissor(0,0,pane,h);renderer.render(scene,camera);
  layer.object.geometry=edgeVariants[edgeMode];
  renderer.setViewport(w-pane,0,pane,h);renderer.setScissor(w-pane,0,pane,h);renderer.render(scene,camera);
 }finally{
  layer.object.geometry=saved;
  renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);
 }
};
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
function updateTeaching(current){
 const id=current?.id??null;
 if(shownTeaching===id)return;
 shownTeaching=id;
 if(!current){
  $('scene-ident').textContent='No muscle selected';
  $('teaching-title').textContent='Choose a muscle to see its draft notes';
  for(const key of ['anatomy-notes','function-notes','anatomy-sources'])$(key).replaceChildren();
  return;
 }
 $('scene-ident').textContent=current.name+' · source '+current.id;
 $('teaching-title').textContent=current.name+' reference notes';
 const sections=[],functions=[],used=new Set();
 const rows=[...notes[current.id].rows,...functionContext[current.id]];
 rows.forEach(([summary,sources,extraTitle],i)=>{
  const section=document.createElement('div'),term=document.createElement('dt'),definition=document.createElement('dd');
  term.textContent=extraTitle??(i===3?'Primary actions':topicNames[i]);definition.textContent=summary+' ';
  for(const id of sources){
   const src=anatomySources.find(source=>source.id===id);used.add(src);
   const link=document.createElement('a');link.href=src.href;link.textContent='['+id+']';link.target='_blank';link.rel='noopener noreferrer';
   definition.append(link,document.createTextNode(' '));
  }
  section.append(term,definition);(i<3?sections:functions).push(section);
 });
 $('anatomy-notes').replaceChildren(...sections);
 $('function-notes').replaceChildren(...functions);
 $('anatomy-sources').replaceChildren(...[...used].map(src=>{
  const row=document.createElement('li'),link=document.createElement('a');
  link.href=src.href;link.textContent=src.label;link.target='_blank';link.rel='noopener noreferrer';row.append(link);return row;
 }));
}
function display(){
 const visible=layers.filter(x=>x.visible&&(!isolated||x.id===active));
 const highlight=$('blue-highlight').checked&&active!==null;
 $('isolate').setAttribute('aria-pressed',String(isolated));
 for(const m of layers){
  m.button.setAttribute('aria-pressed',String(m.id===active));m.check.checked=m.visible;
  m.out.value=m.opacity+'%';
  const colour=$('palette').value==='natural'?naturalColours[m.id]:m.colour;
  const selected=m.id===active,showBlue=highlight&&selected;
  m.chip.style.setProperty('--swatch','#'+(showBlue?emphasisBlue:colour).toString(16).padStart(6,'0'));
  if(m.object){
   m.object.visible=visible.includes(m);
   m.object.material.color.setHex(showBlue?emphasisBlue:colour);
   if(highlight&&!selected)m.object.material.color.lerp(mute,.16);
   m.object.material.emissive.setHex(showBlue?blueGlow:selected?colour:0x000000);
   m.object.material.emissiveIntensity=showBlue?.42:selected?.21:0;
   setOpacity(m.object,m.opacity/100);
  }
 }
 if(bone){
  bone.visible=$('bone-visible').checked;setOpacity(bone,Number($('bone-opacity').value)/100);
  bone.material.color.setHex($('palette').value==='natural'?0xe6d3b6:0xe3d1bc);
  $('bone-output').value=$('bone-opacity').value+'%';
 }
 const current=layers.find(m=>m.id===active);
 updateTeaching(current);
 $('selected').textContent=(current?current.name+' · Alvar '+active+(highlight&&visible.includes(current)?' · blue selected':''):'No muscle selected')+
  (renderer?'. '+visible.length+' of 4 muscle layers visible.':' · source labels only; 3D unavailable.');
 $('deselect').disabled=!current;
 $('frame-selected').disabled=!current||!renderer||sceneLost;
 $('isolate').disabled=!current||!renderer||sceneLost;
 render();
}
function choose(id){
 if(id!==null&&!published.has(id))return;
 const changed=active!==id;active=id;
 if(id===null)isolated=false;
 else if(isolated)layers.find(m=>m.id===active).visible=true;
 display();
 if(id!==null&&changed&&renderer&&$('auto-frame').checked)frameSelected();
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
  Object.assign(m,{button,chip,check,slider,out});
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
function viewButtonState(key,title){
 $('active-view').textContent=title;
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===key));
}
function moveCamera(target,position,up,zoom,smooth=true){
 const token=++flight;
 const pose=camera.clone();pose.position.copy(position);pose.up.copy(up);pose.lookAt(target);
 if(!smooth||reduceMotion.matches){
  controls.target.copy(target);camera.position.copy(position);camera.up.copy(up);camera.zoom=zoom;
  controls.update();camera.updateProjectionMatrix();scale();render();return;
 }
 const from=controls.target.clone(),q=camera.quaternion.clone(),distance=camera.position.distanceTo(from),now=performance.now(),zoom0=camera.zoom;
 function frame(tick){
  if(token!==flight||sceneLost)return;
  const t=Math.min(1,(tick-now)/240),ease=t*t*(3-2*t);
  controls.target.copy(from).lerp(target,ease);
  camera.quaternion.copy(q).slerp(pose.quaternion,ease);
  camera.position.copy(new THREE.Vector3(0,0,1).applyQuaternion(camera.quaternion).multiplyScalar(THREE.MathUtils.lerp(distance,position.distanceTo(target),ease))).add(controls.target);
  camera.zoom=THREE.MathUtils.lerp(zoom0,zoom,ease);
  camera.updateProjectionMatrix();scale();render();
  if(t<1)requestAnimationFrame(frame);
  else{camera.up.copy(up);controls.update();}
 }
 requestAnimationFrame(frame);
}
function setView(key,whole=false,smooth=true){
 const [name,axis,up]=sides[key];
 focus=whole?wholeFocus:muscleFocus;span=whole?wholeSpan:muscleSpan;
 resizeFit?.();
 const position=focus.clone().add(new THREE.Vector3(...axis).normalize().multiplyScalar(extent*3));
 moveCamera(focus,position,new THREE.Vector3(...up),1,smooth);
 viewButtonState(key,whole?'Whole crop':name);
}
function scale(){
 const bar=$('scale');
 if(!camera)return;
 bar.style.width=Math.max(24,20*edgePaneWidth($('scene').clientWidth)*camera.zoom/(camera.right-camera.left))+'px';
 // The visual length is exact; hide the bar rather than round its length up.
 bar.hidden=20*edgePaneWidth($('scene').clientWidth)*camera.zoom/(camera.right-camera.left)<24;
}
function controls3D(enabled){
 for(const section of ['camera','bone-panel','compare-panel','edge-panel'])$(section).disabled=!enabled;
 for(const m of layers){m.check.disabled=!enabled;m.slider.disabled=!enabled;}
 $('isolate').disabled=$('all').disabled=$('frame-selected').disabled=$('measure').disabled=$('fullscreen').disabled=!enabled;
 $('cube-shell').hidden=!enabled;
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
  const rim={value:0};m.hoverRim=rim;
  const material=m.object.material;
  material.onBeforeCompile=shader=>{
   shader.uniforms.reviewHover=rim;
   shader.fragmentShader='uniform float reviewHover;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
    'outgoingLight += vec3(0.24,0.55,0.98) * pow(1.0 - abs(normal.z), 3.0) * reviewHover;\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey=()=> 'isolated-v5-rim';
  root.add(m.object);
 }
 root.updateMatrixWorld(true);bounds.setFromObject(root);
 const muscleBounds=bounds.getBoundingSphere(new THREE.Sphere());
 if(bone){
  // Only outward faces: preserve open crop ends without showing ghosts through them.
  bone.material.side=THREE.FrontSide;
  root.add(bone);bone.renderOrder=-1;
 }
 root.updateMatrixWorld(true);bounds.setFromObject(root);
 const sphere=bounds.getBoundingSphere(new THREE.Sphere());
 muscleFocus=muscleBounds.center.clone();muscleSpan=muscleBounds.radius*1.23;
 wholeFocus=sphere.center.clone();wholeSpan=sphere.radius*1.08;
 focus=muscleFocus;extent=sphere.radius;span=muscleSpan;
 camera=new THREE.OrthographicCamera(-span,span,span,-span,.2,extent*7);
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.1;
 const hemi=new THREE.HemisphereLight(0xf7fbff,0x8e7770,1.3);
 const lights=[hemi];
 for(const [colour,intensity,position] of [
  [0xfff5e5,2.85,[-310,370,340]],[0xd7eaff,1.18,[350,135,115]],[0xffefe3,1.95,[-50,245,-330]]
 ]){
  const light=new THREE.DirectionalLight(colour,intensity);light.position.set(...position);lights.push(light);
 }
 scene.add(...lights);
 $('scene').append(renderer.domElement);
 controls=new OrbitControls(camera,renderer.domElement);
 controls.enablePan=true;controls.minZoom=.55;controls.maxZoom=3;
 controls.addEventListener('change',()=>{scale();render();});
 controls.addEventListener('start',()=>{flight++;setHover(null);viewButtonState(null,'Free orbit');});
 const resize=()=>{
  const {width,height}=$('scene').getBoundingClientRect();if(!width||!height)return;
  const aspect=edgePaneWidth(Math.floor(width))/height,fit=span/Math.min(1,aspect);
  camera.left=-fit*aspect;camera.right=fit*aspect;camera.top=fit;camera.bottom=-fit;
  camera.updateProjectionMatrix();renderer.setSize(width,height,false);scale();render();
 };
 resizeFit=resize;new ResizeObserver(resize).observe($('scene'));
 renderer.domElement.addEventListener('webglcontextlost',event=>{
  event.preventDefault();sceneLost=true;controls3D(false);$('scale').hidden=true;
  say('Graphics context lost. Reload to retry. Source labels and plane remain available.');
 });
 const canvas=renderer.domElement,ray=new THREE.Raycaster();
 const point=(e)=>{
  const r=canvas.getBoundingClientRect();
  const x=e.clientX-r.left,pane=splitEdge()?r.width/2:r.width,right=splitEdge()&&x>=pane;
  ray.setFromCamera(new THREE.Vector2(2*(x-(right?pane:0))/pane-1,1-2*(e.clientY-r.top)/r.height),camera);
  const layer=layers.find(m=>m.id===107), saved=layer.object.geometry;
  try{
   if(splitEdge())layer.object.geometry=right?edgeVariants[edgeMode]:edgeVariants.raw;
   return ray.intersectObjects(layers.filter(m=>m.object.visible).map(m=>m.object))[0]?.object.userData.id??null;
  }finally{layer.object.geometry=saved;}
 };
 canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'){touches.add(e.pointerId);if(touches.size>1){touchGesture=true;lastTouch=null;}}
  pressed=[e.clientX,e.clientY,e.pointerId];
 });
 canvas.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);if(!touches.size)touchGesture=false;pressed=null;lastTouch=null;});
 canvas.addEventListener('pointerup',e=>{
  if(e.pointerType==='touch'){touches.delete(e.pointerId);if(touchGesture){if(!touches.size)touchGesture=false;pressed=null;return;}}
  if(!pressed||e.pointerId!==pressed[2]||e.button!==0||Math.hypot(e.clientX-pressed[0],e.clientY-pressed[1])>8){pressed=null;return;}
  pressed=null;const id=point(e);
  choose(id);
  if(e.pointerType==='touch'){
   const now=performance.now();
   if(id!==null&&lastTouch?.id===id&&now-lastTouch.at<340&&Math.hypot(e.clientX-lastTouch.x,e.clientY-lastTouch.y)<35){
    frameSelected();lastTouch=null;
   }else lastTouch={id,at:now,x:e.clientX,y:e.clientY};
  }
 });
 canvas.addEventListener('dblclick',e=>{const id=point(e);if(id!==null){choose(id);frameSelected();}});
 canvas.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||e.buttons||!finePointer.matches||performance.now()<hoverDue)return;
  hoverDue=performance.now()+90;setHover(point(e));
 });
 canvas.addEventListener('pointerleave',()=>setHover(null));
 setView('angle',false,false);resize();
 return true;
}

function setHover(id){
 if(hovered===id)return;
 hovered=id;
 for(const m of layers)if(m.hoverRim)m.hoverRim.value=m.id===id?.72:0;
 $('scene').classList.toggle('has-hover',id!==null);
 render();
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
 if(!selected?.object||!renderer)return;
 const sphere=new THREE.Box3().setFromObject(selected.object).getBoundingSphere(new THREE.Sphere());
 const offset=camera.position.clone().sub(controls.target);
 const zoom=THREE.MathUtils.clamp(span/(Math.max(1,sphere.radius)*1.28),controls.minZoom,controls.maxZoom);
 moveCamera(sphere.center,sphere.center.clone().add(offset),camera.up.clone(),zoom);
 say('Framed '+selected.name+' without rescaling the anatomy.');
}
function zoom(factor){
 camera.zoom=THREE.MathUtils.clamp(camera.zoom*factor,controls.minZoom,controls.maxZoom);
 camera.updateProjectionMatrix();scale();render();
}
$('isolate').onclick=()=>{isolated=!isolated;if(isolated)layers.find(m=>m.id===active).visible=true;display();};
$('all').onclick=()=>{isolated=false;for(const m of layers)m.visible=true;display();};
$('frame-selected').onclick=frameSelected;
$('whole-crop').onclick=()=>setView('angle',true);
$('bone-only').onclick=()=>{isolated=false;for(const m of layers)m.visible=false;$('bone-visible').checked=true;display();};
$('hide-bone').onclick=()=>{isolated=false;for(const m of layers)m.visible=true;$('bone-visible').checked=false;display();};
$('bone-visible').onchange=display;$('bone-opacity').oninput=display;
$('palette').onchange=display;
$('solid-bone').onclick=()=>{$('bone-opacity').value='100';$('bone-visible').checked=true;display();};
$('rotate-left').onclick=()=>turn(-.28);$('rotate-right').onclick=()=>turn(.28);
$('blue-highlight').onchange=display;
$('dark-view').onchange=()=>$('scene').classList.toggle('dark',$('dark-view').checked);
$('deselect').onclick=()=>choose(null);
$('dock-toggle').onclick=()=>{
 const hidden=$('workspace').classList.toggle('panels-hidden');
 $('dock-toggle').setAttribute('aria-expanded',String(!hidden));
 $('dock-toggle').textContent=hidden?'Show panels':'Hide panels';
};
$('zoom-in').onclick=()=>zoom(1.25);$('zoom-out').onclick=()=>zoom(.8);
$('reset').onclick=()=>{
 if(!renderer||busy||measuring)return;
 if(surfaceActive)showTrial(false);
 if(edgeMode!=='off')applyEdge('off');
 for(const m of layers){m.visible=true;m.opacity=100;m.slider.value='100';}
 $('bone-visible').checked=true;$('bone-opacity').value='58';
 $('palette').value='id';$('blue-highlight').checked=true;$('dark-view').checked=false;$('auto-frame').checked=false;
 $('dark-view').onchange();setHover(null);choose(null);setView('angle',false,false);
 say('Viewer reset. The loaded bone detail mode and fullscreen choice stay as they were.');
};
for(const b of document.querySelectorAll('[data-view],[data-pose]'))b.onclick=()=>setView(b.dataset.view||b.dataset.pose);
function frameFingerprint(){
 return JSON.stringify([camera.position.toArray(),camera.quaternion.toArray(),camera.projectionMatrix.elements,
  controls.target.toArray(),$('scene').clientWidth,$('scene').clientHeight,$('palette').value,$('blue-highlight').checked,$('dark-view').checked,mode]);
}
function memoryEstimate(){
 if(!renderer||!bone)return;
 const arrays=new Set([boneBase,...layers.map(x=>x.raw)]);
 for(const o of [bone,...layers.map(x=>x.object)]){
  arrays.add(o.geometry.index.array);
  for(const attr of Object.values(o.geometry.attributes))arrays.add(attr.array);
 }
 if(edgeVariants)for(const g of Object.values(edgeVariants))for(const attr of Object.values(g.attributes))arrays.add(attr.array);
 if(surfaceTrial)for(const delta of Object.values(surfaceTrial))arrays.add(delta);
 const bytes=[...arrays].reduce((acc,v)=>acc+(v?.byteLength??0),0);
 $('memory-note').dataset.bytes=bytes;
 $('memory-note').textContent=(bytes/1048576).toFixed(1)+' MiB tracked CPU mesh arrays; excludes temporary parsing buffers, browser/GPU memory and other overhead.';
}
function applyEdge(value){
 const layer=layers.find(m=>m.id===107);
 if(edgeVariants)layer.object.geometry=value==='single'?edgeVariants.combined:edgeVariants.raw;
 edgeMode=value;edgeSelect.value=value;
 $('edge-labels').hidden=!splitEdge();
 $('scene').classList.toggle('edge-split',splitEdge());
 $('edge-b').textContent={geometry:'B · Geometry trial',normals:'B · Shading trial',combined:'B · Geometry + shading'}[value]??'';
 $('edge-status').textContent=value==='single'?'Experimental geometry and normals on right subscapularis. Should not be treated as anatomical correction.':
  'Both panes use the same camera, scale, light, opacity and selection. Only right subscapularis differs. Labelled fragments are not removed.';
 updateMode();resizeFit?.();memoryEstimate();
}
async function prepareEdge(){
 const layer=layers.find(m=>m.id===107),raw=layer.object.geometry;
 const d=await localCut('./edge-trial.json.gz',edgeHash);
 if(d.kind!=='alvar-edge-review-107'||d.parent!==actualBase)throw Error('Unexpected edge trial');
 const delta=decode(d.delta,Int16Array),a=decode(d.normals.raw,Int16Array),b=decode(d.normals.trial,Int16Array);
 if([delta,a,b].some(x=>x.length!==layer.raw.length))throw Error('Mismatched edge trial length');
 for(let i=0;i<delta.length;i+=3)if(Math.hypot(delta[i],delta[i+1],delta[i+2])>121)throw Error('Edge trial overflow');
 function derived(p,normal){
  const g=new THREE.BufferGeometry();
  g.setIndex(raw.index);g.setAttribute('position',new THREE.BufferAttribute(p,3));
  if(normal)g.setAttribute('normal',new THREE.BufferAttribute(Float32Array.from(normal,x=>x/32767),3));
  else g.computeVertexNormals();
  g.computeBoundingSphere();return g;
 }
 const trial=Float32Array.from(layer.raw,(x,i)=>x+.001*delta[i]);
 return {raw,geometry:derived(trial,null),normals:derived(layer.raw,a),combined:derived(trial,b)};
}
edgeSelect.onchange=async()=>{
 if(!renderer||busy||sceneLost||measuring)return;
 const next=edgeSelect.value;
 if(next==='off'){applyEdge('off');return;}
 busy=true;updateMode();
 try{
  if(surfaceActive)showTrial(false);
  edgeVariants??=await prepareEdge();setHover(null);applyEdge(next);
 }catch{applyEdge('off');$('edge-status').textContent='Could not verify the local trial; original geometry stays visible.';}
 finally{busy=false;updateMode();}
};
$('edge-inspect').onclick=()=>{
 if(!renderer||sceneLost||busy||measuring)return;
 const layer=layers.find(m=>m.id===107);
 layer.visible=true;$('bone-visible').checked=false;
 choose(107); if(!isolated)$('isolate').click(); else display();
 setView('front',false,false);frameSelected();
};

function showTrial(enabled){
 const before=frameFingerprint();
 for(const [id,object,raw] of [['bone',bone,boneBase],...layers.map(m=>[m.id,m.object,m.raw])]){
  const attr=object.geometry.attributes.position,delta=surfaceTrial?.[id];
  attr.array.set(raw);
  if(enabled&&delta)for(let i=0;i<attr.array.length;i++)attr.array[i]+=delta[i]*.001;
  attr.needsUpdate=true;object.geometry.computeVertexNormals();
 }
 surfaceActive=enabled;
 $('comparison').checked=enabled;
 const note=$('mesh-state');
 note.dataset.sameFrame=String(before===frameFingerprint());
 note.textContent=enabled?'B · Experimental surface trial. At most 0.160 mm measured vertex motion; source voxels unchanged.':'A · Original surfaces. The switch holds camera, lights, scale and colours.';
 render();memoryEstimate();
}
$('comparison').onchange=async()=>{
 if(!renderer||mode!=='original'||sceneLost||busy||measuring)return;
 if(!$('comparison').checked){showTrial(false);return;}
 busy=true;updateMode();
 try{
  if(!surfaceTrial){
   const data=await localCut('./v4-surfaces.json.gz',v4SurfaceHash);
   if(data.kind!=='alvar-v4-shape-trial'||data.rawHash!==actualBase||data.contextHash!==originalBoneHash||data.unit!==.001)throw Error('Unexpected trial');
   const parsed={};
   for(const [id,raw] of [['bone',boneBase],...layers.map(x=>[x.id,x.raw])]){
    const delta=decode(data.variants[id],Int16Array);
    if(delta.length!==raw.length)throw Error('Trial length mismatch');
    for(let i=0;i<delta.length;i+=3)if(Math.hypot(delta[i],delta[i+1],delta[i+2])>160.001)throw Error('Trial displacement exceeds guard');
    parsed[id]=delta;
   }
   surfaceTrial=parsed;
  }
  showTrial(true);
 }catch{showTrial(false);say('Could not verify the V4 trial; original geometry remains visible.');}
 finally{busy=false;updateMode();}
};
async function contextFor(requested){
 const detailed=requested==='original';
 const context=await localCut(detailed?'./native-context.json.gz':'./lighter-bone.json.gz',detailed?originalBoneHash:lightBoneHash);
 if(context.kind!==(detailed?'alvar-v17-native-context-v2':'alvar-v3-bone-light-review')||
    (detailed?context.baselineSha256!==actualBase:context.sourceHash!==originalBoneHash)||
    !Number.isFinite(context.halfVoxelMm)||Math.abs(context.halfVoxelMm-.2558)>.001)throw Error('Unexpected native context');
 return context;
}
function createBone(context){
 const grid=decode(context.bone.positionGrid,Int16Array),index=decode(context.bone.indices,Uint32Array);
 const points=Float32Array.from(grid,x=>x*context.halfVoxelMm);
 return mesh(points,index,0xe3d1b4,false);
}
function updateMode(){
 const isOriginal=mode==='original';
 $('bone-mode').textContent=isOriginal?'Original bone geometry · full detail.':'Experimental lighter bone · measured approximation, not an anatomical clearance.';
 $('detail-raw').disabled=isOriginal||busy;$('detail-light').disabled=!isOriginal||busy;
 $('comparison').disabled=!isOriginal||busy||sceneLost||!renderer||edgeMode!=='off';
 edgeSelect.disabled=busy||sceneLost||!renderer;
 $('edge-inspect').disabled=edgeSelect.disabled;
 $('measure').disabled=busy||sceneLost||!renderer||edgeMode!=='off';
}
async function switchBone(requested){
 if(busy||measuring||mode===requested||!renderer)return;
 busy=true;updateMode();
 try{
  const data=await contextFor(requested),newBone=createBone(data);
  if(surfaceActive)showTrial(false);
  const old=bone.geometry;bone.geometry=newBone.geometry;old.dispose();newBone.material.dispose();
  boneBase=bone.geometry.attributes.position.array.slice();
  mode=requested;memoryEstimate();
  $('mesh-state').textContent=mode==='original'?'A · Original surfaces. Toggle B for fixed-camera comparison.':'Lighter bone is the separate V3 tessellation trial. Choose Original bone to compare surface smoothing.';
  say('Loaded '+(requested==='original'?'original':'lighter')+' bone. Muscle positions and current camera retained.');display();
 }catch{say('Could not verify the requested bone file. Kept the current view.');}
 finally{busy=false;updateMode();}
}
$('detail-raw').onclick=()=>switchBone('original');$('detail-light').onclick=()=>switchBone('lighter');
async function loadStudio(initial){
 $('load').disabled=$('load-light').disabled=true;say('Loading checked local files…');const start=performance.now();
 mode=initial;
 try{
  const rr=await fetch('./native-context-receipt.json',{cache:'no-store',redirect:'error'});
  if(!rr.ok)throw Error('Missing receipt');
  const receipt=await rr.json();
  if(receipt.clinicalApproval!==false||receipt.v1AssetSHA256!==actualBase||!/^[a-f0-9]{64}$/.test(receipt.contextAssetSHA256))throw Error('Unexpected receipt');
  const [raw,context]=await Promise.all([localCut('./shoulder-review.json.gz',actualBase),contextFor(initial)]);
  if(raw.version!=='alvar-17.0.0'||raw.meshes?.length!==4)throw Error('Unexpected raw mesh');
  const ids=new Set();
  layers=raw.meshes.map(m=>{
   if(ids.has(m.id)||published.get(m.id)?.name!==m.name)throw Error('Unexpected source ID');
   ids.add(m.id);
   const p=decode(m.position,Float32Array),f=decode(m.indices,Uint32Array);
   validateMesh(p,f);
   return {id:m.id,name:m.name,colour:published.get(m.id).colour,raw:p,faces:f,opacity:100,visible:true};
  });
  $('workspace').hidden=false;mountLayers();nativeSlice(raw.tissueContext);
  bone=createBone(context);boneBase=bone.geometry.attributes.position.array.slice();
  const ok=orbit();controls3D(ok);
  if(!ok){
   $('source-slice').open=true;
   $('scene-note').textContent='3D is unavailable on this device. Use the source plane and labels below.';
  }
  display();updateMode();memoryEstimate();
  if(mode==='lighter')$('mesh-state').textContent='Lighter bone is the separate V3 tessellation trial. Choose Original bone to compare surface smoothing.';
  const ms=Math.round(performance.now()-start);
  $('status').dataset.readyMs=ms;
  say(ok?'Local anatomy study loaded in '+ms+' ms. Unreviewed geometry.':'Labels and source plane ready; no 3D renderer.');
  layers[0].button.focus();
 }catch(error){
  $('workspace').hidden=true;$('load').disabled=$('load-light').disabled=false;
  $('layers').replaceChildren();say('Unable to verify or load the local files. Check the folder and open via the server in START-HERE.txt.');
 }
}
$('load').onclick=()=>loadStudio('original');$('load-light').onclick=()=>loadStudio('lighter');

let measuring=false;
$('measure').onclick=async()=>{
 if(measuring||busy||sceneLost||!renderer||edgeMode!=='off')return;
 measuring=true;const button=$('measure'),info=$('bench-state');
 button.disabled=true;
 const old=camera.position.clone(),offset=old.clone().sub(controls.target),times=[],intervals=[],currentMode=mode;let previous;const frames=12;
 try{
  const axis=new THREE.Vector3(0,1,0),gl=renderer.getContext();
  info.textContent='Measuring 12 frames. Leave the view still until done…';
  for(let frame=0;frame<frames&&!sceneLost;frame++){
   const tick=await new Promise(requestAnimationFrame);
   if(previous!==undefined)intervals.push(tick-previous);previous=tick;
   const start=performance.now();
   camera.position.copy(controls.target).add(offset.clone().applyAxisAngle(axis,frame*2*Math.PI/frames));
   camera.lookAt(controls.target);renderer.render(scene,camera);gl.finish();
   times.push(performance.now()-start);
  }
  if(times.length!==frames){info.textContent='Graphics context lost during the test.';return;}
  times.sort((a,b)=>a-b);intervals.sort((a,b)=>a-b);
  const p95=values=>values[Math.ceil(values.length*.95)-1];
  info.textContent=currentMode+' bone · '+renderer.info.render.triangles.toLocaleString('en-GB')+
   ' triangles drawn · median frame interval '+intervals[5].toFixed(1)+' ms · p95 '+p95(intervals).toFixed(1)+' ms. This is this browser only.';
  Object.assign(info.dataset,{median:intervals[5],p95:p95(intervals),submitMedian:times[5],triangles:renderer.info.render.triangles,mode:currentMode});
 }finally{camera.position.copy(old);controls.update();render();measuring=false;button.disabled=sceneLost;}
};

const panel=$('workspace'),full=$('fullscreen');
let expanded=false,hiddenSiblings=[],previousOverflow='';
function syncFull(){
 const active=expanded||document.fullscreenElement===panel;
 full.setAttribute('aria-pressed',String(active));
 full.textContent=active?'Exit full screen':'Full screen';
}
function closeExpanded(){
 if(!expanded)return;
 expanded=false;panel.classList.remove('is-expanded');
 for(const [node,wasInert] of hiddenSiblings)node.inert=wasInert;
 hiddenSiblings=[];document.body.style.overflow=previousOverflow;syncFull();full.focus();
}
function useExpanded(){
 expanded=true;previousOverflow=document.body.style.overflow;
 for(let node=panel;node&&node!==document.body;node=node.parentElement)
  for(const sibling of node.parentElement.children)if(sibling!==node){
   hiddenSiblings.push([sibling,sibling.inert]);sibling.inert=true;
  }
 document.body.style.overflow='hidden';panel.classList.add('is-expanded');syncFull();full.focus();
}
full.onclick=async()=>{
 if(expanded){closeExpanded();return;}
 if(document.fullscreenElement===panel){await document.exitFullscreen();return;}
 try{
  if(typeof panel.requestFullscreen!=='function')throw Error('Use in-page alternative');
  await panel.requestFullscreen();syncFull();
 }catch{useExpanded();}
};
document.addEventListener('fullscreenchange',syncFull);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded){e.preventDefault();closeExpanded();}});
