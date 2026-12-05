// Local preparation and receipt checking only. No Cloudflare client or write path.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {realpathSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const target='physiosidekick-preview';
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const version=/^[a-f0-9]{8}(?:-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})?$/;
const digest=/^[a-f0-9]{64}$/;
const settingsKeys=['accountMode','assetsBinding','billingEnabled','cronCount','databaseId','dbBinding','merchantReady','previewUrls','rateLimiterNamespace'];
const expectedSettings={accountMode:'multi',assetsBinding:'ASSETS',billingEnabled:false,cronCount:0,
  databaseId:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd',dbBinding:'DB',merchantReady:false,previewUrls:false,rateLimiterNamespace:'76030191'};
const scope='protected-preview-static-usability';
const keyset=(o,l)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===l.length&&l.every(k=>Object.hasOwn(o,k));
const hasVersion=value=>typeof value==='string'&&version.test(value);
const hasDigest=value=>typeof value==='string'&&digest.test(value);
const releaseReference=value=>(
 keyset(value,['version','sourceSha256'])||
 keyset(value,['version','sourceSha256','appendixSha256'])&&hasDigest(value.appendixSha256)
)&&hasVersion(value.version)&&hasDigest(value.sourceSha256);
const fail=(ok,code)=>{if(!ok)throw Error(code);};
export const sha256=b=>createHash('sha256').update(b).digest('hex');
const matches=(a,b)=>hasVersion(a)&&hasVersion(b)&&(a===b||(b.length===8&&a.startsWith(b+'-')));
function utcObservationTime(input){
 if(typeof input!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(input))return NaN;
 const time=Date.parse(input);
 if(!Number.isFinite(time))return NaN;
 const expected=input.length===20?input.slice(0,-1)+'.000Z':input;
 return new Date(time).toISOString()===expected?time:NaN;
}

export async function loadRehearsal(read=readFile) {
 const manifest=JSON.parse(await read('release/rehearsal/manifest.json','utf8'));
 const block=JSON.parse(await read('docs/preview-source-promotion.json','utf8'));
 fail(manifest.schemaVersion===1&&manifest.scope===scope&&manifest.target===target&&manifest.origin===origin,'INCORRECT_RELEASE_SCOPE');
 fail(block.sourceBuildAllowed===false,'DEFAULT_SOURCE_GUARD_NOT_CLOSED');
 fail(releaseReference(manifest.accepted)&&releaseReference(manifest.rollback)&&
   manifest.rollback.version.slice(0,8)!==manifest.accepted.version.slice(0,8)&&
   manifest.rollback.sourceSha256!==manifest.accepted.sourceSha256,'INVALID_COMPATIBLE_PAIR');
 const config=await read('wrangler.jsonc');
 fail(sha256(config)===manifest.configurationSha256,'WRANGLER_CONFIGURATION_DRIFT');
 const parsed=JSON.parse(config);
 fail(parsed.name===target&&parsed.preview_urls===false&&parsed.assets?.binding==='ASSETS'&&
  parsed.assets?.run_worker_first===true&&parsed.vars?.ACCOUNT_MODE==='multi'&&
  parsed.vars?.PLUS_BILLING_ENABLED==='false'&&parsed.vars?.PLUS_MERCHANT_READY==='false'&&
  parsed.d1_databases?.length===1&&parsed.d1_databases[0].binding===expectedSettings.dbBinding&&
  parsed.d1_databases[0].database_id===expectedSettings.databaseId&&parsed.ratelimits?.length===1&&
  parsed.ratelimits[0].namespace_id===expectedSettings.rateLimiterNamespace,'PREVIEW_SAFETY_CONFIGURATION_DRIFT');
 const owner=await read('qa/deploy/owner-transition-main.mjs');
 fail(sha256(owner)===manifest.backendSha256&&sha256(owner)===block.optionalOwnerArtifactSha256,'APPROVED_OWNER_BACKEND_DRIFT');
 const overlay=await read('release/usability/overlay.mjs','utf8');
 fail(sha256(overlay)===manifest.transformerSha256,'OVERLAY_TRANSFORMER_DRIFT');
 const delta=JSON.parse(await read('release/usability/patch-input.json','utf8'));
 fail(keyset(delta,['changes','extraCSS'])&&keyset(delta.changes,['/app.js','/portfolio-exports.js'])&&
  typeof delta.extraCSS==='string'&&[...Object.values(delta.changes)].every(pairs=>Array.isArray(pairs)&&pairs.length&&
   pairs.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(x=>typeof x==='string'&&x.length>0))),
  'UNEXPECTED_ASSET_DELTA');
 const appendix='\n;{\n'+overlay.replace('export function usabilityAssets','function usabilityAssets')+
  '\nCq.fetch=usabilityAssets(Cq.fetch.bind(Cq),'+JSON.stringify(delta)+');\n}\n';
 const saved=await read('release/usability/worker-appendix.txt','utf8');
 const rollbackAppendix=await read('release/rehearsal/rollback-appendix.txt','utf8');
 fail(saved===appendix&&sha256(saved)===manifest.accepted.appendixSha256,'CURRENT_APPENDIX_DRIFT');
 fail(sha256(rollbackAppendix)===manifest.rollback.appendixSha256,'ROLLBACK_APPENDIX_DRIFT');
 const code=Buffer.concat([owner,Buffer.from(saved)]),rollback=Buffer.concat([owner,Buffer.from(rollbackAppendix)]);
 fail(sha256(code)===manifest.accepted.sourceSha256&&sha256(rollback)===manifest.rollback.sourceSha256,
  'ARTIFACT_CHECKSUM_MISMATCH');
 return {manifest,code,rollback};
}

