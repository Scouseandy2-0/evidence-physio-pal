// Non-anatomy acceptance against the real local Worker API and temporary SQLite.
// Fictional publication responses are intercepted for deterministic UI testing;
// live provider correctness is audited separately. No hosted accounts are used.
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {studentUnits} from '../web/student-units.js';
import {learningPacks} from '../web/learning-packs.js';
const runtime=createRequire(resolve(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES||'node_modules','package.json'));
const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const {chromium}=runtime('playwright');
let launch={headless:true,...(process.env.SIDEKICK_CHROMIUM?{executablePath:process.env.SIDEKICK_CHROMIUM,args:['--no-sandbox']}: {})};
try{if(!process.env.SIDEKICK_CHROMIUM){const mod=qa('@sparticuz/chromium'),provider=mod.default||mod;launch={...launch,executablePath:await provider.executablePath(),args:provider.args.filter(arg=>arg!=='--disable-web-security')};}}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;}
// Browser fetches must enforce normal origin behaviour for the real API.
assert.ok(!launch.args?.includes('--disable-web-security'));
const dataDir=mkdtempSync(join(tmpdir(),'physiosidekick-workflows-'));
const port=4183,base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,['scripts/dev.mjs'],{env:{...process.env,PORT:String(port),PHYSIOSIDEKICK_DEV_DATA_DIR:dataDir},stdio:['ignore','pipe','pipe']});
const checks=[],downloads=[];let browser,page;
const fixture={id:'123',source:'MED',title:'Fictional QA reference — software test only',authorString:'Fictional QA Author',authorList:{author:[{fullName:'Fictional QA Author'}]},pubYear:'2026',abstractText:'Fictional abstract for software verification. No clinical conclusions.',pubTypeList:{pubType:['Journal Article']}};
const record=(await import('../web/research.js')).normalizePaper(fixture);
try{
 await new Promise((resolveReady,reject)=>{server.stdout.on('data',s=>{if(s.toString().includes('Local app preview'))resolveReady();});server.once('exit',code=>reject(Error(`Local server exited ${code}`)));});
 browser=await chromium.launch(launch);const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'block'});
 await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 await context.route('**/api/research',route=>route.fulfill({json:{hitCount:1,resultList:{result:[fixture]},provider:'Fictional UI fixture',executedQuery:'Fictional QA query',nextCursorMark:null}}));
 await context.route('**/api/paper?*',route=>route.fulfill({json:{pmid:'123',title:fixture.title,abstractURL:'https://pubmed.ncbi.nlm.nih.gov/123/',abstractStatus:'available',abstract:fixture.abstractText,abstractSource:'PubMed (NCBI)',abstractRetrievedAt:new Date().toISOString(),abstractCopyright:'Fictional QA fixture'}}));
 page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const saved=()=>page.waitForFunction(()=>document.querySelector('#sync-status')?.textContent==='Account saved');
 const workspace=async()=>{await saved();return page.evaluate(async()=>{const r=await fetch('/api/workspace');if(!r.ok)throw Error('Workspace read failed');return (await r.json()).workspace;});};
 const go=async hash=>{await page.goto(`${base}/#${hash}`);await saved();};
 const close=()=>page.locator('.dialog-close').click();
 async function file(format,portfolio=false){
  if(portfolio)await page.locator(`#export-portfolio-${format==='pdf'?'pdf':'word'}`).click();
  else await page.locator(`[data-document-format="${format}"]`).click();
  const link=page.locator(portfolio?'#portfolio-download a[download]':'#learning-export-download a[download]');await link.waitFor();
  const event=page.waitForEvent('download');await link.click();const download=await event;
  const stream=await download.createReadStream();const chunks=[];for await(const chunk of stream)chunks.push(chunk);const bytes=Buffer.concat(chunks);
  assert.ok(bytes.length>500);let text='';
  if(format==='pdf'){assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.includes(Buffer.from('%%EOF')));}
  else{assert.equal(bytes.subarray(0,2).toString(),'PK');const zip=unzipSync(bytes);text=strFromU8(zip['word/document.xml']);assert.ok(zip['[Content_Types].xml']);}
  downloads.push({kind:portfolio?'portfolio':download.suggestedFilename().split('-')[1],format,bytes:bytes.length});if(!portfolio)await close();return text;
 }
 await go('home');
 const guide=page.getByRole('region',{name:'Your first useful steps'});
 assert.equal(await guide.getByRole('link',{name:'Continue in Research'}).getAttribute('href'),'#research');
 await guide.getByRole('button',{name:'Open getting-started guide'}).click();
 assert.equal(await page.getByRole('link',{name:'Open student learning'}).getAttribute('href'),'#learn');
 assert.equal(await page.getByRole('link',{name:'Open FCP teaching'}).getAttribute('href'),'#fcp');
 await close();
 const help=await context.newPage();
 await help.goto(base+'/support.html#plans-faq');
 await help.getByText('What happens to my saved work when I move to Free?',{exact:true}).click();
 await help.getByText(/You can still read and export the work/).waitFor();
 await help.close();
 checks.push('new users can choose research, student learning or FCP; support explains downgrade without opening checkout');
 await go('research');await page.locator('#research-search input').fill('PMID 123');await page.locator('#research-search button[type=submit]').click();await page.locator('[data-save="MED:123"]').first().click();await saved();assert.equal((await workspace()).saved[0].pmid,'123');
 checks.push('research fixture → save through real Worker API');
 await go('home');
 assert.equal(await guide.getByRole('link',{name:'Continue in Saved papers'}).getAttribute('href'),'#library');
 await go('library');await page.locator('[data-appraise="MED:123"]').click();
 await page.locator('#appraisal-basis').selectOption('abstract');await page.locator('#appraisal-basis').dispatchEvent('input');
 await page.locator('#appraisal-design').fill('Fictional design recorded for software QA');
 await page.locator('#appraisal-question').fill('Fictional QA question');await page.locator('#appraisal-findings').fill('Fictional QA findings; no clinical inference');await page.locator('#appraisal-limitations').fill('Only a fictional abstract has been used');await page.locator('#appraisal-reflect').click();assert.match(await page.locator('#appraisal-reflect-status').innerText(),/next learning step/);assert.equal(await page.evaluate(()=>document.activeElement.id),'appraisal-nextStep');await page.locator('#appraisal-nextStep').fill('Read a real source before drawing a conclusion');await saved();
 assert.equal((await workspace()).appraisals[0].basis,'abstract');
 for(const format of ['pdf','docx']){const text=await file(format);if(text){assert.match(text,/Fictional QA findings/);assert.match(text,/Abstract only/);}}
 await page.locator('#appraisal-reflect').click();assert.equal(await page.locator('#reflection-minutes').inputValue(),'');
 await page.locator('#reflection-title').fill('QA included reflection');await page.locator('#reflection-minutes').fill('12');await page.locator('#reflection-action').fill('Check the real source before learning from it');
 await page.locator('#reflection-form button[type=submit]').click();await saved();let w=await workspace();assert.equal(w.reflections[0].minutes,12);assert.equal(w.reflections[0].basis,'abstract');
 checks.push('appraisal saves, PDF/Word retain basis, reflection requires actual time');
 await page.locator('#set-review-date').click();await page.locator('#review-date-value').fill('2099-01-01');await page.locator('#review-date-form button[type=submit]').click();await saved();assert.equal((await workspace()).reflections[0].followUpDate,'2099-01-01');
 await go('cpd');await page.locator('#show-future-reviews').click();assert.match(await page.locator('#main').innerText(),/QA included reflection/);
 await page.locator('[data-set-review-date]').first().click();await page.locator('#clear-review-date').click();await saved();assert.equal((await workspace()).reflections[0].followUpDate,'');assert.equal((await workspace()).reflections[0].minutes,12);
 checks.push('review-date assign/future grouping/remove preserves learning and time');
 // Add a different dated activity through the visible form, then exclude it.
 await page.locator('#new-reflection').click();await page.locator('#reflection-title').fill('QA EXCLUDED record');await page.locator('#reflection-date').fill('2025-01-01');await page.locator('#reflection-minutes').fill('9');await page.locator('#reflection-learning').fill('Fictional excluded learning');await page.locator('#reflection-action').fill('Fictional excluded action');await page.locator('#reflection-form button[type=submit]').click();await saved();
 // The earlier review-date check deliberately leaves Future reviews applied.
 // Reset it before checking the independent learning-date export scenario.
 await page.locator('#reset-portfolio').click();
 await page.locator('#portfolio-from').fill('2026-01-01');await page.locator('#portfolio-filters button[type=submit]').click();
 for(const format of ['pdf','docx']){const text=await file(format,true);if(text){assert.match(text,/QA included reflection/);assert.doesNotMatch(text,/QA EXCLUDED/);assert.match(text,/12 recorded minutes/);assert.match(text,/Abstract only/);}}
 checks.push('filtered CPD PDF/Word exclude other records and retain linked evidence');
 await go('library');
 const progress=page.locator('#library-progress');
 await progress.selectOption('cpd');
 assert.equal(await page.locator('#library-results [data-paper]').count(),1);
 assert.match(await page.locator('.paper-learning-status').innerText(),/Appraisal saved · Linked CPD reflection/);
 await progress.selectOption('not-started');
 await page.getByRole('heading',{name:'No matching saved papers'}).waitFor();
 assert.ok(await page.locator('#export-ris').isDisabled());
 await page.locator('#clear-library-filters').click();
 assert.equal(await progress.inputValue(),'');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'library-search');
 checks.push('library stage filter respects linked CPD and resets without editing saved records');
 // Each supplied FCP pack must produce a usable saved copy without adding CPD.
 const cpdBefore=(await workspace()).reflections.length;
 for(const pack of learningPacks){await go('fcp');await page.locator(`[data-open-pack="${pack.id}"]`).click();await page.locator('#use-learning-pack').click();await page.locator('#session-title').waitFor();assert.equal(await page.locator('#session-title').inputValue(),pack.title);await saved();assert.ok((await workspace()).teachingPlans.some(p=>p.title===pack.title));}
 await page.locator('#session-paper').selectOption(record.id);await page.locator('#attach-session-paper').click();await saved();
 for(const format of ['pdf','docx']){const text=await file(format);if(text){assert.match(text,/Fictional QA reference/);assert.match(text,/Abstract only/);assert.match(text,/Draft teaching plan/);}}
 assert.equal((await workspace()).reflections.length,cpdBefore);checks.push('all six FCP copies persist; attached source/basis export; no CPD auto-recording');
 await page.setViewportSize({width:390,height:844});
 const planTitle=await page.locator('#session-title').inputValue();
 await page.locator('#teaching-reflect').click();
 await page.getByText('A planned session is not a completed activity.',{exact:false}).waitFor();
 assert.equal(await page.locator('#reflection-title').inputValue(),planTitle);
 assert.equal(await page.locator('#reflection-kind').inputValue(),'Teaching');
 assert.equal(await page.locator('#reflection-minutes').inputValue(),'');
 assert.equal(await page.locator('#reflection-learning').inputValue(),'');
 assert.equal((await workspace()).reflections.length,cpdBefore);
 if(process.env.SIDEKICK_VISUAL_REVIEW_DIR) {
  const {mkdirSync}=await import('node:fs');
  const directory=resolve(process.env.SIDEKICK_VISUAL_REVIEW_DIR);
  mkdirSync(directory,{recursive:true});
  await page.locator('#toast.toast-show').waitFor({state:'hidden'});
  await page.locator('#reflection-form').evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:join(directory,'teaching-to-cpd-narrow.png')});
 }
 await page.locator('#reflection-minutes').fill('17');
 await page.locator('#reflection-learning').fill('Fictional teaching reflection for software QA.');
 await page.locator('#reflection-action').fill('Check one cited source.');
 await page.locator('#reflection-form button[type=submit]').click();
 const completed=(await workspace()).reflections.find(r=>r.title===planTitle);
 assert.equal(completed.minutes,17);
 assert.equal(completed.kind,'Teaching');
 assert.equal(completed.source,planTitle);
 checks.push('narrow teaching → explicit CPD draft → saved actual time with source title');
 await page.setViewportSize({width:320,height:800});
 await go('learn');
 await page.locator('#reading-button').click();
 await page.locator('#reading-size').selectOption('largest');
 await close();
 assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize),'20px');
 const tabs=page.getByRole('tablist',{name:'Learning areas'});
 assert.ok(await tabs.evaluate(el=>{
  const row=el.getBoundingClientRect(),children=[...el.querySelectorAll('[role=tab]')];
  return children.length===5&&children.every(tab=>{const box=tab.getBoundingClientRect();return box.left>=row.left-1&&box.right<=row.right+1&&box.height>=44;});
 }));
 assert.ok(await page.locator('#learn-tab-controls').isHidden());
 await page.getByRole('tab',{name:'Starter units'}).focus();
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-revision');
 await page.keyboard.press('ArrowLeft');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-units');
 await page.locator('#reading-button').click();
 await page.locator('#reading-size').selectOption('standard');
 await close();
 await page.setViewportSize({width:1280,height:900});
 checks.push('320px at largest reading size keeps Learn choices visible, with 44px targets and arrow-key focus');
 const nonAnatomyUnits=studentUnits.filter(u=>u.id!=='anatomy-evidence');
 for(const unit of nonAnatomyUnits){await page.locator(`[data-open-unit="${unit.id}"]`).click();assert.equal(await page.locator('.student-questions>li').count(),unit.questions.length);assert.match(await page.locator('#detail-dialog').innerText(),/review pending/);await close();}
 await page.locator(`[data-open-unit="${studentUnits[0].id}"]`).click();await page.locator('#unit-revision').click();await page.locator('#revision-source').selectOption(record.id);assert.equal(await page.locator('#revision-answer').inputValue(),'');await page.locator('#revision-answer').fill('Fictional user-written answer checked for software QA only');await page.locator('#revision-card-form button[type=submit]').click();await saved();
 await page.locator('#practise-study').click();assert.equal(await page.locator('#rate-recalled').count(),0);await page.locator('#reveal-study-answer').click();await page.locator('#rate-recalled').click();await saved();await page.locator('#end-study-practice').click();
 assert.equal((await workspace()).studySets[0].cards[0].rating,'recalled');
 for(const format of ['pdf','docx']){const text=await file(format);if(text){assert.match(text,/Fictional user-written answer/);assert.match(text,/self-reported/);}}
 assert.equal((await workspace()).reflections.length,cpdBefore+1);checks.push('four non-anatomy units render; revision draft/reveal/rating/exports persist without CPD');
 await go('workspace-search');await page.locator('#workspace-query').fill('QA included');await page.locator('#workspace-search-form button[type=submit]').click();assert.match(await page.locator('#workspace-matches').innerText(),/QA included reflection/);
 await page.locator('#report-button').click();await page.locator('#problem-description').fill('Fictional QA support report; no patient information');await page.locator('#problem-form button[type=submit]').click();const report=await page.locator('#problem-text').inputValue();assert.match(report,/Fictional QA support/);assert.ok(!report.includes('Fictional QA findings'));await close();
 checks.push('workspace search and local support-report preview');
 // Rights handling is exercised only in the disposable local database.
 const beforeRights=JSON.stringify(await workspace());await page.locator('#privacy-requests-button').click();await page.locator('#privacy-kind').selectOption('access');await page.locator('#privacy-request-form button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#privacy-request-status')?.textContent.startsWith('Request recorded'));
 await page.locator('#privacy-owner-inbox').click();await page.locator('[data-privacy-review]').click();await page.waitForFunction(()=>document.querySelector('#privacy-request-list')?.textContent.includes('In review'));await page.locator('[data-privacy-close]').click();await page.locator('#confirm-privacy-close').click();await page.waitForFunction(()=>document.querySelector('#privacy-request-list')?.textContent.includes('No open requests to show'));await close();assert.equal(JSON.stringify(await workspace()),beforeRights);checks.push('fictional privacy request → owner review/close without changing learning or sending email');
 // Interrupted saves must remain recoverable after reload.
 await go('library');let failNextWrite=true;await context.route('**/api/workspace',async route=>{if(route.request().method()==='PUT'&&failNextWrite){failNextWrite=false;await route.fulfill({status:503,json:{error:'Fictional temporary outage'}});}else await route.continue();});
 await page.locator('[data-collection]').fill('QA interrupted-save recovery');await page.locator('[data-save-notes]').click();await page.waitForFunction(()=>document.querySelector('#sync-status')?.textContent==='Save interrupted');await context.unroute('**/api/workspace');await page.reload();await saved();assert.equal((await workspace()).saved[0].collection,'QA interrupted-save recovery');checks.push('failed save remains pending and reload safely saves it after recovery');
 // A backup must survive a destructive exercise in this temporary DB only.
 await page.locator('#data-button').click();const backupEvent=page.waitForEvent('download');await page.locator('#export-workspace').click();const backupFile=await backupEvent;const chunks=[];for await(const part of await backupFile.createReadStream())chunks.push(part);const backupBytes=Buffer.concat(chunks);const backup=JSON.parse(backupBytes.toString());assert.equal(backup.workspace.reflections.length,cpdBefore+1);
 const beforeInvalid=JSON.stringify(await workspace());await page.locator('#import-workspace').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{bad')});await page.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('not valid JSON'));assert.equal(JSON.stringify(await workspace()),beforeInvalid);
 await page.locator('#clear-records').click();await page.locator('#clear-confirmation').fill('CLEAR');await page.locator('#confirm-clear').click();await saved();assert.equal((await workspace()).saved.length,0);assert.equal((await workspace()).reflections.length,0);
 await page.locator('#data-button').click();await page.locator('#import-workspace').setInputFiles({name:'fictional-backup.json',mimeType:'application/json',buffer:backupBytes});await page.locator('#confirm-import').click();await saved();const restored=await workspace();for(const key of Object.keys(backup.workspace))assert.equal(restored[key].length,backup.workspace[key].length);assert.equal(restored.saved[0].collection,'QA interrupted-save recovery');checks.push('backup download → invalid file rejection → confirmed local clear → explicit restore preserves every record type');
 const other=await context.newPage();await other.goto(`${base}/#cpd`);await other.waitForFunction(()=>document.querySelector('#sync-status')?.textContent==='Account saved');assert.match(await other.locator('#main').innerText(),/QA included reflection/);await other.close();
 await go('library');assert.equal(await page.locator('[data-appraise="MED:123"]').count(),1);checks.push('reload and second browser page read the same saved workspace');
 // Check viewport reflow separately from real-device/assistive-tech acceptance.
 await page.setViewportSize({width:360,height:800});
 await page.locator('#reading-button').click();
 await page.locator('#reading-size').selectOption('largest');
 await close();
 for(const screen of ['home','research','library','learn','practice','appraisal','fcp','study','teaching','cpd','plans','workspace-search']){
  await go(screen);
  const measure=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,
   title:document.querySelector('main h1')?.textContent.trim()}));
  assert.ok(measure.title,screen+' has no page title');
  assert.ok(measure.scroll<=measure.width+1,screen+' layout extends beyond the viewport: '+measure.scroll);
 }
 checks.push('12 non-anatomy workspaces reflow at 360px and largest text with visible titles');
 if(process.env.SIDEKICK_VISUAL_REVIEW_DIR){
  const directory=resolve(process.env.SIDEKICK_VISUAL_REVIEW_DIR);
  const routes=['home','research','library','learn','practice','appraisal','fcp','study','teaching','cpd','plans','workspace-search','paper/123'];
  const staticPages=['support','privacy','terms','cancellation','storage'];
  for(const [mode,width,height] of [['desktop',1280,900],['narrow',390,844]]){
   await page.setViewportSize({width,height});
   for(const screen of routes){
    await go(screen);
    await page.screenshot({path:join(directory,mode+'-'+screen.replaceAll('/','-')+'.png'),animations:'disabled'});
   }
   // Editors are reached by opening a fictional saved record, not by a
   // cold hash that intentionally falls back to its respective index.
   for(const [screen,button,target] of [['appraisal','[data-open-appraisal]','#appraisal-basis'],
    ['fcp','[data-open-teaching]','#session-title'],['study','[data-open-study]','#study-title']]){
    await go(screen);
    await page.locator(button).first().click();
    await page.locator(target).waitFor();
    await page.screenshot({path:join(directory,mode+'-editor-'+screen+'.png'),animations:'disabled'});
   }
   for(const modal of ['reading','account','privacy-requests','guide','report','data','readiness']){
    await page.locator('#'+modal+'-button').click();
    await page.locator('dialog[open]').waitFor();
    const title=await page.locator('dialog[open] #dialog-title').evaluate(el=>{
     const rect=el.getBoundingClientRect(),scroller=el.closest('#dialog-content'),area=scroller.getBoundingClientRect();
     return scroller.scrollTop===0&&rect.top>=area.top-1&&rect.bottom<=area.bottom;
    });
    assert.ok(title,mode+' '+modal+' title starts outside the visible dialog area');
    await page.screenshot({path:join(directory,mode+'-modal-'+modal+'.png'),animations:'disabled'});
    await close();
   }
   for(const screen of staticPages){
    await page.goto(base+'/'+screen+'.html');
    await page.locator('main h1').waitFor();
    await page.screenshot({path:join(directory,mode+'-page-'+screen+'.png'),animations:'disabled'});
   }
  }
  await go('library');
  checks.push('local screenshots saved for 13 workspaces, 3 editors, 7 dialogs and 5 information pages at two viewports');
 }
 // Seed an existing DOI-only record in the disposable fixture only.
 // The actual workspace route remains flags-off during the subsequent save.
 const doiPaper=(await import('../web/research.js')).openAlexDOIPaper({
  id:'https://openalex.org/W42',doi:'10.1234/DOI-only-fixture',title:'Fictional DOI-only QA paper',retracted:true
 });
 const {DatabaseSync}=await import('node:sqlite');
 const fixtureDB=new DatabaseSync(join(dataDir,'preview.sqlite'));
 try{
  const owner='local-preview-user', row=fixtureDB.prepare('SELECT data FROM workspaces WHERE owner_id=?').get(owner);
  const existing=JSON.parse(row.data);
  const updated={...existing,saved:[...existing.saved,doiPaper]};
  fixtureDB.prepare('UPDATE workspaces SET data=?, revision=revision+1 WHERE owner_id=?').run(JSON.stringify(updated),owner);
 }finally{fixtureDB.close();}
 await page.setViewportSize({width:390,height:844});
 await page.reload(); await saved();
 assert.ok((await workspace()).saved.some(p=>p.id===doiPaper.id));
 await go('fcp');
 const planButton=page.locator('[data-open-teaching]').first();
 const planId=await planButton.getAttribute('data-open-teaching');
 await planButton.click();
 await page.locator('#session-doi-paper').selectOption(doiPaper.id);
 const beforeNote=(await workspace()).teachingPlans.find(p=>p.id===planId);
 await page.locator('#add-session-doi-note').click();
 await page.waitForFunction(()=>document.querySelector('#session-guidance')?.value.includes('https://doi.org/10.1234/doi-only-fixture'));
 await saved();
 const afterNote=(await workspace()).teachingPlans.find(p=>p.id===planId);
 assert.ok(afterNote.guidance.startsWith(beforeNote.guidance));
 assert.match(afterNote.guidance,/Source marked as retracted/);
 assert.deepEqual(afterNote.sources,beforeNote.sources);
 assert.match(await file('docx'),/https:\/\/doi.org\/10.1234\/doi-only-fixture/);
 await page.locator('#add-session-doi-note').click();
 assert.equal((await workspace()).teachingPlans.find(p=>p.id===planId).guidance,afterNote.guidance);
 checks.push('existing DOI-only paper becomes a nonduplicated guidance note at 390px, without a fake PMID or new DOI records');
 // Model rollback readback: local data already contains typed references;
 // the preview API itself must still refuse introducing any new ones.
 const typedDB=new DatabaseSync(join(dataDir,'preview.sqlite'));
 try {
  const owner='local-preview-user';
  const row=typedDB.prepare('SELECT data FROM workspaces WHERE owner_id=?').get(owner);
  const data=JSON.parse(row.data), target=data.teachingPlans.find(p=>p.id===planId);
  const typed={paperId:doiPaper.id,title:doiPaper.title,
   citation:'Fictional fixture, no DOI text in citation.',readingBasis:'notRecorded',retracted:true,attachedAt:new Date().toISOString()};
  target.sources.push(typed);
  const study=data.studySets[0],card=study.cards[0];
  study.cards=[{...card,source:typed}];
  typedDB.prepare('UPDATE workspaces SET data=?,revision=revision+1 WHERE owner_id=?').run(JSON.stringify(data),owner);
 } finally {typedDB.close();}
 await page.reload();await saved();await go('fcp');
 await page.locator(`[data-open-teaching="${planId}"]`).click();
 const teachingLink=page.locator('#session-sources a[href="https://doi.org/10.1234/doi-only-fixture"]');
 await teachingLink.waitFor();
 const typedBasis=page.locator('#session-sources select').last();
 await typedBasis.selectOption('abstract');await saved();
 assert.equal((await workspace()).teachingPlans.find(p=>p.id===planId).sources.at(-1).readingBasis,'abstract');
 assert.match(await file('docx'),/https:\/\/doi.org\/10.1234\/doi-only-fixture/);
 await go('learn');await page.getByRole('tab',{name:'My revision'}).click();await page.locator('[data-open-study]').first().click();
 await page.locator('#study-filter-term').fill('DOI:10.1234/doi-only-fixture');
 await page.locator('#study-filters button[type=submit]').click();
 assert.equal(await page.locator('[data-study-card]').count(),1);
 await page.locator('[data-edit-card]').click();
 assert.equal(await page.locator('#revision-source').inputValue(),doiPaper.id);
 await page.locator('#revision-answer').fill('Fictional edit after rollback.');
 await page.locator('#revision-card-form button[type=submit]').click();await saved();
 const typedCard=(await workspace()).studySets[0].cards[0];
 assert.equal(typedCard.source.paperId,doiPaper.id);
 assert.equal(typedCard.source.retracted,true);
 assert.equal(typedCard.rating,'unrated');
 checks.push('flags-off typed teaching and revision snapshots can be opened, edited and exported without dropping their DOI');
 // All verification leaves only fictional records in a disposable local DB.
 assert.deepEqual(errors,[]);w=await workspace();
 const result={checkedAt:new Date().toISOString(),scope:'Local Chromium + real local Worker workspace API/temporary SQLite; fictional publication fixtures. No hosted authentication, actual Safari/iPhone, reference-manager import, live-provider, independent content or clinical approval.',browser:browser.version(),checks,downloads,records:{papers:w.saved.length,appraisals:w.appraisals.length,reflections:w.reflections.length,teachingPlans:w.teachingPlans.length,studySets:w.studySets.length},errors};
 writeFileSync(process.argv[2]||'docs/nonanatomy-browser-2026-12-02.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}catch(error){if(page)await page.screenshot({path:'/tmp/physiosidekick-workflow-failure.png',fullPage:true}).catch(()=>{});throw error;}
finally{await browser?.close();server.kill();await new Promise(resolveDone=>server.exitCode===null?server.once('exit',resolveDone):resolveDone());rmSync(dataDir,{recursive:true,force:true});}
