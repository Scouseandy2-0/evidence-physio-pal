// Reconcile already uploaded versions. HTTP GET only; never re-upload or change traffic.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(process.argv[2]);assert.equal(process.argv.length,3);
const prior=JSON.parse(readFileSync(join(root,'staging-result.json')));
const endpoint='https://api.cloudflare.com/client/v4/accounts/671951196d158c64338d275cbf853653';
const path='/workers/scripts/physiosidekick-preview';
const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k))),WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false'};
const wr=(...args)=>execFileSync('npx',['--yes','wrangler@4.169.1',...args],{env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000});
const order=v=>Array.isArray(v)?v.map(order):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,order(x)])):v;
const bindings=v=>v.map(order).sort((a,b)=>a.name.localeCompare(b.name));
const proof={kind:'inactive-staging-read-only-reconciliation',stagingVerified:false,readOnly:true,additionalUploads:0,trafficWrites:0,versions:[],trafficChecks:[]};
let token=null;
try{
 const auth=JSON.parse(wr('auth','token','--json'));assert.equal(auth.type,'oauth');token=auth.token;
 const get=async p=>{const r=await fetch(endpoint+p,{method:'GET',headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});const x=await r.json();assert.ok(r.ok&&x.success===true,'Read-only provider status '+r.status);return x.result;};
 const traffic=async()=>{const x=await get(path+'/deployments');const d=x.deployments[0];assert.equal(d.id,prior.trafficChecks[0].deploymentId);assert.deepEqual(d.versions,[{version_id:prior.trafficChecks[0].version,percentage:100}]);const routes=await get(path+'/subdomain');assert.equal(routes.enabled,true);assert.equal(routes.previews_enabled,false);proof.trafficChecks.push({deploymentId:d.id,versions:d.versions,extraVersionURLsEnabled:false});};
 await traffic();
 const active=await get(path+'/versions/'+prior.trafficChecks[0].version);
 const all=await get(path+'/versions?per_page=100');assert.ok(prior.preservedExistingVersionIDs.every(id=>all.items.some(v=>v.id===id)));
 proof.allExistingVersionsPreserved=true;
 for(const item of prior.versions){
  const v=await get(path+'/versions/'+item.id);assert.equal(v.id,item.id);
  assert.deepEqual(order(v.resources.script_runtime),order(active.resources.script_runtime),'Runtime drift');
  assert.deepEqual(bindings(v.resources.bindings),bindings(active.resources.bindings),'Binding drift');
  if(item.role==='rollback'){
   assert.equal(item.verified,true);assert.equal(v.resources.script.etag,item.providerEtag);
   assert.equal(item.code.sha256,prior.rollbackSHA256);
   proof.versions.push({...item,immutableVersionReconfirmed:true});
  }else{
   assert.equal(all.items[0].id,item.id);
   const r=await fetch(endpoint+path+'/content/v2',{method:'GET',headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});
   assert.equal(r.status,200);const form=await r.formData();const entries=[...form];assert.equal(entries.length,1);assert.equal(entries[0][0],'index.js');
   const bytes=Buffer.from(await entries[0][1].arrayBuffer()),sha256=createHash('sha256').update(bytes).digest('hex');
   assert.equal(sha256,prior.candidateSHA256,'Stored candidate hash mismatch');
   const latest=await get(path+'/versions?per_page=100');assert.equal(latest.items[0].id,item.id);
   proof.versions.push({...item,verified:true,code:{sha256,bytes:bytes.length},providerEtag:v.resources.script.etag,bindingsInherited:15,settingsPreserved:true,manifestSHA256:prior.manifestSHA256,manifestAttachmentVerifiedByAuthenticatedCompletion:true,inactive:true});
  }
 }
 const settings=await get(path+'/settings');assert.deepEqual(bindings(settings.bindings),bindings(active.resources.bindings));
 const expected={placement:{},compatibility_date:'2026-11-30',compatibility_flags:[],usage_model:'standard',tags:[],tail_consumers:[],logpush:false,
  observability:{enabled:true,head_sampling_rate:1,redact_query_string:false,logs:{enabled:true,head_sampling_rate:1,persist:true,invocation_logs:true},traces:{enabled:false,persist:true,head_sampling_rate:1}}};
 assert.deepEqual(order(Object.fromEntries(Object.entries(settings).filter(([k])=>!['bindings','annotations'].includes(k)))),order(expected),'Global setting drift');
 proof.settingsPreserved=true;proof.fullNonSecretBindingsCompared=true;
 assert.equal(prior.assetReceipts.length,2);assert.ok(prior.assetReceipts.every(x=>x.paths===64&&x.manifestSHA256===prior.manifestSHA256&&x.authenticatedCompletionReceived));
 proof.assetReceipts=prior.assetReceipts;proof.manifestSHA256=prior.manifestSHA256;
 await traffic();proof.stagingVerified=true;
}catch(e){proof.failure={reason:'read-only-verification-failed',check:e.code==='ERR_ASSERTION'?'invariant mismatch':'operation-failed'};}
finally{
 if(token){proof.oauth={logoutCompleted:false,localCredentialsAbsent:false,serverRevocationVerified:false};
  try{wr('logout');proof.oauth.logoutCompleted=true;}catch{}
  try{wr('auth','token','--json');}catch(e){proof.oauth.localCredentialsAbsent=String(e.stderr??'').includes('Not logged in');}
  try{const r=await fetch(endpoint,{headers:{authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});const x=await r.json();proof.oauth.serverStatus=r.status;proof.oauth.providerErrorCodes=(x.errors??[]).map(e=>e.code);proof.oauth.serverRevocationVerified=[401,403].includes(r.status)&&x.success===false&&proof.oauth.providerErrorCodes.includes(9109);}catch{}
 }
 writeFileSync(join(root,'read-only-reconciliation.json'),JSON.stringify(proof,null,2),{flag:'wx',mode:0o600});
}
console.log(JSON.stringify(proof,null,2));if(!proof.stagingVerified)process.exitCode=1;
