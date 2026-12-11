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
const {chromium}=require('playwright-core'),binary=require('@sparticuz/chromium');
const metadataOnly=process.argv[3]==='--metadata';
const finish=metadataOnly||process.argv[3]==='--finish';
const remaining=finish||process.argv[3]==='--remaining';
const app=resolve('web'),out=resolve(process.argv[2]);await mkdir(out,{recursive:true});
const workspace=emptyWorkspace();const paper=normalizePaper({source:'MED',id:'999999987',title:'Fictional shoulder rehabilitation review',pubYear:'2026',authorString:'Example A, Researcher B',journalTitle:'Fictional Journal',doi:'10.1234/fictional'});
workspace.saved=[paper,normalizePaper({source:'MED',id:'999999986',title:'EXCLUDED REFERENCE FIXTURE',pubYear:'2025',authorString:'Other A'})];workspace.appraisals=[newAppraisal(paper)];
const teaching=newTeachingPlan();teaching.title='Fictional team teaching';workspace.teachingPlans=[teaching];workspace.studySets=[newStudySet()];
const account={id:'fictional-visual-qa',name:'Fictional visual review'},checks=[],errors=[],providerRequests=[];
let delayedHelp=false;
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://local').pathname;
 if(path.startsWith('/api/')){const chunks=[];for await(const c of req)chunks.push(c);const input=chunks.length?JSON.parse(Buffer.concat(chunks)):{};let data;
 if(path==='/api/research'){
  providerRequests.push(input);data=input.provider==='openalex'?{provider:'OpenAlex',doiWorkspace:false,papers:[]}:{matched:true,doi:paper.doi,status:'unknown',notices:[],metadata:{doi:paper.doi,title:paper.title,type:'journal-article',journal:paper.journal,year:'2026',date:'2026',authors:[{family:'Example',given:'Alice'},{family:'Researcher',given:'Ben'}]}};
 }else data=path==='/api/account'?{mode:'single',account,preview:true}:path==='/api/workspace'?{account,revision:0,workspace,membership:{kind:'owner'},updatedAt:'2026-12-11T12:00:00Z'}:{plan:'free',billingEnabled:false};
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
 if(!finish){
 await page.goto(origin+'/#library');await page.locator('#library-search').fill('Fictional shoulder');await page.locator('[data-copy]').first().click();await page.locator('#reference-style').selectOption('apa');assert.match(await page.locator('#reference-preview').innerText(),/Fictional shoulder/);await page.locator('.dialog-close').click();record('style-selector-and-preview');
 await page.locator('#library-reference-style').selectOption('apa');await page.locator('#references-word').click();const wordLink=page.locator('#reference-download a');await wordLink.waitFor();let downloaded=page.waitForEvent('download');await wordLink.click();const word=await downloaded;const wordPath=join(out,'filtered-references.docx');await word.saveAs(wordPath);const xml=strFromU8(unzipSync(await readFile(wordPath))['word/document.xml']);assert.match(xml,/Fictional shoulder/);assert.doesNotMatch(xml,/EXCLUDED REFERENCE/);await page.locator('.dialog-close').click();
 await page.locator('#references-pdf').click();const pdfLink=page.locator('#reference-download a');await pdfLink.waitFor();downloaded=page.waitForEvent('download');await pdfLink.click();const pdf=await downloaded,pdfPath=join(out,'filtered-references.pdf');await pdf.saveAs(pdfPath);const pdfText=execFileSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'});assert.match(pdfText,/Fictional shoulder/);assert.doesNotMatch(pdfText,/EXCLUDED REFERENCE/);await page.locator('.dialog-close').click();record('actual-filtered-Word-and-PDF-opened-and-parsed');
 await page.goto(origin+'/#research');await page.locator('#research-search [name=topic]').fill('shoulder');await page.locator('#openalex-panel summary').click();await page.locator('#openalex-search').click();await page.locator('#openalex-status').filter({hasText:/0 shown|No/}).waitFor();assert.deepEqual(providerRequests.find(x=>x.provider==='openalex').filters,{years:'',openAccess:false,sort:'relevance'});record('OpenAlex-filter-request-and-empty-state');
 }
 if(metadataOnly){
 await page.goto(origin+'/#library');await page.locator('[data-detail]').first().click();await page.locator('#check-doi-status').click();await page.locator('#doi-bibliographic-metadata').waitFor();assert.match(await page.locator('#doi-bibliographic-metadata').innerText(),/Alice Example/);await page.locator('[data-copy]').first().click();await page.locator('#reference-style').selectOption('apa');assert.match(await page.locator('#reference-preview').innerText(),/Example, A., & Researcher, B./);assert.equal(await page.locator('#reference-copy-text').isDisabled(),false);await page.screenshot({path:join(out,'reference-preview.png'),fullPage:true});record('matching-DOI-metadata-preview-and-structured-name-citation');
 }else{
 await page.goto(origin+'/#learn');await page.getByRole('tab',{name:'My revision',exact:true}).click();await page.locator('[data-open-study]').first().click();assert.equal(await page.locator('[data-document-format=pdf]').isDisabled(),true);assert.match(await page.locator('.learning-exports').innerText(),/Add a revision card/);assert.equal(await page.locator('dialog[open]').count(),0);record('empty-revision-export-guard');
 await page.goto(origin+'/#home');await page.keyboard.press('Tab');const focus=await page.evaluate(()=>({style:getComputedStyle(document.activeElement).outlineStyle,width:getComputedStyle(document.activeElement).outlineWidth}));assert.notEqual(focus.style,'none');record('keyboard-focus-visible',focus);
 const contexts=browser.contexts().length;delayedHelp=true;const nav=page.waitForURL('**/support.html');await page.getByRole('link',{name:'Help centre',exact:true}).click({noWaitAfter:true});await nav;assert.equal(browser.contexts().length,contexts);assert.equal(await page.locator('h1').innerText(),'Help centre');record('same-tab-help-navigation-with-delayed-response');
 }
 await page.close();assert.deepEqual(errors,[]);
}finally{await browser.close();await new Promise(r=>server.close(r));await writeFile(join(out,'result.json'),JSON.stringify({scope:'Local Chromium emulation with fictional account/API; not Safari, physical device, hosted provider or independent review',checks,errors},null,2)+'\n');}
console.log(JSON.stringify({checks:checks.length,errors,output:out}));
