// Checks existing 100/0 deployments; no deployment, settings, record or
// credential-value writer. Use only after a separate deployment approval.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {execFileSync,spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {homedir,tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';
import {compareVersionSettings,pins} from './verify-promoted-scoped-preview.mjs';

export const worker='physiosidekick-preview';
export const origin='https://'+worker+'.theconfidentphysio.workers.dev';
export const incumbent='49165ebf-543b-4a10-be51-1a5bab44eb19';
export const candidates={candidate:'a0667ea8-487c-496d-b92e-aab38e6e997f',rollback:'36b74f3d-52d6-443c-abde-1e42ede466ae'};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const runId=/^[0-9a-f]{24}$/;
const flag='Cloudflare-Workers-Version-Overrides';
const hash=b=>createHash('sha256').update(b).digest('hex');
const aliases={'index.html':'/','support.html':'/support','terms.html':'/terms','cancellation.html':'/cancellation',
 'privacy.html':'/privacy','storage.html':'/storage'};
const footer={'/support':/^Help\s*(?:&|&amp;)\s*support$/i,'/terms':/^Terms of use$/i,'/cancellation':/Cancellation|Refund/i};
const denied=['/app.js','/support','/terms','/cancellation','/api/workspace'];

export function assertExactTemporaryDeployment(current,target){
 assert.ok(Object.values(candidates).includes(target));
 assert.match(current.id,uuid);
 assert.ok(Array.isArray(current.versions)&&current.versions.length===2);
 assert.deepEqual(new Map(current.versions.map(v=>[v.version_id,v.percentage])),new Map([[incumbent,100],[target,0]]));
}

export function plan(kind,run,additional=[]){
 assert.ok(Object.hasOwn(candidates,kind));
 assert.match(run,runId);
 // An optional separately inventoried subset, never an assertion that
 // this represents the full inherited bundle. No private API paths.
 assert.ok(Array.isArray(additional)&&additional.length<=32);
 const added=additional.map(x=>{
  assert.match(x,/^\/[a-z0-9][a-z0-9._/-]{0,100}\.(?:js|css|txt|html|png|svg|webmanifest)$/);
  assert.ok(x.split('/').every(p=>p!=='.'&&p!=='..')&&!x.startsWith('/api/')&&!x.includes('//'));
  return x;
 });
 const target=candidates[kind];
 const mapped=Object.fromEntries(Object.entries(pins).map(([name,p])=>[aliases[name]??'/'+name,p]));
 const data=[...new Set([...Object.keys(mapped),...added])];
 const items=[];
 function add(path,expectedVersion,mode){
  const id=run+'-'+items.length;
  items.push({path,id,url:origin+path+'?pskAssetProbe='+id,expectedVersion,mode});
 }
 for(const path of denied)add(path,target,'anonymous');
 for(const path of data){
  if(kind==='rollback'||!mapped[path])add(path,incumbent,'baseline');
  add(path,target,'target');
 }
 return {items,mapped,target,kind};
}

// Return only allowlisted evidence, never the request's headers, console
// output, cookies, private records or complete trace payload.
export function traceReceipt(trace,expected){
 const url=trace?.event?.request?.url;
 if(url!==expected.url)return undefined;
 assert.equal(trace.scriptName,worker);
 assert.equal(trace.event.request.method,'GET');
 assert.match(trace.scriptVersion?.id??'',uuid);
 assert.equal(trace.scriptVersion.id,expected.expectedVersion,'Unexpected serving version (override ignored or stale).');
 if(typeof trace.event.response?.status!=='number')throw Error('Response status not attested.');
 return {id:expected.id,version:trace.scriptVersion.id,status:trace.event.response.status};
}
export function verifyEvidence(p,digests,observations) {
 const byId=rows=>{const map=new Map(rows.map(x=>[x.id,x]));assert.equal(map.size,rows.length);return map;};
 const d=byId(digests),o=byId(observations),baseline=new Map();
 assert.equal(d.size,p.items.length);assert.equal(o.size,p.items.length);
 for(const item of p.items){
  const body=d.get(item.id),trace=o.get(item.id);
  assert.equal(trace?.version,item.expectedVersion);
  assert.equal(trace?.status,body?.status);
  if(item.mode==='anonymous'){assert.equal(body.status,401);continue;}
  if(item.mode==='baseline'){baseline.set(item.path,body);continue;}
  const pin=p.kind==='candidate'?p.mapped[item.path]:undefined;
  if(pin){
   assert.equal(body.status,200);
   assert.equal(body.sha256,pin.sha256);
   assert.equal(body.bytes,pin.bytes);
   if(footer[item.path])assert.equal(body.footerHeadingMatched,true);
  }else{
   const b=baseline.get(item.path);
   // A missing asset on both versions is not evidence of preservation.
   assert.equal(b?.status,200);assert.equal(body.status,200);
   assert.match(b?.sha256??'',/^[a-f0-9]{64}$/);assert.equal(b.sha256,body.sha256);
   assert.equal(b.bytes,body.bytes);
  }
 }
 return {target:p.target,requestCount:p.items.length,allSelectedVersionsVerified:true,
  signedOutDenied:true,fullInheritedAssetManifestVerified:false,deploymentAllowed:false};
}

