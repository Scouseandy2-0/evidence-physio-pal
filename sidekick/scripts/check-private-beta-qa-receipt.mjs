// Offline validator for a deliberately redacted operator receipt. Does not
// collect evidence, authenticate, deploy, delete, or make network requests.
import assert from 'node:assert/strict';
import {openSync,closeSync,readSync,fstatSync,readFileSync,constants} from 'node:fs';
import {pathToFileURL} from 'node:url';

const localPin=JSON.parse(readFileSync(new URL('../release/private-beta-hosted-preflight-2026-12-06.json',import.meta.url),'utf8'));
export const requiredAssets=['app.js','styles.css','research.js','study.js','teaching.js','sync.js',
 'workspace-data.js','workspace-search.js','portfolio-exports.js','plans.js'];
const incumbent='49165ebf-543b-4a10-be51-1a5bab44eb19';
const maxBytes=16384;
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const scopeChecks=['separateFictionalAccounts','accountIsolation','legacyLogin','existingTypedDOI',
 'newTypedDOIDenied','staleWriteDenied','sameBackupNoDuplicate','filteredPDF','filteredWord','memberLogoutOnly'];
const flagsOff=['billing','merchant','openAlex','doiCreation','learningSync','institutionalSync','passkeyPilot','passwordUpgrade','publicRegistration'];
function reject(label){throw Error(label);}
function exactKeys(value,keys,label) {
 if(!value||typeof value!=='object'||Array.isArray(value)||
   Object.keys(value).length!==keys.length||!keys.every(key=>Object.hasOwn(value,key)))reject(label);
}
function requireCheck(condition,label){if(!condition)reject(label);}
function version(value,id,label){
 exactKeys(value,['id','trafficPercent'],label);
 requireCheck(value.id===id&&value.trafficPercent===100,label);
}
function listMatch(value,keys,actual,label){
 exactKeys(value,keys,label);
 requireCheck(keys.every(k=>value[k]===actual),label);
}
export function checkPrivateBetaReceipt(r){
 requireCheck(localPin.deploymentAllowed===false,'local candidate policy');
 exactKeys(r,['kind','scope','workerSHA','incumbentBefore','incumbentAfter','qa','settings','assets','checks','rollback','teardown'],'receipt fields');
 requireCheck(r.kind==='private-beta-hosted-preflight'&&r.scope==='protected-disposable-operator-receipt','receipt scope');
 requireCheck(r.workerSHA===localPin.files['dist-preview/server/index.js'].sha256,'candidate Worker bytes');
 version(r.incumbentBefore,incumbent,'incumbent before');
 version(r.incumbentAfter,incumbent,'incumbent after');
 exactKeys(r.qa,['workerName','uploadedVersion','activeVersion','databaseName','databaseId','preflightRouteHTTP'],'disposable QA identity');
 requireCheck(typeof r.qa.workerName==='string'&&/^physiosidekick-research-qa-[a-f0-9]{16}$/.test(r.qa.workerName),'disposable Worker name');
 requireCheck(typeof r.qa.databaseName==='string'&&/^physiosidekick-runtime-qa-[a-f0-9]{16}$/.test(r.qa.databaseName)&&
  typeof r.qa.databaseId==='string'&&uuid.test(r.qa.databaseId),'temporary database identity');
 requireCheck(typeof r.qa.uploadedVersion==='string'&&uuid.test(r.qa.uploadedVersion)&&
  r.qa.uploadedVersion!==incumbent&&r.qa.preflightRouteHTTP===404,'disposable version and offline preflight');
 version(r.qa.activeVersion,r.qa.uploadedVersion,'QA traffic version');
 exactKeys(r.settings,['compatibilityDate','compatibilityFlags','gate','accountMode','flags'],'QA settings');
 requireCheck(r.settings.compatibilityDate==='2026-11-30'&&Array.isArray(r.settings.compatibilityFlags)&&
  r.settings.compatibilityFlags.length===0&&r.settings.gate==='password-required'&&r.settings.accountMode==='multi','approved QA runtime');
 listMatch(r.settings.flags,flagsOff,false,'flags-off verification');
 exactKeys(r.assets,requiredAssets,'asset coverage');
 for(const name of requiredAssets){
  const a=r.assets[name];
  exactKeys(a,['signedOutHTTP','signedInHTTP','signedOutNoStore','signedInNoStore','signedInSHA'],'asset observation fields');
  requireCheck(a.signedOutHTTP===401&&a.signedOutNoStore===true,'signed-out denial');
  requireCheck(a.signedInHTTP===200&&a.signedInNoStore===true&&
   a.signedInSHA===localPin.files['web/'+name]?.sha256,'signed-in asset bytes');
 }
 listMatch(r.checks,scopeChecks,true,'fictional account scenarios');
 exactKeys(r.teardown,['workerName','routeHTTP','workersDev','versionPreviewURLs','customRoutes','databaseName','databaseId','temporaryDatabaseAbsent','originalQADatabaseUnchanged'],'teardown fields');
 exactKeys(r.rollback,['workerName','compatibilityVersion','activeVersion','sameDatabaseId','typedDOIReadable',
  'otherAccountIsolated','workspaceUnchanged','databaseRestored'],'rollback evidence');
 const b=r.rollback;
 requireCheck(b.workerName===r.qa.workerName&&typeof b.compatibilityVersion==='string'&&uuid.test(b.compatibilityVersion)&&
  b.compatibilityVersion!==r.qa.uploadedVersion&&b.compatibilityVersion!==incumbent,'disposable rollback identity');
 version(b.activeVersion,b.compatibilityVersion,'rollback traffic version');
 requireCheck(b.sameDatabaseId===r.qa.databaseId&&b.typedDOIReadable===true&&b.otherAccountIsolated===true&&
  b.workspaceUnchanged===true&&b.databaseRestored===false,'rollback preserves saved data');
 const t=r.teardown;
 requireCheck(t.workerName===r.qa.workerName&&t.routeHTTP===404&&
  t.workersDev===false&&t.versionPreviewURLs===false&&Array.isArray(t.customRoutes)&&t.customRoutes.length===0,'QA route teardown');
 requireCheck(t.databaseName===r.qa.databaseName&&t.databaseId===r.qa.databaseId&&
  t.temporaryDatabaseAbsent===true&&t.originalQADatabaseUnchanged===true,'temporary database teardown');
 return { receiptContractSatisfied:true, independentlyVerifiedHosted:false, deploymentAllowed:false };
}
export function parsePrivateBetaReceipt(text){
 const parsed=JSON.parse(text);
 const containers=[];
 for(const token of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\]]/gs)){
  const value=token[0],current=containers.at(-1);
  if(value==='{'||value==='['){
   requireCheck(containers.length<12,'receipt nesting');
   containers.push(value==='{'?new Set():null);
  }else if(value==='}'||value===']')containers.pop();
  else if(current){
   let next=token.index+value.length;
   while(/[\u0009\u000A\u000D\u0020]/.test(text[next]||''))next++;
   if(text[next]!==':')continue;
   const key=JSON.parse(value);
   requireCheck(!current.has(key),'duplicate receipt field');
   current.add(key);
  }
 }
 return parsed;
}
// Read only an ordinary bounded file. Avoid dumping its text or file path on
// parse or validation errors; operators should supply the redacted schema only.
function readReceipt(path){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NONBLOCK);
 try{
  const stat=fstatSync(fd);
  assert.ok(stat.isFile()&&stat.size<=maxBytes);
  const buffer=Buffer.alloc(maxBytes+1);
  const bytes=readSync(fd,buffer,0,buffer.length,0);
  assert.ok(bytes>0&&bytes<=maxBytes);
  return parsePrivateBetaReceipt(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,bytes)));
 }finally{closeSync(fd);}
}
export function blankPrivateBetaReceipt(){
 const fields=keys=>Object.fromEntries(keys.map(key=>[key,null]));
 return {
  kind:'private-beta-hosted-preflight',scope:'protected-disposable-operator-receipt',
  workerSHA:null,incumbentBefore:fields(['id','trafficPercent']),incumbentAfter:fields(['id','trafficPercent']),
  qa:{...fields(['workerName','uploadedVersion','databaseName','databaseId','preflightRouteHTTP']),
   activeVersion:fields(['id','trafficPercent'])},
  settings:{...fields(['compatibilityDate','compatibilityFlags','gate','accountMode']),flags:fields(flagsOff)},
  assets:Object.fromEntries(requiredAssets.map(name=>[name,fields(['signedOutHTTP','signedInHTTP','signedOutNoStore','signedInNoStore','signedInSHA'])])),
  checks:fields(scopeChecks),
  rollback:{...fields(['workerName','compatibilityVersion','sameDatabaseId','typedDOIReadable','otherAccountIsolated','workspaceUnchanged','databaseRestored']),
   activeVersion:fields(['id','trafficPercent'])},
  teardown:fields(['workerName','routeHTTP','workersDev','versionPreviewURLs','customRoutes','databaseName','databaseId','temporaryDatabaseAbsent','originalQADatabaseUnchanged'])
 };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  assert.equal(process.argv.length,3);
  if(process.argv[2]==='--template')console.log(JSON.stringify(blankPrivateBetaReceipt(),null,2));
  else console.log(JSON.stringify(checkPrivateBetaReceipt(readReceipt(process.argv[2]))));
 }catch{
  console.error('Receipt rejected. Do not promote. Compare the redacted evidence with the documented candidate contract.');
  process.exitCode=1;
 }
}
