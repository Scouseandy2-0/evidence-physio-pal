// Exactly one authorised integrated disposable run; reuses guarded cloud lifecycle.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,openSync,closeSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {adaptRunner,adaptWorkspaceTransport} from './workspace-hosted-rollback.mjs';
import {verifyIntegratedPackage} from './prepare-integrated-hosted-fixture.mjs';
const [pkgArg,outArg,mode]=process.argv.slice(2);assert.ok(process.argv.length===4||process.argv.length===5&&mode==='--targeted-remainder');
const targeted=mode==='--targeted-remainder';
assert.equal(process.version,'v24.22.3');
const pkg=resolve(pkgArg),root=resolve(outArg),app=fileURLToPath(new URL('../',import.meta.url));
const record=await verifyIntegratedPackage(pkg);
const prior=targeted?JSON.parse(readFileSync(new URL('../qa/evidence/integrated-hosted-partial-2026-12-10.json',import.meta.url))):null;
if(prior){
 assert.equal(prior.kind,'integrated-hosted-partial-verification');
 for(const key of ['candidateSHA256','rollbackSHA256','manifestSHA256'])assert.equal(prior[key],record[key]);
 for(const key of ['candidate64BackingChecksPassed','candidate33OverridesPassed','candidateAuthenticationAndSavePassed'])assert.equal(prior[key],true);
 assert.equal(prior.result.temporaryWorkerRemoved,true);assert.equal(prior.result.temporaryDatabaseRemoved,true);
 assert.equal(prior.result.before,'49165ebf-543b-4a10-be51-1a5bab44eb19');assert.equal(prior.result.after,prior.result.before);
}
mkdirSync(root,{mode:0o700});
const sha=b=>createHash('sha256').update(b).digest('hex');
let runner=adaptWorkspaceTransport(adaptRunner(readFileSync(join(app,'scripts/run-mac-private-beta-hosted.mjs'))));
const replace=(from,to)=>{assert.equal(runner.split(from).length,2,from);runner=runner.replace(from,to);};
replace("const preparation=delta||scopedAcceptance?'scripts/prepare-main-scoped-delta-hosted.mjs':'scripts/prepare-private-beta-hosted.mjs';",
 "const preparation='scripts/prepare-integrated-hosted-fixture.mjs';");
replace('await checkFullAssetBaseline(pkg,send)','await checkFullAssetBaseline(pkg,send,{expectedFiles:64})');
replace('await checkMainScopedHostedDelta(pkg,variant,send,{full:exhaustive})','await checkMainScopedHostedDelta(pkg,variant,send,{full:exhaustive,expectedOverlays:33})');
if(targeted){
 replace("const exhaustive=full&&(!rollbackRetry||variant==='rollback');","const exhaustive=full&&variant==='rollback';");
 replace("candidateAssetsVerifiedIn:earlier?'prior pinned disposable run':'this disposable run'","candidateAssetsVerifiedIn:'retained integrated partial verification, 10 December'");
}
replace('workerProved=true;',"workerProved=true;receipt[variant+'ServingVersion']=version;");
// Integrate new hosted UI proof before the candidate-to-floor transition. Its
// actual D1 readback becomes the exact rollback preservation baseline.
replace(" step('post-check active version and route');",` if(variant==='candidate'){
  phase='candidate: integrated hosted UI workflow';
  try{console.log(await verifyIntegratedJourney(pkg));}
  catch(e){try{await writeFile(join(basedir,'feature-failure.json'),await readFile(join(pkg,'feature-failure.json')),{flag:'wx',mode:0o600});}catch{}throw e;}
  receipt.featureJourneyVerified=true;
  await writeFile(join(basedir,'feature-journey.json'),await readFile(join(pkg,'feature-journey.json')),{flag:'wx',mode:0o600});
 }
 step('post-check active version and route');`);
runner="import {verifyIntegratedJourney} from "+JSON.stringify(new URL('./check-integrated-hosted-journey.mjs',import.meta.url).href)+";\n"+runner;
runner=runner.replaceAll("from './", "from '"+new URL('./',import.meta.url).href);
replace("const pins=JSON.parse(await readFile(new URL('../release/full-asset-baseline-v1.json',import.meta.url)));",
 "const pins="+JSON.stringify({assetManifestSha256:record.manifestSHA256,candidateSHA256:record.candidateSHA256,typedRollbackSHA256:record.rollbackSHA256})+';');
