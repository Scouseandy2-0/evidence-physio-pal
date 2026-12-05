// Offline only. Start from the sealed dashboard candidate and replace one
// authenticated browser asset. Never rebuild or restage the approved login.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {transform} from 'esbuild';
import {loadPinnedProtectedResearch} from './load-pinned-protected-research.mjs';
import {decodeProtectedAsset} from './audit-protected-research-assets.mjs';
import {sha256} from './protected-preview-release.mjs';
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
assert.ok(out&&(mode===undefined||mode==='--pinned')&&process.argv.length<=4,'Specify a new review directory.');
const pinBase='release/learning-cycle-review-2026-12-05/';
const scratch=await mkdtemp(join(tmpdir(),'learning-review-base-'));
try {
 execFileSync(process.execPath,['scripts/prepare-protected-learning-dashboard.mjs',join(scratch,'base'),'--pinned'],{stdio:'pipe'});
 const base=await readFile(join(scratch,'base/dashboard-review.mjs'));
 const baseHash='f9000b4ce857de5aa75f31d755fb41edfb5d4ca1437102b2aa35125fcabf6448';
 assert.equal(sha256(base),baseHash);
 const {assets}=await loadPinnedProtectedResearch();
 const text=base.toString(),marker='Cq.fetch=protectedUsabilityBatch(Cq.fetch.bind(Cq),';
 const at=text.lastIndexOf(marker)+marker.length,end=text.lastIndexOf(');');
 assert.ok(at>marker.length&&end>at);
 const policies=JSON.parse(text.slice(at,end)),prior=policies['/app.js'];
 const before=decodeProtectedAsset(assets['app.js'],prior);
 assert.equal(sha256(before),prior.after);
 const pinnedPolicy=mode?JSON.parse(await readFile(pinBase+'app-policy.json','utf8')):null;
 let app;
 if(pinnedPolicy){app=decodeProtectedAsset(assets['app.js'],pinnedPolicy).toString();}
 else{
 app=before.toString();
 const dev=await readFile('web/app.js','utf8'),study=await readFile('web/study.js','utf8');
 function range(source,a,b) {
  const i=source.indexOf(a),j=source.indexOf(b,i+a.length);
  assert.ok(i>=0&&j>i&&source.split(a).length===2,`Invalid range for ${a}`);
  return source.slice(i,j);
 }
 function splice(a,b,replacement) {
  app=app.replace(range(app,a,b),()=>replacement);
 }
 // Only these user-facing functions are copied. Exclude the account sync
 // branch entirely: its backend and additive schema are a separate pilot.
 const helper=range(dev,'function bookmarkStorage(){','function renderStudentUnits(area) {');
 const start=helper.indexOf('  if(currentLearningPreferenceClient()){');
 const stop=helper.indexOf('  draw(local);',start);
 assert.ok(start>0&&stop>start);
 const localHelper=(helper.slice(0,start)+helper.slice(stop))
   .replace(/\$\{currentLearningPreferenceClient\(\)\?'Saved to your account in this pilot\. Existing browser bookmarks are kept separately\.':'Saved on this browser for this account\.'\}/,"Saved on this browser for this account.")
   .replace(/\$\{currentLearningPreferenceClient\(\)\?\x60\$\{accountLearningTools\(\)\}.*?\x60:'<p data-bookmark-status role="status"><\/p>'\}/,'<p data-bookmark-status role="status"></p>');
 assert.doesNotMatch(localHelper,/currentLearningPreferenceClient|accountLearningTools|wireAccountLearning/);
 const derived=range(study,'export function revisionReturn(sets) {','export function createLearningPreferenceClient(').replace(/^export /gm,'');
 splice('function renderStudentUnits(area) {','async function loadLibraryItem(kind,id)',derived+localHelper+range(dev,'function renderStudentUnits(area) {','async function loadLibraryItem(kind,id)'));
 splice('function renderStudySets(area) {','function studyEditor()',range(dev,'function renderStudySets(area) {','function studyEditor()'));
 splice('function renderStudyPractice(set) {','function practice() {',range(dev,'function renderStudyPractice(set) {','function practice() {'));
 splice('function fcp() {','async function openLearningPack(id)',range(dev,'function fcp() {','async function openLearningPack(id)'));
 splice('function readingAndInstall() {','let versionReviewDraft',range(dev,'function readingAndInstall() {','let versionReviewDraft'));
 const oldFeedback="    document.querySelector('#next-question').hidden = false;";
 assert.equal(app.split(oldFeedback).length,2);
 app=app.replace(oldFeedback,oldFeedback+"\n    document.querySelector('#quiz-feedback').focus();");
 }
 await transform(app,{loader:'js',format:'esm',target:'es2022'});
 assert.doesNotMatch(app,/\/api\/learning-preferences|learningPreferenceSync/);
 const after=Buffer.from(app);
 const policy=pinnedPolicy??{...prior,afterBytes:after.length,after:sha256(after),transfer:gzipSync(delta(assets['app.js'],after),{level:9,mtime:0}).toString('base64')};
 assert.equal(policy.before,prior.before);assert.equal(policy.beforeBytes,prior.beforeBytes);
 assert.equal(policy.after,sha256(after));assert.equal(policy.afterBytes,after.length);
 assert.deepEqual(decodeProtectedAsset(assets['app.js'],policy),after);
 policies['/app.js']=policy;
 const result=Buffer.from(text.slice(0,at)+JSON.stringify(policies)+text.slice(end));
 const zipped=gzipSync(result).length;
 assert.ok(zipped<3*1024*1024);
 const receipt={kind:'offline-protected-learning-cycle-review',deploymentAllowed:false,baseHash,activeIncumbent:'49165ebf-543b-4a10-be51-1a5bab44eb19',
   asset:{path:'/app.js',before:prior.after,after:policy.after},worker:{sha256:sha256(result),bytes:result.length},
   unchanged:['login and preview access','backend and billing flags','D1 and asset bindings','all other dashboard review asset policies','no learning sync schema or backend']};
 if(mode)assert.deepEqual(receipt,JSON.parse(await readFile(pinBase+'manifest.json','utf8')));
 await mkdir(out,{mode:0o700});
 await writeFile(join(out,'learning-cycle-review.mjs'),result,{mode:0o600,flag:'wx'});
 await writeFile(join(out,'app-policy.json'),JSON.stringify(policy)+'\n',{mode:0o600,flag:'wx'});
 await writeFile(join(out,'manifest.json'),JSON.stringify(receipt,null,2)+'\n',{mode:0o600,flag:'wx'});
 console.log(JSON.stringify(receipt));
} finally {await rm(scratch,{recursive:true,force:true});}
