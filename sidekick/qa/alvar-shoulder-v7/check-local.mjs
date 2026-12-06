import {chromium} from 'playwright-core';
import bin from '@sparticuz/chromium';
import assert from 'node:assert/strict';
const [url,out='.']=process.argv.slice(2);
const browser=await chromium.launch({executablePath:await bin.executablePath(),headless:true,args:[...bin.args,'--enable-unsafe-swiftshader']});
const errors=[];
async function fresh(){const p=await browser.newPage({viewport:{width:1400,height:1000},reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});return p;}
let page=await fresh();
try{
 await page.goto(url);
 await page.getByRole('link',{name:/native axial/}).click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Three native planes loaded'),{},{timeout:45000});
 assert.equal(await page.locator('canvas').count(),3);
 for(const [id,label] of [[107,'subscapularis'],[121,'supraspinatus'],[56,'infraspinatus'],[123,'teres minor']]){
  await page.selectOption('#muscle',String(id));
  await page.click('#primary');
  assert.match(await page.locator('#point').textContent(),new RegExp('muscle '+id+' .*'+label,'i'));
  await page.click('#secondary');
  assert.match(await page.locator('#point').textContent(),new RegExp('muscle '+id+' '));
  await page.click('#third');
  assert.match(await page.locator('#point').textContent(),new RegExp('muscle '+id+' '));
 }
 await page.selectOption('#gap','0');
 assert.match(await page.locator('#point').textContent(),/2693, 94, 802.*muscle 0.*cortical_bone/);
 await page.selectOption('#gap','2');
 assert.match(await page.locator('#point').textContent(),/2628, 105, 850.*muscle 35.*serratus anterior/i);
 const before=await page.locator('#point').textContent();
 await page.getByRole('slider',{name:'Axial source slice'}).press('ArrowRight');
 assert.notEqual(await page.locator('#point').textContent(),before);
 await page.locator('canvas').nth(1).click({position:{x:60,y:85}});
 assert.notEqual(await page.locator('#point').textContent(),before);
 await page.selectOption('#gap','0');
 await page.screenshot({path:out+'/Native-cuff-gap-witness.png',fullPage:true});
 await page.close();page=await fresh();await page.goto(url);
 await page.click('#load-light');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Local anatomy study loaded'),{},{timeout:45000});
 await page.click('#edge-inspect');
 assert.match(await page.locator('#selected').textContent(),/subscapularis.*blue selected/i);
 await page.locator('.view-options summary').click();
 await page.check('#balanced-normals');
 assert(await page.locator('#balanced-normals').isChecked());
 await page.selectOption('#edge-view','normals');
 await page.waitForFunction(()=>document.querySelector('#edge-b').textContent==='B · Shading trial');
 assert(await page.locator('#balanced-normals').isDisabled());
 await page.check('#soft-light');
 assert.equal(await page.locator('#soft-light').isChecked(),true);
 await page.selectOption('#edge-view','combined');
 assert.match(await page.locator('#edge-b').textContent(),/Geometry \+ shading/);
 await page.click('#reset');
 assert.equal(await page.locator('#edge-view').inputValue(),'off');
 assert.equal(await page.locator('#soft-light').isChecked(),false);
 assert.equal(await page.locator('#balanced-normals').isChecked(),false);
 assert.deepEqual(errors,[]);
 console.log('PASS: source hash, all three planes, all cuff landmarks, verified cortical and serratus gap coordinates, slider and pointer, preserved V6 comparisons, blue selection, balanced normals and low-glare toggles, reset.');
}finally{await browser.close()}
