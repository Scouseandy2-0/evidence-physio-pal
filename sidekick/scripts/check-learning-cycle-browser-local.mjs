// Real Chromium against the pinned Worker in local Workerd, never a deployment.
// All database rows and credentials are generated fixtures; outbound requests blocked.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {randomBytes,randomUUID,pbkdf2Sync} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {tmpdir} from 'node:os';
import {join,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {sha256} from './protected-preview-release.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';

const require=createRequire(import.meta.url);
for(const key of ['SIDEKICK_MINIFLARE','SIDEKICK_PLAYWRIGHT','SIDEKICK_CHROMIUM']){
 assert.ok(process.env[key], 'Set '+key+' to the locally installed dependency path.');
}
const {Miniflare,convertV4MiniflareOptions}=require(process.env.SIDEKICK_MINIFLARE);
const {chromium}=require(process.env.SIDEKICK_PLAYWRIGHT);
const chrome=process.env.SIDEKICK_CHROMIUM;
const root=await mkdtemp(join(tmpdir(),'psk-learning-browser-')), target=join(root,'candidate');
const launch=process.argv[2]==='--launch-review';
const repeatSafe=process.argv[2]==='--private-beta-repeat-safe-import';
const hostedPreflight=process.argv[2]==='--private-beta-hosted-preflight';
const reader=hostedPreflight||repeatSafe||process.argv[2]==='--private-beta-reader';
assert(process.argv.length===((launch||reader)?3:2),'Only --launch-review, --private-beta-reader --private-beta-repeat-safe-import or --private-beta-hosted-preflight is accepted.');
const localPin=reader?JSON.parse(await readFile('release/private-beta-'+(hostedPreflight?'hosted-preflight':repeatSafe?'repeat-safe-import':'learning-source-reader')+'-2026-12-06.json','utf8')):null;
const spec=launch?{
  script:'prepare-protected-launch-review.mjs', file:'non-anatomy-launch-review.mjs',
  expected:JSON.parse(await readFile('release/non-anatomy-launch-review-2026-12-06/manifest.json','utf8')).worker.sha256
}:{
  script:'prepare-protected-learning-cycle.mjs',file:'learning-cycle-review.mjs',
  expected:'9f9364ff6e4b1e55e6d225bc0ab4a51eaf7c53b72c6e580700da3c0c12840ad7'
};
const expected=reader?localPin.files['dist-preview/server/index.js'].sha256:spec.expected;
const verifyJourney=launch && process.env.SIDEKICK_RESEARCH_JOURNEY==='1';
const paper={id:'999999987',source:'MED',title:'Fictional research journey fixture',pubYear:'2026',
 isOpenAccess:'Y',inPMC:'Y',pmcid:'PMC9999999',
 abstractText:'Fictional abstract for software QA only.',
 pubTypeList:{pubType:['Journal Article']}};
let providerCalls=0;
const email='learning-browser-fixture@example.invalid';
const gate='fictional-gate-'+randomBytes(12).toString('hex'),password='fictional-owner-'+randomBytes(10).toString('hex');
const live=[], errors=[];
let mf,browser,bridge;
const checks=[];
// Use the actual browser cookie jar for authenticated checks, including
// loopback Secure-cookie handling. Playwright's standalone client may differ.
const readBrowser=async(page,path)=>page.evaluate(async url=>{
 const r=await fetch(url,{cache:'no-store'});
 return {status:r.status,body:await r.text()};
},path);
const pass=(test)=>{checks.push(test);console.log('PASS: '+test);};
try{
 if(reader)execFileSync(process.execPath,['scripts/verify-private-beta-candidate.mjs',hostedPreflight?'--hosted-preflight':repeatSafe?'--repeat-safe-import':'--learning-source-reader'],{stdio:'pipe'});
 const manifest=reader?{deploymentAllowed:false,asset:{after:localPin.files['web/app.js'].sha256}}:
  JSON.parse(execFileSync(process.execPath,['scripts/'+spec.script,target,'--pinned'],{encoding:'utf8'}));
 assert.equal(manifest.deploymentAllowed,false);
 const code=await readFile(reader?'dist-preview/server/index.js':join(target,spec.file),'utf8');
 assert.equal(sha256(code),expected);
 const assets=reader?{}:(await (await import('./load-pinned-protected-research.mjs')).loadPinnedProtectedResearch()).assets;
 const fixtureShellHash=sha256(await readFile('web/index.html'));
 const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
 const options={host:'127.0.0.1',port:0,modules:true,script:code,compatibilityDate:'2026-11-30',
   d1Databases:{DB:randomUUID()},d1Persist:join(root,'db'),
   ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'123456',simple:{limit:20,period:60}}},
   serviceBindings:{ASSETS:async req=>{
     const path=new URL(req.url).pathname, name=path==='/'?'index.html':basename(path);
     if(!/^[a-zA-Z0-9.-]+$/.test(name)||!types[name.split('.').at(-1)])return new Response('',{status:404});
     try{return new Response(assets[name]??await readFile('web/'+name),{headers:{'content-type':types[name.split('.').at(-1)],'cache-control':'no-store'}});}
     catch{return new Response('',{status:404});}
   }},
   outboundService:req=>{
     const url=new URL(req.url);
     if(verifyJourney && url.origin==='https://www.ebi.ac.uk'
        && url.pathname==='/europepmc/webservices/rest/search'
        && url.searchParams.get('query')?.includes(paper.id)){
       assert.equal(req.headers.get('cookie'),null);
       assert.equal(req.headers.get('authorization'),null);
       providerCalls++;
       return Response.json({hitCount:1,resultList:{result:[paper]}});
     }
     live.push(url.origin);
     return new Response('',{status:503});
   },
   bindings:{ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
     // A no-node-compat fixture must not attempt a native scrypt upgrade.
     // This is explicit local test configuration, not a hosted setting claim.
     ...(reader?{ACCOUNT_PASSWORD_UPGRADE:'false'}:{}),
     PREVIEW_SESSION_SECRET:randomBytes(32).toString('hex'),PREVIEW_PASSWORD:gate}};
 mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 await mf.ready;
 // The pinned artifact intentionally rejects other Host origins. Bridge only
 // loopback traffic directly into local Workerd; this never fetches that host.
 const expectedOrigin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
 bridge=createServer(async(req,res)=>{
   try{
     if(!/^\/(?!\/)/.test(req.url)||req.headers.host!=='127.0.0.1:'+bridge.address().port)return res.writeHead(400).end();
     const h=new Headers(req.headers);h.delete('host');h.delete('connection');
     const loopback='http://'+req.headers.host;
     if(h.get('origin')===loopback)h.set('origin',expectedOrigin);
     if(h.get('referer')?.startsWith(loopback+'/'))h.set('referer',expectedOrigin+h.get('referer').slice(loopback.length));
     const chunks=[];let size=0;
     for await(const c of req){size+=c.length;if(size>1024*1024)return res.writeHead(413).end();chunks.push(c);}
     const targetURL=new URL(req.url,expectedOrigin);
     if(targetURL.origin!==expectedOrigin)return res.writeHead(400).end();
     const r=await mf.dispatchFetch(targetURL.href,{method:req.method,headers:h,
       redirect:'manual',...(chunks.length?{body:Buffer.concat(chunks)}:{})});
     const headers=Object.fromEntries(r.headers), cookies=r.headers.getSetCookie();
     if(headers.location?.startsWith(expectedOrigin+'/'))headers.location=loopback+headers.location.slice(expectedOrigin.length);
     if(cookies.length)headers['set-cookie']=cookies;
     const bytes=Buffer.from(await r.arrayBuffer());
     delete headers['content-encoding'];delete headers['transfer-encoding'];headers['content-length']=bytes.length;
     res.writeHead(r.status,headers).end(bytes);
   }catch{res.writeHead(500).end('Local fixture bridge error.');}
 });
 await new Promise(resolve=>bridge.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+bridge.address().port;
 const db=await mf.getD1Database('DB'), schema=new DatabaseSync(':memory:');
 try{
  for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!/^0009|^0012/.test(x)).sort())schema.exec(await readFile('drizzle/'+file,'utf8'));
  for(const {sql} of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all())await db.prepare(sql).run();
 }finally{schema.close();}
 const salt=randomBytes(16),now=Date.now(),stamp=new Date(now).toISOString();
 const date=new Date(now).toISOString().slice(0,10);
 const source={...(reader?{paperId:'DOI:10.1234/fictional-reader-test'}:{pmid:'999999991'}),
  title:'Fictional citation',citation:'Learning QA only',readingBasis:'abstract',attachedAt:stamp};
 const recall=(id,question,rating,hours)=>({id,question,rating,answer:'One fictional answer.',updatedAt:stamp,
   reviewedAt:new Date(now-hours*3600000).toISOString(),reviews:1,source});
 const fixture=validateWorkspace({...emptyWorkspace(),studySets:[{id:'local-revision-set',title:'Fictional test set',
   updatedAt:stamp,cards:[recall('due-fixture','Fictional due prompt','again',26),recall('recent-fixture','Fictional recent prompt','recalled',2)]}],
   reflections:[{id:'fixture-cpd',date:'2025-01-01',minutes:17,title:'Fictional baseline learning',kind:'Reading',learning:'Fictional note only',action:'A fictional follow-up'}]});
 await db.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES('preview-owner',?,'Fictional', 'owner',?,?,100000,'unused-fictional-hash',?,?)")
   .bind(email,pbkdf2Sync(password,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),now,now).run();
 await db.prepare("INSERT INTO workspaces(owner_id,data,revision,updated_at) VALUES('preview-owner',?,1,?)").bind(JSON.stringify(fixture),stamp).run();
 browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--disable-gpu']});
 const context=await browser.newContext({viewport:{width:1280,height:950},serviceWorkers:'block'});
 await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const page=await context.newPage();page.setDefaultTimeout(12000);
 page.on('pageerror',error=>errors.push(error.message));
 const denied=await context.request.get(origin+'/api/workspace');assert.equal(denied.status(),401, (await denied.text()).slice(0,300));
 if(reader){
  for(const name of ['app.js','study.js','research.js','workspace-data.js'])
   assert.equal((await context.request.get(origin+'/'+name)).status(),401);
 }
 await page.goto(origin+'/__preview/login');
 await page.locator('input[name=password]').fill(gate);
 await page.locator('button[type=submit],input[type=submit]').first().click();
 await page.waitForURL('**/__preview/account/login**');
 await page.locator('input[name=email]').fill(email);
 await page.locator('input[name=password]').fill(password);
 await page.locator('button[type=submit],input[type=submit]').first().click();
 await page.waitForFunction(()=>document.querySelector('#sync-status')?.textContent.includes('Account saved'));
 const served=await readBrowser(page,'/app.js');
 assert.equal(served.status,200);assert.equal(sha256(served.body),manifest.asset.after);
 pass('Both private sign-ins accepted; signed-out workspace denied; browser script matches exact pin.');
 if(launch){
  await page.goto(origin+'/#plans');
  await page.getByText('Interactive anatomy is not part of the planned paid launch.',{exact:false}).waitFor();
  assert.doesNotMatch(await page.locator('.plan-table').textContent(),/anatomy/i);
  assert.match(await page.locator('.plan-table').textContent(),/Your saved records & exports/);
  assert.equal(await page.locator('[data-checkout]').count(),0);
  const dashboard=JSON.parse(await readFile('release/dashboard-review-2026-12-05/manifest.json','utf8'));
  const research=JSON.parse(await readFile('release/research-combined-2026-12-05/manifest.json','utf8'));
  for(const [file,digest] of [['portfolio.js',dashboard.assets['portfolio.js'].after],
     ['portfolio-exports.js',research.assets['portfolio-exports.js'].after]]){
   const r=await readBrowser(page,'/'+file);
   assert.equal(r.status,200);assert.equal(sha256(r.body),digest);
  }
  pass('Plans exclude the atlas, billing stays off, saved-record copy stays intact and both CPD assets match the scoped release lineage.');
 }
 await page.goto(origin+'/#learn');
 await page.waitForFunction(()=>document.querySelector('#sync-status')?.textContent.includes('Account saved'));
 const bookmark=page.locator('#learning-content [data-bookmark]').first();
 await bookmark.waitFor();
 const bookmarkId=await bookmark.getAttribute('data-bookmark');
 assert.ok(bookmarkId);
 await bookmark.click();
 assert.equal(await bookmark.getAttribute('aria-pressed'),'true');
 await page.getByRole('tab',{name:'My revision'}).click();
 const due=page.locator('[data-scheduled-study="local-revision-set"]');
 await due.waitFor();
 assert.match(await due.textContent(),/Review 1 due/);
 await due.click();
 assert.equal(await page.locator('#recall-question').textContent(),'Fictional due prompt');
 await page.locator('#reveal-study-answer').click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'recall-answer');
 await page.locator('#rate-recalled').click();
 assert.match(await page.locator('#recall-question').textContent(),/complete/i);
 await page.waitForFunction(async()=>{
   const res=await fetch('/api/workspace',{cache:'no-store'}), body=await res.json();
   return body.workspace?.studySets?.[0]?.cards?.[0]?.rating==='recalled';
 });
 await page.goto(origin+'/#learn');
 await page.reload();
 await page.waitForFunction(()=>document.querySelector('#sync-status')?.textContent.includes('Account saved'));
 await page.getByRole('tab',{name:'Starter units'}).click();
 assert.equal(await page.locator('[data-bookmark]').first().getAttribute('aria-pressed'),'true');
 await page.getByRole('tab',{name:'My revision'}).click();
 await page.getByText('Nothing due now.',{exact:false}).waitFor();
 assert.equal(await due.count(),0);
 const persisted=JSON.parse((await readBrowser(page,'/api/workspace')).body).workspace;
 assert.equal(persisted.studySets[0].cards[1].reviews,1);
 assert.deepEqual(persisted.reflections,fixture.reflections);
 if(reader){
  assert.equal(persisted.studySets[0].cards[0].source.paperId,source.paperId);
  assert.equal((await readBrowser(page,'/api/billing/checkout')).status,503);
  for(const asset of ['study.js','research.js','workspace-data.js','workspace-search.js','teaching.js']){
   const served=await readBrowser(page,'/'+asset);
   assert.equal(served.status,200);assert.equal(sha256(served.body),localPin.files['web/'+asset].sha256);
  }
  pass('Exact protected Worker reads and saves existing DOI revision snapshots; signed-in assets match local pins.');
 }

 const preferences=await readBrowser(page,'/api/learning-preferences');
 assert.equal(preferences.status,reader?503:404);
 if(reader)assert.equal(JSON.parse(preferences.body).code,'LEARNING_SYNC_DISABLED');
 pass('Browser bookmark survives reload; due round shows only the eligible card, reveal moves focus, rating syncs, CPD untouched.');
 if(verifyJourney){
  const workspace=async()=>{
    const r=await readBrowser(page,'/api/workspace');
    assert.equal(r.status,200);
    return JSON.parse(r.body).workspace;
  };
  const waitForSaved=async(predicate,label)=>{
    for(let i=0;i<60;i++){
      const w=await workspace();
      const record=predicate(w);
      if(record)return record;
      await delay(200);
    }
    assert.fail('Workspace did not persist '+label);
  };
  await page.goto(origin+'/#research');
  await page.locator('#research-search input').fill('PMID '+paper.id);
  await page.locator('#research-search button[type=submit]').click();
  const card=page.locator(`[data-paper="MED:${paper.id}"]`);
  await card.getByText(paper.title).first().waitFor();
  const open=card.getByRole('link',{name:'Read free full text'});
  assert.equal(await open.getAttribute('href'),'https://pmc.ncbi.nlm.nih.gov/articles/'+paper.pmcid+'/');
  assert.equal(await open.getAttribute('target'),'_blank');
  await card.locator('[data-save]').click();
  await waitForSaved(w=>w.saved.find(p=>p.pmid===paper.id),'saved paper');
  await page.goto(origin+'/#library');
  await page.locator(`[data-appraise="MED:${paper.id}"]`).click();
  await page.locator('#appraisal-basis').selectOption('abstract');
  await page.locator('#appraisal-design').fill('Fictional design');
  await page.locator('#appraisal-question').fill('Fictional question');
  await page.locator('#appraisal-findings').fill('A fictional learning finding');
  await page.locator('#appraisal-limitations').fill('Abstract only; no clinical conclusions');
  await page.locator('#appraisal-nextStep').fill('Review the methods in an authorised copy');
  await waitForSaved(w=>w.appraisals.find(a=>a.nextStep?.startsWith('Review the methods')),'appraisal');
  await page.locator('#appraisal-reflect').click();
  assert.equal(await page.locator('#reflection-minutes').inputValue(),'');
  await page.locator('#reflection-title').fill('Fictional accepted CPD reflection');
  await page.locator('#reflection-minutes').fill('12');
  await page.locator('#reflection-action').fill('A fictional CPD follow-up');
  await page.locator('#reflection-form button[type=submit]').click();
  const reflection=await waitForSaved(w=>w.reflections.find(p=>p.title==='Fictional accepted CPD reflection'),'reflection');
  assert.equal(reflection.basis,'abstract');
  assert.equal(reflection.minutes,12);
  await page.goto(origin+'/#cpd');
  await page.locator('#portfolio-from').fill(date);
  await page.locator('#portfolio-filters button[type=submit]').click();
  for(const format of ['pdf','word']){
    await page.locator('#export-portfolio-'+format).click();
    const download=page.waitForEvent('download');
    await page.locator('#portfolio-download a[download]').click();
    const file=await (await download).path();
    const contents=format==='pdf'?execFileSync('pdftotext',[file,'-'],{encoding:'utf8'})
      :execFileSync('unzip',['-p',file,'word/document.xml'],{encoding:'utf8'});
    assert.match(contents,/Fictional accepted CPD reflection/);
    assert.match(contents,/Fictional research journey fixture/);
    assert.match(contents,/Abstract only/);
    assert.doesNotMatch(contents,/Fictional baseline learning/);
  }
  assert.equal(providerCalls,1);
  pass('Exact pinned Worker: mocked provider search, source link, saved paper, abstract appraisal, linked CPD and filtered PDF/Word downloads.');
 }
 if(launch){
  const second=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await second.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const mobile=await second.newPage();mobile.setDefaultTimeout(12000);
  mobile.on('pageerror',error=>errors.push(error.message));
  await mobile.goto(origin+'/__preview/login');
  await mobile.locator('input[name=password]').fill(gate);
  await mobile.locator('button[type=submit],input[type=submit]').first().click();
  await mobile.waitForURL('**/__preview/account/login**');
  await mobile.locator('input[name=email]').fill(email);
  await mobile.locator('input[name=password]').fill(password);
  await mobile.locator('button[type=submit],input[type=submit]').first().click();
  await mobile.waitForFunction(()=>document.querySelector('#sync-status')?.textContent.includes('Account saved'));
  await mobile.goto(origin+'/#learn');
  await mobile.waitForFunction(()=>document.querySelector('#sync-status')?.textContent.includes('Account saved'));
  assert.equal(await mobile.locator('[data-bookmark]').first().getAttribute('aria-pressed'),'false');
  await mobile.getByRole('tab',{name:'My revision'}).click();
  await mobile.getByText('Nothing due now.',{exact:false}).waitFor();
  if(verifyJourney){
   const r=await readBrowser(mobile,'/api/workspace');
   assert.equal(r.status,200);
   const w=JSON.parse(r.body).workspace;
   assert.ok(w.saved.some(p=>p.pmid===paper.id));
   assert.ok(w.reflections.some(r=>r.title==='Fictional accepted CPD reflection'&&r.minutes===12&&r.basis==='abstract'));
  }
  await mobile.locator('#account-button').click();
  await mobile.locator('#account-signout').click();
  await mobile.waitForURL('**/__preview/account/login**');
  assert.equal((await readBrowser(mobile,'/api/workspace')).status,401);
  assert.equal((await readBrowser(page,'/api/workspace')).status,200);
  pass('Second mobile-sized browser session sees saved recall but not browser-only bookmarks; logout revokes that session only.');
  if(verifyJourney)pass('A separate mobile-sized sign-in sees the saved paper and linked CPD reflection.');
  await second.close();
 }
 if(reader){
  const memberEmail='separate-learner@example.invalid', memberPassword='fictional-member-'+randomBytes(12).toString('hex');
  const memberSalt=randomBytes(16);
  await db.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES('fictional-member',?,'Separate fiction','member',?,?,100000,?,?)")
   .bind(memberEmail,pbkdf2Sync(memberPassword,memberSalt,100000,32,'sha256').toString('base64url'),memberSalt.toString('base64url'),now,now).run();
  const second=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await second.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  const mobile=await second.newPage();mobile.setDefaultTimeout(12000);
  mobile.on('pageerror',error=>errors.push(error.message));
  await mobile.goto(origin+'/__preview/login');
  await mobile.locator('input[name=password]').fill(gate);
  await mobile.locator('button[type=submit],input[type=submit]').first().click();
  await mobile.waitForURL('**/__preview/account/login**');
  await mobile.locator('input[name=email]').fill(memberEmail);
  await mobile.locator('input[name=password]').fill(memberPassword);
  await mobile.locator('button[type=submit],input[type=submit]').first().click();
  await mobile.waitForFunction(()=>document.querySelector('#sync-status')?.textContent.includes('Account saved'));
  const separate=await readBrowser(mobile,'/api/workspace');
  assert.equal(separate.status,200);
  const body=JSON.parse(separate.body);
  assert.equal(body.account.id,'fictional-member');
  assert.deepEqual(body.workspace,emptyWorkspace());
  await mobile.locator('#account-button').click();
  await mobile.locator('#account-signout').click();
  await mobile.waitForURL('**/__preview/account/login**');
  assert.equal((await readBrowser(mobile,'/api/workspace')).status,401);
  assert.deepEqual(JSON.parse((await readBrowser(page,'/api/workspace')).body).workspace,persisted);
  await second.close();
  pass('Separate fictional member sees no owner records; member sign-out leaves the owner session and records intact.');
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(live,[]);
 await context.close();
 console.log(JSON.stringify({localOnly:true,deploymentAllowed:false,worker:expected,appJS:manifest.asset.after,
   staticShell:'repository checkout fixture (not new hosted HTML readback)',fixtureShellHash,checks,externalCalls:live.length,
   hosted:false,physicalDevice:false,additionalSpend:0}));
}finally{await browser?.close();if(bridge){bridge.closeAllConnections();await new Promise(resolve=>bridge.close(resolve));}await mf?.dispose();await rm(root,{recursive:true,force:true});}
