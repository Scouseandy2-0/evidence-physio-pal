import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test,after} from 'node:test';
let net=0;
globalThis.fetch=()=>{net++;throw new Error('NETWORK_FORBIDDEN');};
after(()=>assert.equal(net,0,'no live fetch attempts'));
const {ACCOUNT,makeRESTTransport}=await import('../scripts/r6-fixture-rest-adapter.mjs');
const {verifyR6CPURayProjection}=await import('../scripts/r6-cpu-projection.mjs');
const {makeR6HttpBudget}=await import('../scripts/r6-fixture-http-budget.mjs');
const {dependencyClasses,reviewR6Recovery,verifyR6SourceGraph}=await import('../scripts/r6-offline-recovery-contract.mjs');
const {checkR6Hosted}=await import('../scripts/check-r6-hosted.mjs');

const sha=x=>createHash('sha256').update(x).digest('hex'),h='b'.repeat(64);
const W='9'.repeat(32),D='55555555-5555-4555-8555-555555555555';
const C='11111111-1111-4111-8111-111111111111',F='22222222-2222-4222-8222-222222222222';
const T=Date.parse('2026-01-01T12:00:00.000Z');
const scope={account:'a'.repeat(32),runId:'psk-r6-'+'e'.repeat(32),workerName:'physiosidekick-r6-qa-'+'9'.repeat(16),
 databaseName:'physiosidekick-r6-db-'+'9'.repeat(16),releaseHash:h,sourceGraphHash:h,approvalHash:h,
 openedAt:T,normalUntil:T+1000,cleanupUntil:T+10000};
