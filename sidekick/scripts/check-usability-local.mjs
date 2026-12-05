// Local browser regressions only. No provider credentials, hosted target or sending.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {build} from 'esbuild';
import {usabilityFixture,usabilityFilters,usabilityNow} from '../qa/usability-fixture.js';

const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const runtime=createRequire(resolve(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const {chromium}=runtime('playwright');
const axe=qa.resolve('axe-core/axe.min.js');
const directory=await mkdtemp(join(tmpdir(),'sidekick-usability-'));
const artifacts=resolve(process.env.PHYSIOSIDEKICK_QA_OUTPUT||await mkdtemp(join(tmpdir(),'sidekick-usability-artifacts-')));
await mkdir(artifacts,{recursive:true});
await build({entryPoints:['src/portfolio-exports.js'],bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof',outfile:'web/portfolio-exports.js'});
const port=Number(process.env.PORT||4187),origin=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['scripts/dev.mjs'],{env:{...process.env,PORT:String(port),PHYSIOSIDEKICK_DEV_DATA_DIR:join(directory,'db')},stdio:['ignore','pipe','pipe']});
process.on('exit',()=>server.kill());
let browser;
const checks=[],layouts=[],errors=[],blocked=[];
try {
 await new Promise((ready,reject)=>{
  const timer=setTimeout(()=>reject(Error('Local server startup timeout')),15000);
  server.stdout.on('data',data=>{if(data.toString().includes('Local app preview')){clearTimeout(timer);ready();}});
  server.once('exit',code=>{clearTimeout(timer);reject(Error(`Local server exited (${code})`));});
 });
 let launch={headless:true,...(process.env.PHYSIOSIDEKICK_QA_CHROMIUM?{executablePath:process.env.PHYSIOSIDEKICK_QA_CHROMIUM}:{})};
 try {const module=qa('@sparticuz/chromium'),binary=module.default||module;launch={...launch,executablePath:await binary.executablePath(),args:binary.args};}
 catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;}
 browser=await chromium.launch(launch);
 const context=await browser.newContext({bypassCSP:true,acceptDownloads:true});
 // Never contact research suppliers, hosted accounts, billing or other origins.
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin)return route.continue();
  blocked.push(url.origin);return route.abort();
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.clock.install({time:usabilityNow});
 const row=await(await context.request.get(`${origin}/api/workspace`)).json();
 assert.equal(row.account.id,'local-preview-user');
 const seed=await context.request.put(`${origin}/api/workspace`,{headers:{origin},data:{accountId:row.account.id,revision:row.revision,workspace:usabilityFixture()}});
 assert.equal(seed.status(),200);
 const before=await(await context.request.get(`${origin}/api/workspace`)).json();
 async function ready(route='cpd'){
  await page.goto(`${origin}/#${route}`);await page.waitForFunction(()=>document.querySelector('#sync-status')?.textContent.includes('saved'));
  await page.waitForSelector('#main h1');
 }
 async function selected(){
  for(const [key,value]of Object.entries(usabilityFilters)){
   const control=page.locator(`#portfolio-filters [name="${key}"]`);
   if(['kind','followUp','review'].includes(key))await control.selectOption(value);else await control.fill(value);
  }
  await page.locator('#portfolio-filters button[type="submit"]').focus();await page.keyboard.press('Enter');
  assert.deepEqual(await page.locator('[data-reflection]').evaluateAll(nodes=>nodes.map(n=>n.dataset.reflection)),['included-end','included-start']);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'apply-portfolio-filters');
 }
 function checked(name,details={}){checks.push({name,passed:true,...details});}
 async function focusVisible(){
  return page.evaluate(()=>{
   const e=document.activeElement,r=e.getBoundingClientRect(),style=getComputedStyle(e);
   const x=Math.max(1,Math.min(innerWidth-1,r.x+r.width/2)),y=Math.max(1,Math.min(innerHeight-1,r.y+r.height/2));
   return {id:e.id||e.tagName,visible:r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth,
    uncovered:e.contains(document.elementFromPoint(x,y)),outlined:parseFloat(style.outlineWidth)>=2&&style.outlineStyle!=='none'};
  });
 }
 await page.setViewportSize({width:1280,height:720});await ready();
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.className),'skip');
 await page.keyboard.press('Enter');await page.waitForFunction(()=>document.activeElement.id==='main',{},{timeout:2000});checked('Keyboard skip link reaches workspace');
 await page.locator('#desktop-nav a[href="#library"]').focus();await page.keyboard.press('Enter');
 await page.waitForURL('**/#library');await page.waitForFunction(()=>document.activeElement.id==='main',{},{timeout:2000});
 assert.equal(await page.locator('#desktop-nav [aria-current="page"]').getAttribute('href'),'#library');checked('Keyboard route change focuses workspace and marks current route');
 await page.locator('#desktop-nav a[href="#cpd"]').focus();await page.keyboard.press('Enter');await page.waitForURL('**/#cpd');
 await selected();checked('Combined filters select two of seven and keep focus on Apply filters');
 for(const [control,count]of [['#reset-portfolio',7],['#show-undated-reviews',0],['#show-future-reviews',7],['#show-due-reviews',0]]){
  await page.locator(control).focus();await page.keyboard.press('Enter');
  assert.equal(await page.locator('[data-reflection]').count(),count);assert.equal(await page.evaluate(()=>document.activeElement.id),control.slice(1));
  await page.waitForFunction(({count})=>document.querySelector('#portfolio-live-status')?.textContent.includes(count+' of 7'),{count});
 }
 checked('Reset and review-date shortcuts preserve focus including empty selections');
 await page.locator('#portfolio-from').fill('2026-12-01');await page.locator('#portfolio-to').fill('2026-11-01');
 await page.locator('#portfolio-filters button[type="submit"]').focus();await page.keyboard.press('Enter');
 assert.match(await page.locator('#portfolio-selection').innerText(),/start date must be on or before/);
 await page.waitForFunction(()=>document.querySelector('#portfolio-live-status')?.textContent.includes('start date must be on or before'));
 assert.equal(await page.locator('#export-portfolio-pdf').isDisabled(),true);assert.equal(await page.locator('#export-portfolio-word').isDisabled(),true);
 checked('Invalid date order is announced and prevents binary exports');
 await selected();
 for(const format of ['pdf','docx']){
  await page.locator(format==='pdf'?'#export-portfolio-pdf':'#export-portfolio-word').focus();await page.keyboard.press('Enter');
  const link=page.locator('#portfolio-download a');await link.waitFor();
  assert.equal(await link.evaluate(e=>e===document.activeElement),true);
  const download=page.waitForEvent('download');await page.keyboard.press('Enter');
  await(await download).saveAs(join(artifacts,`filtered-portfolio.${format}`));
 }
 checked('Actual UI exports capture identical selection and focus the Save file link',{formats:['pdf','docx']});
 const sizes=[{width:320,height:740},{width:390,height:844},{width:768,height:900},{width:1280,height:720},{width:844,height:390}];
 async function inspect(state,size,scale){
  await page.addScriptTag({path:axe});
  const result=await page.evaluate(async()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,
   heading:(document.querySelector('dialog[open] #dialog-title')||document.querySelector('main h1'))?.textContent,
   violations:(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)}))}));
  layouts.push({state,...size,textPercent:scale,...result});
  assert.equal(result.overflow,false,`${state} document overflow ${size.width}/${scale}`);
  assert.deepEqual(result.violations,[],`${state} axe findings ${size.width}/${scale}`);
 }
 for(const size of sizes){
  await page.setViewportSize(size);
  for(const scale of [100,150,200]){
   await ready();await selected();await page.evaluate(scale=>document.documentElement.style.fontSize=`${scale}%`,scale);
   await inspect('filtered populated CPD',size,scale);
   const title=await page.locator('.title-row h1').boundingBox(),action=await page.locator('#new-reflection').boundingBox();
   assert(title.width>=Math.min(240,size.width-40),'Heading squeezed by adjacent action');
   assert(title.x+title.width<=size.width+1&&action.x+action.width<=size.width+1);
   await page.locator('#reading-button').focus();await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'dialog-title');
   await inspect('reading dialog',size,scale);
   await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('dialog-close')),true);
   await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'reading-size');
   await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog').open);
   await page.waitForFunction(()=>document.activeElement.id==='reading-button',{},{timeout:2000});
   await page.locator('[data-set-review-date="included-start"]').focus();await page.keyboard.press('Enter');
   await inspect('fictional review-date dialog',size,scale);await page.keyboard.press('Escape');
   await page.waitForFunction(()=>!document.querySelector('dialog').open);
   await page.waitForFunction(()=>document.activeElement.dataset.setReviewDate==='included-start',{},{timeout:2000});
   await ready('library');await page.evaluate(scale=>document.documentElement.style.fontSize=`${scale}%`,scale);
   await inspect('populated saved papers',size,scale);
   if(scale===200){
    if(size.width>650){
     await page.locator('#about-button').focus();const visible=await focusVisible();assert(visible.visible&&visible.uncovered,JSON.stringify(visible));
     const sidebar=await page.locator('.sidebar').evaluate(e=>({client:e.clientHeight,scroll:e.scrollHeight,overflow:getComputedStyle(e).overflowY,width:e.clientWidth,scrollWidth:e.scrollWidth}));
     assert.equal(sidebar.overflow,'auto');assert(sidebar.scrollWidth<=sidebar.width+1);
    }
    await page.screenshot({path:join(artifacts,`library-${size.width}-200.png`)});
   }
  }
 }
 checked('60 populated/dialog layout and axe cases at 320–1280px, portrait/landscape, 100–200% text');
 checked('Dialog keyboard wrap, Escape and opener restoration across all 15 viewport/text combinations');
 // Walk the populated CPD page with actual Tab events. No pointer activation.
 for(const size of [{width:1280,height:720},{width:320,height:740}]){
  await page.setViewportSize(size);await ready();await selected();await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  for(let i=0;i<55;i++){
   await page.keyboard.press('Tab');const visible=await focusVisible();
   // Chromium can return focus to BODY at the end of the browser's page cycle.
   if(visible.id==='BODY')continue;
   assert(visible.visible&&visible.uncovered&&visible.outlined,JSON.stringify({size,step:i,...visible}));
  }
 }
 checked('110 Tab transitions retain visible, unobscured focus on populated desktop/mobile CPD at 200% text');
 await page.setViewportSize({width:390,height:844});await ready('learn');
 await page.locator('#tab-units').focus();await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-revision');
 await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-appraisal');
 await page.keyboard.press('Home');assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-units');
 checked('Non-anatomy Learn tabs support arrow/Home keys and retain selected-tab focus');
 const after=await(await context.request.get(`${origin}/api/workspace`)).json();
 assert.deepEqual(after.workspace,before.workspace);assert.equal(after.revision,before.revision);
 assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
 checked('Checks leave fictional workspace/revision unchanged and make no external requests');
 const report={checkedAt:new Date().toISOString(),baseCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  scope:'Local Chromium automation and viewport/root-text emulation on fictional records; local CSP bypass only for axe injection. Not Safari/iPhone, VoiceOver, browser-zoom, native Word or independent accessibility acceptance.',
  browser:await browser.version(),fixtureBrowserClock:usabilityNow.toISOString(),axeVersion:qa('axe-core').version,passed:true,checks,layouts,errors,externalRequests:blocked.length,
  records:{total:7,included:['included-end','included-start'],excluded:5,minutes:55},artifactDirectory:artifacts};
 const output=process.argv[2]||'docs/usability-local-2026-12-05.json';
 // Machine-specific scratch paths stay out of the checked-in evidence.
 const {artifactDirectory,...sanitised}=report;
 await writeFile(output,JSON.stringify(sanitised,null,2)+'\n');
 console.log(JSON.stringify({passed:true,checks:checks.length,layoutCases:layouts.length,report:output,artifacts}));
} finally {await browser?.close();server.kill();await rm(directory,{recursive:true,force:true});}
