import { chromium } from 'playwright-core';
import bin from '@sparticuz/chromium';
import {PNG} from 'pngjs';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const url=process.argv[2],out=process.argv[3]??'.';
const browser=await chromium.launch({executablePath:await bin.executablePath(),headless:true,args:[...bin.args,'--enable-unsafe-swiftshader']});
const errors=[];
const page=await browser.newPage({viewport:{width:1500,height:1060},reducedMotion:'reduce'});
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error') errors.push(m.text())});
await page.goto(url); await page.click('#load');
await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Local anatomy study loaded'),{},{timeout:60000});
await page.click('#edge-inspect');
assert.match(await page.locator('#selected').textContent(),/subscapularis/i);
async function capture(name,content) {
 await page.selectOption('#edge-view',name);
 await page.waitForFunction(v=>document.querySelector('#edge-b').textContent===v,content);
 const shot=await page.locator('#scene').screenshot({animations:'disabled'});
 await writeFile(out+'/'+name+'.png',shot);
 const im=PNG.sync.read(shot),half=Math.floor(im.width/2);
 const isBlue=(x,y)=>{
   const i=(y*im.width+x)*4;
   return im.data[i+2]>118&&im.data[i+2]>im.data[i+1]*1.21&&im.data[i+2]>im.data[i]*1.34;
 };
 const centers=[0,0],bounds=[[half,im.height,0,0],[half,im.height,0,0]];
 let maskDelta=0;
 for(let x=0;x<half;x++)for(let y=105;y<im.height-30;y++){
  const l=isBlue(x,y),r=isBlue(x+im.width-half,y);
  if(l!==r)maskDelta++;
  for(const [i,val] of [l,r].entries())if(val){
   centers[i]++;
   bounds[i]=[Math.min(bounds[i][0],x),Math.min(bounds[i][1],y),Math.max(bounds[i][2],x),Math.max(bounds[i][3],y)];
  }
 }
 assert(centers.every(x=>x>1400),JSON.stringify({centers,bounds,maskDelta}));
 assert(bounds[0].every((n,i)=>Math.abs(n-bounds[1][i])<=3),JSON.stringify(bounds));
 return {centers,bounds,maskDelta};
}
const results={};
for(const [mode,subtitle] of Object.entries({geometry:'B · Geometry trial',normals:'B · Shading trial',combined:'B · Geometry + shading'})) results[mode]=await capture(mode,subtitle);
assert.equal(await page.locator('#comparison').isDisabled(),true);
for(const side of [0,1]){
 await page.locator('#deselect').click();
 await page.locator('#scene').scrollIntoViewIfNeeded();
 const box=await page.locator('#scene').boundingBox();
 await page.mouse.click(box.x+(side*.5+.25)*box.width,box.y+.42*box.height);
 assert.match(await page.locator('#selected').textContent(),/subscapularis.*blue selected/i);
}
const input=page.locator('#layers li').filter({hasText:'Right subscapularis'}).locator('input[type=range]');
console.log('Pane raycast passed');
await input.evaluate(el=>{el.value='65';el.dispatchEvent(new Event('input',{bubbles:true}));});
await page.selectOption('#edge-view','normals');
assert.equal(await input.inputValue(),'65');
await page.click('#edge-inspect');
await page.selectOption('#edge-view','combined');
await page.click('[data-view=right]');
await page.click('#fullscreen');
await page.waitForFunction(()=>document.querySelector('#fullscreen').getAttribute('aria-pressed')==='true');
await page.click('#fullscreen');
await page.waitForFunction(()=>document.querySelector('#fullscreen').getAttribute('aria-pressed')==='false');
await page.click('#reset');
assert.equal(await page.locator('#edge-view').inputValue(),'off');
assert.equal(await page.locator('#edge-labels').isVisible(),false);
assert.equal(await page.locator('#bone-visible').isChecked(),true);
assert.equal(await page.locator('#blue-highlight').isChecked(),true);
console.log(JSON.stringify({results,errors}));assert.deepEqual(errors,[]);
await browser.close();
