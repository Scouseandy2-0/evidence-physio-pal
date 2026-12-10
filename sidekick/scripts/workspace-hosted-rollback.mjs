// Transport adapter for the already reviewed disposable test. Never a main uploader.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,openSync,closeSync} from 'node:fs';
import {join,resolve,isAbsolute} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

export const source='fcdb65b4c564193fb0fb05979e3da003bc0cca38';
const runnerSHA='0e587dd0c66096a98bc5e744cd2e442d89625e1efeec0f94ebcf8ae3dc9d5c83';
const handoverSHA='2533cf89c792229987b0042cdfbeed2e7c29f0c4716cb11d6dfa358e1e41a6f8';
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=p=>readFileSync(p);
const json=p=>JSON.parse(read(p));
const repo=()=>execFileSync('git',['rev-parse','--show-toplevel'],{cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8'}).trim();
const cleanEnv=()=>({...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k))),
 WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1'});

export function adaptRunner(bytes){
 assert.equal(sha(bytes),runnerSHA,'Reviewed runner changed.');
 const original=bytes.toString('utf8');
 const assertion="assert.match(token??'',/^[A-Za-z0-9_-]{35,100}$/);";
 const logging="WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:";
 assert.equal(original.split(assertion).length,2);
 assert.equal(original.split(logging).length,2);
 // RFC 6750 bearer syntax permits OAuth tokens; reject controls, whitespace and
 // unbounded values. This changes provider transport only, never app auth.
 return original.replace(assertion,"assert.ok(typeof token==='string'&&token.length>=32&&token.length<=8192&&/^[A-Za-z0-9._~+/-]+=*$/.test(token),'Invalid provider bearer transport.');")
  .replace(logging,"WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:");
}

export function adaptWorkspaceTransport(bytes){
 const original=bytes.toString('utf8'), marker='const cliEnv={PATH:';
 assert.equal(original.split(marker).length,2);
 // Preserve only the host's required network transport; no other credentials.
 const keys=['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','NO_PROXY','http_proxy','https_proxy','all_proxy','no_proxy','NODE_USE_ENV_PROXY','NODE_EXTRA_CA_CERTS','SSL_CERT_FILE','SSL_CERT_DIR'];
 return original.replace(marker,`const cliEnv={...Object.fromEntries(${JSON.stringify(keys)}.filter(k=>process.env[k]!==undefined).map(k=>[k,process.env[k]])),PATH:`);
}

export function acceptedPriorReference(bytes){
 assert.equal(sha(bytes),handoverSHA,'Pinned prior evidence changed.');
 assert.ok(bytes.toString('utf8').includes('Candidate `514db973-a28c-4d36-9510-cc274fdb6743` passed all 63 backing assets'));
 const active='49165ebf-543b-4a10-be51-1a5bab44eb19';
 return {kind:'protected-full-asset-baseline',hostedVerified:false,
  candidate:'514db973-a28c-4d36-9510-cc274fdb6743',rollback:null,before:active,after:active,
  temporaryWorkerRemoved:true,temporaryDatabaseRemoved:true,mainWorkersDevPreviewURLsOff:true,
  provenance:{kind:'repository-recorded-owner-accepted-evidence',notRawProviderReceipt:true,
   sourceCommit:source,path:'sidekick/docs/PAUSED-WORK-HANDOVER-2026-12-06.md',sha256:handoverSHA,
   originalRunReference:'701aedd',ownerAcceptance:'Explicit 10 December continuation instruction'}};
}

function checkPackage(pkg,pin){
 assert.equal(sha(read(join(pkg,'candidate.mjs'))),pin.candidateSHA256);
 assert.equal(sha(read(join(pkg,'rollback-floor.mjs'))),pin.typedRollbackSHA256);
 const manifest=json(join(pkg,'manifest-plan.json')).requestBody;
 assert.equal(sha(JSON.stringify(manifest)),pin.assetManifestSha256);
 assert.equal(Object.keys(manifest.manifest).length,63);
 // The unchanged original runner independently checks every backing byte and
 // both exact Worker modules before its first remote write.
}

export function prepare(pkg,output){
 assert.equal(process.version,'v24.22.3');
 assert.ok(isAbsolute(pkg)&&isAbsolute(output));
 const root=resolve(output),repository=repo(),worktree=join(root,'source');
 mkdirSync(root,{mode:0o700});
 const log=openSync(join(root,'private-prepare.log'),'wx',0o600),env=cleanEnv();
 let added=false;
 const run=(cmd,args,cwd=repository)=>execFileSync(cmd,args,{cwd,env,stdio:['ignore',log,log]});
 try{
  run('git',['worktree','add','--detach',worktree,source]);added=true;
  const app=join(worktree,'sidekick');
  const pin=json(join(app,'release/full-asset-baseline-v1.json'));
  checkPackage(pkg,pin);
  const original=read(join(app,'scripts/run-mac-private-beta-hosted.mjs'));
  const adapted=adaptRunner(original);
  const reference=acceptedPriorReference(read(join(app,'docs/PAUSED-WORK-HANDOVER-2026-12-06.md')));
  writeFileSync(join(app,'scripts/run-workspace-private-hosted.mjs'),adapted,{flag:'wx',mode:0o600});
  writeFileSync(join(root,'prior-evidence-reference.json'),JSON.stringify(reference,null,2)+'\n',{flag:'wx',mode:0o600});
  run('npm',['ci','--no-audit','--no-fund'],app);
  run('npm',['run','build'],app);
  run('npm',['run','build:preview'],app);
  const receipt={kind:'workspace-hosted-rollback-preparation',source,package:resolve(pkg),
   runnerSourceSHA256:runnerSHA,runnerAdapterSHA256:sha(adapted),priorEvidence:reference.provenance,
   candidateSHA256:pin.candidateSHA256,rollbackSHA256:pin.typedRollbackSHA256,
   manifestSHA256:pin.assetManifestSha256,hostedStarted:false};
  writeFileSync(join(root,'prepared.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
  return receipt;
 }catch{
  if(added)try{run('git',['worktree','remove','--force',worktree]);}catch{}
  throw Error('Preparation failed; no hosted operation attempted. Inspect private-prepare.log.');
 }finally{closeSync(log);}
}

export function runPrepared(output,{resumeReadOnly=false}={}){
 assert.equal(process.version,'v24.22.3');assert.ok(isAbsolute(output));
 const root=resolve(output),receipt=json(join(root,'prepared.json')),
  app=join(root,'source/sidekick'),env=cleanEnv();
 assert.equal(receipt.source,source);
 assert.equal(execFileSync('git',['rev-parse','HEAD'],{cwd:app,encoding:'utf8'}).trim(),source);
 assert.equal(sha(read(join(app,'scripts/run-workspace-private-hosted.mjs'))),receipt.runnerAdapterSHA256);
 assert.equal(receipt.runnerAdapterSHA256,sha(adaptRunner(read(join(app,'scripts/run-mac-private-beta-hosted.mjs')))));
 assert.deepEqual(json(join(root,'prior-evidence-reference.json')),
  acceptedPriorReference(read(join(app,'docs/PAUSED-WORK-HANDOVER-2026-12-06.md'))));
 checkPackage(receipt.package,json(join(app,'release/full-asset-baseline-v1.json')));
 const sessionRoot=resumeReadOnly?join(root,'read-only-continuation'):root;
 if(resumeReadOnly){
  const prior=json(join(root,'hosted/redacted-result.json'));
  assert.equal(prior.hostedVerified,false);assert.equal(prior.before,null);
  assert.equal(prior.failure?.phase,'read-only preflight');
  for(const key of ['candidate','rollback','after'])assert.equal(prior[key],null);
  for(const key of ['temporaryWorker','temporaryDatabase','databaseId'])assert.equal(prior[key],undefined);
  mkdirSync(sessionRoot,{mode:0o700});
 }
 const transport=adaptWorkspaceTransport(read(join(app,'scripts/run-workspace-private-hosted.mjs')));
 const runner='scripts/run-workspace-transport-hosted.mjs';
 writeFileSync(join(app,runner),transport,{flag:'wx',mode:0o600});
 writeFileSync(join(sessionRoot,'transport-adapter.json'),JSON.stringify({source,originalAdapterSHA256:receipt.runnerAdapterSHA256,
  transportAdapterSHA256:sha(transport),readOnlyContinuation:resumeReadOnly}),{flag:'wx',mode:0o600});
 const wr=(...args)=>execFileSync('npx',['--yes','wrangler@4.169.1',...args],
  {cwd:app,env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000,maxBuffer:2*1024*1024});
 let loggedIn=false,log;
 try{
  // Maintained CLI retrieves/refreshes its own OAuth state. Never print it or
  // inspect browser profiles. Disk logs are disabled before requesting JSON.
  const auth=JSON.parse(wr('auth','token','--json'));
  assert.equal(auth.type,'oauth');
  assert.ok(typeof auth.token==='string'&&auth.token.length>=32&&auth.token.length<=8192&&/^[A-Za-z0-9._~+/-]+=*$/.test(auth.token));
  loggedIn=true;
  writeFileSync(join(sessionRoot,'ATTEMPTED.json'),JSON.stringify({source,startedAt:new Date().toISOString()}),{flag:'wx',mode:0o600});
  log=openSync(join(sessionRoot,'private-hosted.log'),'wx',0o600);
  try{
   execFileSync(process.execPath,[runner,'--verify-one-full-asset-rollback',
    join(sessionRoot,'hosted'),join(receipt.package,'full-assets'),join(root,'prior-evidence-reference.json')],
    {cwd:app,env:{...env,CLOUDFLARE_API_TOKEN:auth.token},stdio:['ignore',log,log]});
  }catch{ /* Original guarded runner records a redacted result and performs cleanup. */ }
  const result=json(join(sessionRoot,'hosted/redacted-result.json'));
  return {result,priorEvidence:receipt.priorEvidence};
 }finally{
  if(log!==undefined)closeSync(log);
  let revoked=false;
  if(loggedIn)try{wr('logout');revoked=true;}catch{}
  writeFileSync(join(sessionRoot,'oauth-cleanup.json'),JSON.stringify({logoutRevocationCompleted:revoked}),{flag:'wx',mode:0o600});
  if(loggedIn)try{execFileSync('git',['worktree','remove','--force',join(root,'source')],{cwd:repo(),env,stdio:'ignore'});}catch{}
 }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const [mode,...args]=process.argv.slice(2);
  assert.ok(mode==='--prepare'&&args.length===2||['--run','--resume-read-only'].includes(mode)&&args.length===1);
  const result=mode==='--prepare'?prepare(...args):runPrepared(args[0],{resumeReadOnly:mode==='--resume-read-only'});
  console.log(JSON.stringify(result,null,2));
  if(mode!=='--prepare'&&!result.result.hostedVerified)process.exitCode=1;
 }catch{console.error('STOP: workspace rollback adapter did not complete. Inspect its private local evidence; no passing result is implied.');process.exitCode=1;}
}
