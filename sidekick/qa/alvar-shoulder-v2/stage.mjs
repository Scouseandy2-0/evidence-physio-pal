import assert from 'node:assert/strict';
import {readFile,copyFile,mkdir} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const [input,cut]=process.argv.slice(2);
assert.ok(input&&cut&&process.argv.length===4,'Pass the original v1 kit and new cut directories.');
const from=resolve(input),to=resolve(cut),here=dirname(fileURLToPath(import.meta.url));
const key='94eec6e982477cac69b68ae659f1a1c73e26bcd25055e4d78370900183cbaa4f';
const digest=async(file)=>createHash('sha256').update(await readFile(file)).digest('hex');
const receipt=JSON.parse(await readFile(join(to,'native-context-receipt.json'),'utf8'));
assert.equal(receipt.v1AssetSHA256,key);assert.equal(receipt.clinicalApproval,false);assert.equal(receipt.boneNamesVerified,false);
assert.equal(await digest(join(from,'shoulder-review.json.gz')),key);
assert.equal(await digest(join(to,'native-context.json.gz')),receipt.contextAssetSHA256);
assert.equal(JSON.parse(await readFile(join(from,'receipt.json'),'utf8')).assetSHA256,key);
await mkdir(join(to,'vendor'));
for(const n of ['three.module.js','three.core.js','OrbitControls.js','THREE-LICENSE.txt'])
 await copyFile(join(from,'vendor',n),join(to,'vendor',n));
for(const n of ['shoulder-review.json.gz','muscle-label-audit.csv'])
 await copyFile(join(from,n),join(to,n));
await copyFile(join(from,'receipt.json'),join(to,'raw-muscle-receipt.json'));
for(const n of ['index.html','studio.js','studio.css','START-HERE.txt','INDEPENDENT-REVIEW.md','ASSET-NOTICES.md'])
 await copyFile(join(here,n),join(to,n));
console.log('Verified v2 loopback-only review kit. No deployment authorisation.');
