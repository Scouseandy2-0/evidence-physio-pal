// One approved additive table and one exact inactive candidate. No traffic, destructive SQL, secret or route writer.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {verifyCareerCandidate,careerCandidatePin} from './prepare-career-inactive-candidate.mjs';
import {careerMainVersionForm} from './career-main-version-form.mjs';
import {database,schemaReadSQL,preferenceReadSQL,inspectBaseSchema,inspectCareerTable,assertCareerMainWrite} from './career-main-schema-guard.mjs';
export const account='671951196d158c64338d275cbf853653',worker='physiosidekick-preview';
export const incumbent='8e5e9152-beda-46c1-8514-1da1b4c9df39',initialLatest=incumbent;
const reusedFloor='8a1c5c2e-549b-4434-9157-b684f9aaf0eb';
const path='/workers/scripts/'+worker,base='https://api.cloudflare.com/client/v4/accounts/'+account;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const hash=b=>createHash('sha256').update(b).digest('hex');
const order=v=>Array.isArray(v)?v.map(order):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,order(x)])):v;
const bindings=b=>b.map(order).sort((a,b)=>a.name.localeCompare(b.name));
export function assertRuntime(runtime,expected){
 assert.deepEqual(order(runtime),order(expected),'Version runtime drift.');
 assert.equal(runtime.compatibility_date,'2026-11-30');
 assert.equal(runtime.assets.serve_directly,false);assert.equal(runtime.assets.raw_run_worker_first,true);
 assert.equal(runtime.usage_model,'standard');
}
// Supported provider read propagation (Wrangler 4.169.1 uses code 100146).
// Retry only this GET result; never replay an upload or deployment mutation.
export async function readWhenVersionVisible(read,{wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 for(let attempt=0;attempt<6;attempt++){
  try{return await read();}catch(e){
   if(e.providerStatus!==404||!e.providerCodes?.includes(100146)||attempt===5)throw e;
   await wait(Math.min(500*2**attempt,4000));
  }
 }
}
export function checkedBuckets(buckets,manifest){
 assert.ok(Array.isArray(buckets));const allowed=new Set(Object.values(manifest).map(x=>x.hash));
 const seen=new Set();
 for(const bucket of buckets){assert.ok(Array.isArray(bucket)&&bucket.length);for(const h of bucket){assert.match(h,/^[0-9a-f]{32}$/);assert.ok(allowed.has(h));assert.ok(!seen.has(h));seen.add(h);}}
 return [...seen];
}
export async function stageCareer(pkgArg,outArg,approval){
 assert.equal(approval,'--approved-main-career-schema-and-inactive-candidate');
 assert.equal(process.version,'v24.22.3');
 const pkg=resolve(pkgArg),root=resolve(outArg),record=await verifyCareerCandidate(pkg);
 const accepted=JSON.parse(readFileSync(new URL('../qa/evidence/career-sync-hosted-complete-2026-12-11.json',import.meta.url)));
 assert.equal(accepted.hostedVerified,true);assert.equal(record.modules['protected-core.mjs'].sha256,accepted.manifest.workerModuleSHA256);
 const previous=JSON.parse(readFileSync(new URL('../release/nonanatomy-core-2026-12-11.json',import.meta.url)));
 const priorStage=JSON.parse(readFileSync(new URL('../qa/evidence/nonanatomy-core-inactive-staging-2026-12-11.json',import.meta.url))).result;
 const schema=readFileSync(join(pkg,'schema.sql'),'utf8');
 mkdirSync(root,{mode:0o700});
 const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k))),WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1'};
 const wr=(...args)=>execFileSync('npx',['--yes','wrangler@4.169.1',...args],{env,cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000});
 const receipt={kind:'career-main-additive-schema-and-inactive-candidate',inventoryAcceptedByOwner:true,historicalEquivalenceProved:false,
  stagingAuthorised:true,schemaAuthorised:true,trafficAuthorised:false,stagingVerified:false,releasePin:careerCandidatePin,acceptedHostedCheckpoint:'317a3e218c883753cc3d0fc4bae14be429f39c5a',moduleHashes:record.modules,rollbackReused:reusedFloor,schemaMutationAttempted:false,schemaVerified:false,existingRecordWrites:false,
  manifestSHA256:record.manifestSHA256,manifestFiles:64,overrides:33,versions:[],trafficChecks:[],assetReceipts:[],
  allExistingVersionsPreserved:false,mainDatabaseRecordWrites:false,mainSchemaWritesPermitted:1,secretValuesWritten:false,additionalSpendGBP:0};
 const save=()=>writeFileSync(join(root,'staging-result.json'),JSON.stringify(receipt,null,2)+'\n',{mode:0o600});
 let token=null,phase='read-only preflight',schemaRequests=0,versionRequests=0;
 const request=async(p,{method='GET',body,bearer=token,json=false}={})=>{
  if(method!=='GET'){
   assertCareerMainWrite(p,method,body);
   if(p==='/d1/database/'+database+'/query'&&hash(body.sql)===record.schemaSHA256){assert.equal(schemaRequests++,0,'No DDL replay.');receipt.schemaRequestCount=schemaRequests;save();}
   if(p===path+'/versions?bindings_inherit=strict'){assert.equal(versionRequests++,0,'No version upload replay.');receipt.candidateUploadAttempted=true;receipt.versionRequestCount=versionRequests;save();}
  }
  assert.ok(p=== ''||p.startsWith(path)||p==='/workers/assets/upload?base64=true'||p==='/d1/database/'+database||p==='/d1/database/'+database+'/query');
  const r=await fetch(base+p,{method,headers:{authorization:'Bearer '+bearer,...(json?{'content-type':'application/json'}:{})},
   body:json?JSON.stringify(body):body,redirect:'error',signal:AbortSignal.timeout(60000)});
  return r;
 };
 const api=async(p,options)=>{const r=await request(p,options);const x=await r.json();
  if(!r.ok||x.success!==true)throw Object.assign(Error('Provider request rejected'),{providerStatus:r.status,providerCodes:(x.errors??[]).map(e=>e.code).filter(Number.isInteger)});
  return {result:x.result,status:r.status};};
 const get=async p=>(await api(p)).result;
 const list=async()=>{const x=await get(path+'/versions?per_page=100');const rows=x.items??x;assert.ok(Array.isArray(rows)&&rows.length<95);return rows;};
 const latest=async()=>{const v=(await list())[0].id;assert.match(v,uuid);return v;};
 let deploymentId=null,initialIDs=[],initialSettings,referenceBindings,referenceRuntime,expectedBindings;
 const query=async sql=>{const r=(await api('/d1/database/'+database+'/query',{method:'POST',json:true,body:{sql}})).result;assert.ok(Array.isArray(r)&&r.every(x=>x.success===true));return r;};
 const baseSchema=async()=>inspectBaseSchema(await query(schemaReadSQL));
 const traffic=async label=>{
  const x=await get(path+'/deployments'),d=(x.deployments??x)[0];
  assert.ok(d);assert.deepEqual(d.versions,[{version_id:incumbent,percentage:100}]);
  if(deploymentId)assert.equal(d.id,deploymentId);else deploymentId=d.id;
  const route=await get(path+'/subdomain');assert.equal(route.enabled,true);assert.equal(route.previews_enabled,false);
  receipt.trafficChecks.push({label,deploymentId:d.id,version:incumbent,percentage:100,normalRouteEnabled:true,extraVersionURLsEnabled:false});save();
 };
 const retained=async()=>{const current=(await list()).map(v=>v.id);assert.ok(initialIDs.every(id=>current.includes(id)));return true;};
 const unchangedSettings=async()=>{
  const s=await get(path+'/settings');
  const omit=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!['annotations','bindings'].includes(k)));
  assert.deepEqual(order(omit(s)),order(omit(initialSettings)),'Worker settings drift.');
  assert.deepEqual(bindings(s.bindings),expectedBindings??referenceBindings,'Worker bindings drift.');
 };
 const exactLatestContent=async(id,expected)=>{
  assert.equal(await latest(),id);
  const r=await request(path+'/content/v2');assert.equal(r.status,200);
  assert.match(r.headers.get('content-type')??'',/^multipart\/form-data;/);
  const form=await r.formData();const entries=[...form];assert.deepEqual(entries.map(([name])=>name).sort(),Object.keys(expected).sort());
  const stored={};for(const [name,file]of entries){assert.notEqual(typeof file,'string');const bytes=Buffer.from(await file.arrayBuffer());
   assert.equal(hash(bytes),expected[name].sha256,'Stored version code hash mismatch.');if(expected[name].bytes!==undefined)assert.equal(bytes.length,expected[name].bytes);stored[name]={sha256:hash(bytes),bytes:bytes.length};}
  assert.equal(await latest(),id);return stored;
 };
 try{
  const auth=JSON.parse(wr('auth','token','--json'));assert.equal(auth.type,'oauth');token=auth.token;
  const a=await get('');assert.equal(a.id,account);assert.equal(a.name,'Project Sherlock');
  await traffic('initial');assert.equal(await latest(),initialLatest);
  initialIDs=(await list()).map(v=>v.id);receipt.preservedExistingVersionIDs=initialIDs;save();
  const [active,last]=await Promise.all([get(path+'/versions/'+incumbent),get(path+'/versions/'+initialLatest)]);
  referenceRuntime=active.resources.script_runtime;referenceBindings=bindings(active.resources.bindings);expectedBindings=referenceBindings;
  assertRuntime(last.resources.script_runtime,referenceRuntime);assert.deepEqual(bindings(last.resources.bindings),referenceBindings);
  const context=JSON.parse(readFileSync(new URL('../qa/evidence/integrated-main-staging-context-2026-12-10.json',import.meta.url)));
  assert.deepEqual(order(referenceRuntime),order(context.versions[0].runtime),'Runtime changed since approved context.');
  assert.equal(referenceBindings.length,15);
  const safe=b=>b.map(x=>({name:x.name,type:x.type,...(x.type==='d1'?{id:x.id??x.database_id}:{}),...(x.type==='ratelimit'?{namespace_id:x.namespace_id,simple:x.simple}:{})}));
  assert.deepEqual(safe(referenceBindings),safe(bindings(context.versions[0].bindings)),'Binding shape or resources changed.');
  initialSettings=await get(path+'/settings');assert.deepEqual(bindings(initialSettings.bindings),referenceBindings);
  assert.equal(initialSettings.compatibility_date,'2026-11-30');assert.deepEqual(initialSettings.compatibility_flags,[]);
  assert.deepEqual(initialSettings.placement,{});assert.equal(initialSettings.usage_model,'standard');
  const source=await exactLatestContent(initialLatest,previous.variants.candidate.modules);
  const oldFloor=await get(path+'/versions/'+reusedFloor),floorReceipt=priorStage.versions.find(v=>v.role==='rollback');assert.equal(oldFloor.resources.script.etag,floorReceipt.providerEtag);assertRuntime(oldFloor.resources.script_runtime,referenceRuntime);assert.deepEqual(bindings(oldFloor.resources.bindings),referenceBindings);
  assert.deepEqual(floorReceipt.code,record.rollbackModules);
  receipt.inheritanceSource={version:initialLatest,code:source,bindings:15,fullNonSecretBindingValuesCompared:true,secretValuesRead:false,
   strictProviderInheritanceRequired:true,secretValueEqualityInferredFromNames:false};
  const configuration={compatibility_date:'2026-11-30',compatibility_flags:[],assets:{run_worker_first:true,base_path:'/'}};
  const manifest=JSON.parse(readFileSync(join(pkg,'manifest-plan.json'))).requestBody;
  const modules=Object.fromEntries(Object.keys(record.modules).map(name=>[name,readFileSync(join(pkg,'candidate',name))]));
  careerMainVersionForm({record,modules,manifestRequest:manifest,configuration,bindings:referenceBindings,schemaVerified:true,completionToken:'offline.preflight.only'});
  phase='read-only named database/schema preflight';
  const db=await get('/d1/database/'+database);assert.equal(db.uuid,database);assert.equal(db.name,'physiosidekick-preview-db');
  const before=await baseSchema();const priorPreference=before.existingPreferenceTable?inspectCareerTable(await query(preferenceReadSQL),Buffer.from(schema)):null;
  receipt.schemaPreflight={databaseId:database,databaseName:db.name,existingPreferenceTable:before.existingPreferenceTable,existingSchemaSHA256:hash(JSON.stringify(before.unchangedSchema)),accountCounts:before.accounts,workspaceMetrics:before.workspace,...(priorPreference?{priorPreference}:{})};save();
  await traffic('before exact additive schema');await unchangedSettings();
  if(!before.existingPreferenceTable){
   phase='one approved additive CREATE TABLE';receipt.schemaMutationAttempted=true;save();
   let acknowledgement;try{await query(schema);acknowledgement=true;}catch{acknowledgement=false;}
   receipt.schemaWriteAcknowledged=acknowledgement;
   // Never replay the DDL. Read actual schema after a possible lost acknowledgement.
  }
  const after=await baseSchema();assert.equal(after.existingPreferenceTable,true);assert.deepEqual(after.unchangedSchema,before.unchangedSchema);assert.deepEqual(after.accounts,before.accounts);assert.deepEqual(after.workspace,before.workspace);
  const checked=inspectCareerTable(await query(preferenceReadSQL),Buffer.from(schema));assert.equal(checked.rows,priorPreference?.rows??0);
  receipt.schemaVerified=true;receipt.schemaPostflight={...checked,existingSchemaUnchanged:true,accountCountsUnchanged:true,workspaceMetricsUnchanged:true,automaticBackfill:false};save();
  const byHash=new Map();for(const [file,spec]of Object.entries(manifest.manifest)){
   const bytes=readFileSync(join(pkg,'full-assets',file));assert.equal(bytes.length,spec.size);
   if(byHash.has(spec.hash))assert.deepEqual(byHash.get(spec.hash).bytes,bytes);else byHash.set(spec.hash,{file,bytes});
  }
  let expectedLatest=initialLatest;
  console.log('STAGING PREFLIGHT PASSED: incumbent/latest, stored source, all 15 bindings, runtime, settings and complete manifest.');
  for(const role of ['candidate']){
   phase=role+': asset registration';await traffic(role+' before asset session');await unchangedSettings();assert.equal(await latest(),expectedLatest);
   const session=await api(path+'/assets-upload-session',{method:'POST',json:true,body:manifest});
   const upload=session.result;const requested=checkedBuckets(upload.buckets,manifest.manifest);assert.equal(typeof upload.jwt,'string');
   let completion=requested.length===0?upload.jwt:null;const uploads=[];
   for(const bucket of upload.buckets){
    phase=role+': requested asset bucket';await traffic(role+' before asset bucket');
    const data=new FormData();for(const h of bucket){const entry=byHash.get(h);
     const ext=entry.file.split('.').at(-1),mime=({js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json',json:'application/json',txt:'text/plain',md:'text/markdown',tsv:'text/tab-separated-values'})[ext]??'application/null';
     data.append(h,new Blob([entry.bytes.toString('base64')],{type:mime}),h);
    }
    const uploaded=await api('/workers/assets/upload?base64=true',{method:'POST',body:data,bearer:upload.jwt});
    if(uploaded.result.jwt)completion=uploaded.result.jwt;uploads.push({status:uploaded.status,hashes:bucket});
   }
   assert.match(completion??'',/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
   receipt.assetReceipts.push({role,manifestSHA256:hash(JSON.stringify(manifest)),paths:64,registrationStatus:session.status,
    requestedFiles:requested.length,uploads,authenticatedCompletionReceived:true,completionTokenSHA256:hash(completion),providerFullManifestReadbackAvailable:false});save();
   phase=role+': version-only upload';assert.equal(await latest(),expectedLatest);await unchangedSettings();await traffic(role+' before version upload');
   const form=careerMainVersionForm({record,modules,manifestRequest:manifest,configuration,bindings:referenceBindings,schemaVerified:receipt.schemaVerified,completionToken:completion});
   const created=await api(path+'/versions?bindings_inherit=strict',{method:'POST',body:form});
   const id=created.result.id;assert.match(id,uuid);assert.ok(!initialIDs.includes(id));expectedBindings=bindings([...referenceBindings,{name:'CAREER_PREFERENCE_SYNC',type:'plain_text',text:'true'}]);
   const item={role,id,uploaded:true,verified:false,inheritanceSource:expectedLatest};receipt.versions.push(item);save();
   assert.equal(created.result.exports_reconciliation?.warnings?.length??0,0,'Unexpected provider export warnings.');
   phase=role+': exact inactive readback';
   const v=await readWhenVersionVisible(()=>get(path+'/versions/'+id));assert.equal(v.id,id);assertRuntime(v.resources.script_runtime,referenceRuntime);
   assert.deepEqual(bindings(v.resources.bindings),expectedBindings);assert.deepEqual(v.resources.script.handlers,['fetch']);
   const code=await exactLatestContent(id,record.modules);
   await unchangedSettings();await traffic(role+' after exact readback');await retained();
   Object.assign(item,{verified:true,code,providerEtag:v.resources.script.etag,bindingsInherited:15,settingsPreserved:true,
    manifestSHA256:record.manifestSHA256,manifestAttachmentVerifiedByAuthenticatedCompletion:true,inactive:true,totalBindings:16,onlyNewBinding:'CAREER_PREFERENCE_SYNC=true'});
   expectedLatest=id;save();console.log('INACTIVE '+role.toUpperCase()+' VERIFIED: '+id);
  }
  await traffic('final');receipt.allExistingVersionsPreserved=await retained();
  const finalSchema=await baseSchema();assert.deepEqual(finalSchema.unchangedSchema,before.unchangedSchema);assert.deepEqual(finalSchema.accounts,before.accounts);assert.deepEqual(finalSchema.workspace,before.workspace);assert.equal(inspectCareerTable(await query(preferenceReadSQL),Buffer.from(schema)).rows,priorPreference?.rows??0);receipt.finalRecordMetricsUnchanged=true;
  const activeAgain=await get(path+'/versions/'+incumbent),floorAgain=await get(path+'/versions/'+reusedFloor);assert.deepEqual(bindings(activeAgain.resources.bindings),referenceBindings);assert.deepEqual(bindings(floorAgain.resources.bindings),referenceBindings);assert.equal(floorAgain.resources.script.etag,floorReceipt.providerEtag);receipt.servingVersionAndReusedFloorUnchanged=true;receipt.stagingVerified=true;
 }catch(e){
  receipt.failure={phase,reason:e.providerStatus?'provider-rejected':e.code==='ERR_ASSERTION'?'verification-mismatch':'operation-failed',
   ...(e.providerStatus?{status:e.providerStatus,codes:e.providerCodes}:{}),...(e.code==='ERR_ASSERTION'?{check:['Version runtime drift.','Runtime changed since approved context.','Binding shape or resources changed.','Worker settings drift.','Worker bindings drift.','Stored version code hash mismatch.'].find(m=>e.message.startsWith(m))??'staging invariant rejected'}:{})};
  console.error('STAGING STOPPED at '+phase+'; no automatic retry or traffic action.');
 }finally{
  if(token){
   try{await traffic('closing read-only confirmation');if(initialIDs.length)receipt.allExistingVersionsPreserved=await retained();}catch{receipt.closingTrafficReadbackFailed=true;receipt.stagingVerified=false;}
   const cleanup={logoutCompleted:false,localCredentialsAbsent:false,serverRevocationVerified:false};
   try{wr('logout');cleanup.logoutCompleted=true;}catch{}
   try{wr('auth','token','--json');}catch(e){cleanup.localCredentialsAbsent=String(e.stderr??'').includes('Not logged in');}
   try{const r=await request('');const x=await r.json();cleanup.serverStatus=r.status;cleanup.providerErrorCodes=(x.errors??[]).map(e=>e.code);
    cleanup.serverRevocationVerified=[401,403].includes(r.status)&&x.success===false&&cleanup.providerErrorCodes.includes(9109);}catch{}
   receipt.oauth=cleanup;token=null;
  }
  save();
 }
 return receipt;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 assert.equal(process.argv.length,5);
 const result=await stageCareer(process.argv[2],process.argv[3],process.argv[4]);console.log(JSON.stringify(result,null,2));
 if(!result.stagingVerified||!result.oauth?.serverRevocationVerified||!result.oauth?.localCredentialsAbsent)process.exitCode=1;
}
