import test from 'node:test';
import assert from 'node:assert/strict';
import {explicitVersionMetadata,explicitVersionForm} from '../scripts/full-baseline-version-metadata.mjs';
const fixture={role:'candidate',completionToken:'fictional.jwt.only',
 configuration:{compatibility_date:'2026-11-30',compatibility_flags:[],assets:{run_worker_first:true}},
 bindings:[{name:'ASSETS',type:'assets'},{name:'DB',type:'d1',id:'private-id'},{name:'PREVIEW_PASSWORD',type:'secret_text',text:'private-fake-secret'}]};
test('explicit version metadata requires a completion token instead of retention',()=>{
 const m=explicitVersionMetadata(fixture);
 assert.deepEqual(m.assets,{config:{run_worker_first:true},jwt:'fictional.jwt.only'});
 assert.deepEqual(m.bindings,[{name:'ASSETS',type:'assets'},{name:'DB',type:'inherit'},{name:'PREVIEW_PASSWORD',type:'inherit'}]);
 assert.doesNotMatch(JSON.stringify(m),/keep_assets|private-id|private-fake-secret/);
});
test('rejects invalid completion token, asset-first routing and unaudited code',()=>{
 assert.throws(()=>explicitVersionMetadata({...fixture,completionToken:'no token'}));
 assert.throws(()=>explicitVersionMetadata({...fixture,configuration:{...fixture.configuration,assets:{run_worker_first:false}}}));
 assert.throws(()=>explicitVersionForm({...fixture,moduleBytes:Buffer.from('unverified')}));
});