async function main(){
 const [kind,toolDir,extra]=process.argv.slice(2);
 const preflight=kind==='--preflight';
 assert.ok(preflight?process.argv.length===3:toolDir&&Object.hasOwn(candidates,kind)&&process.argv.length<=5);
 const run=randomBytes(12).toString('hex');
 const p=preflight?null:plan(kind,run,extra?JSON.parse(readFileSync(extra,'utf8')):[]);
 const temp=mkdtempSync(join(tmpdir(),'psk-override-'));
 const env={...process.env,CLOUDFLARE_ACCOUNT_ID:'671951196d158c64338d275cbf853653',WRANGLER_LOG_PATH:join(temp,'wrangler.log'),
  WRANGLER_SEND_METRICS:'false',NO_COLOR:'1'};
 for(const name of ['CLOUDFLARE_API_TOKEN','CLOUDFLARE_API_KEY','CLOUDFLARE_EMAIL','CF_API_TOKEN','CF_API_KEY','CF_EMAIL','CF_ACCOUNT_ID'])delete env[name];
 const baseArgs=['--yes','wrangler@4.169.1'];
 const cli=(...args)=>{
  const z=JSON.parse(execFileSync('npx',[...baseArgs,...args,'--name',worker,'--json'],
   {cwd:homedir(),env,stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:90000,maxBuffer:2097152}));
  return z.result??z;
 };
 let stage='checking the separately authorised 100/0 deployment',browser,tail,traceError=false;
 const startTail=async items=>{
  tail=spawn('npx',[...baseArgs,'tail',worker,'--format','json','--header','X-PSK-Asset-Probe:'+run,'--method','GET'],
   {cwd:homedir(),env,stdio:['ignore','pipe','ignore'],detached:true});
  tail.on('error',()=>{traceError=true;});
  const found=new Map(),lookup=new Map(items.map(x=>[x.url,x]));
  let buf='';
  const rl=createInterface({input:tail.stdout,crlfDelay:Infinity});
  rl.on('line',line=>{
   if(!buf&&!line.startsWith('{'))return;
   buf+=line+'\n';
   if(buf.length>512*1024){traceError=true;buf='';return;}
   if(line!=='}'&&!line.endsWith('}'))return;
   let e;
   try{e=JSON.parse(buf);}catch{return;}
   buf='';
   const spec=lookup.get(e?.event?.request?.url);
   if(!spec)return;
   try{
    if(found.has(spec.id))throw Error();
    found.set(spec.id,traceReceipt(e,spec));
   }catch{traceError=true;}
  });
  // CLI may not expose a ready message in JSON mode. A missing first
  // trace stops the session; it is never treated as a successful fallback.
  await new Promise(done=>setTimeout(done,4500));
  return found;
 };
 try{
  const before=cli('deployments','status');
  if(preflight){
   assert.deepEqual(before.versions,[{version_id:incumbent,percentage:100}]);
   stage='checking the incumbent with a single anonymous request and its trace';
   const id=run+'-0';
   const url=origin+'/app.js?pskAssetProbe='+id;
   const spec={id,url,expectedVersion:incumbent};
   const found=await startTail([spec]);
   const result=execFileSync('/usr/bin/curl',['-q','-sS','--max-time','12','--max-filesize','65536',
    '--header','X-PSK-Asset-Probe: '+run,'--header','Cache-Control: no-store',
    '--write-out','\n%{http_code}',url],
    {stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:15000});
   assert.match(result,/\n401$/);
   for(let i=0;i<20&&!traceError&&!found.has(id);i++)await new Promise(done=>setTimeout(done,350));
   assert.equal(traceError,false);assert.equal(found.get(id)?.status,401);
   assert.equal(cli('deployments','status').id,before.id);
   console.log('0% PREFLIGHT PASSED: exact incumbent trace and signed-out denial. No deployment membership changed.');
   return;
  }
  assertExactTemporaryDeployment(before,p.target);
  compareVersionSettings(cli('versions','view',incumbent),cli('versions','view',p.target),p.target);
  // Validate both the normal protected entry and the absence of version
  // URLs as observed in this release. Fail closed on another result.
  stage='checking the disabled extra Version URLs';
  for(const id of Object.values(candidates)){
   const out=execFileSync('/usr/bin/curl',['-q','-sS','--max-time','12','--max-filesize','65536',
    '--write-out','\n%{http_code}','https://'+id.slice(0,8)+'-'+new URL(origin).host+'/'],{stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:15000});
   assert.match(out,/^error code: 1042\s+404$/);
  }
  stage='opening a private Chrome window for ordinary sign-in';
  const {chromium}=createRequire(join(resolve(toolDir),'package.json'))('playwright-core');
  browser=await chromium.launch({channel:'chrome',headless:false,chromiumSandbox:true,
   ignoreDefaultArgs:['--unsafely-disable-devtools-self-xss-warnings','--disable-client-side-phishing-detection']});
  const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:false});
  // No real-record writes. Only the user's normal login may use POST.
  await context.route('**/*',route=>{
   const u=new URL(route.request().url()),m=route.request().method();
   if(u.origin!==origin)return route.abort();
   if(m==='GET'||m==='HEAD')return route.continue();
   if(m==='POST'&&['/__preview/login','/__preview/account/login','/api/account/login'].includes(u.pathname))return route.continue();
   return route.abort();
  });
  const page=await context.newPage();
  console.log('Sign in normally in the temporary Chrome window; do not enter any work records.');
  await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForFunction(o=>location.origin===o&&location.pathname==='/'&&
   Boolean(document.querySelector('script[type="module"][src*="app.js"]')),origin,{timeout:300000});
  // Close the application tab before testing; the cookie jar is kept in
  // the temporary context and never exported. Use its GET-only requests.
  await page.close();
  const anon=await browser.newContext({serviceWorkers:'block'});
  stage='starting a scoped Cloudflare log tail';
  const found=await startTail(p.items);
  stage='checking signed-out defence and signed-in asset responses';
  const observations=[];
  for(const entry of p.items){
   assert.equal(traceError,false);
   const r=await (entry.mode==='anonymous'?anon:context).request.get(entry.url,{maxRedirects:0,maxRetries:0,timeout:12000,
    headers:{'X-PSK-Asset-Probe':run,'Accept':'application/json, */*','Cache-Control':'no-store',
     ...(entry.mode==='baseline'?{}:{[flag]:worker+'="'+p.target+'"'})}});
   const status=r.status();
   const row={id:entry.id,status};
   if(entry.mode==='anonymous')assert.equal(status,401);
   if(entry.mode!=='anonymous'&&status===200){
    const body=await r.body();assert.ok(body.length<=3*1024*1024);
    Object.assign(row,{sha256:hash(body),bytes:body.length});
    if(footer[entry.path]){
     const heading=body.toString('utf8').match(/<h1[^>]*>([^<]+)<\/h1>/i)?.[1];
     row.footerHeadingMatched=/^text\/html\b/i.test(r.headers()['content-type']??'')&&footer[entry.path].test(heading?.trim()??'');
    }
   }
   observations.push(row);await r.dispose();
   // Wait for this request's attested version before reading more assets.
   for(let i=0;i<20&&!traceError&&!found.has(entry.id);i++)await new Promise(done=>setTimeout(done,350));
   assert.equal(traceError,false);assert.ok(found.has(entry.id));
  }
  stage='correlating exact versions and checking unchanged deployment';
  assert.equal(traceError,false);
  const result=verifyEvidence(p,observations,[...found.values()]);
  const after=cli('deployments','status');assertExactTemporaryDeployment(after,p.target);assert.equal(after.id,before.id);
  console.log('0% READ-ONLY RESULT: '+JSON.stringify(result));
 }catch{
  console.error('STOP: '+stage+' could not be verified. No configuration was changed by this checker.'+(preflight?'':' Remove the 0% member using the approved restoration step.'));
  process.exitCode=1;
 }finally{
  if(tail?.pid)try{process.kill(-tail.pid,'SIGTERM');}catch{}
  try{if(browser)await browser.close();}finally{rmSync(temp,{recursive:true,force:true});}
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 main().catch(()=>{console.error('STOP: read-only check did not start.');process.exitCode=1;});
