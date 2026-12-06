import test from 'node:test';
import assert from 'node:assert/strict';
import {assertExactTemporaryDeployment,plan,traceReceipt,verifyEvidence,incumbent,candidates,worker} from '../scripts/verify-zero-percent-assets.mjs';
const nonce='deadbeefdeadbeefdeadbeef', id='13131313-2222-4333-8444-555555555555';
test('single target can be at zero only, and incumbent must remain at 100%',()=>{
 const two=[{version_id:incumbent,percentage:100},{version_id:candidates.candidate,percentage:0}];
 assertExactTemporaryDeployment({id,versions:two},candidates.candidate);
 for(const versions of [two.slice(0,1),[...two,{version_id:candidates.rollback,percentage:0}],[
  {version_id:incumbent,percentage:99},{version_id:candidates.candidate,percentage:1}]])
  assert.throws(()=>assertExactTemporaryDeployment({id,versions},candidates.candidate));
});
test('a normal-looking 401 or 200 is insufficient without the exact serving-version trace',()=>{
 const row=plan('candidate',nonce).items[0];
 const make=(version,url=row.url)=>({scriptName:worker,scriptVersion:{id:version},event:{request:{url,method:'GET',headers:{cookie:'never print'}},response:{status:401}}});
 assert.deepEqual(traceReceipt(make(candidates.candidate),row),{id:row.id,version:candidates.candidate,status:401});
 assert.equal(traceReceipt(make(candidates.candidate,row.url+'0'),row),undefined);
 assert.throws(()=>traceReceipt(make(incumbent),row),/override ignored/);
 assert.throws(()=>traceReceipt(make(undefined),row));
});
function mock(kind){
 const p=plan(kind,nonce,['/logo.png']);
 const digests=p.items.map(x=>({id:x.id,status:x.mode==='anonymous'?401:200,
  ...(kind==='candidate'&&p.mapped[x.path]?p.mapped[x.path]:{sha256:'a'.repeat(64),bytes:12}),
  footerHeadingMatched:true}));
 const traces=p.items.map((x,i)=>({id:x.id,version:x.expectedVersion,status:digests[i].status}));
 return{p,digests,traces};
}
test('candidate requires the overlay whole set plus matched known fall-through; full inventory remains unproved',()=>{
 const {p,digests,traces}=mock('candidate');
 assert.equal(verifyEvidence(p,digests,traces).fullInheritedAssetManifestVerified,false);
 const app=p.items.find(x=>x.mode==='target'&&x.path==='/app.js');
 const anon=p.items.find(x=>x.mode==='anonymous');
 assert.throws(()=>verifyEvidence(p,digests,traces.map(x=>x.id===app.id?{...x,version:incumbent}:x)));
 assert.throws(()=>verifyEvidence(p,digests,traces.slice(1)));
 assert.throws(()=>verifyEvidence(p,digests.map(x=>x.id===app.id?{...x,sha256:'b'.repeat(64)}:x),traces));
 assert.throws(()=>verifyEvidence(p,digests.map(x=>x.id===anon.id?{...x,status:200}:x),traces));
});
test('rollback requires exact incumbent path matches, including presence',()=>{
 const {p,digests,traces}=mock('rollback');
 assert.equal(verifyEvidence(p,digests,traces).allSelectedVersionsVerified,true);
 const logo=p.items.filter(x=>x.path==='/logo.png').map(x=>x.id);
 assert.throws(()=>verifyEvidence(p,digests.map(x=>logo.includes(x.id)?{...x,status:404}:x),
  traces.map(x=>logo.includes(x.id)?{...x,status:404}:x)));
 for(const path of ['/api/data.txt','/app.js?bad=1','/other/../app.js','//bad.invalid/app.js','https://else.invalid/x.js'])
  assert.throws(()=>plan('rollback',nonce,[path]));
});
