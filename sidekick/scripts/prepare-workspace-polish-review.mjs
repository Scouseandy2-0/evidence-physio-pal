// Verify and package the scoped source files for local review.
// This does not read account data or Cloudflare configuration, and is not a deployer.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';

const [destination,mode]=process.argv.slice(2);
assert.ok(destination&&[undefined,'--account-recovery'].includes(mode)&&process.argv.length===(mode?4:3),'Supply a fresh output directory and optional --account-recovery.');
const next=mode==='--account-recovery';
const manifestName=next?'workspace-account-recovery-review-2026-12-06.json':'workspace-polish-review-2026-12-06.json';
const manifestBytes=await readFile(new URL('../release/'+manifestName,import.meta.url));
const manifest=JSON.parse(manifestBytes);
const allowed=next?['app.js','help.js','portfolio.js','study.js','styles.css','support.html','sync.js']:['app.js','portfolio.js','styles.css'];
assert.equal(manifest.deploymentAllowed,false);
assert.deepEqual(Object.keys(manifest.assets),allowed);
const verified=await Promise.all(allowed.map(async name=>{
 const bytes=await readFile(new URL('../web/'+name,import.meta.url));
 const measured={sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length};
 assert.deepEqual(measured,manifest.assets[name],name+' does not match the reviewed source.');
 return [name,bytes];
}));
if(next){
 assert.deepEqual(Object.keys(manifest.serverSources),['billing.js']);
 const bytes=await readFile(new URL('../worker/billing.js',import.meta.url));
 assert.deepEqual({sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length},manifest.serverSources['billing.js'],'Billing source does not match the review pin.');
 verified.push(['worker/billing.js',bytes]);
}
const out=resolve(destination);
await mkdir(out,{mode:0o700});
if(next)await mkdir(join(out,'worker'),{mode:0o700});
for(const [name,data] of [...verified,['manifest.json',manifestBytes]]){
 await writeFile(join(out,name),data,{mode:0o600,flag:'wx'});
}
console.log(`Verified workspace review: ${allowed.length} browser assets${next?' and one billing source':''}. Local files only; no deployment.`);
