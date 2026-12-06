import {expectAnonymousGate} from '../scripts/hosted-qa-readiness.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
function fixture(statuses,layer=''){
 let calls=0,waits=0;
 const kick=()=>{calls++;return new Response(null,{status:statuses.shift(),headers:layer?{'x-psk-qa-404':layer}:{}});};
 const run=()=>expectAnonymousGate(kick,{delays:[1,1],wait:()=>{waits++;}});
 return {run,counts:()=>[calls,waits]};
}
test('unmarked absence can settle, but only actual denial counts',async()=>{
 const f=fixture([404,404,401]); assert.deepEqual(await f.run(),{retries:2});assert.deepEqual(f.counts(),[3,2]);
});
test('persistent absence never substitutes for protection',async()=>{
 const f=fixture([404,404,404]);await assert.rejects(f.run(),e=>e.qaCode.includes('unmarked 404 after 2 retries'));
});
test('clear policy errors and exposure stop immediately',async()=>{
 for(const [status,layer] of [[404,'adapter'],[404,'candidate'],[200,''],[302,''],[500,'']]){
  const f=fixture([status],layer);await assert.rejects(f.run(),e=>e.qaCode.startsWith('HTTP '+status));assert.deepEqual(f.counts(),[1,0]);
 }
});
