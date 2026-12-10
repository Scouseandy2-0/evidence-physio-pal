import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assertStagingWrite,assertRuntime,checkedBuckets} from '../scripts/stage-integrated-inactive.mjs';
test('writer permits only main asset registration/uploads and strict inactive version creation',()=>{
 for(const p of ['/workers/scripts/physiosidekick-preview/assets-upload-session','/workers/scripts/physiosidekick-preview/versions?bindings_inherit=strict','/workers/assets/upload?base64=true'])assert.doesNotThrow(()=>assertStagingWrite(p,'POST'));
 for(const p of ['/workers/scripts/physiosidekick-preview','/workers/scripts/physiosidekick-preview/deployments','/workers/scripts/physiosidekick-preview/subdomain','/d1/database','/workers/scripts/project-sherlock/versions?bindings_inherit=strict','/workers/scripts/physiosidekick-preview/versions'])assert.throws(()=>assertStagingWrite(p,'POST'));
 assert.throws(()=>assertStagingWrite('/workers/scripts/physiosidekick-preview/versions?bindings_inherit=strict','PUT'));
});
test('any version runtime drift or direct asset serving is rejected',()=>{
 const runtime={assets:{serve_directly:false,raw_run_worker_first:true,base_path:'/'},compatibility_date:'2026-11-30',usage_model:'standard'};
 assert.doesNotThrow(()=>assertRuntime(runtime,runtime));
 assert.throws(()=>assertRuntime({...runtime,compatibility_flags:['nodejs_compat']},runtime));
 assert.throws(()=>assertRuntime({...runtime,assets:{...runtime.assets,serve_directly:true}},{...runtime,assets:{...runtime.assets,serve_directly:true}}));
});
test('provider buckets cannot upload files outside the approved manifest or duplicates',()=>{
 const h='a'.repeat(32),other='b'.repeat(32),manifest={'/app.js':{hash:h,size:1}};
 assert.deepEqual(checkedBuckets([[h]],manifest),[h]);assert.deepEqual(checkedBuckets([],manifest),[]);
 assert.throws(()=>checkedBuckets([[other]],manifest));assert.throws(()=>checkedBuckets([[h],[h]],manifest));
});
