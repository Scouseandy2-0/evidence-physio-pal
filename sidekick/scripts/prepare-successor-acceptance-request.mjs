// Offline approval preparation only. No transport, credential access or execution.
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {RETAINED} from './r6-retained-anchors.mjs';
export const pins=Object.freeze({release:'40812da94a3e1d18c82ec6a5893432a15a4b8ab1b31e2ae91e96db438b1cf1c3',candidate:'0cbbf62d2f1b8fc5478441d9a2c410c41f22888b9d71bba59fc20978541f55df',rollback:'fe2d59ef659f13d71bb77cbd9d5312094a090c9756e3768319441a5f7ccdc070',source:'7496622358cd3b097746f58fb3e98732ddfb74e7',parent:'386c0f7e78601f8cec6fe35a1eefc4ff9c1090cc',account:'09bd718f25630e02eba101377080432a',worker:'cdc2d1a425e9463581aaaa04bdcc4d42',database:'0df2b1a3-a97c-48b8-972d-d5f5e228b332',retainUntil:'2026-12-21T16:54:00Z'});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const safePath=p=>{assert.match(p,/^\/[a-zA-Z0-9_.-]+$/,'Unexpected asset path');return p.slice(1);};
export async function inspectSuccessor(folder,reader=readFile,list=readdir){
 const root=resolve(folder),get=p=>reader(join(root,p));
 const bytes=await get('release.json');assert.equal(sha(bytes),pins.release,'Unaccepted release identity');const r=JSON.parse(bytes);
 assert.equal(r.source,pins.source);assert.equal(r.rollbackSource,pins.parent);assert.equal(r.trackedSourceDirty,false);
 assert.equal(r.schemaChanges,false);assert.equal(r.privateCtrPublicActivation,false);assert.equal(r.optionalFeaturesForcedOff,true);
 assert.equal(Object.keys(r.backing).length,69);assert.ok(r.backing['/workspace-capacity.js']);
 assert.deepEqual((await list(root)).sort(),['candidate','candidate-assets','full-assets','manifest-plan.json','release.json','rollback','rollback-assets']);
 assert.deepEqual((await list(join(root,'full-assets'))).sort(),Object.keys(r.backing).map(safePath).sort());
 const manifest=JSON.parse(await get('manifest-plan.json')).requestBody;
 assert.equal(sha(JSON.stringify(manifest)),r.manifestSHA256,'Provider manifest changed');
 assert.equal(Object.keys(manifest.manifest).length,69);
 let files=2;for(const [path,s]of Object.entries(r.backing)){const b=await get('full-assets/'+safePath(path));assert.equal(b.length,s.bytes);assert.equal(sha(b),s.sha256);assert.equal(manifest.manifest[path].hash,s.providerHash);assert.equal(manifest.manifest[path].size,s.bytes);files++;}
 for(const role of ['candidate','rollback']){
  const v=r.variants[role];assert.equal(v.moduleSetSHA256,pins[role]);assert.equal(Object.keys(v.overlays).length,42);assert.ok(v.overlays['/workspace-capacity.js']);
  assert.deepEqual(Object.keys(v.modules).sort(),['career-api.mjs','index.mjs','protected-core.mjs']);
  assert.deepEqual((await list(join(root,role))).sort(),Object.keys(v.modules).sort());
  assert.deepEqual((await list(join(root,role+'-assets'))).sort(),Object.keys({...r.backing,...v.overlays}).map(safePath).sort());
  for(const [name,s]of Object.entries(v.modules)){const b=await get(role+'/'+name);assert.equal(b.length,s.bytes);assert.equal(sha(b),s.sha256);files++;}
  assert.equal(sha(JSON.stringify(Object.entries(v.modules).sort().map(([n,s])=>[n,s.sha256,s.bytes]))),pins[role]);
  for(const [path,s]of Object.entries({...r.backing,...v.overlays})){const b=await get(role+'-assets/'+safePath(path));assert.equal(b.length,s.bytes);assert.equal(sha(b),s.sha256);files++;}
 }
 assert.equal(files,221);return {releaseSHA256:pins.release,source:pins.source,moduleSets:{candidate:pins.candidate,rollback:pins.rollback},manifestSHA256:r.manifestSHA256,backing:69,overlaysPerVariant:42,filesChecked:files};
}
export function proposedRequest({identity,retention,localReceipt,window,now=Date.now()}){
 assert.equal(identity.releaseSHA256,pins.release);assert.deepEqual(identity.moduleSets,{candidate:pins.candidate,rollback:pins.rollback});
 assert.equal(retention.account,pins.account);assert.equal(retention.worker.id,pins.worker);assert.equal(retention.database.id,pins.database);assert.equal(retention.retainUntil,pins.retainUntil);
 for(const [key,value]of Object.entries({name:RETAINED.worker,createdOn:RETAINED.workerCreatedOn,ownershipTag:RETAINED.tag,requiredState:'inactive/dark'}))assert.equal(retention.worker[key],value);
 for(const [key,value]of Object.entries({name:RETAINED.databaseName,createdAt:RETAINED.databaseCreatedAt,requiredState:'unbound'}))assert.equal(retention.database[key],value);
 assert.equal(retention.newCredentialsOrExtensionsAuthorised,false);assert.equal(retention.schemaAssetsDeploymentLoggingHostedVerificationAuthorised,false);
 assert.equal(localReceipt.releaseSHA256,pins.release);assert.deepEqual(localReceipt.moduleSets,identity.moduleSets);assert.equal(localReceipt.hosted,false);assert.equal(localReceipt.realNetworkAttempts,0);assert.equal(localReceipt.localWorkerInvocations,125);assert.equal(localReceipt.originalR6Modified,false);assert.equal(localReceipt.checks.length,14);assert.ok(localReceipt.checks.every(c=>c.result==='passed'));
 const dates=['start','normalUntil','protectiveUntil'].map(k=>Date.parse(window[k]));assert.ok(dates.every(Number.isFinite));const [start,normal,protect]=dates;
 assert.ok(start>now,'Proposed window must be future; old windows stay expired');assert.ok(normal>start&&normal-start<=45*60000);assert.ok(protect>normal&&protect-normal<=15*60000);assert.ok(protect<=Date.parse(pins.retainUntil),'Cannot extend retention');
 return {kind:'successor-acceptance-owner-request/v1',status:'proposed-only',executable:false,identity,resources:{account:retention.account,worker:retention.worker,database:retention.database,observedCurrentState:null,retainUntil:retention.retainUntil},window:{...window,approved:false,oldWindowsExtended:false},readOnlyReconciliation:{approved:false,scope:'Exact account/Worker ID/name/tag/timestamps, versions/routes/logging, D1 ID/name/timestamp/bindings and current Free capacity; metadata only, no user rows or schema writes'},hostedAcceptance:{approved:false,fixtures:'Two fictional accounts, existing baseline schema only if empty and separately approved, canonical MED/DOI historical snapshots; no real user/patient data',checks:['69 backing assets and 42 effective overlays per variant','anonymous/forged denial, sealed authentication and entitlements','candidate → compatible rollback → candidate on the same D1','warning/basis retention after producer removal, edit and account export','canonical MED/DOI boundaries, new MED/legacy records, stale clients, account isolation','individual CPU/startup and strict sanitised telemetry under separate logging approval','protective route/log closure with independent readback'],mainPreviewChanges:false,optionalFeatureActivation:false,resourceCreation:false,resourceDeletion:false},rollback:{originalSealedR6Unchanged:true,useOnlyCompatibleSuccessorRollback:true,databaseRestore:false},executionHold:['No hosted action is authorised by this request','Existing R6 controller is sealed to old 68/41 artifacts and must not be reused or repinned by a caller','A separately reviewed successor controller/wrapper and owner-runtime/private-plan receipts are required before credentials or execution','Actual account capacity/endpoint/telemetry support is unverified; denial or changed state holds the run','Route/logging closure does not establish an unbound D1; approve and verify the exact post-run binding disposition before execution'],credentialPolicy:{requestedNow:false,existingExpiredCredentialsReusable:false,creationOrExtensionApproved:false,secretDelivery:'Owner-local hidden prompt only after separate approval; no chat, files, argv or logs',readScope:'Existing saved product-read matrix; verify current exact-account permissions before any new grant',writeScope:'Historical proposal: Workers Scripts Write, D1 Write, Account Analytics Read on isolated account only; residual account-wide powers need explicit approval, never silently broaden'},closure:{deleteResources:false,restoreInactiveWorkerAndUnboundDBRequired:true,routeClosureProvesUnbound:false,separateBindingDispositionRequired:true,noAutomaticRetryOrRecreation:true,noAutomaticRetentionExtension:true,partialOrUnknownStateRequiresExactNewDisposition:true},additionalSpendGBP:0};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 assert.equal(process.argv.length,7,'SUCCESSOR RETENTION_RECEIPT LOCAL_PAIR_RECEIPT WINDOW_JSON NEW_OUTPUT');
 const [folder,retentionPath,receiptPath,windowPath,out]=process.argv.slice(2);const identity=await inspectSuccessor(folder);
 const [retention,localReceipt,window]=await Promise.all([retentionPath,receiptPath,windowPath].map(async p=>JSON.parse(await readFile(p))));
 const request=proposedRequest({identity,retention,localReceipt,window});await writeFile(out,JSON.stringify(request,null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify({status:request.status,executable:false,filesChecked:identity.filesChecked,externalRequests:0}));
}