replace('backingAssetsPerVersion:63,effectiveOverlayAssets:32','backingAssetsPerVersion:64,effectiveOverlayAssets:33');
replace("kind:full?'protected-full-asset-baseline'","kind:full?'integrated-protected-hosted-verification'");
const filename=join(root,'guarded-integrated-runner.mjs');
writeFileSync(filename,runner,{flag:'wx',mode:0o600});
writeFileSync(join(root,'runner-plan.json'),JSON.stringify({kind:'integrated-disposable-hosted-plan',candidateSHA256:record.candidateSHA256,
 rollbackSHA256:record.rollbackSHA256,manifestSHA256:record.manifestSHA256,backingFiles:64,overrides:33,
 targetedRemainder:targeted,...(prior?{priorIntegratedEvidenceSHA256:sha(readFileSync(new URL('../qa/evidence/integrated-hosted-partial-2026-12-10.json',import.meta.url)))}:{}),
 runnerSHA256:sha(runner),originalRunnerSHA256:sha(readFileSync(join(app,'scripts/run-mac-private-beta-hosted.mjs'))),
 fixtureBuilderSHA256:sha(readFileSync(join(app,'scripts/prepare-integrated-hosted-fixture.mjs'))),
 journeySHA256:sha(readFileSync(join(app,'scripts/check-integrated-hosted-journey.mjs'))),
 browserTrustHelperSHA256:sha(readFileSync(join(app,'scripts/workspace-browser-trust.mjs'))),mainWritesAllowed:false},null,2),{flag:'wx',mode:0o600});
if(process.env.INTEGRATED_HOSTED_PREPARE_ONLY==='true'){console.log('Exact integrated hosted runner prepared offline. No cloud operation.');process.exit(0);}
const env={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k))),
 WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1',INTEGRATED_RELEASE_PACKAGE:pkg};
const wr=(...args)=>execFileSync('npx',['--yes','wrangler@4.169.1',...args],{cwd:app,env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000,maxBuffer:2*1024*1024});
let token=null,log=null,result=null;
const cleanup={logoutCommandCompleted:false,localCredentialsAbsent:false,serverRevocationVerified:false};
try{
 const auth=JSON.parse(wr('auth','token','--json'));assert.equal(auth.type,'oauth');token=auth.token;
 assert.ok(typeof token==='string'&&token.length>=32&&token.length<=8192&&/^[A-Za-z0-9._~+/-]+=*$/.test(token));
 log=openSync(join(root,'private-hosted.log'),'wx',0o600);
 try{execFileSync(process.execPath,[filename,'--verify-one-full-asset-baseline',join(root,'hosted'),join(pkg,'full-assets')],
  {cwd:app,env:{...env,CLOUDFLARE_API_TOKEN:token},stdio:['ignore',log,log]});}catch{}
 result=JSON.parse(readFileSync(join(root,'hosted/redacted-result.json')));
}finally{
 if(log!==null)closeSync(log);
 if(token){
  try{wr('logout');cleanup.logoutCommandCompleted=true;}catch{}
  try{wr('auth','token','--json');}catch(e){cleanup.localCredentialsAbsent=String(e.stderr??'').includes('Not logged in');}
  // Cloudflare documents logout as revoking the refresh and linked access token.
  // Check the same previously authorised account read with the old access token;
  // do not treat a successful logout command alone as server-side proof.
  try{
   const r=await fetch('https://api.cloudflare.com/client/v4/accounts/671951196d158c64338d275cbf853653',{
    headers:{authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)});
   const body=await r.json();cleanup.serverReadStatus=r.status;
   cleanup.providerErrorCodes=(body.errors??[]).map(e=>e.code).filter(Number.isInteger);
   cleanup.serverRevocationVerified=[401,403].includes(r.status)&&body.success===false&&cleanup.providerErrorCodes.some(c=>[10000,10001,9109,9106,9107].includes(c));
   cleanup.serverStillAcceptsPriorToken=r.ok&&body.success===true;
  }catch{cleanup.serverReadUnavailable=true;}
  token=null;
 }
 writeFileSync(join(root,'oauth-cleanup.json'),JSON.stringify(cleanup,null,2),{flag:'wx',mode:0o600});
}
console.log(JSON.stringify({result,oauth:cleanup},null,2));
if(!result?.hostedVerified||!cleanup.logoutCommandCompleted||!cleanup.localCredentialsAbsent)process.exitCode=1;
