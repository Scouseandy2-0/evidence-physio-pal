import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {reconstructAppJsRehearsal} from '../scripts/protected-appjs-rehearsal.mjs';
import {loadRehearsal,rehearseTransitions,sha256} from '../scripts/protected-preview-release.mjs';

const prefix='release/appjs/2026-12-05-next-ten';
const manifestFile=prefix+'.receipt.json';
const transfers=prefix+'.patch-base64.txt';
const anchorsFile=prefix+'.patch.json';
const modify=(path,change)=>(name,encoding)=>name===path?change():readFile(name,encoding);
const manifest=async()=>JSON.parse(await readFile(manifestFile,'utf8'));

test('reconstructs the exact e8645bc5 and 8ea98d07 source bytes with only additional app.js anchors',async()=>{
 const {receipt,candidate,rollback,input,compressedBytes}=await reconstructAppJsRehearsal();
 const prior=await loadRehearsal();
 const bundle=await readFile('qa/deploy/owner-transition-main.mjs');
 const base=JSON.parse(await readFile('release/usability/patch-input.json','utf8'));
 assert.equal(receipt.accepted.version,'e8645bc5');
 assert.equal(sha256(candidate),'566be21b76dd006fee7822077ddebb91362cb07509db2c2c5ff92cb1a9c49a64');
 assert.equal(receipt.rollback.version,'8ea98d07');
 assert.equal(sha256(rollback),'877c8c05f3d1ff44b0d47d4ca8085a49365b04c6897074b2b80532b7335587b0');
 assert.deepEqual(rollback,prior.code);
 assert.deepEqual(candidate.subarray(0,bundle.length),bundle);
 assert.deepEqual(rollback.subarray(0,bundle.length),bundle);
 assert.deepEqual(input.changes['/portfolio-exports.js'],base.changes['/portfolio-exports.js']);
 assert.equal(input.extraCSS,base.extraCSS);
 assert.deepEqual(input.changes['/app.js'].slice(0,base.changes['/app.js'].length),base.changes['/app.js']);
 assert.equal(input.changes['/app.js'].length-base.changes['/app.js'].length,receipt.addedAnchors);
 assert.ok(compressedBytes>0&&compressedBytes<3*1024*1024);
 assert.deepEqual(rehearseTransitions(receipt),['before','staged','after','rollback']);
});

test('stops on mismatched asset scope or rollback fingerprint',async()=>{
 const original=await manifest();
 await assert.rejects(reconstructAppJsRehearsal(modify(manifestFile,()=>JSON.stringify({...original,asset:'/styles.css'}))),/APPJS_RECEIPT_SCOPE_DRIFT/);
 await assert.rejects(reconstructAppJsRehearsal(modify(manifestFile,()=>JSON.stringify({...original,rollback:{...original.rollback,sourceSha256:'1'.repeat(64)}}))),/APPJS_ROLLBACK_RECEIPT_DRIFT/);
});

test('stops on patch bytes or transfer bytes drifting independently',async()=>{
 for(const [file,error] of [[anchorsFile,/APPJS_PATCH_HASH_DRIFT/],[transfers,/APPJS_TRANSFER_HASH_DRIFT/]]){
  const changed=Buffer.concat([await readFile(file),Buffer.from(' ')]);
  await assert.rejects(reconstructAppJsRehearsal(modify(file,()=>changed)),error);
 }
});

test('independently checks the transfer and canonical patch agree',async()=>{
 const original=await manifest();
 const alternate=gzipSync(Buffer.from('[["before","after"]]')).toString('base64')+'\n';
 const read=async(name,encoding)=>name===transfers?alternate:
  name===manifestFile?JSON.stringify({...original,transferSha256:sha256(alternate)}):readFile(name,encoding);
 await assert.rejects(reconstructAppJsRehearsal(read),/APPJS_TRANSFER_PATCH_MISMATCH/);
});

test('stops when reconstructed candidate or its unchanged backend no longer match pinned evidence',async()=>{
 const original=await manifest();
 await assert.rejects(reconstructAppJsRehearsal(modify(manifestFile,()=>JSON.stringify({
  ...original,accepted:{...original.accepted,sourceSha256:'1'.repeat(64)}
 }))),/APPJS_WORKER_HASH_DRIFT/);
 const backend='qa/deploy/owner-transition-main.mjs';
 const changed=Buffer.concat([await readFile(backend),Buffer.from('\n')]);
 await assert.rejects(reconstructAppJsRehearsal(modify(backend,()=>changed)),/APPROVED_OWNER_BACKEND_DRIFT/);
});
