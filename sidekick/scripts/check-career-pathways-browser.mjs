// Actual Chromium UI, synthetic API responses, loopback only. No hosted/device/auth acceptance claim.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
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
const api=[],external=[],errors=[],checks=[];
const record=label=>{checks.push(label);console.log('PASS: '+label);};
const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
page.setDefaultTimeout(10000);
page.on('pageerror',e=>errors.push(e.message));
await context.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.origin!==origin){external.push(u.origin);await r.abort();return;}
 if(!u.pathname.startsWith('/api/')){await r.continue();return;}
 const method=r.request().method();api.push({path:u.pathname,method,query:u.search});
 if(!account){await r.fulfill({status:401,json:{error:'Sign in required'}});return;}
 if(u.pathname==='/api/account'){await r.fulfill({json:{mode:'multi',preview:true,account:{id:account}}});return;}
 if(u.pathname==='/api/workspace'){
  if(method==='PUT'){const data=r.request().postDataJSON();if(data.revision!==revision){await r.fulfill({status:409,json:{error:'Fictional revision conflict'}});return;}workspace=data.workspace;revision++;}
  await r.fulfill({json:{account:{id:account},membership:{kind:'free'},revision,workspace}});return;
 }
 if(u.pathname==='/api/research'){await r.fulfill({json:{hitCount:0,resultList:{result:[]}}});return;}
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
 assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
 const files={};for(const name of ['web/app.js','web/career-pathways.js','web/styles.css','scripts/build.mjs','scripts/check-career-pathways-browser.mjs'])files[name]=createHash('sha256').update(await readFile(name)).digest('hex');
 await writeFile(join(output,'receipt.json'),JSON.stringify({files,kind:'local-chromium-career-pathways',checks,
  browser:browser.version(),api:'synthetic',externalRequests:0,errors,hostedVerified:false,physicalAcceptance:false},null,2)+'\n');
 console.log(JSON.stringify({checks,errors,externalRequests:external.length},null,2));
}finally{await context.close();await browser.close();await new Promise(r=>server.close(r));}
