// Exact existing versions only. No upload, schema, binding, secret or route writer.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {corePin} from './prepare-core-hosted-fixture.mjs';
import {assertRuntime} from './stage-nonanatomy-core-inactive.mjs';
export const candidate='8e5e9152-beda-46c1-8514-1da1b4c9df39',floor='8a1c5c2e-549b-4434-9157-b684f9aaf0eb';
export const stable='1a4cee63-1ea0-4183-99ac-4ca8c48d0caf',origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const account='671951196d158c64338d275cbf853653',path='/workers/scripts/physiosidekick-preview';
const sha=x=>createHash('sha256').update(x).digest('hex');
const order=v=>Array.isArray(v)?v.map(order):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,order(x)])):v;
const sorted=b=>b.map(order).sort((a,b)=>a.name.localeCompare(b.name));
export function assertPromotionWrite(p,method,body,{rollback=false,candidateObserved=false}={}){
 assert.equal(p,path+'/deployments');assert.equal(method,'POST');
 assert.deepEqual(body,{strategy:'percentage',versions:[{version_id:rollback?floor:candidate,percentage:100}]});
 if(rollback)assert.equal(candidateObserved,true,'Rollback requires the promoted exact candidate.');
}
export function assertBrowserEvidence(e,{post=false}={}){
 assert.equal(e.origin,origin);assert.equal(e.authenticated,true);assert.equal(e.workspaceReadable,true);
 if(post)for(const k of ['chooserVerified','originalPreferenceRestored','accountExportDownloadCompleted','applicationNavigationLoaded','noWorkspaceRecordWrites'])assert.equal(e[k],true,'Missing browser acceptance: '+k);
 return true;
}
export async function promoteCore(rootArg,approval){
 assert.equal(approval,'--approved-exact-core-promotion-and-failure-rollback');assert.equal(process.version,'v24.22.3');
 const recordBytes=readFileSync(new URL('../release/nonanatomy-core-2026-12-11.json',import.meta.url));assert.equal(sha(recordBytes),corePin);
 const record=JSON.parse(recordBytes),stagedBytes=readFileSync(new URL('../qa/evidence/nonanatomy-core-inactive-staging-2026-12-11.json',import.meta.url));
 assert.equal(sha(stagedBytes),'52de1bf2c81a1a8d79cac5f071321b46cf688ab56386f19a32d27d5400b03869');
 const staged=JSON.parse(stagedBytes).result;assert.equal(staged.stagingVerified,true);assert.equal(staged.releasePin,corePin);
 const pair=new Map(staged.versions.map(v=>[v.role,v]));assert.equal(pair.get('candidate').id,candidate);assert.equal(pair.get('rollback').id,floor);
 const root=resolve(rootArg);mkdirSync(root,{mode:0o700});
 const receipt={kind:'exact-core-protected-promotion',releasePin:corePin,candidate,floor,priorStable:stable,uploads:0,schemaChanges:false,workspaceRecordWrites:0,trafficWrites:[],checks:[],preflightVerified:false,postPromotionAccepted:false,rollbackNeeded:false,additionalSpendGBP:0};
 const save=()=>writeFileSync(join(root,'promotion-result.json'),JSON.stringify(receipt,null,2)+'\n',{mode:0o600});
 const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k))),WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1',CI:'true'};
 const wr=(...args)=>execFileSync('npx',['--yes','wrangler@4.169.1',...args],{cwd:fileURLToPath(new URL('../',import.meta.url)),env,encoding:'utf8',timeout:120000,stdio:['ignore','pipe','pipe']});
 let token,initialSettings,initialRoute,referenceBindings,referenceRuntime,initialIDs=[],promoted=false,phase='read-only preflight',aborted=false;
 const stop=()=>{aborted=true;};for(const s of ['SIGINT','SIGTERM','SIGHUP'])process.once(s,stop);
 const request=async(p,method='GET',body)=>{
  assert.ok(p===''||p.startsWith(path));
  if(method!=='GET')assertPromotionWrite(p,method,body,{rollback:body.versions[0].version_id===floor,candidateObserved:promoted});
  return fetch('https://api.cloudflare.com/client/v4/accounts/'+account+p,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
 };
 const api=async(p,method,body)=>{const r=await request(p,method,body),x=await r.json();if(!r.ok||x.success!==true)throw Object.assign(Error('Provider rejected request'),{providerStatus:r.status,providerCodes:(x.errors??[]).map(e=>e.code)});return x.result;};
 const versions=async()=>{const x=await api(path+'/versions?per_page=100'),rows=x.items??x;assert.ok(Array.isArray(rows)&&rows.length<95);return rows;};
 const deployment=async()=>{const x=await api(path+'/deployments'),d=(x.deployments??x)[0];assert.ok(d);return d;};
 const traffic=async(id,label)=>{const d=await deployment();assert.deepEqual(d.versions,[{version_id:id,percentage:100}]);receipt.checks.push({kind:'traffic',label,deploymentId:d.id,version:id,percentage:100});save();return d;};
 const settingsUnchanged=async()=>{assert.deepEqual(await api(path+'/settings'),initialSettings);assert.deepEqual(await api(path+'/subdomain'),initialRoute);};
 const verifyVersion=async(role)=>{const spec=pair.get(role),v=await api(path+'/versions/'+spec.id);assert.equal(v.id,spec.id);assert.equal(v.resources.script.etag,spec.providerEtag);assertRuntime(v.resources.script_runtime,referenceRuntime);assert.deepEqual(sorted(v.resources.bindings),referenceBindings);assert.deepEqual(v.resources.script.handlers,['fetch']);return {id:v.id,etag:v.resources.script.etag,bindings:15};};
 const waitControl=async(action,minutes)=>{
  const file=join(root,action+'.json'),deadline=Date.now()+minutes*60000;
  while(!existsSync(file)){if(aborted)throw Error('Controller interrupted');if(Date.now()>=deadline)throw Error('Timed out awaiting '+action);await new Promise(r=>setTimeout(r,500));}
  const x=JSON.parse(readFileSync(file));assert.equal(x.action,action);assert.equal(x.candidate,candidate);return x;
 };
 const switchTraffic=async(id)=>{
  const body={strategy:'percentage',versions:[{version_id:id,percentage:100}]};
  receipt.trafficWrites.push({version:id,percentage:100,attempted:true,confirmed:false});save();
  let mutationError;try{await api(path+'/deployments','POST',body);}catch(e){mutationError=e;}
  // Never replay a mutation. A read resolves a possible lost acknowledgement.
  const d=await deployment();const exact=JSON.stringify(d.versions)===JSON.stringify(body.versions);
  if(id===candidate&&exact)promoted=true;
  assert.ok(exact,'Traffic transition not confirmed; no mutation replay.');
  Object.assign(receipt.trafficWrites.at(-1),{confirmed:true,deploymentId:d.id,lostAcknowledgementRecovered:!!mutationError});save();
 };
 const anonymous=async()=>{
  for(const p of ['/app.js','/career-pathways.js','/api/workspace','/api/account/export','/api/career-preference']){
   const r=await fetch(origin+p,{redirect:'manual',signal:AbortSignal.timeout(12000)});assert.equal(r.status,401);assert.equal(r.headers.get('x-content-type-options'),'nosniff');assert.match(r.headers.get('cache-control')??'',/no-store/);receipt.checks.push({kind:'anonymous-denial',path:p,status:r.status});
  }
  const r=await fetch(origin+'/api/workspace',{headers:{'OAI-Authenticated-User-Id':'fictional-untrusted-account'},redirect:'manual',signal:AbortSignal.timeout(12000)});assert.equal(r.status,401);receipt.untrustedIdentityHeadersDenied=true;save();
 };
 try{
  const auth=JSON.parse(wr('auth','token','--json'));assert.equal(auth.type,'oauth');token=auth.token;
  const a=await api('');assert.equal(a.id,account);assert.equal(a.name,'Project Sherlock');
  await traffic(stable,'initial');const rows=await versions();assert.equal(rows[0].id,candidate);initialIDs=rows.map(v=>v.id);
  assert.ok(staged.preservedExistingVersionIDs.every(id=>initialIDs.includes(id)));assert.ok(initialIDs.includes(floor));
  const old=await api(path+'/versions/'+stable);referenceRuntime=old.resources.script_runtime;referenceBindings=sorted(old.resources.bindings);assert.equal(referenceBindings.length,15);
  initialSettings=await api(path+'/settings');initialRoute=await api(path+'/subdomain');assert.equal(initialRoute.enabled,true);assert.equal(initialRoute.previews_enabled,false);
  assert.deepEqual(sorted(initialSettings.bindings),referenceBindings);assert.equal(initialSettings.compatibility_date,'2026-11-30');assert.deepEqual(initialSettings.compatibility_flags,[]);
  const b=new Map(referenceBindings.map(x=>[x.name,x]));assert.equal(b.get('DB').id??b.get('DB').database_id,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd');assert.equal(b.get('ACCOUNT_MODE').text,'multi');
  for(const k of ['PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY'])assert.equal(b.get(k).text,'false');
  for(const k of ['CAREER_PREFERENCE_SYNC','LIBRARY_PREFERENCE_SYNC','LEARNING_PREFERENCE_SYNC','OPENALEX_PILOT','CROSSREF_DOI_STATUS','DOI_WORKSPACE'])assert.ok(!b.has(k)||b.get(k).text==='false');
  receipt.exactVersions=[await verifyVersion('rollback'),await verifyVersion('candidate')];
  const content=await request(path+'/content/v2');assert.equal(content.status,200);const form=await content.formData();assert.deepEqual([...form.keys()].sort(),Object.keys(record.variants.candidate.modules).sort());
  receipt.candidateStoredModules={};for(const [name,file]of form){const bytes=Buffer.from(await file.arrayBuffer()),spec=record.variants.candidate.modules[name];assert.equal(bytes.length,spec.bytes);assert.equal(sha(bytes),spec.sha256);receipt.candidateStoredModules[name]=spec;}
  assert.equal((await versions())[0].id,candidate);await settingsUnchanged();receipt.preflightVerified=true;receipt.preservedExistingVersionCount=initialIDs.length;save();console.log('EXACT PREFLIGHT PASSED; waiting for authenticated browser baseline.');
  const baseline=await waitControl('promote',20);assertBrowserEvidence(baseline.browser);receipt.browserBaseline=baseline.browser;
  await traffic(stable,'immediately before approved promotion');await settingsUnchanged();assert.equal((await versions())[0].id,candidate);
  phase='approved candidate promotion';await switchTraffic(candidate);await traffic(candidate,'candidate active');await settingsUnchanged();await anonymous();
  phase='mandatory browser post-promotion acceptance';save();console.log('EXACT CANDIDATE AT 100%; waiting for targeted browser acceptance.');
  const post=await waitControl('post',25);assert.equal(post.accepted,true);assertBrowserEvidence(post.browser,{post:true});receipt.browserPostPromotion=post.browser;
  const finalDeployment=await traffic(candidate,'final');await settingsUnchanged();receipt.exactFinalVersions=[await verifyVersion('rollback'),await verifyVersion('candidate')];
  const final=(await versions()).map(v=>v.id);assert.ok(initialIDs.every(id=>final.includes(id)));receipt.allExistingVersionsPreserved=true;
  receipt.closingDeployment={id:finalDeployment.id,versions:finalDeployment.versions};receipt.closingSettingsUnchanged=true;receipt.postPromotionAccepted=true;save();
 }catch(e){
  receipt.failure={phase,type:e.name,...(e.providerStatus?{providerStatus:e.providerStatus,providerCodes:e.providerCodes}:{}),...(e.name==='AssertionError'?{check:e.message.slice(0,250)}:{})};save();
  if(promoted&&!receipt.postPromotionAccepted){
   receipt.rollbackNeeded=true;
   try{await traffic(candidate,'before failure-only rollback');await settingsUnchanged();await verifyVersion('rollback');await switchTraffic(floor);await traffic(floor,'failure-only rollback active');await settingsUnchanged();receipt.rollbackVerified=true;}catch(r){receipt.rollbackVerified=false;receipt.rollbackFailure={type:r.name,...(r.providerStatus?{providerStatus:r.providerStatus,providerCodes:r.providerCodes}:{})};}
  }
  console.error('PROMOTION STOPPED at '+phase+'; no upload or automatic mutation retry.');
 }finally{
  if(token){
   const cleanup={logoutCompleted:false,localCredentialsAbsent:false,serverRevocationVerified:false};
   try{wr('logout');cleanup.logoutCompleted=true;}catch{}
   try{wr('auth','token','--json');}catch(e){cleanup.localCredentialsAbsent=String(e.stderr??'').includes('Not logged in');}
   try{const r=await request(''),x=await r.json();cleanup.serverStatus=r.status;cleanup.providerErrorCodes=(x.errors??[]).map(e=>e.code);cleanup.serverRevocationVerified=[401,403].includes(r.status)&&x.success===false&&cleanup.providerErrorCodes.includes(9109);}catch{}
   receipt.oauth=cleanup;token=null;
  }
  for(const s of ['SIGINT','SIGTERM','SIGHUP'])process.off(s,stop);save();
 }
 return receipt;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 assert.equal(process.argv.length,4);const result=await promoteCore(process.argv[2],process.argv[3]);console.log(JSON.stringify(result,null,2));
 if(!result.postPromotionAccepted||!result.oauth?.serverRevocationVerified||!result.oauth?.localCredentialsAbsent)process.exitCode=1;
}
