import chromiumBin from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import {PNG} from 'pngjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const [url,out]=process.argv.slice(2);
const b=await chromium.launch({executablePath:await chromiumBin.executablePath(),args:[...chromiumBin.args,'--enable-unsafe-swiftshader'],headless:true});
try{
 const page=await b.newPage();
 page.on('pageerror',e=>console.error(e.message));
 await page.goto(url+'bench.html');
 await page.waitForFunction(()=>!!window.benchmark,{}, {timeout:60000});
 const {snapshots,...receipt}=await page.evaluate(()=>window.benchmark);
 receipt.views={};
 for(const [name,shot] of Object.entries(snapshots)){
  const pair=[shot.baseline,shot.trial].map(data=>Buffer.from(data,'base64'));
  const [a,t]=pair.map(p=>PNG.sync.read(p)), m=PNG.sync.read(Buffer.from(shot.mask,'base64'));
  let count=0,mismatches=0,beautyAlphaMismatch=0,diff=0;
  const lanes=[[],[]];
  for(let i=0;i<a.data.length;i+=4){
   if((a.data[i+3]!==0)!==(t.data[i+3]!==0))mismatches++;
   if(a.data[i+3]!==t.data[i+3])beautyAlphaMismatch++;
   if(m.data[i+3]!==255)continue;
   count++;
   for(const [k,p] of [a,t].entries()) lanes[k].push(.2126*p.data[i]+.7152*p.data[i+1]+.0722*p.data[i+2]);
   for(let k=0;k<3;k++)diff+=Math.abs(a.data[i+k]-t.data[i+k]);
  }
  assert(count>10000);assert.equal(mismatches,0);assert.equal(beautyAlphaMismatch,0);
  const stats=lanes.map(x=>{x.sort((a,b)=>a-b);return [0.05,.5,.95].map(q=>Number(x[Math.floor((x.length-1)*q)].toFixed(2)))});
  receipt.views[name]={cameraMatrix:shot.pose,opaqueMaskPixels:count,silhouetteChangedPixels:mismatches,
   beautyAlphaMismatch,meanAbsoluteRgbDifference:Number((diff/(3*count)).toFixed(2)),brightnessP05P50P95:stats};
  await writeFile(join(out,name+'-baseline.png'),pair[0]);
  await writeFile(join(out,name+'-studio.png'),pair[1]);
 }
 await writeFile(join(out,'three-receipt.json'),JSON.stringify(receipt,null,2)+'\n');
 console.log(JSON.stringify(receipt));
}finally{await b.close()}