// Validates a small, sanitised operator observation, not an API response.
// Do not use a historic release inventory as a live observation; compare
// the currently selected provider and copy exact code again each time.
export function checkReleaseObservation({policy,observation,phase,now=Date.now()}) {
 fail(['before','staged','after','rollback'].includes(phase),'UNSUPPORTED_PHASE');
 fail(keyset(policy,['target','origin','incumbent','candidate'])&&policy.target===target&&policy.origin===origin&&
   releaseReference(policy.incumbent)&&releaseReference(policy.candidate)&&
   policy.incumbent.version.slice(0,8)!==policy.candidate.version.slice(0,8)&&
   policy.incumbent.sourceSha256!==policy.candidate.sourceSha256,'INVALID_RELEASE_PLAN');
 fail(keyset(observation,['worker','origin','observedAt','active','savedVersion','settings','smokeChecksPassed']),
  'OBSERVATION_NOT_SANITISED');
 fail(observation.worker===target&&observation.origin===origin,'WRONG_HOSTED_TARGET');
 const time=utcObservationTime(observation.observedAt);
 fail(Number.isSafeInteger(now)&&Number.isSafeInteger(time)&&time<=now&&now-time<=5*60000,'STALE_PROVIDER_OBSERVATION');
 fail(keyset(observation.settings,settingsKeys)&&settingsKeys.every(k=>observation.settings[k]===expectedSettings[k]),
  'PREVIEW_SETTINGS_DRIFT');
 fail(Array.isArray(observation.active)&&observation.active.length===1&&
  keyset(observation.active[0],['version','percent','sourceSha256'])&&observation.active[0].percent===100,'SPLIT_OR_UNKNOWN_TRAFFIC');
 const wanted=phase==='after'?policy.candidate:policy.incumbent;
 const actual=observation.active[0];
 fail(matches(actual.version,wanted.version)&&actual.sourceSha256===wanted.sourceSha256,'ACTIVE_VERSION_OR_SOURCE_DRIFT');
 if(phase==='staged'||phase==='after'){
  const s=observation.savedVersion;
  fail(keyset(s,['version','sourceSha256','ready'])&&s.ready===true&&matches(s.version,policy.candidate.version)&&
   s.sourceSha256===policy.candidate.sourceSha256,'STAGED_VERSION_OR_SOURCE_DRIFT');
  // The manual report must agree on the same readback, not merely two
  // independent matches to an eight-character historical prefix.
  if(phase==='after')fail(actual.version===s.version,'ACTIVE_SAVED_VERSION_MISMATCH');
 } else fail(observation.savedVersion===null,'UNEXPECTED_SAVED_VERSION');
 if(phase==='after'||phase==='rollback')fail(observation.smokeChecksPassed===true,'POST_CHANGE_SMOKE_NOT_PASSED');
 else fail(observation.smokeChecksPassed===false,'UNEXPECTED_PRE_CHANGE_SMOKE_STATE');
 return {phase,readbackMatchesPlan:true,automaticDeployment:false};
}

