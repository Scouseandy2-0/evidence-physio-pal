// Operator smoke test only, never deploys or reads an account workspace body.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {homedir,tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {incumbent,inspectMainReadback} from './read-main-scoped-promotion-preflight.mjs';

const host='physiosidekick-preview.theconfidentphysio.workers.dev', origin='https://'+host;
const candidate='a0667ea8-487c-496d-b92e-aab38e6e997f',floor='36b74f3d-52d6-443c-abde-1e42ede466ae';
const receipt=JSON.parse(readFileSync(new URL('../release/main-scoped-promotion-2026-12-06.json',import.meta.url),'utf8'));
export const pins=receipt.files;
const aliases={ 'index.html':'/','support.html':'/support','terms.html':'/terms',
 'cancellation.html':'/cancellation','privacy.html':'/privacy','storage.html':'/storage' };
const headings={'/support':'^Help\\s*&\\s*support$', '/terms':'^Terms of use$', '/cancellation':'Cancellation|Refund'};
const testedBodies=Object.entries(pins).map(([name,artifact])=>({
 path:aliases[name]??'/'+name,...artifact,...(name==='index.html'?{ownerShell:true}:{})
}));
const ownerScript=readFileSync(new URL('../release/account-controls.js',import.meta.url));
const ownerAsset={path:'/owner-account.js',bytes:ownerScript.length,sha256:createHash('sha256').update(ownerScript).digest('hex')};

export function assertCandidateServing(deployment,approvedCandidate=candidate) {
 const v=(deployment.result??deployment).versions;
 assert.ok(Array.isArray(v)&&v.length===1&&v[0].version_id===approvedCandidate&&v[0].percentage===100);
}
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'
 ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
export function compareVersionSettings(reference,other,expected) {
 assert.equal(reference.id,incumbent);assert.equal(other.id,expected);
 const safe=x=>{
  const r=x.resources;assert.ok(r?.script_runtime&&Array.isArray(r.bindings));
  assert.equal(new Set(r.bindings.map(b=>b.name)).size,r.bindings.length);
  return canon({runtime:r.script_runtime,bindings:r.bindings.map(b=>
   /^secret_/.test(b.type)?{name:b.name,type:b.type}:b).sort((a,b)=>a.name.localeCompare(b.name))});
 };
 assert.deepEqual(safe(reference),safe(other));
}

// This function runs in one temporary, normally signed-in Chrome tab.
// The mock tests call it with author-created responses, not real records.
export async function sampleInSignedInTab({origin,items,headings}) {
 if(location.origin!==origin||location.pathname!=='/')return {checked:0,failures:['Unexpected page']};
 let next=0,checked=0;
 const results=[];
 async function run(){
  for(let idx=next++;idx<items.length;idx=next++){
   const {path,sha256,bytes,ownerShell}=items[idx];
   try{
    const r=await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!r.ok)throw Error();
    let data=await r.arrayBuffer();
    if(ownerShell){
     const html=new TextDecoder().decode(data), marker='<script defer src="/owner-account.js"></script></body>';
     if(html.split(marker).length!==2)throw Error();
     data=new TextEncoder().encode(html.replace(marker,'</body>'));
    }
    if(data.byteLength!==bytes)throw Error();
    const got=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
    if(got!==sha256)throw Error();
    if(headings[path]){
     if(!/^text\/html\b/i.test(r.headers.get('content-type')??''))throw Error();
     const parsed=new DOMParser().parseFromString(new TextDecoder().decode(data),'text/html');
     if(!new RegExp(headings[path],'i').test(parsed.querySelector('h1')?.textContent?.trim()??''))throw Error();
    }
    checked++;
   }catch{results.push(path);}
  }
 }
 await Promise.all(Array.from({length:3},run));
 return {checked,failures:results.sort()};
}

