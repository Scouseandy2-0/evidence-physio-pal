// GET-only readback for the *separately approved* staged pair.
// Does not create versions, change deployments or fetch workspace data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const incumbent='49165ebf-543b-4a10-be51-1a5bab44eb19';
const incumbentSHA='e3a56aad4af6d90934ae96fee8ce05d248eca072c6a9a4d7dea105b96fdaaf42';
const pair=JSON.parse(readFileSync(new URL('../release/main-scoped-promotion-2026-12-06.json',import.meta.url),'utf8'));
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const worker='physiosidekick-preview',account='671951196d158c64338d275cbf853653';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const normal=value=>Array.isArray(value)?value.map(normal):
 value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,normal(value[k])])):value;
function bindingShape(version){
 assert.ok(Array.isArray(version.bindings)&&version.bindings.length>0);
 assert.equal(new Set(version.bindings.map(x=>x.name)).size,version.bindings.length);
 return version.bindings.map(b=>{
  assert.equal(typeof b.name,'string');assert.equal(typeof b.type,'string');
  return ['secret_text','secret_key'].includes(b.type)?{name:b.name,type:b.type}:normal(b);
 }).sort((a,b)=>a.name.localeCompare(b.name));
}
function versionShape(v,id,expected){
 assert.equal(v.id,id);
 assert.ok(Array.isArray(v.urls)&&v.urls.length===0);
 assert.equal(v.compatibility_date?.slice(0,10),'2026-11-30');
 assert.deepEqual(v.compatibility_flags??[],[]);
 assert.ok(v.assets?.config?.run_worker_first===true||
  Array.isArray(v.assets?.config?.run_worker_first)&&v.assets.config.run_worker_first.length===1&&v.assets.config.run_worker_first[0]==='/*');
 assert.ok(Array.isArray(v.modules)&&typeof v.main_module==='string');
 const m=v.modules.find(x=>x.name===v.main_module);
 assert.ok(m&&typeof m.content==='string'&&m.content.length<=6*1024*1024);
 assert.equal(sha(Buffer.from(m.content,'base64')),expected);
 const other=v.modules.filter(x=>x!==m).map(x=>{
  assert.ok(typeof x.content==='string'&&x.content.length<=2*1024*1024);
  return {name:x.name,content_type:x.content_type,sha256:sha(Buffer.from(x.content,'base64'))};
 }).sort((a,b)=>a.name.localeCompare(b.name));
 return normal({bindingShape:bindingShape(v),assets:v.assets.config,limits:v.limits??null,
  placement:v.placement??null,observability:v.observability??null,cache_options:v.cache_options??null,
  usage_model:v.usage_model??null,other});
}
const live=x=>{
 const d=Array.isArray(x?.deployments)?x.deployments[0]:undefined;
 assert.ok(d&&Array.isArray(d.versions)&&d.versions.length===1);
 assert.equal(d.versions[0].version_id,incumbent);assert.equal(d.versions[0].percentage,100);
};
export function checkInactivePair({before,after,route,base,floor,candidate,floorId,candidateId},pins=pair){
 assert.match(floorId,uuid);assert.match(candidateId,uuid);
 assert.equal(new Set([incumbent,floorId,candidateId]).size,3);
 live(before);live(after);
 assert.equal(route.enabled,true);assert.equal(route.previews_enabled,false);
 const s=versionShape(base,incumbent,pins.incumbentSHA??incumbentSHA);
 assert.deepEqual(versionShape(floor,floorId,pins.rollbackSHA),s);
 assert.deepEqual(versionShape(candidate,candidateId,pins.workerSHA),s);
 return {incumbent,traffic:100,floorId,candidateId,codeBytesAndVersionConfigurationMatched:true,
  noVersionURLsReported:true,assetRoutingMatched:true,assetManifestInheritanceIndependentlyConfirmed:false,
  deploymentAllowed:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [floorId,candidateId,mode]=process.argv.slice(2);
  assert.ok(process.argv.length===4||process.argv.length===5&&mode==='--full-baseline-v1');assert.match(floorId,uuid);assert.match(candidateId,uuid);
  const key=process.env.CLOUDFLARE_API_TOKEN;assert.match(key??'',/^[A-Za-z0-9_-]{35,100}$/);
  const prefix='https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/';
  const main='scripts/'+worker;
  async function get(path){
   const response=await fetch(prefix+path,{method:'GET',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{authorization:'Bearer '+key,accept:'application/json'}});
   assert.ok(response.ok);
   const text=await response.text();
   assert.ok(text.length<12*1024*1024);
   const b=JSON.parse(text);assert.equal(b.success,true);return b.result;
  }
  const meta=id=>get('workers/'+worker+'/versions/'+id+'?include=modules');
  const before=await get(main+'/deployments');
  live(before);
  const [route,base,floor,candidate]=await Promise.all([get(main+'/subdomain'),meta(incumbent),meta(floorId),meta(candidateId)]);
  const after=await get(main+'/deployments');
  const full=mode?JSON.parse(readFileSync(new URL('../release/full-asset-baseline-v1.json',import.meta.url),'utf8')):null;
  const pins=full?{...pair,workerSHA:full.candidateSHA256,rollbackSHA:full.typedRollbackSHA256}:pair;
  console.log(JSON.stringify(checkInactivePair({before,after,route,base,floor,candidate,floorId,candidateId},pins)));
 }catch{
  console.error('STOP: inactive code, traffic or preservation checks could not be confirmed. No changes were made.');
  process.exitCode=1;
 }
}