export function rehearseTransitions(manifest) {
 // Play back the documented previous -> current release in memory only.
 const policy={target,origin,incumbent:manifest.rollback,candidate:manifest.accepted};
 const staged={version:policy.candidate.version,sourceSha256:policy.candidate.sourceSha256,ready:true};
 const now=Date.now(),phases=[];
 for(const phase of ['before','staged','after','rollback']){
  const item=phase==='after'?policy.candidate:policy.incumbent;
  const observation={worker:target,origin,observedAt:new Date(now).toISOString(),
   active:[{version:item.version,percent:100,sourceSha256:item.sourceSha256}],
   savedVersion:['staged','after'].includes(phase)?staged:null,settings:expectedSettings,
   smokeChecksPassed:['after','rollback'].includes(phase)};
  phases.push(checkReleaseObservation({policy,observation,phase,now}).phase);
 }
 return phases;
}

export async function writeRehearsalArtifacts(folder,{manifest,code,rollback},report,io={mkdir,readFile,writeFile}){
 const pair=[
  ['current-pinned.mjs',code,manifest.accepted],
  ['compatible-rollback.mjs',rollback,manifest.rollback]
 ];
 fail(pair.every(([,bytes,item])=>releaseReference(item)&&sha256(bytes)===item.sourceSha256),'ARTIFACT_CHECKSUM_MISMATCH');
 await io.mkdir(folder,{mode:0o700}); // reserve a fresh destination before any write
 const artifacts=[];
 for(const [file,bytes,item] of pair){
  const path=resolve(folder,file);
  await io.writeFile(path,bytes,{mode:0o600,flag:'wx'});
  const readback=await io.readFile(path);
  fail(readback.length===bytes.length&&sha256(readback)===item.sourceSha256,'WRITTEN_ARTIFACT_CHECKSUM_MISMATCH');
  artifacts.push({file,version:item.version,bytes:readback.length,sha256:item.sourceSha256});
 }
 // A receipt is published only after both files exist and were read back.
 const complete={...report,artifacts,readbackVerified:true};
 await io.writeFile(resolve(folder,'receipt.json'),JSON.stringify(complete,null,2)+'\n',{mode:0o600,flag:'wx'});
 return complete;
}

async function main(args) {
 fail(args.length===1||args.length===3,'USE_REHEARSE_PREPARE_OR_CHECK');
 if(args[0]==='--check'){
  fail(args.length===3&&['before','staged','after','rollback'].includes(args[1]),'USE_CHECK_PHASE_AND_SANITISED_JSON');
  const payload=JSON.parse(await readFile(args[2],'utf8'));
  fail(keyset(payload,['policy','observation']),'OBSERVATION_NOT_SANITISED');
  console.log(JSON.stringify(checkReleaseObservation({...payload,phase:args[1]})));
  return;
 }
 fail(args[0]==='--rehearse'||args[0]==='--prepare','USE_REHEARSE_PREPARE_OR_CHECK');
 fail(args.length===1,'UNEXPECTED_ARGUMENTS');
 const {manifest,code,rollback}=await loadRehearsal();
 const phases=rehearseTransitions(manifest);
 const report={ok:true,scope,phases,mode:args[0]==='--rehearse'?'local-rehearsal':'local-artifacts',hostedRead:false,hostedWrite:false,defaultSourcePromotion:false};
 const result=args[0]==='--prepare'
   ? await writeRehearsalArtifacts(resolve('dist-protected-rehearsal'),{manifest,code,rollback},report)
   : report;
 console.log(JSON.stringify(result));
}
function directly(){try{return !!process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href;}catch{return false;}}
if(directly()){
 main(process.argv.slice(2)).catch(e=>{process.exitCode=1;const m=e?.message??'';console.error('STOP: '+(/^[A-Z_]+$/.test(m)?m:'INVALID_OR_UNAVAILABLE_LOCAL_INPUT'));});
}