async function main() {
 const [toolDir,approvedCandidate=candidate,approvedFloor=floor]=process.argv.slice(2);
 assert.ok([3,5].includes(process.argv.length));assert.ok(toolDir);
 const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
 for(const id of [approvedCandidate,approvedFloor])assert.match(id,uuid);
 assert.equal(new Set([incumbent,approvedCandidate,approvedFloor]).size,3);
 assert.equal(receipt.incumbent,incumbent);assert.equal(receipt.deploymentAllowed,false);
 assert.equal(testedBodies.length,32);
 const temp=mkdtempSync(join(tmpdir(),'psk-post-promotion-'));
 const env={...process.env,CLOUDFLARE_ACCOUNT_ID:'671951196d158c64338d275cbf853653',
  WRANGLER_LOG_PATH:join(temp,'wrangler.log'),WRANGLER_SEND_METRICS:'false',NO_COLOR:'1'};
 for(const key of ['CLOUDFLARE_API_TOKEN','CLOUDFLARE_API_KEY','CLOUDFLARE_EMAIL','CF_API_TOKEN','CF_API_KEY','CF_EMAIL','CF_ACCOUNT_ID'])delete env[key];
 const get=(...args)=>{
  const raw=JSON.parse(execFileSync('npx',['--yes','wrangler@4.169.1',...args,'--name','physiosidekick-preview','--json'],
   {cwd:homedir(),env,stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:90000,maxBuffer:2097152}));
  return raw.result??raw;
 };
 const view=id=>get('versions','view',id),status=()=>get('deployments','status');
 const checkEdges=()=>{
  const curl=url=>execFileSync('/usr/bin/curl',['-q','-sS','--max-time','12','--max-filesize','65536','--write-out','\n%{http_code}',url],
   {cwd:homedir(),encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:15000,maxBuffer:131072});
  for(const path of ['/app.js','/owner-account.js','/api/workspace','/support','/terms','/cancellation'])
   assert.match(curl(origin+path),/\n401$/);
  for(const id of [approvedCandidate,approvedFloor])
   assert.match(curl('https://'+id.slice(0,8)+'-'+host+'/'),/^error code: 1042\s+404$/);
 };
 let browser,stage='exact candidate deployment, settings and signed-out access';
 try{
  assertCandidateServing(status(),approvedCandidate);
  const reference=view(incumbent);
  // Validate the known archived configuration independently of post-release traffic.
  inspectMainReadback({versions:[{version_id:incumbent,percentage:100}]},reference);
  compareVersionSettings(reference,view(approvedCandidate),approvedCandidate);
  compareVersionSettings(reference,view(approvedFloor),approvedFloor);
  checkEdges();
  stage='protected signed-in assets and footer';
  const require=createRequire(join(resolve(toolDir),'package.json'));
  const {chromium}=require('playwright-core');
  browser=await chromium.launch({channel:'chrome',headless:false,chromiumSandbox:true,
   ignoreDefaultArgs:['--unsafely-disable-devtools-self-xss-warnings','--disable-client-side-phishing-detection']});
  const context=await browser.newContext({acceptDownloads:false,serviceWorkers:'block'});
  const page=await context.newPage();
  console.log('Sign in normally once in the temporary Chrome window. Do not share credentials.');
  await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForFunction(o=>location.origin===o&&location.pathname==='/'&&
   Boolean(document.querySelector('script[type="module"][src*="app.js"]')),origin,{timeout:300000});
  const items=[...testedBodies,ownerAsset];
  const found=await page.evaluate(sampleInSignedInTab,{origin,items,headings});
  if(found.checked!==items.length||found.failures.length){
   const known=new Set(items.map(x=>x.path));
   console.error('STOP: signed-in mismatch for '+found.failures.filter(x=>known.has(x)).join(', '));
   process.exitCode=1;return;
  }
  stage='final deployment readback';
  assertCandidateServing(status(),approvedCandidate);
  console.log('POST-DEPLOY SMOKE PASSED: candidate at 100%; protection, settings, 32 pinned overlay assets, the embedded account script and all three footer pages match. No records written.');
  console.log('This does not enumerate Cloudflare fall-through assets. No rollback or deployment command was run.');
 }catch{
  console.error('STOP: '+stage+' could not be verified. No deployment or rollback was run.');
  process.exitCode=1;
 }finally{if(browser)await browser.close();rmSync(temp,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 main().catch(()=>{console.error('STOP: Post-deployment check was not started. No changes made.');process.exitCode=1;});
