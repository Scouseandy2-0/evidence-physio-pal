// Offline preparation and GET-only Cloudflare readback. The Mac operator
// saves code through Cloudflare's inactive Save control, not this script.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {homedir,tmpdir} from 'node:os';
import {buildMainScopedPromotion} from './prepare-main-scoped-promotion.mjs';
import {buildMainTypedRollbackFloor} from './prepare-main-typed-rollback-floor.mjs';
import {inspectMainReadback,incumbent} from './read-main-scoped-promotion-preflight.mjs';

const [op,suppliedPath]=process.argv.slice(2);
const scope=['--copy-rollback','--verify-rollback-then-copy-candidate','--copy-candidate-after-confirmed-rollback','--verify-candidate'];
// Recorded from the reopened Cloudflare editor clipboard (full SHA-256)
// and the signed-in Deployments and Domains pages, 2026-12-06.
const confirmedFloor={id:'36b74f3d-52d6-443c-abde-1e42ede466ae',sha:'50253435b339328f3a66aa0943900d365a31a17c381c4678724e41a0f378ce2f'};
let stage='local argument and package checks';
let logDir,readStep;
const sha=s=>createHash('sha256').update(s).digest('hex');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
function canon(value){
 if(Array.isArray(value))return value.map(canon);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(x=>[x,canon(value[x])]));
 return value;
}
function compareMeta(base,staged){
 const shape=v=>{
  assert.ok(v.resources?.script_runtime&&Array.isArray(v.resources?.bindings));
  const rows=v.resources.bindings.map(b=>b.type==='secret_text'||b.type==='secret_key'?{name:b.name,type:b.type}:canon(b));
  assert.equal(new Set(rows.map(b=>b.name)).size,rows.length);
  return canon({runtime:v.resources.script_runtime,bindings:rows.sort((x,y)=>x.name.localeCompare(y.name))});
 };
 assert.notEqual(base.id,staged.id);
 assert.deepEqual(shape(base),shape(staged));
}
async function confirmInactiveRouteOff(id){
 assert.match(id,uuid);
 const root='physiosidekick-preview.theconfidentphysio.workers.dev';
 const read=host=>{
  // Use the Mac's working HTTPS client. No .curlrc, redirects, credentials
  // or cookies; require the status appended by curl and a bounded body.
  const result=execFileSync('/usr/bin/curl',['-q','-sS','--max-time','15','--max-filesize','65536',
   '--write-out','\n%{http_code}','https://'+host+'/'],
   {cwd:homedir(),encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:18000,maxBuffer:131072});
  const match=/\n(\d{3})$/.exec(result);
  assert.ok(match);
  return {status:Number(match[1]),body:result.slice(0,match.index)};
 };
 let stage='regular preview read';
 try{
  const normal=read(root);
  stage='regular preview authentication';
  assert.equal(normal.status,401);assert.deepEqual(JSON.parse(normal.body),{error:'Preview sign-in required.'});
  stage='version URL read';
  const version=read(id.slice(0,8)+'-'+root);
  stage='version URL edge rejection';
  assert.equal(version.status,404);assert.equal(version.body.trim(),'error code: 1042');
 }catch{
  throw Object.assign(new Error('Preview route unverified'),{routeCheck:stage});
 }
}
try{
 assert.equal(process.platform,'darwin');
 assert.equal(process.version,'v24.22.3');
 assert.equal(process.argv.length,4);assert.ok(scope.includes(op));
 assert.ok(suppliedPath&&suppliedPath.startsWith('/'));
 const dir=resolve(suppliedPath);
 const input=JSON.parse(await readFile('release/main-scoped-promotion-2026-12-06.json','utf8'));
 assert.equal(input.deploymentAllowed,false);assert.equal(input.incumbent,incumbent);
 logDir=await mkdtemp(join(tmpdir(),'sidekick-staging-read-'));
 const keyEnv={...process.env,CLOUDFLARE_ACCOUNT_ID:'671951196d158c64338d275cbf853653',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1',WRANGLER_LOG_PATH:join(logDir,'wrangler.log')};
 for(const k of ['CLOUDFLARE_API_TOKEN','CLOUDFLARE_API_KEY','CLOUDFLARE_EMAIL','CF_API_TOKEN','CF_API_KEY','CF_EMAIL','CF_ACCOUNT_ID'])delete keyEnv[k];
 // Match the working standalone Mac invocation; avoid repository Wrangler
 // config discovery. Do not print raw status output or child process errors.
 const get=(...args)=>{
  readStep=args.slice(0,2).join(' ');
  const data=execFileSync('npx',['--yes','wrangler@4.169.1',...args,'--name','physiosidekick-preview','--json'],
   {cwd:homedir(),env:keyEnv,stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:90000,maxBuffer:2*1024*1024});
  const decoded=JSON.parse(data);
  readStep=undefined;
  return decoded;
 };
 const view=id=>{assert.match(id,uuid);const raw=get('versions','view',id);const v=raw.result??raw;assert.equal(v.id,id);return v;};
 const list=()=>{const rows=get('versions','list');assert.ok(Array.isArray(rows)&&rows.length);
  const ids=rows.map(x=>x.id);assert.ok(ids.every(x=>uuid.test(x))&&new Set(ids).size===ids.length);return ids;};
 const current=()=>get('deployments','status');
 const clipIn=()=>execFileSync('/usr/bin/pbpaste',[],{env:{...process.env,LC_CTYPE:'en_US.UTF-8'},maxBuffer:4*1024*1024});
 const clipOut=buf=>execFileSync('/usr/bin/pbcopy',[],{input:buf,env:{...process.env,LC_CTYPE:'en_US.UTF-8'},stdio:['pipe','ignore','pipe']});
 stage='checking incumbent and latest saved version, read-only';
 const base=view(incumbent);
 inspectMainReadback(current(),base);
 const ids=list(),latest=ids.at(-1);
 if(op==='--copy-rollback'){
  assert.equal(latest,incumbent,'Latest version is not the active incumbent');
  stage='building the exact pinned files';
  const {code:c,receipt}=await buildMainScopedPromotion();
  const {code:f}=await buildMainTypedRollbackFloor();
  assert.equal(sha(c),input.workerSHA);assert.equal(sha(f),input.rollbackSHA);
  await mkdir(dir,{mode:0o700});
  const put=(file,data)=>writeFile(join(dir,file),data,{flag:'wx',mode:0o600});
  await put('candidate.mjs',c);await put('rollback-floor.mjs',f);
  await put('plan.json',JSON.stringify({incumbent,latestBefore:latest,knownBefore:ids,workerSHA:receipt.workerSHA,rollbackSHA:receipt.rollbackSHA}));
  inspectMainReadback(current(),base);assert.equal(list().at(-1),incumbent);
  clipOut(f);
  console.log('ROLLBACK CODE COPIED. Nothing saved or deployed. Use only the inactive Save control.');
 }else{
  const plan=JSON.parse(await readFile(join(dir,'plan.json'),'utf8'));
  assert.equal(plan.incumbent,incumbent);assert.equal(plan.latestBefore,incumbent);
  assert.equal(plan.workerSHA,input.workerSHA);assert.equal(plan.rollbackSHA,input.rollbackSHA);
  assert.ok(Array.isArray(plan.knownBefore)&&plan.knownBefore.includes(incumbent));
  assert.ok(!plan.knownBefore.includes(latest)&&latest!==incumbent);
  stage='verifying reopened Cloudflare clipboard and saved bindings';
  if(op==='--verify-rollback-then-copy-candidate'||op==='--copy-candidate-after-confirmed-rollback'){
   stage='checking saved rollback code';
   if(op==='--verify-rollback-then-copy-candidate')assert.equal(sha(clipIn()),input.rollbackSHA,'Clipboard does not contain exact saved rollback content');
   else {assert.equal(latest,confirmedFloor.id);assert.equal(input.rollbackSHA,confirmedFloor.sha);}
   stage='checking saved rollback settings';
   assert.equal(ids.at(-2),incumbent);
   compareMeta(base,view(latest));
   stage='checking that only the regular preview responds';
   await confirmInactiveRouteOff(latest);
   inspectMainReadback(current(),base);
   assert.equal(list().at(-1),latest);
   stage='copying the pinned candidate';
   const c=await readFile(join(dir,'candidate.mjs'));assert.equal(sha(c),input.workerSHA);
   await writeFile(join(dir,'verified-rollback.json'),JSON.stringify({id:latest,sha:input.rollbackSHA}),{flag:'wx',mode:0o600});
   clipOut(c);
   console.log('ROLLBACK INACTIVE VERIFIED '+latest+'. CANDIDATE CODE COPIED. Do not deploy.');
  }else{
   const floor=JSON.parse(await readFile(join(dir,'verified-rollback.json'),'utf8'));
   assert.match(floor.id,uuid);assert.equal(floor.sha,input.rollbackSHA);assert.equal(ids.at(-2),floor.id);
   assert.equal(sha(clipIn()),input.workerSHA,'Clipboard does not contain exact saved candidate content');
   compareMeta(base,view(floor.id));compareMeta(base,view(latest));
   stage='checking that only the regular preview responds';
   await confirmInactiveRouteOff(floor.id);
   await confirmInactiveRouteOff(latest);
   inspectMainReadback(current(),base);
   assert.equal(list().at(-1),latest);
   const summary={mainIncumbent:incumbent,traffic:100,rollback:floor.id,candidate:latest,
    candidateCodeHashClipboardMatched:true,versionBindingsMatched:true,versionUrlsRejectedAtEdge:true,assetSetRetainedByOperatorProcedure:'requires-dashboard-confirmation',deploymentAllowed:false};
   await writeFile(join(dir,'inactive-receipt.json'),JSON.stringify(summary,null,2),{flag:'wx',mode:0o600});
   console.log(JSON.stringify(summary));
  }
 }
}catch(e){
 if(e?.routeCheck)stage+=' ('+e.routeCheck+')';
 console.error('STOP: '+stage+' could not be verified'+(readStep?' (Wrangler '+readStep+')':'')+'. Do not click Deploy or change settings.');
 process.exitCode=1;
}finally{
 if(logDir)await rm(logDir,{recursive:true,force:true}).catch(()=>{});
}