const w={id:W,name:scope.workerName,tag:scope.runId};
const d={id:D,name:scope.databaseName,createdAt:new Date(T+1).toISOString()};
const objects=[['create_worker','intent',null],['create_worker','ack',w],['create_database','intent',null],['create_database','ack',d]];
const drops=[['delete_worker','intent',null],['delete_worker','ack',W],['delete_database','intent',null],['delete_database','ack',D]];
function rows(list){
 let previous='0'.repeat(64);
 return [['bind_scope','ack',sha(JSON.stringify(scope))],...list].map(([operation,stage,identity],seq)=>{
  const e={seq,previous,time:T+seq,operation,stage,identity};previous=sha(JSON.stringify(e));return {...e,digest:previous};
 });
}
const readback={account:scope.account,worker:null,database:d,observedAt:T+30,freshApprovalHash:h};
const dependencies={account:scope.account,databaseId:D,observedAt:T+20,classes:Object.fromEntries(dependencyClasses.map(k=>[k,{status:'complete_clear',evidenceHash:h}]))};
const recovery=(list,override={})=>reviewR6Recovery({scope,events:rows(list),readback,dependencies,now:T+35,...override});
test('durable restart contract keeps the exact D1 creation time and outputs review only',()=>{
 const result=recovery([...objects,...drops.slice(0,2)]);assert.deepEqual(result,{decision:'review_exact_database_cleanup',hostedAcceptance:false});
});
test('interrupted create without receipt cannot adopt or recreate',()=>assert.equal(recovery(objects.slice(0,3)).reason,'LOST_CREATE_ACK_NO_ADOPT_OR_RECREATE'));
test('interrupted delete does not repeat deletion',()=>assert.equal(recovery([...objects,...drops.slice(0,1)]).decision,'readback_only'));
test('an unknown operation label cannot become an allowed intent',()=>assert.equal(recovery([['delete_database_elsewhere','intent',null]]).reason,'OPERATION_NOT_PERMITTED'));
test('cleanup window is distinct and expires closed',()=>{assert.equal(recovery([...objects,...drops.slice(0,2)],{now:T+1450,readback:{...readback,observedAt:T+1449}}).decision,'review_exact_database_cleanup');assert.equal(recovery(objects,{now:scope.cleanupUntil}).reason,'FRESH_CLEANUP_APPROVAL_REQUIRED');});
test('database deletion cannot precede Worker removal',()=>assert.equal(recovery([...objects,...drops.slice(2,3)]).reason,'JOURNAL_TRANSITION_INVALID'));
test('mismatched account and stale ownership evidence cannot resume',()=>{
 assert.equal(recovery(objects,{readback:{...readback,account:'f'.repeat(32)}}).reason,'FRESH_READBACK_AND_APPROVAL_REQUIRED');
 assert.equal(recovery([...objects,...drops.slice(0,2)],{readback:{...readback,database:{...d,createdAt:new Date(T+2).toISOString()}}}).reason,'OWNERSHIP_MISMATCH');
 assert.equal(recovery(objects,{now:T+35,readback:{...readback,observedAt:T-1}}).reason,'FRESH_READBACK_AND_APPROVAL_REQUIRED');
});
test('unknown dependency class is not zero dependencies',()=>{
 const extra=structuredClone(dependencies);extra.classes.unrecognised={status:'complete_clear',evidenceHash:h};
 assert.equal(recovery([...objects,...drops.slice(0,2)],{dependencies:extra}).reason,'DEPENDENCY_PROOF_INCOMPLETE');
});
test('missing, old or unverified dependency receipts hold',()=>{
 const cases=[structuredClone(dependencies),structuredClone(dependencies),structuredClone(dependencies)];
 delete cases[0].classes['pages-and-retained-deployments'];cases[1].observedAt=T;cases[2].classes.dispatch.status='unknown';
 for(const dep of cases)assert.equal(recovery([...objects,...drops.slice(0,2)],{dependencies:dep}).reason,'DEPENDENCY_PROOF_INCOMPLETE');
});
test('hash chain detects event edit and forbids secret-bearing extra fields',()=>{
 const events=rows(objects);events[1].digest='d'.repeat(64);assert.equal(recovery(objects,{events}).reason,'JOURNAL_INTEGRITY_MISMATCH');
 events[1].token='fictional';assert.equal(recovery(objects,{events}).reason,'JOURNAL_INVALID');
});
test('v1-style UUID-only create receipt and out-of-window create time fail',()=>{
 for(const value of [{id:D,name:d.name},{...d,createdAt:new Date(T-1).toISOString()}]){
  const tail=[...objects.slice(0,3),['create_database','ack',value]];
  assert.equal(recovery(tail).reason,'CREATE_ACK_INVALID');
 }
});
test('only verified provider absence after complete deletion gives closure',()=>{
 assert.equal(recovery([...objects,...drops],{readback:{...readback,database:null}}).decision,'no_owned_resources_after_readback');
 assert.equal(recovery([...objects,...drops]).reason,'UNEXPECTED_RESOURCE');
});
test('exact source graph rejects unexpected import or modified bytes',()=>{
 const p='sidekick/scripts/a.mjs',bytes=Buffer.from('export {}'),expected={[p]:sha(bytes)},manifest=sha(JSON.stringify([[p,sha(bytes)]]));
 assert.equal(verifyR6SourceGraph({[p]:bytes},expected,manifest),true);
 assert.equal(verifyR6SourceGraph({[p]:Buffer.from('export default 1')},expected,manifest),false);
 assert.equal(verifyR6SourceGraph({[p]:bytes,'sidekick/scripts/b.mjs':bytes},expected,manifest),false);
 assert.equal(verifyR6SourceGraph({[p]:bytes},expected,h),false);
});
const cred={scope:{worker:w.name,databaseName:d.name,operation:w.tag,seedSQLSHA256:h},
 workerToken:'fictional-worker-secret-001',d1Token:'fictional-D1-secret-001',inventoryToken:'fictional-inventory-secret-001'};
