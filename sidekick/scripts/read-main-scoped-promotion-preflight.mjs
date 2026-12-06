// Read-only control-plane check. Intentionally contains no deployment or
// D1 command and prints neither raw settings, secrets nor database content.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';

export const incumbent='49165ebf-543b-4a10-be51-1a5bab44eb19';
const mainDB='c8e0f027-6af8-420a-891d-5a6bd80b1fbd';
const namedWorker='physiosidekick-preview';
const projectAccount='671951196d158c64338d275cbf853653';

export function inspectMainReadback(deployment,details){
 const versions=(deployment.result??deployment).versions;
 assert.ok(Array.isArray(versions)&&versions.length===1,'INCUMBENT_TRAFFIC');
 assert.equal(versions[0].version_id,incumbent,'INCUMBENT_CHANGED');
 assert.equal(versions[0].percentage,100,'INCUMBENT_TRAFFIC');
 const d=details.result??details;
 assert.equal(d.id,incumbent,'WRONG_VERSION_DETAILS');
 const v=d.resources;
 assert.equal(v?.script_runtime?.compatibility_date?.slice(0,10),'2026-11-30','RUNTIME_DATE_CHANGED');
 assert.deepEqual(v.script_runtime.compatibility_flags??[],[],'RUNTIME_FLAGS_CHANGED');
 assert.ok(Array.isArray(v.bindings),'BINDINGS_MISSING');
 const m=new Map(v.bindings.map(b=>[b.name,b]));
 assert.equal(m.size,v.bindings.length,'BINDINGS_AMBIGUOUS');
 const db=m.get('DB');
 assert.equal(db?.type,'d1','D1_TYPE_CHANGED');
 assert.equal(db?.id??db?.database_id,mainDB,'D1_ID_CHANGED');
 assert.equal(m.get('ASSETS')?.type,'assets','ASSETS_CHANGED');
 const rl=m.get('PREVIEW_LOGIN_LIMITER');
 assert.equal(rl?.type,'ratelimit','PREVIEW_LIMITER_MISSING');
 assert.equal(rl.simple?.limit,5,'PREVIEW_LIMIT_CHANGED');
 assert.equal(rl.simple?.period,60,'PREVIEW_LIMIT_CHANGED');
 const flag=k=>{
  const row=m.get(k);if(!row)return undefined;
  assert.equal(row.type,'plain_text','FLAG_TYPE_CHANGED');
  return row.text;
 };
 assert.equal(flag('ACCOUNT_MODE'),'multi','ACCOUNT_MODE_CHANGED');
 assert.equal(flag('PLUS_BILLING_ENABLED'),'false','BILLING_NOT_CONFIRMED_OFF');
 assert.equal(flag('PLUS_MERCHANT_READY'),'false','MERCHANT_NOT_CONFIRMED_OFF');
 for(const k of ['ACCOUNT_PASSWORD_UPGRADE','OPENALEX_PILOT','CROSSREF_DOI_STATUS','DOI_WORKSPACE',
  'LIBRARY_PREFERENCE_SYNC','LEARNING_PREFERENCE_SYNC'])assert.ok([undefined,'false'].includes(flag(k)),'PILOT_NOT_CONFIRMED_OFF');
 for(const k of ['PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET'])assert.equal(m.get(k)?.type,'secret_text','PREVIEW_SECRET_MISSING');
 assert.notEqual(d.metadata?.hasPreview,true,'VERSION_PREVIEW_ENABLED');
 return {mainVersion:incumbent,traffic:100,runtime:'2026-11-30',protectedBindingsMatched:true,
  closedBillingAndPilotFlags:true,routeSettingsAndFullAssetInventoryVerified:false,
  compatibleFloorOnMainVerified:false,readyForDeployment:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let tmp;
 try{
  assert.equal(process.argv.length,2);
  tmp=mkdtempSync(join(tmpdir(),'sidekick-main-readonly-'));
  const env={...process.env,CLOUDFLARE_ACCOUNT_ID:projectAccount,WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:join(tmp,'wrangler.log'),NO_COLOR:'1'};
  // Use the Mac's existing local Wrangler OAuth session, not unrelated
  // environment keys or a copied secret from another account.
  for(const k of ['CLOUDFLARE_API_TOKEN','CLOUDFLARE_API_KEY','CLOUDFLARE_EMAIL','CF_API_TOKEN','CF_API_KEY','CF_EMAIL','CF_ACCOUNT_ID'])delete env[k];
  const wr=(...args)=>JSON.parse(execFileSync('npx',['--yes','wrangler@4.169.1',...args,'--name',namedWorker,'--json'],
   {env,stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:60000,maxBuffer:2*1024*1024}));
  const active=wr('deployments','status');
  const info=wr('versions','view',incumbent);
  console.log(JSON.stringify(inspectMainReadback(active,info)));
 }catch{console.error('STOP: Protected preview readback was unavailable or differed. Nothing was changed.');process.exitCode=1;}
 finally{if(tmp)rmSync(tmp,{recursive:true,force:true});}
}
