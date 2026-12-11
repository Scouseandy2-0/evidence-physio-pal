// Only the authorised changed-release delta, never the closed sync/Stripe pilots.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {sha} from './prepare-career-sync-hosted.mjs';
import {prepareWorkspaceBrowserTrust} from './workspace-browser-trust.mjs';
import {workspaceBrowserProxy} from './check-integrated-hosted-journey.mjs';
const require=createRequire(import.meta.url);
export async function checkCoreHosted(folder,{snapshot,switchToFloor,onCheckpoint=async()=>{},localRehearsal=false}={}){
 const client=JSON.parse(await readFile(join(folder,'client.json'))),record=JSON.parse(await readFile(join(folder,'release.json')));
 assert.match(client.host,localRehearsal?/^https:\/\/127\.0\.0\.1:\d+$/:/^https:\/\/physiosidekick-core-qa-[a-f0-9]{16}\.theconfidentphysio\.workers\.dev$/);
 const {chromium}=require(process.env.SIDEKICK_PLAYWRIGHT),provider=require(process.env.SIDEKICK_CHROMIUM_PROVIDER);
 let browser,releaseTrust=()=>{},stage='browser preparation';
 const proof={completed:false,localRehearsal,hosted:!localRehearsal,physicalDevice:false,tlsValidationEnabled:true,checks:[],assetAttachments:[]};
 const errors=[],external=[];const checkpoint=async s=>{proof.checks.push(s);await onCheckpoint(structuredClone(proof));};
 try{
  if(!localRehearsal)releaseTrust=prepareWorkspaceBrowserTrust();
  browser=await chromium.launch({executablePath:await provider.executablePath(),args:provider.args.filter(x=>x!=='--disable-web-security'&&!x.startsWith('--ignore-certificate-errors'))});
  const make=async account=>{
   const context=await browser.newContext({viewport:{width:390,height:844},...(!localRehearsal&&workspaceBrowserProxy()?{proxy:workspaceBrowserProxy()}:{}),extraHTTPHeaders:{'x-sidekick-qa':client.token}});
   await context.route('**/*',route=>{if(new URL(route.request().url()).origin!==client.host){external.push('blocked-external');return route.abort();}return route.continue();});
   for(const [path,form]of [['/__preview/login',{password:client.gate,next:'/'}],['/__preview/account/login',{email:account.email,password:account.password,next:'/'}]]){
    stage='normal protected sign-in';const r=await context.request.post(client.host+path,{form,maxRedirects:0,headers:{origin:client.host,'sec-fetch-site':'same-origin'}});assert.equal(r.status(),303);
   }
   const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
   await page.goto(client.host+'/#home');await page.locator('#change-career-pathway').waitFor();return {context,page,account};
  };
  const owner=await make(client.accounts[0]),member=await make(client.accounts[1]);
  const get=async(w,path)=>{const r=await w.context.request.get(client.host+path);assert.equal(r.status(),200);return r.json();};
  const put=async(w,data)=>w.context.request.put(client.host+'/api/workspace',{data,headers:{origin:client.host,'sec-fetch-site':'same-origin'}});
  const assets=async phase=>{
   stage=phase+' complete asset attachment';const entries=Object.entries(record.backing);
   for(let start=0;start<entries.length;start+=4){
    const results=await Promise.allSettled(entries.slice(start,start+4).map(async([path,spec])=>{
     const r=await member.context.request.get(client.host+'/__qa/core-baseline'+path);assert.equal(r.status(),200);assert.equal(r.headers()['x-sidekick-qa-phase'],phase);
     const bytes=await r.body();assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);
    }));for(const result of results)if(result.status==='rejected')throw result.reason;
   }
   for(const path of ['/app.js','/career-pathways.js']){
    const r=await member.context.request.get(client.host+path);assert.equal(r.status(),200);assert.equal(r.headers()['x-sidekick-core-module'],record.variants[phase].modules['protected-core.mjs'].sha256);
    assert.equal(sha(await r.body()),record.variants[phase].overlays[path].sha256);
   }
   proof.assetAttachments.push({phase,backingPaths:64,backingHashesMatched:true,changedOverlays:2,phaseProvenance:true});
  };
  const disabled=async()=>{
   assert.equal((await member.context.request.get(client.host+'/api/career-preference')).status(),503);
   assert.equal((await member.context.request.put(client.host+'/api/career-preference',{data:{accountId:member.account.id,choice:'advanced',revision:0},headers:{origin:client.host,'sec-fetch-site':'same-origin'}})).status(),503);
   assert.equal((await get(member,'/api/workspace')).account.careerPreferences,undefined);
   assert.equal((await get(member,'/api/account/export')).preferences,undefined);
  };
  await assets('candidate');stage='candidate forced-off and absent-table export';
  const initial=await snapshot();assert.deepEqual(initial.optionalTables,[]);await disabled();
  await checkpoint('normal fictional sign-ins, exact candidate attachment and changed asset digests; hostile true flag stays off; export succeeds without optional table');
  stage='single changed-release workspace and isolation';
  const baseline=await get(member,'/api/workspace'),workspace=structuredClone(baseline.workspace);
  workspace.saved.push({id:'MED:9876543',pmid:'9876543',title:'Fictional flags-off release source',notes:'Fictional preserved note'});
  assert.equal((await put(member,{accountId:member.account.id,workspace,revision:baseline.revision,doiWorkspaceVersion:1,learningSourceVersion:1})).status(),200);
  const saved=await get(member,'/api/workspace');assert.equal(saved.workspace.saved.length,1);
  assert.equal((await get(owner,'/api/workspace')).workspace.saved.length,0);
  assert.equal((await put(owner,{accountId:member.account.id,workspace,revision:saved.revision,doiWorkspaceVersion:1,learningSourceVersion:1})).status(),409);
  assert.deepEqual((await get(member,'/api/account/export')).workspace,saved.workspace);
  await checkpoint('one fictional workspace write/export, separate owner workspace and foreign account echo refusal');
  stage='changed client browser-only chooser';
  await member.page.locator('#change-career-pathway').click();await member.page.locator('#career-pathway').selectOption('student');
  assert.equal(await member.page.locator('#career-account-status').count(),0);
  await member.page.locator('#career-pathway-form button[type=submit]').click();await member.page.getByText('Student priorities selected.',{exact:true}).waitFor();
  await member.page.reload();await member.page.locator('.career-lead').waitFor();
  assert.equal(await member.page.locator('.career-lead h2').textContent(),'Keep learning');
  assert.deepEqual((await get(member,'/api/workspace')).workspace,saved.workspace);
  const beforeFloor=await snapshot();assert.deepEqual(beforeFloor.optionalTables,[]);
  await checkpoint('changed client chooser persists locally with sync off and cannot overwrite the saved workspace');
  stage='exact paired floor transition';await switchToFloor();assert.deepEqual(await snapshot(),beforeFloor);
  await assets('rollback');stage='floor read/export and deletion';await disabled();
  assert.deepEqual(await get(member,'/api/workspace'),saved);assert.deepEqual((await get(member,'/api/account/export')).workspace,saved.workspace);
  const response=await member.context.request.post(client.host+'/api/account/delete',{data:{confirm:'DELETE',password:member.account.password},headers:{origin:client.host,'sec-fetch-site':'same-origin'}});
  assert.equal(response.status(),200);assert.equal((await response.json()).deleted,true);
  const after=await snapshot();assert.deepEqual(after.optionalTables,[]);assert.equal(after.accounts.length,1);assert.equal(after.accounts[0].id,owner.account.id);assert.deepEqual(after.workspaces,[]);
  assert.equal((await get(owner,'/api/account/export')).account.id,owner.account.id);
  await checkpoint(localRehearsal?'local same-SQLite floor switch preserves data/export; account deletion and owner continuity pass':'actual hosted candidate-to-paired-floor transition preserves same-D1 records/export; account deletion and owner continuity pass');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);proof.completed=true;proof.browser=browser.version();proof.externalRequests=0;
 }catch(e){throw Object.assign(Error('Flags-off core journey incomplete'),{pilotStage:stage,pilotCause:e.name,privateCause:e.stack??e.message,pilotPartialProof:structuredClone(proof)});}
 finally{try{await browser?.close();}finally{releaseTrust();}}
 proof.browserClosed=!browser.isConnected();proof.workspaceTrustEntryRemoved=true;return proof;
}
