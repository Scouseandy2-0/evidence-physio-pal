// Actual Chromium UI, synthetic API responses, loopback only. No hosted/device/auth acceptance claim.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {unzipSync,strFromU8} from 'fflate';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {newStudySet} from '../web/study.js';
import {newTeachingPlan} from '../web/teaching.js';
import {newAppraisal} from '../web/appraisal.js';
import {defaultFilters} from '../web/research.js';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIDEKICK_PLAYWRIGHT);
const output=resolve(process.argv[2]);await mkdir(output,{mode:0o700});
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname,name=path==='/'?'index.html':path.slice(1);
 if(!/^[a-zA-Z0-9_.-]+$/.test(name)){res.writeHead(404);res.end();return;}
 try{res.writeHead(200,{'content-type':types[name.split('.').at(-1)]||'text/plain','cache-control':'no-store'});res.end(await readFile('web/'+name));}
 catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const provider=process.env.SIDEKICK_CHROMIUM_PROVIDER?require(process.env.SIDEKICK_CHROMIUM_PROVIDER):null;
const browser=await chromium.launch({executablePath:provider?await provider.executablePath():process.env.SIDEKICK_CHROMIUM||'/usr/bin/chromium',args:provider?provider.args.filter(arg=>arg!=='--disable-web-security'):['--no-sandbox']});
let account='qa-a',workspace=emptyWorkspace(),revision=0;
const api=[],external=[],errors=[],checks=[],accessEvents=[],downloads=[];
let accessHref=null,accessStatus=200;
const paperFixture={id:'123',source:'MED',title:'Fictional workflow paper for software QA',authorString:'Fictional QA Author',pubYear:'2026',abstractText:'Fictional abstract. No clinical conclusions.',isOpenAccess:'Y',inPMC:'Y',pmcid:'PMC9999999',doi:'10.1234/fictional-qa'};
const record=label=>{checks.push(label);console.log('PASS: '+label);};
const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
page.setDefaultTimeout(10000);
page.on('pageerror',e=>errors.push(e.message));
await context.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.origin!==origin){
  if(accessHref&&r.request().url()===accessHref){accessEvents.push(accessStatus);await r.fulfill({status:accessStatus,contentType:'text/html',body:'<h1>Fictional source '+accessStatus+'</h1><p>Software QA only</p>'});return;}
  external.push(u.origin);await r.abort();return;
 }
 if(!u.pathname.startsWith('/api/')){await r.continue();return;}
 const method=r.request().method();api.push({path:u.pathname,method,query:u.search});
 if(!account){await r.fulfill({status:401,json:{error:'Sign in required'}});return;}
 if(u.pathname==='/api/account'){await r.fulfill({json:{mode:'multi',preview:true,account:{id:account}}});return;}
 if(u.pathname==='/api/workspace'){
  if(method==='PUT'){const data=r.request().postDataJSON();if(data.accountId!==account||data.revision!==revision){await r.fulfill({status:409,json:{error:'Fictional revision conflict'}});return;}workspace=validateWorkspace(data.workspace);revision++;}
  await r.fulfill({json:{account:{id:account},membership:{kind:'free'},revision,updatedAt:new Date().toISOString(),workspace}});return;
 }
 if(u.pathname==='/api/research'){await r.fulfill({json:account==='qa-journey'?{hitCount:1,resultList:{result:[paperFixture]},provider:'Fictional UI fixture',executedQuery:'Fictional query',nextCursorMark:null}:{hitCount:0,resultList:{result:[]}}});return;}
 await r.fulfill({status:404,json:{error:'Fixture endpoint unavailable'}});
});
let visit=0;
const home=async()=>{await page.goto(origin+'/?fixture='+ ++visit+'#home');await page.locator('#change-career-pathway').waitFor();};
const choose=async value=>{
 await page.locator('#change-career-pathway').click();
 await page.locator('#career-pathway').selectOption(value);
 await page.locator('#career-pathway-form button[type=submit]').click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'change-career-pathway');
};
const lead=()=>page.locator('.career-lead');
try{
 await home();assert.equal(await page.locator('.career-cards').count(),0);
 for(const [choice,title,action] of [['student','Keep learning','units'],['professional','Your CPD','reflection'],['advanced','Evidence to teaching','new-teaching']]){
  const before=JSON.stringify(workspace),writes=api.filter(x=>x.method!=='GET').length;
  await choose(choice);assert.equal(await lead().locator('h2').textContent(),title);
  assert.equal(await lead().locator('button').getAttribute('data-career-action'),action);
  assert.equal(JSON.stringify(workspace),before);assert.equal(api.filter(x=>x.method!=='GET').length,writes);
  for(const hash of ['research','learn','practice','cpd','fcp','library'])assert.ok(await page.locator(`#desktop-nav a[href="#${hash}"]`).count());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile overflow');
  await page.screenshot({path:join(output,choice+'-mobile.png'),fullPage:true});
 }
 await choose('student');await lead().locator('button').click();await page.waitForURL(u=>u.hash==='#learn');
 await page.locator('.student-units').waitFor();assert.equal(await page.locator('#tab-units').getAttribute('aria-selected'),'true');
 record('three empty pathways, unchanged records/quotas, starter units, navigation and mobile reflow');
 await home();await choose('advanced');await lead().locator('button').click();await page.waitForURL(u=>u.hash==='#teaching');
 await page.locator('#session-title').waitFor();await page.waitForTimeout(750);
 assert.equal(workspace.teachingPlans.length,1);
 // Existing Free limit must guard a second creation; pathway selection cannot grant Plus.
 await home();await page.evaluate(()=>localStorage.setItem('physiosidekick-career-pathway:account:v1:qa-a','professional'));
 await page.reload();await page.locator('#change-career-pathway').waitFor();
 await lead().locator('button').click();await page.waitForURL(u=>u.hash==='#cpd');await page.locator('#reflection-form').waitFor();
 assert.equal(workspace.reflections.length,0,'Opening a reflection must not create one');
 record('teaching action creates through shared workflow; reflection opens without creating a record');
 workspace={...emptyWorkspace(),studySets:[newStudySet('s')],teachingPlans:[newTeachingPlan({title:'Fictional plan'},'t')],
  appraisals:[newAppraisal({id:'MED:123',pmid:'123',title:'Fictional paper'},'a')],
  searches:[{term:'fictional question',filters:{...defaultFilters,author:'Example A',sort:'newest',type:'trial'}}]};
 workspace=validateWorkspace(workspace);revision+=10;
 await page.evaluate(()=>localStorage.removeItem('physiosidekick.account.qa-a'));
 await home();await choose('advanced');assert.match(await lead().textContent(),/Fictional plan/);
 await page.locator('[data-career-action=saved-search]').click();await page.waitForURL(u=>u.hash==='#research');
 await page.waitForFunction(()=>document.querySelector('#author-filter')?.value==='Example A');
 assert.equal(await page.locator('#sort-filter').inputValue(),'newest');assert.equal(await page.locator('#study-type').inputValue(),'trial');
 await home();await choose('student');assert.equal(await lead().locator('button').getAttribute('data-open-study'),'s');
 await lead().locator('button').click();await page.waitForURL(u=>u.hash==='#study');
 record('populated paths resume real revision/teaching and preserve original search filters');
 await home();await choose('advanced');account='qa-b';workspace=emptyWorkspace();revision=0;
 // Re-evaluate a changed active account in the same loaded app, not only after reload.
 await page.locator('#sync-status').click();await page.getByRole('button',{name:'Refresh from account',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('.career-cards')===null);
 if(await page.locator('dialog[open]').count())await page.locator('dialog .dialog-close').click();
 assert.equal(await page.locator('#change-career-pathway').count(),0,'Account change detaches the old identity until reconnect');
 await home();await choose('student');account='qa-a';await home();assert.equal(await lead().locator('h2').textContent(),'Evidence to teaching');
 await choose('');assert.equal(await page.locator('.career-cards').count(),0);
 await page.evaluate(()=>localStorage.setItem('physiosidekick-career-pathway:account:v1:qa-a','owner'));
 await page.reload();await page.locator('#change-career-pathway').waitFor();assert.equal(await page.locator('.career-cards').count(),0);
 record('same-tab account switch, per-account persistence, clear and unknown values');
 await page.evaluate(()=>{Storage.prototype.setItem=function(){throw new DOMException('Denied','SecurityError');};Storage.prototype.removeItem=function(){throw new DOMException('Denied','SecurityError');};});
 await choose('student');assert.match(await page.locator('#toast').textContent(),/for this visit/);assert.equal(await lead().locator('h2').textContent(),'Keep learning');
 // Keyboard path, modal focus containment and return focus in the real rendering engine.
 await page.locator('#change-career-pathway').focus();await page.keyboard.press('Enter');
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'career-pathway');
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('dialog').open);
 assert.equal(await page.evaluate(()=>document.activeElement.id),'change-career-pathway');
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'large-text overflow');
 await page.screenshot({path:join(output,'student-large-text.png'),fullPage:true});
 await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:join(output,'student-desktop.png'),fullPage:true});
 account=null;await page.reload();await page.waitForTimeout(150);
 assert.equal(await page.locator('#change-career-pathway').count(),0);assert.equal(await page.locator('.career-cards').count(),0);
 record('storage-denied fallback, keyboard modal/return focus, 200% text, desktop and signed-out neutral Overview');
 // An independent fictional research-to-CPD journey through the actual rendered app.
 account='qa-journey';workspace=emptyWorkspace();revision=0;await home();
 const saved=()=>page.waitForFunction(()=>document.querySelector('#sync-status')?.textContent==='Account saved');
 await page.locator('#desktop-nav a[href="#research"]').click();
 await page.locator('#research-search input').fill('fictional research question');
 await page.locator('#research-search button[type=submit]').click();
 await page.locator('[data-detail="MED:123"]').first().click();await page.locator('#paper-journey-heading').waitFor();
 const fullText=page.getByRole('link',{name:'Open indexed full text (new tab)',exact:true});
 accessHref=await fullText.getAttribute('href');assert.ok(accessHref.startsWith('https://'));
 for(const status of [200,403,404]){
  accessStatus=status;const popup=page.waitForEvent('popup');await fullText.click();const source=await popup;
  await source.getByRole('heading',{name:'Fictional source '+status}).waitFor();await source.close();
 }
 assert.match(await page.locator('.learning-journey').textContent(),/provider controls access/);
 const heading=await page.locator('#paper-heading').textContent();
 await page.locator('.paper-record [data-save]').click();await saved();
 assert.equal(await page.locator('#paper-heading').textContent(),heading);
 assert.equal(await page.locator('#paper-saved-progress').textContent(),'Saved in your papers.');
 await page.locator('.learning-journey [data-appraise]').click();
 await page.locator('#appraisal-basis').selectOption('abstract');await page.locator('#appraisal-basis').dispatchEvent('input');
 for(const [id,text]of [['design','Fictional design'],['question','Fictional learning question'],['findings','QA included findings'],['limitations','Fictional abstract only'],['nextStep','Read the real full text before drawing conclusions']])await page.locator('#appraisal-'+id).fill(text);
 await saved();assert.equal(workspace.appraisals[0].basis,'abstract');
 await page.locator('#appraisal-reflect').evaluate(el=>{el.click();el.click();});
 assert.equal(await page.locator('#reflection-minutes').inputValue(),'');
 await page.locator('#reflection-title').fill('QA included reflection');await page.locator('#reflection-minutes').fill('12');
 await page.locator('#reflection-form button[type=submit]').click();await saved();assert.equal(workspace.reflections.length,1);
 await page.locator('#set-review-date').click();await page.locator('#review-date-value').fill('2099-01-01');
 await page.locator('#review-date-form button[type=submit]').click();await saved();assert.equal(workspace.reflections[0].followUpDate,'2099-01-01');
 // Repeated linked-reflection action resumes the existing record.
 await page.locator('#desktop-nav a[href="#library"]').click();await page.locator('[data-appraise="MED:123"]').click();
 await page.locator('#appraisal-reflect').click();assert.equal(workspace.reflections.length,1);
 assert.equal(await page.locator('#reflection-title').inputValue(),'QA included reflection');
 await page.locator('#cancel-reflection').click();
 if(await page.locator('#discard-draft').isVisible())await page.locator('#discard-draft').click();
 await page.locator('#new-reflection').click();
 for(const [id,text]of [['title','QA EXCLUDED record'],['date','2025-01-01'],['minutes','9'],['learning','Fictional excluded learning'],['action','Fictional excluded action']])await page.locator('#reflection-'+id).fill(text);
 await page.locator('#reflection-form button[type=submit]').click();await saved();assert.equal(workspace.reflections.length,2);
 await page.locator('#reset-portfolio').click();await page.locator('#portfolio-from').fill('2026-01-01');
 await page.locator('#portfolio-filters button[type=submit]').click();
 assert.match(await page.locator('#portfolio-selection').textContent(),/1 of 2/);
 for(const format of ['pdf','docx']){
  await page.locator(format==='pdf'?'#export-portfolio-pdf':'#export-portfolio-word').click();
  const link=page.locator('#portfolio-download a[download]');await link.waitFor();
  const pending=page.waitForEvent('download');await link.click();const download=await pending;
  const path=join(output,'filtered-portfolio.'+format);await download.saveAs(path);const bytes=await readFile(path);
  const text=format==='pdf'?execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'}):strFromU8(unzipSync(bytes)['word/document.xml']);
  assert.match(text,/QA included reflection/);assert.doesNotMatch(text,/QA EXCLUDED/);
  assert.match(text,/Abstract only/);assert.match(text,/2099/);assert.match(text,/123/);
  downloads.push({format,bytes:bytes.length,selected:1,excluded:1,basis:'abstract',followUp:true,source:true});
 }
 record('mobile query, synthetic source 200/403/404, save, explicit abstract appraisal, duplicate-safe linked reflection, follow-up and actual filtered PDF/Word text');
 const paperLink=page.locator('#desktop-nav a[href="#library"]');await paperLink.click();
 await page.locator('[data-detail="MED:123"]').first().click();
 assert.match(await page.locator('.learning-journey').textContent(),/Saved appraisal · Abstract only/);
 assert.match(await page.locator('.learning-journey').textContent(),/reflection is linked/);
 await page.locator('#paper-back-top').click();assert.equal(await page.evaluate(()=>location.hash),'#library');
 for(const choice of ['student','professional','advanced']){await home();await choose(choice);assert.equal(workspace.reflections.length,2);}
 record('return to saved result and resume from each pathway without extra records');
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 const files={};for(const name of ['web/app.js','web/career-pathways.js','web/styles.css','web/paper-details.js','scripts/build.mjs','scripts/check-career-pathways-browser.mjs'])files[name]=createHash('sha256').update(await readFile(name)).digest('hex');
 await writeFile(join(output,'receipt.json'),JSON.stringify({files,kind:'local-chromium-career-pathways',checks,
  browser:browser.version(),api:'synthetic',sourceResponses:'synthetic intercepted before network',accessEvents,downloads,externalRequests:0,errors,hostedVerified:false,physicalAcceptance:false},null,2)+'\n');
 console.log(JSON.stringify({checks,errors,externalRequests:external.length},null,2));
}finally{await context.close();await browser.close();await new Promise(r=>server.close(r));}
