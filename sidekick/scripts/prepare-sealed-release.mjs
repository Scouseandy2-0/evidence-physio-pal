// Local verification only. The sealed worktree keeps feature edits out of release evidence.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,openSync,closeSync} from 'node:fs';
import {resolve,isAbsolute,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';

export const sealedSource='fcdb65b4c564193fb0fb05979e3da003bc0cca38';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function localReleaseReceipt(root){
 const read=p=>readFileSync(join(root,p));
 const pin=JSON.parse(read('source/sidekick/release/full-asset-baseline-v1.json'));
 const manifest=JSON.parse(read('verification/package/manifest-plan.json')).requestBody;
 const candidateSHA256=hash(read('verification/package/candidate.mjs'));
 const rollbackSHA256=hash(read('verification/package/rollback-floor.mjs'));
 const manifestSHA256=hash(JSON.stringify(manifest));
 assert.equal(candidateSHA256,pin.candidateSHA256);
 assert.equal(rollbackSHA256,pin.typedRollbackSHA256);
 assert.equal(manifestSHA256,pin.assetManifestSha256);
 assert.equal(Object.keys(manifest.manifest).length,63);
 return {kind:'sealed-local-release',source:sealedSource,node:process.version,
  lockfileSHA256:hash(read('source/sidekick/package-lock.json')),
  candidateSHA256,rollbackSHA256,manifestSHA256,backingFiles:63,
  locallyVerified:true,hostedVerified:false,deploymentAllowed:false,
  remaining:['hosted-same-D1-rollback','legacy-inventory-acceptance','physical-acceptance',
   'inactive-staging-approval','exact-pair-traffic-approval']};
}
export function prepareSealedRelease(output){
 assert.equal(process.version,'v24.22.3','Use the pinned Node runtime.');
 assert.ok(output&&isAbsolute(output),'Use a new absolute output directory.');
 const root=resolve(output);
 const repo=execFileSync('git',['rev-parse','--show-toplevel'],{cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8'}).trim();
 // No provider credential reaches any child. npm only retrieves locked dependencies.
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k)));
 mkdirSync(root,{mode:0o700}); // exclusive; never overwrite a prior receipt
 const source=join(root,'source'),log=openSync(join(root,'local-build.log'),'wx',0o600);
 let attached=false;
 const run=(cmd,args,cwd=repo)=>execFileSync(cmd,args,{cwd,env,stdio:['ignore',log,log]});
 try{
  run('git',['worktree','add','--detach',source,sealedSource]);attached=true;
  run('bash',['scripts/start-mac-full-asset-baseline.sh','--prepare',join(root,'verification')],join(source,'sidekick'));
  const receipt=localReleaseReceipt(root);
  run('git',['worktree','remove','--force',source]);attached=false;
  // Publish only after both variants, same-D1 rehearsal and worktree cleanup.
  writeFileSync(join(root,'local-release.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
  return receipt;
 }catch{
  writeFileSync(join(root,'FAILED.json'),JSON.stringify({kind:'sealed-local-release',source:sealedSource,
   locallyVerified:false,hostedVerified:false,deploymentAllowed:false})+'\n',{flag:'wx',mode:0o600});
  throw Error('Local release verification stopped. Inspect the private local-build.log; no hosted action was attempted.');
 }finally{
  closeSync(log);
  if(attached){
   try{execFileSync('git',['worktree','remove','--force',source],{cwd:repo,env,stdio:'ignore'});}
   catch{ /* FAILED.json remains; never issue a passing receipt. */ }
  }
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 assert.equal(process.argv.length,3,'Usage: node scripts/prepare-sealed-release.mjs /new/absolute/output');
 console.log(JSON.stringify(prepareSealedRelease(process.argv[2]),null,2));
}
