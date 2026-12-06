const $=id=>document.getElementById(id);
const gaps=__GAP_WITNESSES__;
const [shapeHash, compressedLimit]=['__NATIVE_HASH__',8*1024*1024];
let data,vox,flags,pos,selected;
const views=[
 {name:'Axial',a:0,x:2,y:1,xText:'Right increases →',yText:'Anterior increases ↓'},
 {name:'Sagittal',a:2,x:1,y:0,xText:'Anterior increases →',yText:'Superior increases ↑'},
 {name:'Coronal',a:1,x:2,y:0,xText:'Right increases →',yText:'Superior increases ↑'}
];
const mark=[[38,124,255],[255,163,68],[235,120,255],[85,215,202]];
const arr=(raw)=>Uint8Array.from(atob(raw),c=>c.charCodeAt(0));
const offset=p=>(p[0]*data.shape[1]+p[1])*data.shape[2]+p[2];

function unpack(encoded,n,T){
 const raw=arr(encoded);
 if(!raw.length||raw.length%4||raw.length>n*4)throw Error('Invalid voxel runs');
 const d=new DataView(raw.buffer), out=new T(n);let at=0;
 for(let i=0;i<raw.length;i+=4){
  const value=d.getUint16(i,true),count=d.getUint16(i+2,true);
  if(!count||at+count>n||(T===Uint8Array&&value>4))throw Error('Invalid run');
  out.fill(value,at,at+count);at+=count;
 }
 if(at!==n)throw Error('Incomplete source crop');
 return out;
}
async function load(){
 const res=await fetch('./native-cuff.json.gz',{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!res.ok)throw Error('Source payload not found');
 const source=await res.arrayBuffer();
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',source)),x=>x.toString(16).padStart(2,'0')).join('');
 if(source.byteLength>compressedLimit||sha!==shapeHash)throw Error('Source payload did not match the pinned hash');
 const reader=new Blob([source]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const decoder=new TextDecoder('utf-8',{fatal:true});let body='',n=0;
 for(;;){const {value,done}=await reader.read();if(done)break;n+=value.length;
  if(n>52*1024*1024){await reader.cancel();throw Error('Source exceeds review limit');}
  body+=decoder.decode(value,{stream:true});
 }
 data=JSON.parse(body+decoder.decode());
 if(data.shape?.length!==3||data.shape.some(x=>!Number.isInteger(x)||x<2||x>420))throw Error('Invalid crop');
 const size=data.shape.reduce((a,b)=>a*b,1),packed=unpack(data.bytes,size,Uint16Array);
 flags=unpack(data.flags,size,Uint8Array);
 vox=packed; delete data.bytes; delete data.flags;
 for(const v of views){
  const panel=document.createElement('section'),h=document.createElement('h2'),label=document.createElement('label'),range=document.createElement('input'),
   out=document.createElement('output'),direction=document.createElement('p'),canvas=document.createElement('canvas');
  h.textContent=v.name;label.textContent=v.name+' source slice ';
  range.type='range';range.min=0;range.max=data.shape[v.a]-1;
  label.append(range);direction.textContent=v.xText+' · '+v.yText;
  canvas.width=data.shape[v.x];canvas.height=data.shape[v.y];
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',v.name+' source-label image. Use the slice control and coordinate readout.');
  Object.assign(v,{range,out,canvas,ctx:canvas.getContext('2d')});
  panel.append(h,label,out,direction,canvas);$('views').append(panel);
  range.addEventListener('input',()=>{pos[v.a]=Number(range.value);paint()});
  canvas.addEventListener('pointerup',event=>{
   const box=canvas.getBoundingClientRect();
   const coord=(value,length,count)=>Math.max(0,Math.min(count-1,Math.floor(value/length*count)));
   pos[v.x]=coord(event.clientX-box.left,box.width,canvas.width);
   const y=coord(event.clientY-box.top,box.height,canvas.height);
   pos[v.y]=v.y===0?canvas.height-1-y:y;paint();
  });
 }
 $('controls').disabled=false;
 $('status').textContent='Three native planes loaded. Grid spacing: '+data.spacing.toFixed(4)+' mm. No interpolation in these views.';
 [$('primary'),$('secondary'),$('third')].forEach((b,i)=>b.onclick=()=>jump(i));
 gaps.forEach((g,i)=>{
  const o=document.createElement('option');o.value=String(i);
  o.textContent=['Superior–inferior','Anterior–posterior','Right–left'][g.axis]+' · region '+g.region+' · '+g.voidRunMm.toFixed(1)+' mm';
  $('gap').append(o);
 });
 $('gap').onchange=()=>{
  if($('gap').value==='')return;
  const g=gaps[Number($('gap').value)];
  selected=107;$('muscle').value='107';pos=g.center.map((x,i)=>x-data.start[i]);
  $('region').textContent=g.voidRunVoxels+' intervening source voxels between two labelled regions. Tissue labels: '+Object.entries(g.interveningTissueCounts).map(([k,n])=>k+' '+n).join(', ')+'.';
  paint();
 };
 $('muscle').onchange=()=>jump(0);$('neighbours').onchange=paint;$('tissues').onchange=paint;
 jump(0);
}
function jump(index){
 $('gap').value='';selected=Number($('muscle').value);
 const g=data.models[selected].largestRegions6[index];
 pos=g.representative.map((x,i)=>x-data.start[i]);
 $('region').textContent='Region '+(index+1)+' of '+data.models[selected].name+': '+g.voxels.toLocaleString('en-GB')+' labelled voxels.';
 paint();
}
function paint(){
 const p=pos.slice(),live=vox[offset(p)];
 const mt=live&511,tt=live>>9;
 $('point').textContent='Native [axial, anterior, right] index ['+pos.map((x,i)=>x+data.start[i]).join(', ')+'] · muscle '+mt+' ('+(data.muscleNames[mt-1]??'unlabelled')+') · tissue '+tt+' ('+(data.tissueNames[tt-1]??'unlabelled')+').';
 for(const v of views){
  v.range.value=pos[v.a];v.out.value=String(pos[v.a]+data.start[v.a]);
  const {width:w,height:h}=v.canvas;
  const im=v.ctx.createImageData(w,h);p[v.a]=pos[v.a];
  for(let y=0;y<h;y++){
   p[v.y]=v.y===0?h-y-1:y;
   for(let x=0;x<w;x++){
    p[v.x]=x;const j=offset(p),l=vox[j],m=l&511,t=l>>9;
    let c=[11,18,28];
    if($('tissues').checked&&t)c=t===11||t===17?[186,194,207]:data.tissueNames[t-1]==='muscle'?[66,49,61]:[40,52,66];
    if($('neighbours').checked&&m&&m!==selected)c=[147,101,120];
    if(m===selected)c=mark[(flags[j]-1)&3];
    const k=(y*w+x)*4;im.data.set([c[0],c[1],c[2],255],k);
   }
  }
  v.ctx.putImageData(im,0,0);
  const cy=v.y===0?h-1-pos[v.y]:pos[v.y],cx=pos[v.x];
  v.ctx.strokeStyle='#fffbd0';v.ctx.lineWidth=1;v.ctx.beginPath();
  v.ctx.moveTo(cx+.5,0);v.ctx.lineTo(cx+.5,h);v.ctx.moveTo(0,cy+.5);v.ctx.lineTo(w,cy+.5);v.ctx.stroke();
 }
}
load().catch(()=>{$('status').textContent='Could not load the verified native source file. Start the local V7 launcher from the full extracted folder.';});
