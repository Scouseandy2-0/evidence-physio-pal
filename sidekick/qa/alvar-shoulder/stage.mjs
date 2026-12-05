// Assemble a local static review kit from the already built extraction and
// the project's pinned viewer dependency. Deliberately no deployment route.
import assert from 'node:assert/strict';
import {readFile,copyFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const [destination]=process.argv.slice(2);
assert.ok(destination&&process.argv.length===3,'Pass the generated extraction directory.');
const out=resolve(destination),source=dirname(fileURLToPath(import.meta.url));
const parse=async path=>JSON.parse(await readFile(path,'utf8'));
const receipt=await parse(join(out,'receipt.json')),three=resolve(source,'../../node_modules/three');
assert.equal((await parse(join(three,'package.json'))).version,'0.186.0');
assert.equal(receipt.clinicalApproval,false);assert.equal(receipt.mayDeploy,false);
const data=await readFile(join(out,'shoulder-review.json.gz'));
assert.equal(createHash('sha256').update(data).digest('hex'),receipt.assetSHA256);
assert.equal(data.length,receipt.assetBytes);
await mkdir(join(out,'vendor'),{mode:0o700});
for(const file of ['three.module.js','three.core.js'])await copyFile(join(three,'build',file),join(out,'vendor',file));
await copyFile(join(three,'examples/jsm/controls/OrbitControls.js'),join(out,'vendor/OrbitControls.js'));
await copyFile(join(three,'LICENSE'),join(out,'vendor/THREE-LICENSE.txt'));
for(const file of ['index.html','viewer.js','REVIEW.md','ASSET-NOTICES.md','reviewer-template.csv'])await copyFile(join(source,file),join(out,file));
await writeFile(join(out,'LOCAL-ONLY.txt'),'Unreviewed research extraction. Local use only. No approved deploy or merge with the customer atlas. For startup see REVIEW.md.\n',{flag:'wx'});
console.log('Verified local reviewer kit assembled. Do not upload it to any preview or public host.');
