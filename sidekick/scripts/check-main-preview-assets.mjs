// Operator-side read-only verification. Browser authentication stays inside
// the temporary Chrome window; this script does not read cookies or forms.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const workerIdPrefix='c70efc94';
const safeNames=['app.js','appraisal.js','learning-documents.js','paper-details.js','portfolio-exports.js',
 'portfolio.js','research.js','sync.js','workspace-data.js','workspace-search.js'].sort();
const manifestPath=new URL('../release/research-combined-2026-12-05/manifest.json',import.meta.url);
export function verifiedDeployment(input){
 if(!Array.isArray(input?.versions)||input.versions.length!==1)throw Error('Split or unverified deployment traffic.');
 const v=input.versions[0];
 if(v.percentage!==100||!/^c70efc94(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v.version_id))
  throw Error('Cloudflare is not serving the expected protected version at 100%.');
 return v.version_id;
}
export async function checkInPage({origin,expected}){
 if(location.origin!==origin)return ['Unexpected browser origin'];
 const issues=[];
 for(const [name,sha] of Object.entries(expected)){
  try{
   const response=await fetch('/'+name,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
   if(!response.ok||!/^\s*(?:text|application)\/(?:javascript|ecmascript)\b/i.test(response.headers.get('content-type')||'')){
    issues.push(name+' unavailable');continue;
   }
   const buf=await response.arrayBuffer();
   if(buf.byteLength!==sha.bytes){issues.push(name+' length differs');continue;}
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),b=>b.toString(16).padStart(2,'0')).join('');
   if(actual!==sha.hash)issues.push(name+' hash differs');
  }catch{issues.push(name+' unavailable');}
 }
 return issues;
}
async function main(){
 const [tools,deployments]=process.argv.slice(2);
 assert.ok(tools&&deployments&&process.argv.length===4);
 verifiedDeployment(JSON.parse(await readFile(deployments,'utf8')));
 const release=JSON.parse(await readFile(manifestPath,'utf8'));
 assert.equal(release.incumbent,workerIdPrefix);
 const names=Object.keys(release.assets).sort();
 assert.deepEqual(names,safeNames);
 const expected=Object.fromEntries(names.map(n=>{
   const a=release.assets[n];
   assert.match(a.before,/^[a-f0-9]{64}$/);assert.ok(Number.isInteger(a.beforeBytes)&&a.beforeBytes>0&&a.beforeBytes<3000000);
   return [n,{hash:a.before,bytes:a.beforeBytes}];
 }));
 const require=createRequire(join(resolve(tools),'package.json'));
 const {chromium}=require('playwright-core');
 const browser=await chromium.launch({channel:'chrome',headless:false,chromiumSandbox:true,
   ignoreDefaultArgs:['--unsafely-disable-devtools-self-xss-warnings','--disable-client-side-phishing-detection']});
 try{
  const context=await browser.newContext({acceptDownloads:false});
  const page=await context.newPage();
  console.log('Chrome will open in a temporary window. Sign in normally once there. Do not share your credentials.');
  await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:30000});
  await page.waitForFunction(o=>location.origin===o&&location.pathname==='/'&&
    Boolean(document.querySelector('script[type="module"][src*="app.js"]')),origin,{timeout:300000});
  const issues=await page.evaluate(checkInPage,{origin,expected});
  if(issues.length){console.error('STOP: '+issues.join('; '));process.exitCode=1;return;}
  console.log('10/10 signed-in asset hashes matched.');
 }finally{await browser.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 main().catch(error=>{
  process.exitCode=1;
  if(error?.name==='TimeoutError')console.error('STOP: Sign-in did not reach the protected app in time.');
  else if(/^Split or unverified deployment traffic\.|^Cloudflare is not serving/.test(error?.message||''))console.error('STOP: '+error.message);
  else console.error('STOP: Read-only preflight did not complete. Nothing deployed.');
 });
