import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkPrivateBetaReceipt,parsePrivateBetaReceipt,blankPrivateBetaReceipt,requiredAssets} from '../scripts/check-private-beta-qa-receipt.mjs';

const pin=JSON.parse(readFileSync(new URL('../release/private-beta-hosted-preflight-2026-12-06.json',import.meta.url)));
const main='49165ebf-543b-4a10-be51-1a5bab44eb19';
const workerName='physiosidekick-research-qa-0000000000000001', databaseName='physiosidekick-runtime-qa-0000000000000002';
const databaseId='10000000-0000-4000-8000-000000000001', uploadedVersion='20000000-0000-4000-8000-000000000002';
const version=id=>({id,trafficPercent:100});
const flags=['billing','merchant','openAlex','doiCreation','learningSync','institutionalSync','passkeyPilot','passwordUpgrade','publicRegistration'];
const scenarios=['separateFictionalAccounts','accountIsolation','legacyLogin','existingTypedDOI','newTypedDOIDenied',
 'staleWriteDenied','sameBackupNoDuplicate','filteredPDF','filteredWord','memberLogoutOnly'];
const keys=(all,v)=>Object.fromEntries(all.map(k=>[k,v]));
function fixture(){
 return {kind:'private-beta-hosted-preflight',scope:'protected-disposable-operator-receipt',
  workerSHA:pin.files['dist-preview/server/index.js'].sha256,
  incumbentBefore:version(main),incumbentAfter:version(main),
  qa:{workerName,uploadedVersion,activeVersion:version(uploadedVersion),databaseName,databaseId,preflightRouteHTTP:404},
  settings:{compatibilityDate:'2026-11-30',compatibilityFlags:[],gate:'password-required',accountMode:'multi',flags:keys(flags,false)},
  assets:Object.fromEntries(requiredAssets.map(name=>[name,{signedOutHTTP:401,signedInHTTP:200,signedOutNoStore:true,signedInNoStore:true,signedInSHA:pin.files['web/'+name].sha256}])),
  checks:keys(scenarios,true),
  rollback:{workerName,compatibilityVersion:'30000000-0000-4000-8000-000000000003',
   activeVersion:version('30000000-0000-4000-8000-000000000003'),sameDatabaseId:databaseId,
   typedDOIReadable:true,otherAccountIsolated:true,workspaceUnchanged:true,databaseRestored:false},
  teardown:{workerName,routeHTTP:404,workersDev:false,versionPreviewURLs:false,customRoutes:[],databaseName,databaseId,
   temporaryDatabaseAbsent:true,originalQADatabaseUnchanged:true}};
}

test('qualifying fictional readback satisfies contract only, never authorises deployment',()=>{
 assert.deepEqual(checkPrivateBetaReceipt(parsePrivateBetaReceipt(JSON.stringify(fixture()))),
  {receiptContractSatisfied:true,independentlyVerifiedHosted:false,deploymentAllowed:false});
});
test('unexpected target, changed incumbent and mistimed rollout fail closed',()=>{
 for(const edit of [f=>{f.qa.workerName='physiosidekick-preview'},f=>{f.qa.databaseName='physiosidekick-preview-db'},
  f=>{f.qa.uploadedVersion=main},f=>{f.qa.activeVersion.trafficPercent=99},
  f=>{f.incumbentAfter.id=uploadedVersion},f=>{f.qa.preflightRouteHTTP=401}]){
  const f=fixture();edit(f);assert.throws(()=>checkPrivateBetaReceipt(f));
 }
});
test('a missing, exposed, cached or substituted asset is never a pass',()=>{
 for(const edit of [f=>{delete f.assets['app.js']}, f=>{f.assets['app.js'].signedOutHTTP=404},f=>{f.assets['app.js'].signedOutHTTP=200},
  f=>{f.assets['study.js'].signedOutNoStore=false},f=>{f.assets['study.js'].signedInNoStore=false},
  f=>{f.assets['teaching.js'].signedInSHA='f'.repeat(64)},f=>{f.workerSHA='0'.repeat(64)}]){
  const f=fixture();edit(f);assert.throws(()=>checkPrivateBetaReceipt(f));
 }
});
test('wrong flags, missing fictional evidence or incomplete teardown are never a pass',()=>{
 for(const edit of [f=>{f.settings.flags.billing=true},f=>{f.settings.compatibilityFlags=['nodejs_compat']},
  f=>{delete f.settings.flags.passwordUpgrade},f=>{delete f.checks.staleWriteDenied},
  f=>{f.teardown.temporaryDatabaseAbsent=false},f=>{f.teardown.databaseId=uploadedVersion},
  f=>{f.teardown.originalQADatabaseUnchanged=false},f=>{f.teardown.routeHTTP=401},f=>{f.teardown.versionPreviewURLs=true},
  f=>{f.teardown.customRoutes=['unexpected-hostname.example.invalid']}]){
  const f=fixture();edit(f);assert.throws(()=>checkPrivateBetaReceipt(f));
 }
});
test('secret-shaped extras and repeated keys including JSON-escaped aliases are rejected',()=>{
 const f=fixture();f.qa.sessionToken='fictional-do-not-log';
 assert.throws(()=>checkPrivateBetaReceipt(f),/disposable QA identity/);
 const valid=JSON.stringify(fixture());
 for(const bad of [valid.replace('"routeHTTP":404','"routeHTTP":401,"routeHTTP":404'),
  valid.replace('"billing":false','"billing":true,"\\u0062illing":false')])
  assert.throws(()=>parsePrivateBetaReceipt(bad),/duplicate receipt field/);
});

test('the generated operator template contains no implied successful observations',()=>{
 const blank=blankPrivateBetaReceipt();
 assert.equal(blank.workerSHA,null);
 assert.equal(blank.qa.uploadedVersion,null);
 assert.equal(blank.incumbentAfter.id,null);
 assert.ok(Object.values(blank.checks).every(value=>value===null));
 assert.throws(()=>checkPrivateBetaReceipt(blank));
});

test('rejects missing, mis-targeted or destructive rollback evidence',()=>{
 for(const edit of [f=>{delete f.rollback},f=>{f.rollback.workerName='physiosidekick-preview'},
  f=>{f.rollback.sameDatabaseId=uploadedVersion},f=>{f.rollback.compatibilityVersion=uploadedVersion},
  f=>{f.rollback.activeVersion.trafficPercent=99},f=>{f.rollback.typedDOIReadable=false},
  f=>{f.rollback.workspaceUnchanged=false},f=>{f.rollback.databaseRestored=true}]){
  const f=fixture();edit(f);assert.throws(()=>checkPrivateBetaReceipt(f));
 }
 assert.equal(blankPrivateBetaReceipt().rollback.sameDatabaseId,null);
});
