import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {workspaceAPI} from '../worker/api.js';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {WorkspaceSync} from '../web/sync.js';
import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';
import {workspaceCapacity,workspaceStorageLimit,workspaceRequestLimit,utf8Bytes,storageWriteAllowed} from '../web/workspace-capacity.js';
const at='2026-12-01T12:00:00.000Z';
function sized(bytes,unicode=false){
 const w=validateWorkspace({...emptyWorkspace(),saved:Array.from({length:30},(_,i)=>({id:'MED:'+String(999900000+i),pmid:String(999900000+i),title:'Fictional capacity '+i,abstract:'x'.repeat(30000)}))});
 if(unicode)w.saved[29].notes='🦊中文\\"\n';
 let left=bytes-workspaceCapacity(w).bytes;
 for(const p of w.saved){const add=Math.min(left,80000-p.abstract.length);p.abstract+='x'.repeat(add);left-=add;}
 assert.equal(left,0);assert.equal(workspaceCapacity(w).bytes,bytes);return w;
}
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());for(const n of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+n,'utf8'));
 const DB={prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)||null;}};}};}};
 const env={DB,PLUS_OWNER_EMAILS:'qa@example.invalid'};
 const request=(w,revision=0,extra={},owner='qa')=>new Request('https://example.invalid/api/workspace',{method:'PUT',headers:{origin:'https://example.invalid','content-type':'application/json','oai-authenticated-user-id':owner,'oai-authenticated-user-email':'qa@example.invalid'},body:JSON.stringify({workspace:w,accountId:owner,revision,...extra})});
 const save=(...args)=>workspaceAPI(request(...args),env);
 const get=()=>db.prepare('SELECT * FROM workspaces WHERE owner_id=?').get('qa');
 return {db,env,save,get,request};
}
for(const unicode of [false,true])test('capacity exact ±1 normalized UTF-8 boundaries '+(unicode?'Unicode/escapes':'ASCII'),async t=>{
 const f=fixture(t);
 for(const [bytes,revision,status] of [[workspaceStorageLimit-1,0,200],[workspaceStorageLimit,1,200],[workspaceStorageLimit+1,2,413]]){
  const before=f.get(),response=await f.save(sized(bytes,unicode),revision);
  assert.equal(response.status,status);
  if(status===413){assert.equal((await response.json()).code,'WORKSPACE_CAPACITY');assert.deepEqual(f.get(),before);}
  else assert.equal(utf8Bytes(f.get().data),bytes);
 }
});
test('capacity oversized legacy records remain readable, editable without growth and reducible in stages',async t=>{
 const f=fixture(t),w=sized(1950000,true);
 f.db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run('qa',JSON.stringify(w),1,at);
 assert.equal((await f.save(w,1)).status,200);
 assert.equal((await f.save(sized(1949999,true),2)).status,200);
 const before=f.get();assert.equal((await f.save(sized(1950001,true),3)).status,413);assert.deepEqual(f.get(),before);
 assert.equal((await f.save(sized(1800000),3)).status,200);
 const read=await workspaceAPI(new Request('https://example.invalid/api/workspace',{headers:{'oai-authenticated-user-id':'qa','oai-authenticated-user-email':'qa@example.invalid'}}),f.env);
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup((await read.json()).workspace)),JSON.parse(f.get().data));
 assert.equal(storageWriteAllowed('x'.repeat(1999999),'x'.repeat(2000000),'qa',at),false);
});
test('capacity independent request cap, streamed bounds and normalization do not change owner/stale/quota guards',async t=>{
 const f=fixture(t),w=sized(workspaceStorageLimit);
 assert.equal((await f.save(w,0,{ignoredPadding:'x'.repeat(50000)})).status,200);
 const before=f.get();assert.equal((await f.save(w,0)).status,409);assert.deepEqual(f.get(),before);
 assert.equal((await f.save(w,1,{accountId:'foreign'})).status,409);
 const body=JSON.stringify({workspace:emptyWorkspace(),revision:0,accountId:'qa',pad:''});
 for(const extra of [-1,0,1]){
  const req=f.request(emptyWorkspace());
  const text=body.replace('"pad":""','"pad":"'+'x'.repeat(workspaceRequestLimit-utf8Bytes(body)+extra)+'"');
  const response=await workspaceAPI(new Request(req,{body:text}),f.env);
  assert.equal(response.status,extra===1?413:409); // existing row, revision 0 after body accepted
 }
 const free={...f.env,PLUS_OWNER_EMAILS:''};const added=structuredClone(w);added.saved[0].id='MED:999900999';added.saved[0].pmid='999900999';assert.equal((await workspaceAPI(f.request(added,1),free)).status,402);
 assert.deepEqual(f.get(),before);
});
test('capacity 70/85/95% thresholds are exact and independent of plan',()=>{
 for(const [n,level] of [[.70,'notice'],[.85,'high'],[.95,'critical']]){
  assert.notEqual(workspaceCapacity(sized(workspaceStorageLimit*n-1)).level,level);
  assert.equal(workspaceCapacity(sized(workspaceStorageLimit*n)).level,level);
 }
});
test('capacity rejection retains pending work/cache/export across reload and isolates a different owner',async()=>{
 const cache=new Map(),storage={getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)},w=sized(workspaceStorageLimit+1,true);
 let owner='qa',writes=0;const fetcher=async(path,opts={})=>{
  if(opts.method==='PUT'){writes++;return Response.json({error:'Capacity reached. Export a backup.',code:'WORKSPACE_CAPACITY'},{status:413});}
  return Response.json({account:{id:owner},revision:1,workspace:emptyWorkspace()});
 };
 const create=()=>new WorkspaceSync({storage,fetcher,delay:60000,onData(){},onStatus(){}});
 const a=create();await a.init();assert.equal(a.queue(w),true);await a.flush();assert.equal(a.status,'capacity');assert.deepEqual(a.pending,w);
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup(a.pending)),w);assert.equal(a.revision,1);
 const b=create();await b.init();assert.equal(b.status,'capacity');assert.deepEqual(b.pending,w);
 owner='other';const c=create();await c.init();assert.equal(c.pending,null);assert.ok(cache.has('physiosidekick.account.qa'));assert.equal(writes,2);
});
