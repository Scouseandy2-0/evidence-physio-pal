import test from 'node:test';
import assert from 'node:assert/strict';
import {assertPromotionWrite,assertBrowserEvidence,promoteCore,candidate,floor,origin} from '../scripts/promote-nonanatomy-core.mjs';
const path='/workers/scripts/physiosidekick-preview';
const target=id=>({strategy:'percentage',versions:[{version_id:id,percentage:100}]});
test('promotion allows only the exact candidate traffic action; rollback requires an observed promoted candidate',()=>{
 assert.doesNotThrow(()=>assertPromotionWrite(path+'/deployments','POST',target(candidate)));
 assert.throws(()=>assertPromotionWrite(path+'/deployments','POST',target(floor),{rollback:true}));
 assert.doesNotThrow(()=>assertPromotionWrite(path+'/deployments','POST',target(floor),{rollback:true,candidateObserved:true}));
 for(const p of [path+'/versions?bindings_inherit=strict',path+'/assets-upload-session',path+'/secrets',path+'/settings',path+'/subdomain','/d1/database'])assert.throws(()=>assertPromotionWrite(p,'POST',target(candidate)));
 assert.throws(()=>assertPromotionWrite(path+'/deployments','PUT',target(candidate)));
 assert.throws(()=>assertPromotionWrite(path+'/deployments','POST',target('1a4cee63-1ea0-4183-99ac-4ca8c48d0caf')));
 assert.throws(()=>assertPromotionWrite(path+'/deployments','POST',{strategy:'percentage',versions:[{version_id:candidate,percentage:50},{version_id:floor,percentage:50}]}));
});
test('post-promotion acceptance requires authenticated main access, actual export, restored chooser and no record writes',()=>{
 const e={origin,authenticated:true,workspaceReadable:true,chooserVerified:true,originalPreferenceRestored:true,accountExportDownloadCompleted:true,applicationNavigationLoaded:true,noWorkspaceRecordWrites:true};
 assert.equal(assertBrowserEvidence(e,{post:true}),true);
 for(const k of Object.keys(e)){const c={...e};delete c[k];assert.throws(()=>assertBrowserEvidence(c,{post:true}));}
 assert.throws(()=>assertBrowserEvidence({...e,origin:'https://fictional-qa.workers.dev'},{post:true}));
});
test('a staging approval cannot run the traffic controller or create its output',async()=>{
 await assert.rejects(promoteCore('/must-not-create-promotion-output','--approved-exact-core-inactive-staging'),{name:'AssertionError'});
});
