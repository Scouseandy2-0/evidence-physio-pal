// Owned-application browser test: hosted bytes and D1; synthetic research, no providers.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {prepareWorkspaceBrowserTrust} from './workspace-browser-trust.mjs';
const require=createRequire(import.meta.url),sha=x=>createHash('sha256').update(x).digest('hex');
export function workspaceBrowserProxy(env=process.env){
 const source=env.HTTPS_PROXY??env.https_proxy??env.HTTP_PROXY??env.http_proxy;
 if(!source)return undefined;
 const url=new URL(source);assert.ok(['http:','https:'].includes(url.protocol));
 return {server:url.protocol+'//'+url.host,...(url.username?{username:decodeURIComponent(url.username),password:decodeURIComponent(url.password)}:{})};
}
export async function verifyIntegratedJourney(dir,{localFixture=false}={}){
 const client=JSON.parse(await readFile(join(dir,'client.json')));
 if(localFixture)assert.match(client.host,/^https:\/\/127\.0\.0\.1:\d+$/);
 const {chromium}=require(process.env.SIDEKICK_PLAYWRIGHT);
 const provider=process.env.SIDEKICK_CHROMIUM_PROVIDER?require(process.env.SIDEKICK_CHROMIUM_PROVIDER):null;
 const releaseTrust=localFixture?()=>{}:prepareWorkspaceBrowserTrust();
 const browser=await chromium.launch({executablePath:provider?await provider.executablePath():process.env.SIDEKICK_CHROMIUM||'/usr/bin/chromium',
  args:provider?provider.args.filter(a=>a!=='--disable-web-security'&&!a.startsWith('--ignore-certificate-errors')):['--no-sandbox']}).catch(e=>{releaseTrust();throw e;});
 const context=await browser.newContext({viewport:{width:390,height:844},...(localFixture?{ignoreHTTPSErrors:true}:workspaceBrowserProxy()?{proxy:workspaceBrowserProxy()}:{}),extraHTTPHeaders:{'x-sidekick-qa':client.token}}).catch(async e=>{try{await browser.close();}finally{releaseTrust();}throw e;});
 const phases=[],errors=[],external=[],checks=[];let stage='browser setup';
 const paper={id:'98765123',source:'MED',title:'Fictional integrated hosted workflow paper',authorString:'Fictional QA Author',pubYear:'2026',abstractText:'Fictional abstract, software testing only.',isOpenAccess:'Y',inPMC:'Y',pmcid:'PMC9999999',doi:'10.1234/fictional-integrated'};
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!==client.host){external.push(url.origin);await route.abort();return;}
  if(url.pathname==='/api/research'){
   await route.fulfill({json:{hitCount:1,resultList:{result:[paper]},provider:'Synthetic QA research result',nextCursorMark:null}});return;
  }
  await route.continue();
 });
 const login=async account=>{
  for(const [path,form] of [['/__preview/login',{password:client.gate,next:'/'}],['/__preview/account/login',{email:account.email,password:account.password,next:'/'}]]){
   stage=path==='/__preview/login'?'preview gate login':'fictional account login';
   const r=await context.request.post(client.host+path,{form,maxRedirects:0,headers:{origin:client.host,'sec-fetch-site':'same-origin'}});assert.equal(r.status(),303);
   assert.equal(r.headers()['x-sidekick-qa-phase'],'candidate');
  }
 };
 const read=async()=>{
  const r=await context.request.get(client.host+'/api/workspace');assert.equal(r.status(),200);
  assert.equal(r.headers()['x-sidekick-qa-phase'],'candidate');return r.json();
 };
 const waitFor=async predicate=>{
  for(let i=0;i<20;i++){const state=await read();if(predicate(state.workspace))return state;await new Promise(r=>setTimeout(r,400));}
  throw Error('Hosted workspace did not acknowledge the expected fictional workflow state.');
 };
 try{
  await login(client.accounts[0]);const before=await read();
  const page=await context.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(new URL(r.url()).origin===client.host&&new URL(r.url()).pathname!=='/api/research')phases.push(r.headers()['x-sidekick-qa-phase']);});
  stage='hosted application render';await page.goto(client.host+'/#home');await page.locator('#change-career-pathway').waitFor();
  stage='career pathways';for(const [choice,title]of [['student','Keep learning'],['professional','Your CPD'],['advanced','Evidence to teaching']]){
   await page.locator('#change-career-pathway').click();await page.locator('#career-pathway').selectOption(choice);
   await page.locator('#career-pathway-form button[type=submit]').click();
   assert.equal(await page.locator('.career-lead h2').textContent(),title);
   for(const hash of ['research','learn','practice','cpd','fcp','library'])assert.equal(await page.locator('#desktop-nav a[href="#'+hash+'"]').count(),1);
  }
  assert.deepEqual((await read()).workspace,before.workspace);
  await page.reload();await page.locator('.career-lead').waitFor();
  assert.equal(await page.locator('.career-lead h2').textContent(),'Evidence to teaching');
  checks.push('three personalised hosted dashboards, shared navigation, browser preference retained and no record mutation');
  stage='research to CPD';await page.setViewportSize({width:1440,height:1000});
  await page.locator('#desktop-nav a[href="#research"]').click();
  await page.locator('#research-search input').fill('fictional hosted research question');
  await page.locator('#research-search button[type=submit]').click();
  await page.locator('[data-detail="MED:98765123"]').first().click();await page.locator('#paper-journey-heading').waitFor();
  assert.match(await page.locator('.learning-journey').textContent(),/provider controls access/);
  await page.locator('.paper-record [data-save]').click();
  await waitFor(w=>w.saved.some(p=>p.id==='MED:98765123'));
  await page.locator('#paper-saved-progress').getByText('Saved in your papers.',{exact:true}).waitFor();
  await page.locator('.learning-journey [data-appraise]').click();
  await page.locator('#appraisal-basis').selectOption('abstract');await page.locator('#appraisal-basis').dispatchEvent('input');
  for(const [id,text]of [['design','Fictional design'],['question','Fictional integrated question'],['findings','Hosted fictional learning finding'],['limitations','Abstract only; not clinical evidence'],['nextStep','Read an authorised source before drawing conclusions']])await page.locator('#appraisal-'+id).fill(text);
  await waitFor(w=>w.appraisals.some(a=>a.paperId==='MED:98765123'&&a.findings==='Hosted fictional learning finding'&&a.basis==='abstract'));
  await page.locator('#appraisal-reflect').click();assert.equal(await page.locator('#reflection-minutes').inputValue(),'');
  await page.locator('#reflection-title').fill('Fictional integrated hosted CPD');await page.locator('#reflection-minutes').fill('12');
  await page.locator('#reflection-form button[type=submit]').click();
  const final=await waitFor(w=>w.reflections.some(r=>r.title==='Fictional integrated hosted CPD'&&r.minutes===12));
  assert.equal(final.workspace.reflections.length,before.workspace.reflections.length+1);
  const reflection=final.workspace.reflections.find(r=>r.title==='Fictional integrated hosted CPD');assert.equal(reflection.basis,'abstract');
  await page.locator('#desktop-nav a[href="#library"]').click();await page.locator('[data-detail="MED:98765123"]').first().click();
  assert.match(await page.locator('.learning-journey').textContent(),/Saved appraisal · Abstract only/);
  assert.match(await page.locator('.learning-journey').textContent(),/reflection is linked/);
  await page.locator('.learning-journey [data-appraise]').click();await page.locator('#appraisal-reflect').click();
  assert.equal(await page.locator('#reflection-title').inputValue(),'Fictional integrated hosted CPD');
  assert.deepEqual((await read()).workspace,final.workspace);
  checks.push('hosted save, explicit abstract appraisal, linked CPD, returned paper progress and duplicate-safe resume');
  const owner=await read();
  // Account isolation remains server-side: a second real fictional login sees
  // its own empty state and cannot select the owner's identity in a query.
  await context.clearCookies();await login(client.accounts[1]);
  const member=await read();assert.equal(member.account.id,client.accounts[1].id);
  assert.equal(member.workspace.saved.length,0);assert.equal(member.workspace.reflections.length,0);
  const spoof=await context.request.get(client.host+'/api/workspace?accountId=preview-owner');
  assert.equal(spoof.status(),404); // fixture refuses query strings before application dispatch
  const forged=await context.request.put(client.host+'/api/workspace',{data:{accountId:'preview-owner',workspace:member.workspace,revision:member.revision,doiWorkspaceVersion:1,learningSourceVersion:1},headers:{origin:client.host,'sec-fetch-site':'same-origin'}});
  assert.equal(forged.status(),409);assert.deepEqual(await read(),member);
  await context.clearCookies();await login(client.accounts[0]);assert.deepEqual(await read(),owner);
  await writeFile(join(dir,'scoped-proof.json'),JSON.stringify({owner:sha(JSON.stringify(owner)),member:sha(JSON.stringify(member))}),{mode:0o600});
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.ok(phases.length>20&&phases.every(p=>p==='candidate'));
  const result={kind:localFixture?'integrated-local-harness-smoke':'integrated-hosted-chromium-journey',checks,actualHostedAuthentication:!localFixture,actualHostedWorkspace:!localFixture,
   accountIsolation:true,fictionalRecordsOnly:true,providerResults:'synthetic intercepted in browser before network',
   publisherAccessTested:false,externalRequests:0,errors:[],servingPhase:'candidate',browser:browser.version(),physicalDeviceEvidence:false};
  await writeFile(join(dir,'feature-journey.json'),JSON.stringify(result,null,2),{flag:'wx',mode:0o600});
  return (localFixture?'LOCAL HARNESS':'INTEGRATED HOSTED JOURNEY')+' PASSED: three pathways, auth/save/appraisal/CPD, record reuse and account isolation.';
 }catch(e){
  const code=e.message?.match(/(?:getaddrinfo |net::)([A-Z_]+)/)?.[1];
  await writeFile(join(dir,'feature-failure.json'),JSON.stringify({stage,reason:code?'browser-network':e.name==='AssertionError'?'verification-mismatch':'browser-operation-failed',...(code?{networkCode:code}:{}),...(Number.isInteger(e.actual)&&e.actual>=100&&e.actual<=599?{observedStatus:e.actual,expectedStatus:e.expected}:{}),noPrivateHeadersOrBodiesRecorded:true}),{flag:'wx',mode:0o600});
  throw e;
 }finally{try{await context.close();}finally{try{await browser.close();}finally{releaseTrust();}}}
}
