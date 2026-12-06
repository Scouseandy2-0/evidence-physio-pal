import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,unlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {
 staticRetentionMetadata,assertMainRetentionSource,createRetainedVersionForm,fingerprintAssetTree,
 proveReconstructedTree,inferRetainedSet,incumbent
} from '../scripts/prepare-static-asset-retention.mjs';

const setup={configuration:{compatibility_date:'2026-11-30',compatibility_flags:[],assets:{run_worker_first:true}},
 bindings:[{name:'ASSETS',type:'assets'},{name:'GATE',type:'secret_text',text:'fictional-private-value'},{name:'DB',type:'d1',id:'fictional'}],
 annotation:'Fictional metadata'};
test('version multipart keeps assets and uses explicit inherited bindings without serializing secret values',async()=>{
 const m=staticRetentionMetadata(setup);
 assert.deepEqual(m.bindings,[{name:'ASSETS',type:'assets'},{name:'GATE',type:'inherit'},{name:'DB',type:'inherit'}]);
 assert.equal(m.keep_assets,true);
 assert.match(JSON.stringify(m),/run_worker_first/);
 assert.doesNotMatch(JSON.stringify(m),/fictional-private-value|jwt|migrations/);
 const module=Buffer.from('export default {}');
 const f=createRetainedVersionForm(m,module);
 assert.deepEqual(JSON.parse(await f.get('metadata').text()),m);
 assert.deepEqual(Buffer.from(await f.get('index.js').arrayBuffer()),module);
 assert.throws(()=>staticRetentionMetadata({...setup,configuration:{...setup.configuration,other:'unsafe-default'}}));
 assert.throws(()=>staticRetentionMetadata({...setup,configuration:{...setup.configuration,assets:{run_worker_first:false}}}));
});
test('an unverified latest upload cannot inherit from the active release by assumption',()=>{
 const active=[{version_id:incumbent,percentage:100}], latest='a0667ea8-487c-496d-b92e-aab38e6e997f';
 assert.throws(()=>assertMainRetentionSource({active,latest}));
 const evidence={kind:'provider-verified-asset-set',latest,incumbent,incumbentSet:'syntheticassetsetA',latestSet:'syntheticassetsetB'};
 assert.throws(()=>assertMainRetentionSource({active,latest,evidence}));
 assert.equal(assertMainRetentionSource({active,latest,evidence:{...evidence,latestSet:evidence.incumbentSet}}),true);
});
test('complete reconstruction requires every exact known file, not a subset',async t=>{
 const temp=await mkdtemp(join(tmpdir(),'psk-inventory-unit-'));t.after(()=>rm(temp,{recursive:true,force:true}));
 await writeFile(join(temp,'a.txt'),'a');await writeFile(join(temp,'b.txt'),'b');
 const inventory=await fingerprintAssetTree(temp);
 await proveReconstructedTree(temp,inventory);
 await unlink(join(temp,'b.txt'));
 await assert.rejects(()=>proveReconstructedTree(temp,inventory));
 await writeFile(join(temp,'b.txt'),'changed');
 await assert.rejects(()=>proveReconstructedTree(temp,inventory));
});
test('offline fixture distinguishes active A, latest B, and no/partial/mixed retention; unsigned requests fail closed',async t=>{
 const temp=await mkdtemp(join(tmpdir(),'psk-probe-unit-'));t.after(()=>rm(temp,{recursive:true,force:true}));
 const dir=join(temp,'probe');
 execFileSync(process.execPath,['scripts/prepare-static-asset-retention.mjs','--prepare-fictional',dir],{stdio:'pipe'});
 const {A,B}=JSON.parse(await readFile(join(dir,'plan.json'),'utf8'));
 const observe=(s,other)=>Object.fromEntries([...Object.keys(other).map(p=>[p,{status:404}]),...Object.entries(s).map(([p,v])=>[p,{status:200,sha256:v.sha256}])]);
 assert.equal(inferRetainedSet({A,B},observe(A,B)),'A');
 assert.equal(inferRetainedSet({A,B},observe(B,A)),'B');
 assert.throws(()=>inferRetainedSet({A,B},{}));
 assert.throws(()=>inferRetainedSet({A,B},{...observe(A,B),'/b-only.txt':{status:200,sha256:B['/b-only.txt'].sha256}}));
 const fixture=(await import(pathToFileURL(join(dir,'C.mjs')).href)).default;
 const read=auth=>new Request('https://fixture.invalid/marker',auth?{headers:{authorization:auth}}:undefined);
 assert.equal((await fixture.fetch(read(),{})).status,404);
 assert.equal((await fixture.fetch(read('Bearer undefined'),{})).status,404);
 const {QA_GATE}=JSON.parse(await readFile(join(dir,'secrets.json'),'utf8'));
 const response=await fixture.fetch(read('Bearer '+QA_GATE),{QA_GATE});
 assert.equal(response.status,200);assert.equal(await response.text(),'C');
 const id='11111111-2222-4333-8444-555555555555', version=new Request('https://fixture.invalid/version',{
  headers:{authorization:'Bearer '+QA_GATE,'Cloudflare-Workers-Version-Overrides':'fixture="'+id+'"'}});
 assert.deepEqual(await (await fixture.fetch(version,{QA_GATE,QA_VERSION:{id}})).json(),{id,label:'C'});
 const anonymous=new Request(version.url,{headers:{'Cloudflare-Workers-Version-Overrides':'fixture="'+id+'"'}});
 assert.equal((await fixture.fetch(anonymous,{QA_GATE,QA_VERSION:{id}})).status,404);
});
