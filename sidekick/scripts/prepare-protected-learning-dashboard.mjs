// Offline/review-only. Reuse the incumbent's authenticated asset layer; replace
// exactly three byte policies, not its Worker logic or a mixed branch build.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {transform} from 'esbuild';
import {loadPinnedProtectedResearch} from './load-pinned-protected-research.mjs';
import {decodeProtectedAsset} from './audit-protected-research-assets.mjs';
import {sha256} from './protected-preview-release.mjs';

const paths=['app.js','portfolio.js','paper-details.js'];
const incumbent='49165ebf-543b-4a10-be51-1a5bab44eb19';
const exact='e3a56aad4af6d90934ae96fee8ce05d248eca072c6a9a4d7dea105b96fdaaf42';
function once(source,before,after){
 assert.ok(before.length>0&&source.split(before).length===2,'Release anchor missing or ambiguous');
 return source.replace(before,()=>after);
}
function between(source,start,end) {
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'Missing scoped source');
 return source.slice(a,b);
}
// Copy existing byte runs where possible to keep the already verified
// Cloudflare Free decoder and avoid a second decompression layer.
function delta(old,out) {
 const width=32,stride=16,dict=new Map(),parts=[];
 const bin=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
 for(let i=0;i+width<=old.length;i+=stride){
  const key=old.toString('latin1',i,i+width);if(!dict.has(key))dict.set(key,i);
 }
 let pos=0,start=0;
 const literals=()=>{if(pos>start)parts.push(bin(0x80000000+pos-start),out.subarray(start,pos));};
 while(pos+width<=out.length){
  const from=dict.get(out.toString('latin1',pos,pos+width));
  if(from===undefined){pos++;continue;}
  literals();let n=width;
  while(from+n<old.length&&pos+n<out.length&&old[from+n]===out[pos+n])n++;
  parts.push(bin(n),bin(from));pos+=n;start=pos;
 }
 pos=out.length;literals();return Buffer.concat(parts);
}

const [out,mode]=process.argv.slice(2);
assert.ok(out&&(mode===undefined||mode==='--pinned')&&process.argv.length<=4,'Specify a new local review directory.');
const reviewPath='release/dashboard-review-2026-12-05/';
const pin=mode?JSON.parse(await readFile(reviewPath+'changed-policies.json','utf8')):null;
if(pin)assert.deepEqual(Object.keys(pin).sort(),paths.map(n=>'/'+n).sort());
const {code,assets,receipt}=await loadPinnedProtectedResearch();
assert.equal(sha256(code),exact);
const text=code.toString(),marker='Cq.fetch=protectedUsabilityBatch(Cq.fetch.bind(Cq),';
const at=text.lastIndexOf(marker)+marker.length,end=text.lastIndexOf(');');
assert.ok(at>marker.length&&end>at);
const raw=text.slice(at,end), policies=JSON.parse(raw);
const decoded={};
for(const name of paths){
 decoded[name]=decodeProtectedAsset(assets[name],policies['/'+name]).toString();
 assert.equal(sha256(Buffer.from(decoded[name])),receipt.assets[name].after);
}

