// Local browser verification only. Fictional accounts, in-memory workspace,
// outbound browser requests denied. No auth, Cloudflare, billing or anatomy work.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,join} from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {emptyWorkspace} from '../web/workspace-data.js';
import {normalizePaper} from '../web/research.js';
import {newAppraisal} from '../web/appraisal.js';
import {newTeachingPlan} from '../web/teaching.js';
import {newStudySet} from '../web/study.js';
import {unzipSync,strFromU8} from 'fflate';
assert(process.env.SIDEKICK_QA_TOOLS,'Set SIDEKICK_QA_TOOLS to an existing local QA tools package directory.');
const require=createRequire(resolve(process.env.SIDEKICK_QA_TOOLS,'package.json'));
const {chromium}=require('playwright-core'),binary=process.env.SIDEKICK_CHROMIUM_EXECUTABLE?{executablePath:async()=>process.env.SIDEKICK_CHROMIUM_EXECUTABLE,args:['--no-sandbox']}:(()=>{const m=require('@sparticuz/chromium');return m.default||m;})();
const academicOnly=process.argv[3]==='--academic';
const accountOnly=process.argv[3]==='--account-layout';
const warningOnly=process.argv[3]==='--warning-continuity';
const helpOnly=process.argv[3]==='--help-feedback';
const auditOnly=process.argv[3]==='--audit'||helpOnly||academicOnly;
const polishOnly=process.argv[3]==='--polish';
const paginationOnly=process.argv[3]==='--openalex';
const resourcesOnly=process.argv[3]==='--resources';
const metadataOnly=process.argv[3]==='--metadata';
const finish=accountOnly||warningOnly||auditOnly||polishOnly||paginationOnly||resourcesOnly||metadataOnly||process.argv[3]==='--finish';
const remaining=finish||process.argv[3]==='--remaining';
const app=resolve('web'),out=resolve(process.argv[2]);await mkdir(out,{recursive:true});
const workspace=emptyWorkspace();const paper=normalizePaper({source:'MED',id:'999999987',title:'Fictional shoulder rehabilitation review',pubYear:'2026',authorString:'Example A, Researcher B',journalTitle:'Fictional Journal',doi:'10.1234/fictional'});
workspace.saved=[paper,normalizePaper({source:'MED',id:'999999986',title:'EXCLUDED REFERENCE FIXTURE',pubYear:'2025',authorString:'Other A'})];workspace.appraisals=[newAppraisal(paper)];
const teaching=newTeachingPlan();teaching.title='Fictional team teaching';workspace.teachingPlans=[teaching];workspace.studySets=[newStudySet()];
const account={id:accountOnly?'preview-owner':'fictional-visual-qa',name:'Fictional visual review',email:'fictional@example.invalid',role:'owner'},checks=[],errors=[],providerRequests=[];
let delayedHelp=false,failedPage=false;
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://local').pathname;
 if(path.startsWith('/api/')){const chunks=[];for await(const c of req)chunks.push(c);const input=chunks.length?JSON.parse(Buffer.concat(chunks)):{};let data;
 if(path==='/api/research'){
  providerRequests.push(input);
  if(paginationOnly&&input.provider==='openalex'){
   if(input.cursor==='openalex:2'&&!failedPage){failedPage=true;res.writeHead(503,{'content-type':'application/json'});res.end(JSON.stringify({error:'Fictional upstream outage'}));return;}
   const page=input.cursor==='*'?1:Number(input.cursor.split(':')[1]),start=page===1?1:page===2?8:16;
   data={provider:'OpenAlex',doiWorkspace:false,nextCursor:page<3?'openalex:'+(page+1):null,papers:Array.from({length:page===3?3:8},(_,i)=>({id:'https://openalex.org/W'+(start+i),doi:'10.1234/oa'+(start+i),title:'Fictional OpenAlex '+(start+i),authors:[],retracted:page===2&&i===0}))};
  }else data=input.provider==='openalex'?{provider:'OpenAlex',doiWorkspace:false,papers:warningOnly?[{id:'https://openalex.org/W123',doi:paper.doi,pmid:paper.pmid,title:paper.title,authors:['Example A'],authorsTruncated:true,providerOpenAccess:true,retracted:true}]:[]}:{matched:true,doi:paper.doi,status:'unknown',notices:auditOnly?[{kind:'retraction',doi:'10.1234/notice',source:'publisher'}]:[],metadata:{doi:paper.doi,title:paper.title,type:'journal-article',journal:paper.journal,year:'2026',date:'2026',authors:[{family:'Example',given:'Alice'},{family:'Researcher',given:'Ben'}]}};
 }else data=path==='/api/account'?{mode:accountOnly?'multi':'single',account,preview:true,expiresAt:'2026-12-19T12:00:00Z'}:path==='/api/workspace'?{account,revision:0,workspace,membership:{kind:'owner'},updatedAt:'2026-12-11T12:00:00Z'}:{plan:'free',billingEnabled:false};
 res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(data));return;
 }
 if(!/^\/[a-zA-Z0-9.-]*$/.test(path))throw Error();
 if(delayedHelp&&path==='/support.html')await new Promise(r=>setTimeout(r,700));
 const data=await readFile(join(app,path==='/'?'index.html':path));res.writeHead(200,{'content-type':({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(path)]||'text/html','cache-control':'no-store'});res.end(data);
 }catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await binary.executablePath(),args:binary.args.filter(x=>!/^--(disable-web-security|allow-running-insecure-content|single-process)/.test(x)),headless:true});
