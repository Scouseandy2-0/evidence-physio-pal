// Verify and package only the approved presentation assets for local review.
// This does not read account data or Cloudflare configuration, and is not a deployer.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';

const [destination]=process.argv.slice(2);
assert.ok(destination&&process.argv.length===3,'Supply one fresh output directory.');
const manifestBytes=await readFile(new URL('../release/workspace-polish-review-2026-12-06.json',import.meta.url));
const manifest=JSON.parse(manifestBytes);
const allowed=['app.js','portfolio.js','styles.css'];
assert.equal(manifest.deploymentAllowed,false);
assert.deepEqual(Object.keys(manifest.assets),allowed);
const verified=await Promise.all(allowed.map(async name=>{
 const bytes=await readFile(new URL('../web/'+name,import.meta.url));
 const measured={sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length};
 assert.deepEqual(measured,manifest.assets[name],name+' does not match the reviewed source.');
 return [name,bytes];
}));
const out=resolve(destination);
await mkdir(out,{mode:0o700});
for(const [name,data] of [...verified,['manifest.json',manifestBytes]]){
 await writeFile(join(out,name),data,{mode:0o600,flag:'wx'});
}
console.log('Verified workspace polish review: 3 browser assets. Local files only; no deployment.');