// The sealed archive must reconstruct even if development sources move.
async function developmentSources(){
const appBranch=await readFile('web/app.js','utf8'),pfBranch=await readFile('web/portfolio.js','utf8'),
 paperBranch=await readFile('web/paper-details.js','utf8');
let app=decoded['app.js'];
app=once(app,"clearReviewDate, localDay } from './portfolio.js';","clearReviewDate, localDay, dashboardLearningMonth, dashboardLibrary, monthlyGoalOptions, readMonthlyGoal, saveMonthlyGoal } from './portfolio.js';");
app=once(app,"applyOriginalAbstract, retainSourceWarning } from './paper-details.js';","applyOriginalAbstract, retainSourceWarning, doajLookupURL } from './paper-details.js';");
app=once(app,'function home() {',between(appBranch,'function homePersonalLearning(accountId){','function home() {')+'function home() {');
app=once(app,'  <div class="section-heading"><h2>Make it your sidekick</h2>','  ${homePersonalLearning(sync?.account?.id)}\n  <div class="section-heading"><h2>Make it your sidekick</h2>');
app=once(app,"  document.querySelector('#home-search').addEventListener('submit',","  wireHomePersonalLearning(sync?.account?.id);\n  document.querySelector('#home-search').addEventListener('submit',");
app=once(app,"['research','library','workspace-search'].includes(paperReturn.route)","['home','research','library','workspace-search'].includes(paperReturn.route)");
for(const marker of ["const back=","const quickBack="]){
 const start=app.indexOf(marker,app.indexOf('function paperPage()')),stop=app.indexOf('\n',start),line=app.slice(start,stop);
 assert.ok(start>=0&&stop>start);
 app=once(app,line,once(line,"returnRoute==='library'?","returnRoute==='home'?'Back to your overview':returnRoute==='library'?"));
}
app=once(app,'function paperRecordContent(p,quickBack){\n  const id=p.id;','function paperRecordContent(p,quickBack){\n  const id=p.id;\n  const doaj=!p.fullText?doajLookupURL(p.doi):null;');
const doajStart='${doaj?`<p><a href=';
app=once(app,'an authorised author manuscript.</li></ol>`}</section>','an authorised author manuscript.</li></ol>'+between(appBranch,doajStart,'`}</section>')+'`}</section>');
const sources={
 'app.js':app,
 'portfolio.js':decoded['portfolio.js']+'\n'+pfBranch.slice(pfBranch.indexOf('export const monthlyGoalOptions=')),
 'paper-details.js':"import {identifyPaper} from './research.js';\n"+decoded['paper-details.js']+'\n'+paperBranch.slice(paperBranch.indexOf('// A user-opened lookup,'))
};
assert.ok(sources['portfolio.js'].includes('export function dashboardLibrary('));
assert.ok(sources['paper-details.js'].includes('export function doajLookupURL('));
return sources;
}
const updates=pin?null:await developmentSources();
const changed={};
for(const name of paths){
 const previous=policies['/'+name], base=assets[name];
 const bytes=pin?decodeProtectedAsset(base,pin['/'+name]):Buffer.from(updates[name]);
 await transform(bytes.toString(),{loader:'js',target:'es2022',format:'esm'});
 const entry=pin?pin['/'+name]:{...previous,afterBytes:bytes.length,after:sha256(bytes),transfer:gzipSync(delta(base,bytes),{level:9,mtime:0}).toString('base64')};
 assert.equal(entry.before,previous.before);assert.equal(entry.beforeBytes,previous.beforeBytes);
 assert.equal(entry.after,sha256(bytes));assert.equal(entry.afterBytes,bytes.length);
 assert.deepEqual(decodeProtectedAsset(base,entry),bytes);
 policies['/'+name]=entry;
 changed[name]={before:previous.after,beforeBytes:previous.afterBytes,after:entry.after,afterBytes:entry.afterBytes};
}
for(const [name,old] of Object.entries(JSON.parse(raw)))if(!paths.includes(name.slice(1)))assert.deepEqual(policies[name],old);
const result=Buffer.from(text.slice(0,at)+JSON.stringify(policies)+text.slice(end));
const gzipBytes=gzipSync(result).length;
assert.ok(gzipBytes<3*1024*1024);
const record={kind:'offline-protected-dashboard-review',deploymentAllowed:false,incumbent,incumbentSha256:exact,assets:changed,
 reviewWorker:{sha256:sha256(result),bytes:result.length,gzipBytes},unchanged:['authentication','billing','workspace and DOI write policy','Crossref and library sync activation','routes']};
if(pin){
 const manifest=JSON.parse(await readFile(reviewPath+'manifest.json','utf8'));
 assert.equal(manifest.deploymentAllowed,false);
 assert.equal(record.incumbent,manifest.incumbent);
 assert.equal(record.reviewWorker.sha256,manifest.reviewWorker.sha256);
 assert.deepEqual(record.assets,manifest.assets);
}
await mkdir(out,{mode:0o700});
await writeFile(join(out,'dashboard-review.mjs'),result,{mode:0o600,flag:'wx'});
await writeFile(join(out,'changed-policies.json'),JSON.stringify(Object.fromEntries(paths.map(n=>['/'+n,policies['/'+n]])))+'\n',{mode:0o600,flag:'wx'});
await writeFile(join(out,'manifest.json'),JSON.stringify(record,null,2)+'\n',{mode:0o600,flag:'wx'});
console.log(JSON.stringify(record));
