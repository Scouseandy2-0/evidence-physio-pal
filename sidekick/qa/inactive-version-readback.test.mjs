import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readWhenVersionVisible} from '../scripts/stage-integrated-inactive.mjs';
test('only documented version-not-found reads get bounded propagation handling',async()=>{
 let count=0,waits=0;const transient=()=>Object.assign(Error('Not readable'),{providerStatus:404,providerCodes:[100146]});
 assert.equal(await readWhenVersionVisible(async()=>{if(++count<3)throw transient();return 'visible';},{wait:async()=>{waits++;}}),'visible');
 assert.equal(count,3);assert.equal(waits,2);
 count=0;await assert.rejects(readWhenVersionVisible(async()=>{count++;throw Object.assign(Error('Other'),{providerStatus:404,providerCodes:[999]});},{wait:async()=>{throw Error('must not wait');}}));assert.equal(count,1);
 count=0;await assert.rejects(readWhenVersionVisible(async()=>{count++;throw transient();},{wait:async()=>{}}));assert.equal(count,6);
});