const root='/accounts/'+ACCOUNT;
test('real transport boundary refuses worker creation, SQL POST, DELETE, arbitrary labels and caller asset credentials before send',async()=>{
 let calls=0;
 const t=makeRESTTransport({...cred,fetcher:async()=>{calls++;}});
 const examples=[
  {product:'worker',path:root+'/workers/workers',method:'POST',operation:'create_worker',body:{name:w.name,tags:[w.tag]}},
  {product:'worker',path:root+'/workers/workers/'+W,method:'DELETE',operation:'arbitrary'},
  {product:'d1',path:root+'/d1/database/'+D+'/query',method:'POST',operation:'verify_seed',body:{sql:'SELECT 1'}},
  {product:'worker',path:root+'/workers/assets/upload?base64=true',method:'POST',uploadToken:'fictional-asset-token'},
 ];
 for(const e of examples)await assert.rejects(()=>t(e),/REAL_TRANSPORT_READ_ONLY_HOLD/);
 assert.equal(calls,0);
});
test('real transport rejects cross-account and path override before send',async()=>{
 let calls=0;
 const t=makeRESTTransport({...cred,fetcher:async()=>{calls++;}});
 for(const p of ['/accounts/'+scope.account,'https://example.invalid',root+'/d1/database?page=1&per_page=100&next=https://example.invalid'])
  await assert.rejects(()=>t({path:p,product:'d1'}));
 assert.equal(calls,0);
});
test('injection-safe credentials and role-specific authorization stay out of URL and errors',async()=>{
 assert.throws(()=>makeRESTTransport({...cred,d1Token:cred.d1Token+'\r\ncanary'}),/MISSING_EXPLICIT_CREDENTIAL/);
 let packet;
 const t=makeRESTTransport({...cred,fetcher:async(url,init)=>{packet={url,init};return new Response(cred.d1Token,{status:403});}});
 await assert.rejects(()=>t({product:'d1',path:root+'/d1/database?page=1&per_page=100'}),err=>err.message==='PROVIDER_CREDENTIAL_REJECTED');
 assert.equal(packet.init.headers.authorization,'Bearer '+cred.d1Token);assert.equal(packet.init.redirect,'error');
 assert.ok(!packet.url.includes(cred.d1Token));
});
const ray1='a'.repeat(16),ray2='b'.repeat(16);
const responses=[{rayId:ray1,versionId:C},{rayId:ray2,versionId:F}];
const projected=responses.map(({rayId,versionId},i)=>({rayId,versionId,requestId:'test-request-'+i,scriptName:w.name,cpuTimeMs:i?5:0,outcome:'ok'}));
const verify=(p=projected,r=responses)=>verifyR6CPURayProjection(p,{worker:w.name,versions:{candidate:C,rollback:F},responses:r});
test('projected Ray joins to provider invocation and exact versions (never hosted acceptance)',()=>{
 const r=verify([...projected].reverse());assert.equal(r.invocations,2);assert.equal(r.roles.candidate.maxCPUms,0);assert.equal(r.hostedAcceptance,false);
 assert.equal(r.sourceProvenanceVerified,false);assert.ok(!JSON.stringify(r).includes(ray1));
});
test('duplicate Ray, guessed suffix, wrong version, missing row and raw field fail',()=>{
 for(const p of [[projected[0],projected[0]],[{...projected[0],rayId:ray1+'-LHR'},projected[1]],
  [{...projected[0],versionId:F},projected[1]],[projected[0]],[{...projected[0],requestHeaders:{}},projected[1]]])assert.throws(()=>verify(p));
});
test('non-individual CPU, wrong worker, duplicate request ID and non-ok outcomes fail',()=>{
 for(const e of [{cpuTimeMs:'3'},{cpuTimeMs:11},{cpuTimeMs:10},{cpuTimeMs:NaN},{outcome:'exceededCpu'},{scriptName:'different-worker'},{requestId:projected[1].requestId}])
  assert.throws(()=>verify([{...projected[0],...e},projected[1]]));
});
const inert='https://fixture.example.invalid/';
test('oversized fixture response and overall request limit stop without retry',async()=>{
 let calls=0;
 const b=makeR6HttpBudget(async()=>{calls++;return new Response('abcdef');},{maxResponse:5});
 await assert.rejects(()=>b(inert,{}),/FIXTURE_HTTP_SIZE_HOLD/);
 await assert.rejects(()=>b(inert,{}),/FIXTURE_HTTP_BUDGET_HOLD/);assert.equal(calls,1);
});
test('timed-out synthetic transport that ignores abort cannot return a pass',async()=>{
 const b=makeR6HttpBudget(()=>new Promise(()=>{}),{requestMs:10});
 await assert.rejects(()=>b(inert,{}),/FIXTURE_HTTP_TIMEOUT_HOLD/);
});
test('JSON parse failures contain no returned body',async()=>{
 const b=makeR6HttpBudget(async()=>new Response('fictional-secret-canary'));
 await assert.rejects(() => Promise.resolve(b(inert,{})).then(r=>r.json()),e=>e.message==='FIXTURE_HTTP_JSON_HOLD');
});
test('bounded fixture checker sends renamed header and retains manual redirect behavior',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'r6-fictional-offline-'));
 try{
  await writeFile(join(folder,'client.json'),JSON.stringify({host:'https://'+w.name+'.theconfidentphysio.workers.dev',token:'fictional-header-value',gate:'fictional',accounts:[{email:'example@example.invalid',password:'fictional'}]}));
  await writeFile(join(folder,'release.json'),'{}');
  let sent=0;
  await assert.rejects(()=>checkR6Hosted(folder,{fetcher:async(_url,opt)=>{
   assert.equal(opt.headers.get('x-sidekick-qa-token'),'fictional-header-value');assert.equal(opt.headers.has('x-sidekick-qa'),false);
   assert.equal(opt.redirect,'manual');sent++;return new Response(null,{status:400});
  }}));
  assert.equal(sent,1);
 }finally{await rm(folder,{recursive:true,force:true});}
});
test('wrapper template checks exact new QA header and strips both names before forwarding',async()=>{
 const source=await readFile(new URL('../scripts/prepare-r6-hosted-fixture.mjs',import.meta.url),'utf8');
 assert.match(source,/match\(req\.headers\.get\('x-sidekick-qa-token'\)/);
 assert.match(source,/h\.delete\('x-sidekick-qa-token'\);h\.delete\('x-sidekick-qa'\);.*\n[^]*?headers:h,body:req\.body/);
});

const {withR6PrivateJournal}=await import('../scripts/r6-private-recovery-journal.mjs');
const {appendFile,realpath,symlink}=await import('node:fs/promises');
async function privateFolder(fn){
 const folder=await realpath(await mkdtemp(join(tmpdir(),'r6-recovery-offline-')));
 try{return await fn(folder);}finally{await rm(folder,{recursive:true,force:true});}
}
test('fsynced fictional journal can be closed and reopened with exact D1 identity; reopen cannot create',()=>privateFolder(async folder=>{
 let tick=T;const input={folder,scope,now:()=>tick};
 await withR6PrivateJournal({...input,mode:'create'},async j=>{
  for(const [op,stage,x] of objects){tick++;await j.append(op,stage,x);}
 });
 let seen;
 await assert.rejects(()=>withR6PrivateJournal({...input,mode:'reopen'},async j=>{
  seen=j.snapshot().at(-1).identity;
  await j.append('create_worker','intent',null);
 }),/LOCAL_JOURNAL_APPEND_HOLD/);
 assert.deepEqual(seen,d);
}));
test('second process or open attempt cannot steal an active journal lock',()=>privateFolder(async folder=>{
 const input={folder,scope,now:()=>T};
 await withR6PrivateJournal({...input,mode:'create'},async j=>{
  await assert.rejects(()=>withR6PrivateJournal({...input,mode:'reopen'},async()=>assert.fail()),e=>e.code==='EEXIST');
  assert.equal(j.snapshot().length,1);
 });
}));
test('reopen rejects torn and secret-bearing malformed journals without printing content',()=>privateFolder(async folder=>{
 const input={folder,scope,now:()=>T};
 await withR6PrivateJournal({...input,mode:'create'},async()=>{});
 const file=join(folder,'recovery-v2.jsonl');
 await appendFile(file,'fictional-secret-canary');
 await assert.rejects(()=>withR6PrivateJournal({...input,mode:'reopen'},async()=>assert.fail()),e=>e.message==='LOCAL_JOURNAL_TORN_HOLD');
 await appendFile(file,'\n');
 await assert.rejects(()=>withR6PrivateJournal({...input,mode:'reopen'},async()=>assert.fail()),e=>e.message==='LOCAL_JOURNAL_JSON_HOLD');
}));
test('reopen refuses a symlink instead of reading its target',()=>privateFolder(async folder=>{
 await writeFile(join(folder,'other'),'fictional-canary',{mode:0o600});
 await symlink(join(folder,'other'),join(folder,'recovery-v2.jsonl'));
 await assert.rejects(()=>withR6PrivateJournal({folder,scope,now:()=>T,mode:'reopen'},async()=>assert.fail()),e=>e.code==='ELOOP');
}));
