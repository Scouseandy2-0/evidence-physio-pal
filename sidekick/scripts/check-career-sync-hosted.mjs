// Targeted hosted delta only: real sealed authentication, browser contexts, D1.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {sha} from './prepare-career-sync-hosted.mjs';
import {prepareWorkspaceBrowserTrust} from './workspace-browser-trust.mjs';
import {workspaceBrowserProxy} from './check-integrated-hosted-journey.mjs';
const require=createRequire(import.meta.url);
export async function preflightHostedCareerTransport(origin){
 const {chromium}=require(process.env.SIDEKICK_PLAYWRIGHT),provider=require(process.env.SIDEKICK_CHROMIUM_PROVIDER);
 const releaseTrust=prepareWorkspaceBrowserTrust();let browser,stage='browser executable';
 try{
  const executablePath=await provider.executablePath();stage='browser launch';
  browser=await chromium.launch({executablePath,args:provider.args.filter(a=>a!=='--disable-web-security'&&!a.startsWith('--ignore-certificate-errors'))});
  stage='TLS request transport';const context=await browser.newContext({...workspaceBrowserProxy()?{proxy:workspaceBrowserProxy()}:{} });
  assert.equal((await context.request.get(origin+'/')).status(),404);
  stage='TLS browser transport';const page=await context.newPage();assert.equal((await page.goto(origin+'/')).status(),404);
  return {browser:browser.version(),requestAndPage404:true,tlsValidationEnabled:true,providerWrites:0};
 }catch(e){throw Object.assign(Error('Career browser preflight failed'),{pilotStage:stage,pilotCause:e.name,privateCause:e.message});}
 finally{try{await browser?.close();}finally{releaseTrust();}}
}
export async function checkHostedCareer(folder,{switchToFloor,snapshot,onCheckpoint=async()=>{},localRehearsal=false}={}){
 const client=JSON.parse(await readFile(join(folder,'client.json'))),manifest=JSON.parse(await readFile(join(folder,'pilot-manifest.json')));
 if(localRehearsal)assert.match(client.host,/^https:\/\/127\.0\.0\.1:\d+$/);
 else assert.match(client.host,/^https:\/\/physiosidekick-career-qa-[a-f0-9]{16}\.theconfidentphysio\.workers\.dev$/);
 const {chromium}=require(process.env.SIDEKICK_PLAYWRIGHT),provider=require(process.env.SIDEKICK_CHROMIUM_PROVIDER);
 let releaseTrust=()=>{},browser,stage='platform trust';
 const proof={checks:[],realHostedAuthentication:false,localRehearsal,fictionalAccountsOnly:true,physicalDeviceEvidence:false,tlsValidationEnabled:true,externalRequests:0,workspaceWrites:0};
 const errors=[],external=[];
 const checkpoint=async label=>{proof.checks.push(label);proof.externalRequests=external.length;await onCheckpoint(structuredClone(proof));};
 try{
  releaseTrust=localRehearsal?()=>{}:prepareWorkspaceBrowserTrust();stage='browser launch';
  browser=await chromium.launch({executablePath:await provider.executablePath(),args:provider.args.filter(a=>a!=='--disable-web-security'&&!a.startsWith('--ignore-certificate-errors'))});
  const make=async account=>{
   const context=await browser.newContext({viewport:{width:390,height:844},...(!localRehearsal&&workspaceBrowserProxy()?{proxy:workspaceBrowserProxy()}:{}),extraHTTPHeaders:{'x-sidekick-qa':client.token}});
   await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==client.host){external.push(u.origin);return route.abort();}return route.continue();});
   for(const [path,form]of [['/__preview/login',{password:client.gate,next:'/'}],['/__preview/account/login',{email:account.email,password:account.password,next:'/'}]]){
    stage=path;
    const r=await context.request.post(client.host+path,{form,maxRedirects:0,headers:{origin:client.host,'sec-fetch-site':'same-origin'}});assert.equal(r.status(),303);
   }
   const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
   stage='authenticated app render';await page.goto(client.host+'/#home');await page.locator('#change-career-pathway').waitFor();return {context,page,account};
  };
  const a=await make(client.accounts[0]),b=await make(client.accounts[0]),other=await make(client.accounts[1]);
  proof.realHostedAuthentication=!localRehearsal;proof.authenticatedBrowserContexts=3;
  await checkpoint('three isolated browser contexts passed actual preview/account sign-in and rendered the protected app');
  const get=async(w,path)=>{const r=await w.context.request.get(client.host+path);assert.equal(r.status(),200);return r.json();};
  const put=async(w,choice,revision,accountId=w.account.id)=>w.context.request.put(client.host+'/api/career-preference',{data:{choice,revision,accountId},headers:{origin:client.host,'sec-fetch-site':'same-origin'}});
  const open=async w=>{await w.page.locator('#change-career-pathway').click();await w.page.locator('#career-pathway:not([disabled])').waitFor();};
  const save=async(w,choice)=>{await w.page.locator('#career-pathway').selectOption(choice);await w.page.locator('#career-pathway-form button[type=submit]').click();};
  const reload=async w=>{await w.page.locator('#reload-career-pathway').click();await w.page.locator('#career-pathway:not([disabled])').waitFor();};
  stage='candidate sync assertions';const before=await snapshot();
  for(const [path,spec]of Object.entries(manifest.assets)){
   const r=await a.context.request.get(client.host+path);assert.equal(r.status(),200);assert.equal(r.headers()['x-sidekick-qa-phase'],'candidate');
   assert.equal(r.headers()['x-sidekick-qa-module'],manifest.workerModuleSHA256);assert.equal(sha(await r.body()),spec.sha256);
  }
  await checkpoint('both updated asset SHA-256 values and serving module/phase verified');
  stage='actual workspace career capability';
  assert.equal((await get(a,'/api/workspace')).account.careerPreferences,true,'The serving workspace reader must advertise the enabled career capability');
  stage='first career save and independent readback';
  await open(a);await open(b);assert.equal(await a.page.locator('#career-pathway').inputValue(),'');assert.equal(await b.page.locator('#career-pathway').inputValue(),'');
  await save(a,'student');await a.page.getByText('Student priorities selected.',{exact:true}).waitFor();
  assert.equal((await get(b,'/api/career-preference')).choice,'student');
  await checkpoint('first UI save persisted and the other signed-in browser context read it back');
  stage='conflict and explicit reload';
  await save(b,'advanced');await b.page.locator('#career-account-status').getByText(/Changed elsewhere/).waitFor();
  await reload(b);assert.equal(await b.page.locator('#career-pathway').inputValue(),'student');
  await checkpoint('stale second browser save refused; explicit reload read the first saved pathway');
  await save(b,'professional');await b.page.getByText('Professional priorities selected.',{exact:true}).waitFor();
  await checkpoint('second browser saved Professional after explicit conflict recovery');
  await open(a);await save(a,'advanced');await a.page.locator('#career-account-status').getByText(/Changed elsewhere/).waitFor();
  await reload(a);assert.equal(await a.page.locator('#career-pathway').inputValue(),'professional');
  await save(a,'');await a.page.getByText('General Overview restored.',{exact:true}).waitFor();
  await open(b);await save(b,'student');await b.page.locator('#career-account-status').getByText(/Changed elsewhere/).waitFor();
  assert.deepEqual(await get(a,'/api/career-preference'),{accountId:a.account.id,choice:'',revision:3});
  await checkpoint('conflict recovery, clear tombstone and stale resurrection refusal verified');
  stage='lost committed acknowledgement';
  // Lose only the acknowledgement after the actual hosted PUT committed. The
  // client must stop, then reconcile by explicit GET without replaying a write.
  let lost=false,writeAttempts=0;
  await a.page.route('**/api/career-preference',async route=>{
   if(route.request().method()==='PUT'){
    writeAttempts++;
    if(!lost){lost=true;const committed=await route.fetch();assert.equal(committed.status(),200);await route.abort('failed');return;}
   }
   await route.continue();
  });
  await open(a);await save(a,'advanced');await a.page.locator('#career-account-status').getByText(/nothing retries automatically/).waitFor();
  assert.equal(await a.page.locator('#career-pathway').isDisabled(),true);assert.equal(writeAttempts,1);
  assert.deepEqual(await get(a,'/api/career-preference'),{accountId:a.account.id,choice:'advanced',revision:4});
  await reload(a);assert.equal(await a.page.locator('#career-pathway').inputValue(),'advanced');assert.equal(writeAttempts,1);
  await save(a,'');await a.page.getByText('General Overview restored.',{exact:true}).waitFor();assert.equal(writeAttempts,2);
  assert.deepEqual(await get(a,'/api/career-preference'),{accountId:a.account.id,choice:'',revision:5});
  await checkpoint('lost committed acknowledgement blocks edits; explicit GET recovers without PUT replay');
  stage='account isolation and private export';
  assert.deepEqual(await get(other,'/api/career-preference'),{accountId:other.account.id,choice:'',revision:0});
  assert.equal((await put(other,'student',3,a.account.id)).status(),409);
  assert.equal((await put(other,'advanced',0)).status(),200);
  const memberExport=await get(other,'/api/account/export');assert.equal(memberExport.preferences.careerPathway,'advanced');assert.equal(memberExport.account.id,other.account.id);
  const ownerExport=await get(a,'/api/account/export');assert.equal(ownerExport.preferences.careerPathway,null);
  const crossOrigin=await a.context.request.put(client.host+'/api/career-preference',{data:{accountId:a.account.id,choice:'student',revision:5},headers:{origin:'https://fictional.invalid','sec-fetch-site':'cross-site'}});assert.equal(crossOrigin.status(),403);
  const saved=await snapshot();assert.deepEqual(saved.workspaces,before.workspaces);assert.equal(saved.preferences.length,2);
  await checkpoint('foreign account echo and cross-origin writes refused; separate member preference/export; no workspace mutation');
  stage='flags-off rollback assertions';await switchToFloor();
  assert.deepEqual(await snapshot(),saved);
  const paused=await a.context.request.get(client.host+'/api/career-preference');assert.equal(paused.status(),503);assert.equal(paused.headers()['x-sidekick-qa-phase'],'rollback');
  assert.equal((await put(a,'student',5)).status(),503);assert.deepEqual(await snapshot(),saved);
  assert.equal((await get(a,'/api/workspace')).account.careerPreferences,undefined);
  const floorExport=await get(other,'/api/account/export');assert.equal(floorExport.preferences.careerPathway,'advanced');
  assert.equal((await get(a,'/api/account/export')).preferences.careerPathway,null);
  await other.page.reload();await other.page.locator('#change-career-pathway').click();assert.equal(await other.page.locator('#career-account-status').count(),0);
  const deleted=await other.context.request.post(client.host+'/api/account/delete',{data:{confirm:'DELETE',password:other.account.password},headers:{origin:client.host,'sec-fetch-site':'same-origin'}});assert.equal(deleted.status(),200);assert.equal((await deleted.json()).deleted,true);
  const after=await snapshot();assert.equal(after.accounts.length,1);assert.equal(after.accounts[0].id,a.account.id);assert.deepEqual(after.preferences,saved.preferences.filter(p=>p.account_id!==other.account.id));assert.deepEqual(after.workspaces,before.workspaces);
  assert.equal((await other.context.request.get(client.host+'/api/career-preference')).status(),401);
  assert.equal((await get(a,'/api/account/export')).account.id,a.account.id);
  proof.checks.push(localRehearsal?'local candidate-to-floor module switch; same SQLite preferences/workspaces preserved; disabled writes cannot mutate':'actual candidate-to-existing-floor traffic transition; exact same-D1 preferences/workspaces preserved; disabled writes cannot mutate','flags-off account export includes saved choice and cleared value; actual member deletion cascades its preference; owner remains signed in');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);proof.browser=browser.version();proof.completed=true;
 }catch(e){throw Object.assign(Error('Career hosted journey incomplete'),{pilotStage:stage,pilotCause:e.name,privateCause:e.stack??e.message,pilotPartialProof:structuredClone(proof)});}
 finally{try{await browser?.close();}finally{releaseTrust();}}
 proof.browserClosed=!browser.isConnected();proof.workspaceTrustEntryRemoved=true;return proof;
}
