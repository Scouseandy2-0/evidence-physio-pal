// Recovery readback only. No upload, traffic, data or configuration writer.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {assertRuntime} from './stage-nonanatomy-core-inactive.mjs';
const account='671951196d158c64338d275cbf853653',path='/workers/scripts/physiosidekick-preview';
const candidate='8e5e9152-beda-46c1-8514-1da1b4c9df39',floor='8a1c5c2e-549b-4434-9157-b684f9aaf0eb',stable='1a4cee63-1ea0-4183-99ac-4ca8c48d0caf';
const sorted=b=>b.map(x=>Object.fromEntries(Object.entries(x).sort())).sort((a,b)=>a.name.localeCompare(b.name));
export async function readCorePromotionState(output){
 const proof={kind:'read-only-core-promotion-recovery',at:new Date().toISOString(),providerMutations:0,databaseQueries:0,readRequests:0,credentialAvailable:false};
 const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k))),WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1'};
 try{
  const auth=JSON.parse(execFileSync('npx',['--yes','wrangler@4.169.1','auth','token','--json'],{env,cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8',timeout:120000,stdio:['ignore','pipe','pipe']}));
  assert.equal(auth.type,'oauth');proof.credentialAvailable=true;
  const get=async p=>{assert.ok(p.startsWith(path));proof.readRequests++;const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+p,{headers:{authorization:'Bearer '+auth.token},redirect:'error',signal:AbortSignal.timeout(20000)}),x=await r.json();if(!r.ok||x.success!==true)throw Object.assign(Error('Provider read rejected'),{providerStatus:r.status,codes:(x.errors??[]).map(e=>e.code)});return x.result;};
  const d=await get(path+'/deployments'),row=(d.deployments??d)[0];proof.deployment={id:row.id,versions:row.versions};assert.equal(row.versions.length,1);assert.equal(row.versions[0].percentage,100);assert.ok([candidate,floor,stable].includes(row.versions[0].version_id));
  const stage=JSON.parse(readFileSync(new URL('../qa/evidence/nonanatomy-core-inactive-staging-2026-12-11.json',import.meta.url))).result;
  const old=await get(path+'/versions/'+stable),reference=sorted(old.resources.bindings);assert.equal(reference.length,15);
  proof.versions=[];
  for(const v of stage.versions){const actual=await get(path+'/versions/'+v.id);assert.equal(actual.id,v.id);assert.equal(actual.resources.script.etag,v.providerEtag);assertRuntime(actual.resources.script_runtime,old.resources.script_runtime);assert.deepEqual(sorted(actual.resources.bindings),reference);proof.versions.push({id:v.id,etag:actual.resources.script.etag,bindings:15});}
  const settings=await get(path+'/settings'),route=await get(path+'/subdomain');assert.deepEqual(sorted(settings.bindings),reference);assert.equal(settings.compatibility_date,'2026-11-30');assert.deepEqual(settings.compatibility_flags,[]);assert.equal(route.enabled,true);assert.equal(route.previews_enabled,false);proof.bindingRuntimeAndRouteChecks=true;
  const list=await get(path+'/versions?per_page=100'),ids=(list.items??list).map(v=>v.id);assert.ok(ids.length<95);assert.ok([...stage.preservedExistingVersionIDs,candidate,floor].every(id=>ids.includes(id)));proof.allStagedAndPriorVersionsRetained=true;proof.versionCount=ids.length;proof.verified=true;
 }catch(e){proof.verified=false;proof.failure={type:e.name,...(e.providerStatus?{providerStatus:e.providerStatus,codes:e.codes}:{}),...(e.name==='AssertionError'?{check:e.message.slice(0,200)}:{}),...(String(e.stderr??'').includes('Not logged in')?{notLoggedIn:true}:{})};}
 writeFileSync(output,JSON.stringify(proof,null,2)+'\n',{flag:'wx',mode:0o600});return proof;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){assert.equal(process.argv.length,3);const result=await readCorePromotionState(resolve(process.argv[2]));console.log(JSON.stringify(result,null,2));if(!result.verified)process.exitCode=1;}
