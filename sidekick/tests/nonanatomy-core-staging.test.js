import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assertStagingWrite,assertCoreHostedEvidence,stageCore} from '../scripts/stage-nonanatomy-core-inactive.mjs';
const record=JSON.parse(readFileSync(new URL('../release/nonanatomy-core-2026-12-11.json',import.meta.url)));
const accepted=JSON.parse(readFileSync(new URL('../qa/evidence/nonanatomy-core-hosted-complete-2026-12-11.json',import.meta.url)));
test('inactive staging refuses every traffic, database, secret, route and deletion writer',()=>{
 const main='/workers/scripts/physiosidekick-preview';
 for(const p of [main+'/deployments',main+'/settings',main+'/secrets',main+'/subdomain','/d1/database',main,main+'/versions']){
  for(const method of ['POST','PUT','PATCH','DELETE'])assert.throws(()=>assertStagingWrite(p,method));
 }
 for(const p of [main+'/assets-upload-session',main+'/versions?bindings_inherit=strict','/workers/assets/upload?base64=true']){
  assert.doesNotThrow(()=>assertStagingWrite(p,'POST'));
  assert.throws(()=>assertStagingWrite(p,'PUT'));
 }
});
test('staging evidence gate requires this exact completed hosted pair, both asset attachments and verified cleanup',()=>{
 assert.equal(assertCoreHostedEvidence(record,accepted),true);
 for(const mutate of [
  x=>{x.releasePin='0'.repeat(64);},
  x=>{x.result.rollbackTransitionVerified=false;},
  x=>{x.result.manifest.exactModules.candidate['index.mjs'].sha256='0'.repeat(64);},
  x=>{x.result.journey.assetAttachments.pop();},
  x=>{x.result.journey.assetAttachments[0].backingHashesMatched=false;},
  x=>{x.result.cleanup.serverOAuthRevocationVerified=false;},
  x=>{x.result.mainWrites=true;}
 ]){const copy=structuredClone(accepted);mutate(copy);assert.throws(()=>assertCoreHostedEvidence(record,copy));}
});
test('main staging requires its separate approval before reading packages, credentials or creating an output',async()=>{
 await assert.rejects(stageCore('/missing-sealed-package','/must-not-create-output','--approved-one-pinned-core-fixture'),{name:'AssertionError'});
});
