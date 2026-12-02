// Local fictional workspace only; never opens the hosted owner account.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const qa=createRequire(resolve(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'node_modules','package.json'));
const {chromium}=qa('playwright');
const extra=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
let launch={headless:true};
try{const module=extra('@sparticuz/chromium'),provider=module.default||module;launch={...launch,executablePath:await provider.executablePath(),args:provider.args};}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;}
if(process.env.PHYSIOSIDEKICK_CHROMIUM)launch.executablePath=process.env.PHYSIOSIDEKICK_CHROMIUM;
const axe=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json')).resolve('axe-core/axe.min.js');
const port=4181, server=spawn(process.execPath,['scripts/dev.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
process.on('exit',()=>server.kill());
let browser;
const checks=[];
try{
 await new Promise((resolve,reject)=>{server.stdout.on('data',data=>{if(data.toString().includes('Local app preview'))resolve();});server.on('exit',code=>reject(Error(`Server exited ${code}`)));});
 browser=await chromium.launch(launch);
 const page=await browser.newPage({bypassCSP:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${port}/#learn`);await page.getByRole('tab',{name:'Anatomy',exact:true}).click();
 await page.locator('#anatomy-system').selectOption('muscles');
 await page.locator('#anatomy-query').fill('deltoid');await page.locator('#anatomy-practice-mode').selectOption('Origin');
 await page.locator('#start-anatomy-practice').click();assert.equal(await page.locator('#anatomy-practice-panel').getByText('Lateral clavicle',{exact:false}).count(),0);
 await page.locator('#reveal-anatomy-answer').click();await page.locator('#anatomy-practice-panel').getByText('Lateral clavicle',{exact:false}).waitFor();
 await page.locator('#anatomy-rate-again').click();assert.match(await page.locator('#anatomy-practice-panel').innerText(),/1 self-rated/);
 await page.locator('#retry-anatomy-cards').click();assert.match(await page.locator('#anatomy-practice-panel').innerText(),/Card 1 of 1/);checks.push('draft recall/reveal/rating/retry flow');
 await page.locator('#end-anatomy-practice').click();
 await page.locator('#load-anatomy').click();await page.waitForFunction(()=>document.querySelector('#anatomy-status')?.textContent.includes('ready'),{},{timeout:60000});
 checks.push('real checksum-verified muscle model loaded');
 await page.locator('.anatomy-view-tools summary').click();await page.locator('#hide-anatomy-structure').click();assert.match(await page.locator('#anatomy-hidden-status').innerText(),/1 hidden/);
 await page.locator('#restore-anatomy').click();assert.match(await page.locator('#anatomy-hidden-status').innerText(),/restored/);
 await page.locator('#isolate-anatomy').click();await page.locator('#anatomy-context').uncheck();await page.locator('[data-anatomy-view="left"]').click();
 await page.locator('#restore-anatomy').click();assert.equal(await page.locator('#anatomy-context').isChecked(),true);checks.push('hide/restore/isolate/context/left-camera controls');
 for(const width of [320,768,1280]){
  await page.setViewportSize({width,height:900});
  for(const fontSize of ['16px','24px','32px']){
   await page.evaluate(size=>document.documentElement.style.fontSize=size,fontSize);
   await page.addScriptTag({path:axe});
   const audit=await page.evaluate(async()=>({overflow:document.documentElement.scrollWidth>innerWidth,violations:(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))}));
   assert.equal(audit.overflow,false,JSON.stringify({width,fontSize,audit}));assert.deepEqual(audit.violations,[],JSON.stringify({width,fontSize,audit}));
   checks.push({width,fontSize,violations:0,overflow:false});
  }
 }
 await page.evaluate(()=>document.documentElement.style.fontSize='16px');await page.setViewportSize({width:390,height:844});
 await page.locator('#expand-anatomy').click();assert.equal(await page.locator('#anatomy-workbench').getAttribute('aria-modal'),'true');
 await page.screenshot({path:'/tmp/physiosidekick-anatomy-mobile.png'});await page.keyboard.press('Escape');assert.equal(await page.locator('#anatomy-workbench').getAttribute('aria-modal'),null);checks.push('mobile expanded focus/Escape flow');
 assert.deepEqual(errors,[]);checks.push('no uncaught browser errors');
 const report={checkedAt:new Date().toISOString(),scope:'Local Chromium fictional workspace; not Safari, VoiceOver, anatomical review or hosted acceptance.',browser:browser.version(),checks};
 await writeFile('docs/anatomy-browser-2026-12-02.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await browser?.close();server.kill();}