const record=(name,evidence={})=>checks.push({name,...evidence});
try{
 for(const [name,width,height,scale]of [['macbook',1366,900,1],['desktop',1920,1080,1],['iphone',390,844,1],['android',412,915,1],['landscape',844,390,1],['enlarged',390,844,2]]){
  if(finish||(remaining&&name!=='enlarged'))continue;
  const page=await browser.newPage({viewport:{width,height}});page.on('pageerror',e=>errors.push({name,message:e.message}));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  for(const route of (remaining?[]:['home','research','library','appraisal','learn','fcp','cpd','practice'])){
   await page.goto(origin+'/#'+route);await page.locator('#sync-status').filter({hasText:'Account saved'}).waitFor();
   if(scale===2)await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflow,false,`${name}/${route} horizontal overflow`);record('reflow',{viewport:name,route,width,height,textScale:scale});
   if(route==='learn'){
    const gap=await page.locator('.student-units article').first().evaluate(n=>{const b=[...n.querySelectorAll('button')].map(x=>x.getBoundingClientRect());return b[1].y>=b[0].bottom?b[1].y-b[0].bottom:b[1].x-b[0].right;});assert(gap>=12,'Learning actions must have a visible gap');record('learning-action-spacing',{viewport:name,gap});
   }
   if((name==='macbook'&&['library','fcp','appraisal'].includes(route))||(name==='iphone'&&route==='learn')||(name==='enlarged'&&route==='research'))await page.screenshot({path:join(out,name+'-'+route+'.png'),fullPage:true});
  }
  for(const path of ['support','privacy','storage','terms','cancellation','installation']){
   await page.goto(origin+'/'+path+'.html');if(scale===2)await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   assert.equal(await page.locator('h1').count(),1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`${name}/${path} overflow`);record('information-page',{viewport:name,path});
  }
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:1366,height:900}});page.on('pageerror',e=>errors.push({name:'functional',message:e.message}));await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 if(academicOnly){
 await page.goto(origin+'/#library');await page.locator('[data-detail]').first().click();await page.locator('#check-doi-status').click();await page.locator('#doi-bibliographic-metadata').waitFor();await page.goto(origin+'/#library');
 const before=JSON.stringify(workspace);
 for(const style of ['apa','harvard','vancouver','ama'])for(const format of ['pdf','docx']){
  await page.locator('#library-reference-style').selectOption(style);const opener=format==='pdf'?'#references-pdf':'#references-word';await page.locator(opener).click();
  await page.locator('#reference-review-list').waitFor();assert.equal(await page.locator('#reference-export-confirm').isDisabled(),true);assert.match(await page.locator('#reference-export-alert').innerText(),/issues need review/);assert.match(await page.locator('#reference-review-list').innerText(),/retracted/i);
  if(['vancouver','ama'].includes(style)){await page.locator('#reference-down-0').click();assert.equal(await page.locator('#reference-review-list input[type=checkbox]').first().getAttribute('id'),'reference-include-1');assert.match(await page.locator('#reference-style-guidance').innerText(),/first cite/);await page.locator('#reference-up-0').click();record('numeric-order-controls',{style,format});}
  else assert.doesNotMatch(await page.locator('#reference-style-guidance').innerText(),/first-citation|first cite/);
  await page.locator('#reference-exclude-flagged').click();assert.match(await page.locator('#reference-review-summary').innerText(),/0 of 2/);assert.equal(await page.locator('#reference-export-confirm').isDisabled(),true);await page.locator('#reference-select-all').click();await page.locator('#reference-include-1').uncheck();
  if(style==='harvard'){
   await page.locator('#reference-review-ack').check();assert.equal(await page.locator('#reference-export-confirm').isDisabled(),true);
   await page.locator('#reference-bulk-date').fill('2999-01-01');await page.locator('#reference-apply-date').click();assert.match(await page.locator('#reference-export-status').innerText(),/no later than today/);
   await page.locator('#reference-bulk-date').fill('2026-12-01');await page.locator('#reference-apply-date').click();assert.equal(await page.locator('#reference-date-0').inputValue(),'2026-12-01');record('Harvard-date-required-and-bulk-entry',{format});
  }
  await page.locator('#reference-review-ack').check();assert.equal(await page.locator('#reference-export-confirm').isDisabled(),false);await page.locator('#reference-export-confirm').click();await page.locator('#reference-download a').first().waitFor();assert.equal(await page.locator('#reference-download a').count(),2);
  for(const [index,suffix]of [[0,'academic'],[1,'report']]){const pending=page.waitForEvent('download');await page.locator('#reference-download a').nth(index).click();const file=await pending,path=join(out,style+'-'+suffix+'.'+format);await file.saveAs(path);let text;
   if(format==='pdf')text=execFileSync('pdftotext',[path,'-'],{encoding:'utf8'});else text=strFromU8(unzipSync(await readFile(path))['word/document.xml']);
   assert.doesNotMatch(text,/EXCLUDED REFERENCE FIXTURE/);
   if(suffix==='academic'){assert.match(text,/Retracted\s+article/);assert.doesNotMatch(text,/PhysioSidekick|WARNING:|Check: Check/);if(style==='harvard')assert.match(text,/Accessed 1 December 2026/);}
   else{assert.match(text,/Reference verification report/);assert.match(text,/Retraction notice indexed by Crossref/);assert.doesNotMatch(text,/Check: Check/);}
  }
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),opener.slice(1));record('review-exclusion-two-downloads-and-focus-return',{style,format});
 }
 for(const [opener,format]of [['#export-citations','txt'],['#export-ris','ris']]){await page.locator('#library-reference-style').selectOption('harvard');await page.locator(opener).click();assert.equal(await page.locator('#reference-export-confirm').isDisabled(),true);if(format==='txt'){await page.locator('#reference-bulk-date').fill('2026-12-01');await page.locator('#reference-apply-date').click();}else{assert.equal(await page.locator('#reference-bulk-date').count(),0);assert.doesNotMatch(await page.locator('#reference-style-guidance').innerText(),/first cite|must match/);}await page.locator('#reference-review-ack').check();await page.locator('#reference-export-confirm').click();await page.locator('#reference-download a').first().waitFor();const pending=page.waitForEvent('download');await page.locator('#reference-download a').first().click();const file=await pending,path=join(out,'reviewed.'+format);await file.saveAs(path);const text=await readFile(path,'utf8');assert.match(text,/Retract/i);if(format==='ris'){assert.match(text,/TY  -/);assert.doesNotMatch(text,/Accessed|Year letters|2026a/);}else assert.doesNotMatch(text,/PhysioSidekick|Check:/);await page.locator('#reference-review-ack').uncheck();assert.equal(await page.locator('#reference-download a').count(),0);assert.equal(await page.locator('#reference-export-confirm').isDisabled(),true);await page.keyboard.press('Escape');record('text-manager-review-download-and-revocation',{format});}
 for(const [width,height,scale]of [[390,844,1],[390,844,2],[844,390,1]]){await page.setViewportSize({width,height});await page.evaluate(scale=>document.documentElement.style.fontSize=scale===2?'200%':'',scale);await page.locator('#references-word').click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:join(out,'academic-review-'+width+'-'+scale+'.png'),fullPage:true});await page.keyboard.press('Escape');record('review-responsive-large-text',{width,height,scale});}
 assert.equal(JSON.stringify(workspace),before);record('no-saved-paper-mutation');
 }else if(!finish){
 await page.goto(origin+'/#library');await page.locator('#library-search').fill('Fictional shoulder');await page.locator('[data-copy]').first().click();await page.locator('#reference-style').selectOption('apa');assert.match(await page.locator('#reference-preview').innerText(),/Fictional shoulder/);await page.locator('.dialog-close').click();record('style-selector-and-preview');
 await page.locator('#library-reference-style').selectOption('apa');await page.locator('#references-word').click();const wordLink=page.locator('#reference-download a');await wordLink.waitFor();let downloaded=page.waitForEvent('download');await wordLink.click();const word=await downloaded;const wordPath=join(out,'filtered-references.docx');await word.saveAs(wordPath);const xml=strFromU8(unzipSync(await readFile(wordPath))['word/document.xml']);assert.match(xml,/Fictional shoulder/);assert.doesNotMatch(xml,/EXCLUDED REFERENCE/);await page.locator('.dialog-close').click();
 await page.locator('#references-pdf').click();const pdfLink=page.locator('#reference-download a');await pdfLink.waitFor();downloaded=page.waitForEvent('download');await pdfLink.click();const pdf=await downloaded,pdfPath=join(out,'filtered-references.pdf');await pdf.saveAs(pdfPath);const pdfText=execFileSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'});assert.match(pdfText,/Fictional shoulder/);assert.doesNotMatch(pdfText,/EXCLUDED REFERENCE/);await page.locator('.dialog-close').click();record('actual-filtered-Word-and-PDF-opened-and-parsed');
 await page.goto(origin+'/#research');await page.locator('#research-search [name=topic]').fill('shoulder');await page.locator('#openalex-panel summary').click();await page.locator('#openalex-search').click();await page.locator('#openalex-status').filter({hasText:/0 shown|No/}).waitFor();assert.deepEqual(providerRequests.find(x=>x.provider==='openalex').filters,{years:'',openAccess:false,sort:'relevance'});record('OpenAlex-filter-request-and-empty-state');
 }
 if(academicOnly){ /* The dedicated academic checks above are complete. */ }else if(accountOnly){
 for(const [name,width,height,scale]of [['desktop',1366,900,1],['phone',390,844,1],['large-text',390,844,2]]){await page.setViewportSize({width,height});await page.goto(origin+'/#home');await page.locator('#sync-status').filter({hasText:'Account saved'}).waitFor();if(scale===2)await page.evaluate(()=>document.documentElement.style.fontSize='200%');await page.locator('#account-button').click();await page.locator('#invite-form').waitFor();const bounds=await page.locator('dialog').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:join(out,name+'-multi-account.png')});await page.locator('#account-password').click();await page.locator('#dialog-title').filter({hasText:'password'}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:join(out,name+'-password-form.png')});await page.keyboard.press('Escape');record('multi-account-owner-and-password-form-layout',{viewport:name,textScale:scale});}
 }else if(warningOnly){
 await page.goto(origin+'/#research');await page.locator('#research-search [name=topic]').fill('shoulder');await page.locator('#openalex-panel summary').click();await page.locator('#openalex-search').click();await page.locator('#openalex-results li').waitFor();assert.match(await page.locator('#openalex-results').innerText(),/Author list shortened/);assert.match(await page.locator('#openalex-results').innerText(),/reuse rights are not verified/);assert.match(await page.locator('#openalex-status').innerText(),/24 results/);await page.locator('#openalex-clear').click();assert.equal(await page.locator('#openalex-results li').count(),0);await page.evaluate(()=>location.hash='library');await page.locator('[data-copy]').first().click();assert.match(await page.locator('#reference-notes').innerText(),/marked retracted/);await page.locator('.dialog-close').click();await page.locator('#library-search').fill('Fictional shoulder');const pending=page.waitForEvent('download');await page.locator('#export-ris').click();const file=await pending;await file.saveAs(join(out,'warnings.ris'));assert.match(await readFile(join(out,'warnings.ris'),'utf8'),/retracted/i);record('OpenAlex-cleared-results-retain-existing-saved-paper-warning-in-citation-and-RIS');
 await page.reload();await page.locator('[data-copy]').first().click();assert.doesNotMatch(await page.locator('#reference-notes').innerText(),/marked retracted/);record('visit-index-warning-clears-on-reload-without-rewriting-saved-record');
 }else if(auditOnly){
 if(!helpOnly){
 await page.goto(origin+'/#library');await page.locator('[data-detail]').first().click();await page.locator('#check-doi-status').click();await page.locator('#doi-bibliographic-metadata').waitFor();assert.match(await page.locator('#doi-bibliographic-metadata').innerText(),/not saved to your account/);
 await page.locator('[data-copy]').first().click();await page.locator('#reference-style').selectOption('apa');assert.match(await page.locator('#reference-notes').innerText(),/WARNING: Retraction/);assert.match(await page.locator('#reference-in-text').innerText(),/Example & Researcher/);
 await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write:async()=>{throw Error('Fictional HTML denial');},writeText:async text=>window.__fictionalCopy=text}});});
 await page.locator('#reference-copy').click();await page.locator('#reference-status').filter({hasText:'plain text'}).waitFor();assert.match(await page.evaluate(()=>window.__fictionalCopy),/WARNING: Retraction/);await page.locator('.dialog-close').click();record('Crossref-notices-to-reference-dialog-and-plain-clipboard-fallback');
 await page.goto(origin+'/#library');await page.locator('#library-reference-style').selectOption('apa');await page.locator('#library-search').fill('Fictional shoulder');
 const pending=page.waitForEvent('download');await page.locator('#export-citations').click();const download=await pending;await download.saveAs(join(out,'references.txt'));assert.match(await readFile(join(out,'references.txt'),'utf8'),/WARNING: Retraction/);record('filtered-TXT-export-preserves-visit-notice');
 for(const [name,width,height,scale]of [['desktop',1366,900,1],['phone',390,844,1],['large-text',390,844,2]]){
  await page.setViewportSize({width,height});await page.goto(origin+'/#home');await page.locator('#sync-status').filter({hasText:'Account saved'}).waitFor();if(scale===2)await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  await page.keyboard.press('Tab');await page.locator('#main').focus();const outline=await page.locator('#main').evaluate(n=>({color:getComputedStyle(n).outlineColor,width:getComputedStyle(n).outlineWidth}));assert.equal(outline.color,'rgb(23, 103, 173)');record('workspace-focus-remains-blue',{viewport:name,...outline});
  for(const id of ['account-button','data-button','report-button','reading-button','guide-button','readiness-button']){
   await page.locator('#'+id).click();await page.locator('dialog[open]').waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);const bounds=await page.locator('dialog').boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);assert.equal(await page.locator('.dialog-close').isVisible(),true);if(id==='account-button'||id==='report-button')await page.screenshot({path:join(out,name+'-'+id+'.png')});await page.keyboard.press('Escape');await page.locator('dialog[open]').waitFor({state:'detached'});record('modal-reflow-and-keyboard-close',{viewport:name,dialog:id});
  }
  for(const name of ['support','installation','privacy','storage','terms','cancellation']){await page.goto(origin+'/'+name+'.html');if(scale===2)await page.evaluate(()=>document.documentElement.style.fontSize='200%');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);assert.equal(await page.locator('.information-footer [aria-current=page]').count(),1);assert.equal(await page.locator('.information-footer a').count(),7);record('consistent-information-navigation',{viewport:width,textScale:scale,page:name});}
 }
 }
 await page.goto(origin+'/#home');delayedHelp=true;await page.evaluate(()=>new MutationObserver(()=>{const status=document.querySelector('#information-navigation-status');if(status)console.log('QA_HELP_FEEDBACK:'+status.textContent);}).observe(document.body,{childList:true,subtree:true}));const feedback=page.waitForEvent('console',{predicate:m=>m.text().startsWith('QA_HELP_FEEDBACK:')});const navigation=page.waitForURL('**/support.html');await page.getByRole('link',{name:'Help centre',exact:true}).click({noWaitAfter:true});assert.match((await feedback).text(),/Opening Help/);await navigation;record('Help-loading-feedback-before-delayed-document');
 await page.goto(origin+'/#library');await page.locator('[data-copy]').first().click();assert.doesNotMatch(await page.locator('#reference-notes').innerText(),/10.1234\/notice/);record('reload-clears-visit-only-Crossref-enrichment');
 }else if(metadataOnly){
 await page.goto(origin+'/#library');await page.locator('[data-detail]').first().click();await page.locator('#check-doi-status').click();await page.locator('#doi-bibliographic-metadata').waitFor();assert.match(await page.locator('#doi-bibliographic-metadata').innerText(),/Alice Example/);await page.locator('[data-copy]').first().click();await page.locator('#reference-style').selectOption('apa');assert.match(await page.locator('#reference-preview').innerText(),/Example, A., & Researcher, B./);assert.equal(await page.locator('#reference-copy-text').isDisabled(),false);await page.screenshot({path:join(out,'reference-preview.png'),fullPage:true});record('matching-DOI-metadata-preview-and-structured-name-citation');
 }else if(polishOnly){
 await page.setViewportSize({width:390,height:844});await page.goto(origin+'/#research');assert.equal(await page.locator('.filter-disclosure').getAttribute('open'),null);assert.equal(await page.locator('#year-filter').isVisible(),false);await page.locator('.filter-disclosure summary').click();assert.equal(await page.locator('#year-filter').isVisible(),true);await page.evaluate(()=>document.documentElement.style.fontSize='200%');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);await page.screenshot({path:join(out,'phone-research-filters-200.png'),fullPage:true});record('mobile-disclosure-filters-remain-available-at-enlarged-text');
 await page.setViewportSize({width:1366,height:900});await page.goto(origin+'/#research');assert.notEqual(await page.locator('.filter-disclosure').getAttribute('open'),null);record('desktop-research-filters-default-open');
 await page.goto(origin+'/#library');await page.locator('[data-copy]').first().click();await page.locator('#reference-style').selectOption('vancouver');assert.equal(await page.locator('#reference-number-field').isVisible(),true);await page.locator('#reference-number').fill('7');assert.equal(await page.locator('#reference-copy-text').isDisabled(),false);await page.locator('#reference-number').fill('0');assert.equal(await page.locator('#reference-copy-text').isDisabled(),true);await page.locator('#reference-style').selectOption('apa');assert.equal(await page.locator('#reference-number-field').isVisible(),false);record('numeric-reference-control-validates-and-hides-for-author-date-styles');
 }else if(paginationOnly){
 await page.goto(origin+'/#research');await page.locator('#research-search [name=topic]').fill('shoulder');await page.locator('#year-filter').selectOption('2');await page.locator('#open-access').check();await page.locator('#openalex-panel summary').click();await page.locator('#openalex-search').click();await page.locator('#openalex-more').waitFor();assert.equal(await page.locator('#openalex-results li').count(),8);
 await page.locator('#research-search [name=topic]').fill('UNSENT OTHER TOPIC');await page.locator('#year-filter').selectOption('5');await page.locator('#openalex-more').click();await page.locator('#openalex-status').filter({hasText:'Fictional upstream outage'}).waitFor();assert.equal(await page.locator('#openalex-results li').count(),8);assert.equal(providerRequests.length,2);record('OpenAlex-page-failure-preserves-cards-without-auto-retry');
 await page.locator('#openalex-more').click();await page.locator('#openalex-results li').nth(14).waitFor();assert.equal(await page.locator('#openalex-results li').count(),15);assert.equal(providerRequests[2].term,'shoulder');assert.deepEqual(providerRequests[2].filters,{years:'2',openAccess:true,sort:'relevance'});assert.match(await page.locator('#openalex-results').innerText(),/Marked retracted/);
 await page.locator('#openalex-more').click();await page.locator('#openalex-results li').nth(17).waitFor();assert.equal(await page.locator('#openalex-more').count(),0);assert.equal(await page.locator('#openalex-results li').count(),18);record('OpenAlex-applied-filter-pagination-deduplication-retraction-and-page-cap');
 }else if(resourcesOnly){
 await page.goto(origin+'/#learn');await page.locator('[data-open-unit]').first().click();await page.locator('#unit-word').click();const unitLink=page.locator('#resource-download a');await unitLink.waitFor();let pending=page.waitForEvent('download');await unitLink.click();const unit=await pending,unitPath=join(out,'student-unit.docx');await unit.saveAs(unitPath);const xml=strFromU8(unzipSync(await readFile(unitPath))['word/document.xml']);assert.match(xml,/Finding real research papers/);assert.match(xml,/review/i);assert.match(xml,/https:\/\//);await page.locator('.dialog-close').click();record('student-resource-Word-downloaded-and-parsed');
 await page.goto(origin+'/#fcp');await page.locator('[data-open-pack]').first().click();await page.locator('#pack-pdf').click();const packLink=page.locator('#resource-download a');await packLink.waitFor();pending=page.waitForEvent('download');await packLink.click();const pack=await pending,packPath=join(out,'teaching-pack.pdf');await pack.saveAs(packPath);const extracted=execFileSync('pdftotext',[packPath,'-'],{encoding:'utf8'});assert.match(extracted,/Knee OA/);assert.match(extracted,/review/i);record('teaching-resource-PDF-downloaded-and-parsed');
 }else{
 await page.goto(origin+'/#learn');await page.getByRole('tab',{name:'My revision',exact:true}).click();await page.locator('[data-open-study]').first().click();assert.equal(await page.locator('[data-document-format=pdf]').isDisabled(),true);assert.match(await page.locator('.learning-exports').innerText(),/Add a revision card/);assert.equal(await page.locator('dialog[open]').count(),0);record('empty-revision-export-guard');
 await page.goto(origin+'/#home');await page.keyboard.press('Tab');const focus=await page.evaluate(()=>({style:getComputedStyle(document.activeElement).outlineStyle,width:getComputedStyle(document.activeElement).outlineWidth}));assert.notEqual(focus.style,'none');record('keyboard-focus-visible',focus);
 const contexts=browser.contexts().length;delayedHelp=true;const nav=page.waitForURL('**/support.html');await page.getByRole('link',{name:'Help centre',exact:true}).click({noWaitAfter:true});await nav;assert.equal(browser.contexts().length,contexts);assert.equal(await page.locator('h1').innerText(),'Help centre');record('same-tab-help-navigation-with-delayed-response');
 }
 await page.close();assert.deepEqual(errors,[]);
}catch(error){errors.push({name:'assertion-or-harness',message:error.message});throw error;}finally{await browser.close();await new Promise(r=>server.close(r));await writeFile(join(out,'result.json'),JSON.stringify({scope:'Local Chromium emulation with fictional account/API; not Safari, physical device, hosted provider or independent review',checks,errors},null,2)+'\n');}
console.log(JSON.stringify({checks:checks.length,errors,output:out}));
