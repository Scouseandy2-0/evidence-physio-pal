// Separately approved disposable experiment only. Never writes to the main
// Worker, D1, or Stripe. It cannot create a public Version URL.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRetainedVersionForm,disposablePrefix,incumbent,inferRetainedSet} from './prepare-static-asset-retention.mjs';

const account='671951196d158c64338d275cbf853653', main='physiosidekick-preview';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const sha=b=>createHash('sha256').update(b).digest('hex');
const includeOverride=process.argv[3]==='--include-zero-percent-probe';
assert.deepEqual(process.argv.slice(2),['--approve-one-fictional-worker-only',...(includeOverride?['--include-zero-percent-probe']:[])]);
assert.match(process.env.CLOUDFLARE_API_TOKEN??'',/^[A-Za-z0-9_-]{35,100}$/);
const token=process.env.CLOUDFLARE_API_TOKEN,temp=await mkdtemp(join(tmpdir(),'psk-retain-')),dir=join(temp,'probe');
let stage='building fictional fixture',created=false,ownsWorker=false,success=false,cleanup=true,baseline,worker;
try{
 execFileSync(process.execPath,['scripts/prepare-static-asset-retention.mjs','--prepare-fictional',dir],{stdio:'pipe'});
 const read=async f=>JSON.parse(await readFile(join(dir,f),'utf8'));
 const plan=await read('plan.json'), {QA_GATE:gate}=await read('secrets.json');
 worker=plan.worker;
 assert.match(worker,new RegExp('^'+disposablePrefix+'[a-f0-9]{12}$'));
 assert.notEqual(worker,main);
 assert.match(gate,/^[A-Za-z0-9_-]{43}$/);
 const apiRoot='https://api.cloudflare.com/client/v4/accounts/'+account;
 const target='/workers/scripts/'+worker,origin='https://'+worker+'.theconfidentphysio.workers.dev';
 const env={PATH:process.env.PATH,HOME:process.env.HOME,CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account,
  WRANGLER_LOG_PATH:join(temp,'wrangler.log'),WRANGLER_SEND_METRICS:'false',CI:'true',NO_COLOR:'1'};
 const wr=(...args)=>execFileSync('npx',['--yes','wrangler@4.169.1',...args],
  {cwd:dir,env,stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:120000,maxBuffer:2097152});
 async function api(path,{method='GET',data}={}){
  if(method!=='GET')assert.ok(path===target||path.startsWith(target+'/'));
  const headers={authorization:'Bearer '+token};
  if(data&&!(data instanceof FormData))headers['content-type']='application/json';
  const r=await fetch(apiRoot+path,{method,headers,body:data instanceof FormData?data:data===undefined?undefined:JSON.stringify(data),
   redirect:'error',signal:AbortSignal.timeout(18000)});
  if(method==='DELETE'&&r.status===204)return true;
  const o=await r.json();assert.ok(r.ok&&o.success===true);return o.result;
 }
 const checkMain=async expected=>{
  const active=JSON.parse(wr('deployments','status','--name',main,'--json'));
  assert.deepEqual(active.versions,[{version_id:incumbent,percentage:100}]);
  assert.match(active.id,uuid);
  if(expected)assert.equal(active.id,expected);
  const route=await api('/workers/scripts/'+main+'/subdomain');
  assert.equal(route.enabled,true);assert.equal(route.previews_enabled,false);
  return active.id;
 };
 const deployment=()=>JSON.parse(wr('deployments','status','--name',worker,'--json'));
 const active=()=>{
  const x=deployment();
  assert.equal(x.versions?.length,1); assert.equal(x.versions[0].percentage,100);assert.match(x.versions[0].version_id,uuid);
  return x.versions[0].version_id;
 };
 const ids=()=>{
  const raw=JSON.parse(wr('versions','list','--name',worker,'--json'));
  assert.ok(Array.isArray(raw)&&raw.length);
  const history=raw.map(x=>x.id);
  assert.ok(history.every(x=>uuid.test(x))&&new Set(history).size===history.length);
  return history;
 };
 const routes=async expected=>{
  const r=await api(target+'/subdomain');assert.equal(r.enabled,expected);assert.equal(r.previews_enabled,false);
 };
 const toggle=async enabled=>{await api(target+'/subdomain',{method:'POST',data:{enabled,previews_enabled:false}});await routes(enabled);};
 const request=(p,authorized=false,override)=>fetch(origin+p,{headers:{...(authorized?{authorization:'Bearer '+gate}:{}),
  ...(override?{'Cloudflare-Workers-Version-Overrides':worker+'="'+override+'"'}:{})},
  redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
 const offline=async()=>{
  for(let i=0;i<8;i++){
   const r=await request('/marker',true);
   if(r.status===404&&(await r.text()).trim()==='error code: 1042')return;
   if(!r.bodyUsed)await r.body?.cancel();
   await new Promise(done=>setTimeout(done,1400));
  }
  throw Error('Fixture route is not confirmed offline.');
 };
 const readBindings=async id=>{
  const raw=JSON.parse(wr('versions','view',id,'--name',worker,'--json')),v=raw.result??raw;
  assert.equal(v.id,id);
  assert.equal(v.resources?.script_runtime?.compatibility_date?.slice(0,10),'2026-11-30');
  assert.deepEqual(v.resources.script_runtime.compatibility_flags??[],[]);
  assert.deepEqual(v.resources.bindings.map(x=>[x.name,x.type]).sort(),[['ASSETS','assets'],['QA_GATE','secret_text'],['QA_VERSION','version_metadata']]);
  const config=await api('/workers/workers/'+worker+'/versions/'+id);
  assert.equal(config.id,id);
  const rule=config.assets?.config?.run_worker_first;
  assert.ok(rule===true||Array.isArray(rule)&&rule.length===1&&rule[0]==='/*');
  assert.ok(Array.isArray(config.urls)&&config.urls.length===0);
 
 };
 async function sample(label){
  let got=false;
  for(let i=0;i<8;i++){
   const r=await request('/marker',true);
   if(r.status===200&&await r.text()===label){got=true;break;}
   if(!r.bodyUsed)await r.body?.cancel();
   await new Promise(done=>setTimeout(done,1400));
  }
  assert.ok(got);
  const observations={};
  for(const path of [...new Set([...Object.keys(plan.A),...Object.keys(plan.B)])]){
   const denied=await request(path);
   assert.equal(denied.status,404); await denied.body?.cancel();
   const allowed=await request(path,true);const b=Buffer.from(await allowed.arrayBuffer());
   assert.ok(b.length<128);
   observations[path]={status:allowed.status,sha256:sha(b)};
  }
  return inferRetainedSet({A:plan.A,B:plan.B},observations);
 }
 stage='read-only account and free-tier check';
 const info=await api('');assert.equal(info.id,account);assert.equal(info.name,'Project Sherlock');
 baseline=await checkMain();
 const workers=await api('/workers/scripts');assert.ok(Array.isArray(workers)&&workers.length<90&&!workers.some(x=>x.id===worker));
 await offline();
 try{
  stage='creating the no-route A fixture';
  created=true;
  wr('deploy','--config','A.json','--secrets-file','secrets.json');
  const A=active();await routes(false);await readBindings(A);ownsWorker=true;
  stage='checking the original two-file fixture';
  await toggle(true);
  assert.equal(await sample('A'),'A');await toggle(false);await offline();

  stage='uploading distinct latest B without changing fixture traffic';
  const before=ids();
  wr('versions','upload','--config','B.json','--secrets-file','secrets.json');
  const list=ids(),newB=list.filter(id=>!before.includes(id));
  assert.equal(newB.length,1);const [B]=newB;assert.equal(active(),A);await routes(false);await readBindings(B);

  if(includeOverride){
   stage='fictional 100/0 routing and authentication';
   wr('versions','deploy',A+'@100%',B+'@0%','--config','A.json','--yes');await routes(false);
   assert.deepEqual(new Map(deployment().versions.map(x=>[x.version_id,x.percentage])),new Map([[A,100],[B,0]]));
   await toggle(true);
   async function match(override,id,label){
    for(let i=0;i<8;i++){
     const r=await request('/version',true,override);
     if(r.ok){const v=await r.json();if(v.id===id&&v.label===label)return;}
     else if(!r.bodyUsed)await r.body?.cancel();
     await new Promise(done=>setTimeout(done,1400));
    }
    throw Error('The expected serving version did not respond.');
   }
   await match(undefined,A,'A');await match(B,B,'B');
   for(const path of ['/version','/shared.txt','/b-only.txt']){
    const r=await request(path,false,B);assert.equal(r.status,404);await r.body?.cancel();
   }
   const shared=await request('/shared.txt',true,B);
   const replacement=await request('/b-only.txt',true,B);
   const gone=await request('/a-only.txt',true,B);
   assert.equal(shared.status,200);assert.equal(sha(Buffer.from(await shared.arrayBuffer())),plan.B['/shared.txt'].sha256);
   assert.equal(replacement.status,200);assert.equal(sha(Buffer.from(await replacement.arrayBuffer())),plan.B['/b-only.txt'].sha256);
   assert.equal(gone.status,404);await gone.body?.cancel();
   await toggle(false);await offline();
   wr('versions','deploy',A+'@100%','--config','A.json','--yes');assert.equal(active(),A);await routes(false);
   console.log('FICTIONAL OVERRIDE PASSED: A served normal requests, B served targeted authenticated requests only, A restored.');
  }

  stage='uploading inactive C through the documented retention API';
  const metadata=await read('C-metadata.json'),code=await readFile(join(dir,'C.mjs'));
  const result=await api(target+'/versions?bindings_inherit=strict',{method:'POST',data:createRetainedVersionForm(metadata,code)});
  const C=result.id;assert.match(C,uuid);assert.ok(!list.includes(C));assert.equal(active(),A);await routes(false);await readBindings(C);
  stage='checking retained files on the disposable Worker only';
  wr('versions','deploy',C+'@100%','--config','A.json','--yes');
  assert.equal(active(),C);await routes(false);await toggle(true);
  const winner=await sample('C');
  console.log('PROBE RESULT: C inherited fixture '+winner+'; both positive hashes and the other set’s missing path matched.');
  success=true;
 }finally{
  if(created){
   try{assert.equal(ownsWorker,true);await toggle(false);await offline();
    await api(target,{method:'DELETE'});
    assert.ok(!(await api('/workers/scripts')).some(x=>x.id===worker));await offline();}
   catch{cleanup=false;console.error('STOP: disposable cleanup needs review for '+worker+'. No retry.');}
  }
  try{await checkMain(baseline);}catch{cleanup=false;console.error('STOP: main read-only status could not be reconfirmed.');}
 }
}catch{
 console.error('STOP: '+stage+' was not verified.');
}finally{await rm(temp,{recursive:true,force:true});}
if(success&&cleanup)console.log('DISPOSABLE PROBE CLEANED UP; MAIN PREVIEW UNCHANGED. This does not certify main asset provenance.');
else process.exitCode=1;
