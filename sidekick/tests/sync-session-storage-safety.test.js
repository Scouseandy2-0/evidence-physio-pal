import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {WorkspaceSync} from '../web/sync.js';
import {emptyWorkspace} from '../web/workspace-data.js';
import {workspaceAPI} from '../worker/api.js';

const origin='https://sync-safety.example.invalid';
const key=owner=>'physiosidekick.account.'+owner;
const record=id=>({...emptyWorkspace(),reflections:[{
 id,date:'2026-12-05',minutes:12,title:'Fictional learning',kind:'Reading',learning:'Example only',action:'Review'
}]});
const confirmation=sync=>({revision:sync.revision,sequence:sync.sequence});
function fixture(t){
 const rows=new Map(),writes=[];
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 for(const name of readdirSync('drizzle').filter(s=>s.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+name,'utf8'));
 const DB={prepare(sql){return{bind(...args){return{async first(){return db.prepare(sql).get(...args)??null;}};}};}};
 const state={owner:'owner-a',failRead:false,failWrite:false,failCleanup:false};
 const storage={
  getItem(k){if(state.failRead&&k===key(state.owner))throw Error('Simulated temporary read failure');return rows.get(k)??null;},
  setItem(k,v){if(state.failWrite)throw Error('Simulated storage quota'); rows.set(k,v);},
  removeItem(k){if(state.failCleanup)throw Error('Simulated cleanup failure');rows.delete(k);}
 };
 let data;
 async function fetcher(path,options){
  const {owner}=state,email=owner+'@example.invalid';
  if(options.method==='PUT')writes.push(JSON.parse(options.body));
  return workspaceAPI(new Request(origin+path,{...options,headers:{...options.headers,origin,
   'oai-authenticated-user-id':owner,'oai-authenticated-user-email':email}}),{DB,PLUS_OWNER_EMAILS:email});
 }
 const sync=new WorkspaceSync({storage,fetcher,onData:x=>{data=x;},onStatus:()=>{},delay:60000});
 t.after(()=>clearTimeout(sync.timer));
 return {sync,rows,writes,state,fetcher,get data(){return data;}};
}
function pauseNextRead(f){
 let enter,release;
 const started=new Promise(resolve=>{enter=resolve;});
 const gate=new Promise(resolve=>{release=resolve;});
 let first=true;
 f.sync.fetcher=async(path,options)=>{
  if(first&&options.method==='GET'){first=false;enter();await gate;}
  return f.fetcher(path,options);
 };
 return {started,release};
}

test('delayed refresh under a different verified account hides the old pending copy without losing unpersisted work',async t=>{
 const f=fixture(t);
 await f.sync.init();
 const {started,release}=pauseNextRead(f),refreshing=f.sync.refresh();
 await started;
 f.state.failWrite=true;
 f.sync.queue(record('unsaved-owner-a'));
 assert.equal(f.rows.has(key('owner-a')),false);
 f.state.owner='owner-b';release();await refreshing;
 assert.equal(f.sync.account,null);assert.equal(f.sync.pending,null);assert.equal(f.sync.invalidPending,null);
 assert.deepEqual(f.data,emptyWorkspace());assert.deepEqual(f.writes,[]);
 f.state.failWrite=false;
 await f.sync.init();assert.equal(f.sync.account.id,'owner-b');
 assert.equal(f.sync.pending,null);assert.deepEqual(f.data,emptyWorkspace());assert.deepEqual(f.writes,[]);
 f.state.owner='owner-a';
 await f.sync.init();
 assert.equal(f.sync.status,'saved');
 assert.equal(f.data.reflections[0].id,'unsaved-owner-a');
 assert.deepEqual(f.writes.map(x=>x.accountId),['owner-a']);
});
test('a merge read for a different account cannot expose or upload the old recovery state',async t=>{
 const f=fixture(t);
 await f.sync.init();
 f.sync.queue(record('owner-a-before-switch'));
 f.state.owner='owner-b';
 await f.sync.combine();
 assert.equal(f.sync.account,null);assert.deepEqual(f.data,emptyWorkspace());
 assert.equal(f.sync.pending,null);assert.deepEqual(f.writes,[]);
 assert.equal(JSON.parse(f.rows.get(key('owner-a'))).pending.reflections[0].id,'owner-a-before-switch');
});
test('when an inactive tab copy and a later same-account disk copy differ, both are held for review',async t=>{
 const f=fixture(t);
 await f.sync.init();
 const {started,release}=pauseNextRead(f),refreshing=f.sync.refresh();
 await started;f.state.failWrite=true;
 f.sync.queue(record('memory-only'));
 f.state.owner='owner-b';release();await refreshing;await f.sync.init();
 f.state.failWrite=false;
 const durable=JSON.stringify({revision:0,pending:record('new-disk-copy'),invalidPending:null});
 f.rows.set(key('owner-a'),durable);
 f.state.owner='owner-a';await f.sync.init();
 assert.equal(f.sync.status,'error');assert.equal(f.sync.recoveryRequired,true);assert.deepEqual(f.data,emptyWorkspace());
 assert.equal(f.sync.pending,null);assert.equal(f.sync.invalidPending.rawDeviceCache,durable);
 assert.equal(f.sync.invalidPending.inTabDeviceCache.pending.reflections[0].id,'memory-only');
 assert.deepEqual(f.writes,[]);
});
test('unreadable recovery storage is not overwritten; retry loads the original pending snapshot',async t=>{
 const f=fixture(t),cache=JSON.stringify({revision:0,pending:record('earlier-work'),invalidPending:null});
 f.rows.set(key('owner-a'),cache);
 f.state.failRead=true;
 await f.sync.init();
 assert.equal(f.sync.status,'error');assert.equal(f.sync.recoveryRequired,true);assert.equal(f.sync.cacheFailed,true);
 assert.deepEqual(f.data,emptyWorkspace());
 assert.equal(f.sync.queue(record('unrelated-edit')),false);
 await f.sync.combine(record('unrelated-import'),true);
 assert.equal(await f.sync.replaceRecords('account',confirmation(f.sync)),false);
 assert.deepEqual(f.writes,[]);assert.equal(f.rows.get(key('owner-a')),cache);
 f.state.failRead=false;
 await f.sync.refresh();
 assert.equal(f.sync.status,'saved');assert.equal(f.sync.recoveryRequired,false);assert.equal(f.sync.cacheFailed,false);
 assert.equal(f.data.reflections[0].id,'earlier-work');
 assert.deepEqual(f.writes.map(x=>x.workspace.reflections[0].id),['earlier-work']);
});
test('transient cache-write warning clears after a successful cache write but does not hide uncertain clear cleanup',async t=>{
 const f=fixture(t);
 await f.sync.init();f.state.failWrite=true;
 f.sync.queue(record('first'));assert.equal(f.sync.cacheFailed,true);
 await f.sync.flush();assert.equal(f.sync.status,'saved');assert.equal(f.sync.cacheFailed,true);
 f.state.failWrite=false;
 f.sync.queue(record('second'));assert.equal(f.sync.cacheFailed,false);
 await f.sync.flush();
 f.state.failCleanup=true;
 assert.equal(await f.sync.replaceRecords('clear',confirmation(f.sync)),true);
 assert.equal(f.sync.cacheFailed,true);
 f.state.failCleanup=false;
 f.sync.queue(record('new-learning'));await f.sync.flush();
 assert.equal(f.sync.cacheFailed,true);
});

test('same-account reconnect preserves memory-only changes when browser storage is temporarily full',async t=>{
 const f=fixture(t);
 await f.sync.init();
 f.state.failWrite=true;
 f.sync.queue(record('memory-only-reconnect'));
 assert.equal(f.sync.cacheFailed,true);
 assert.equal(f.rows.has(key('owner-a')),false);
 await f.sync.init();
 assert.equal(f.sync.status,'saved');
 assert.equal(f.data.reflections[0].id,'memory-only-reconnect');
 assert.deepEqual(f.writes.map(x=>x.workspace.reflections[0].id),['memory-only-reconnect']);
});

test('same-account reconnect holds a different durable copy and open-tab copy without uploading either',async t=>{
 const f=fixture(t);
 await f.sync.init();
 f.sync.queue(record('disk-copy'));
 const durable=f.rows.get(key('owner-a'));
 f.state.failWrite=true;
 f.sync.queue(record('newer-memory-copy'));
 await f.sync.init();
 assert.equal(f.sync.status,'error');
 assert.deepEqual(f.writes,[]);
 assert.equal(f.sync.invalidPending.rawDeviceCache,durable);
 assert.equal(f.sync.invalidPending.inTabDeviceCache.pending.reflections[0].id,'newer-memory-copy');
 const held=structuredClone(f.sync.invalidPending);
 await f.sync.init();
 assert.deepEqual(f.sync.invalidPending,held);
 assert.deepEqual(f.writes,[]);
 assert.deepEqual(f.data,emptyWorkspace());
});

test('unparseable disk text and pending in-tab workspace both survive reconnect for recovery',async t=>{
 const f=fixture(t);
 await f.sync.init();
 f.state.failWrite=true;
 f.sync.queue(record('open-tab-copy'));
 f.rows.set(key('owner-a'),'{damaged disk copy');
 await f.sync.init();
 assert.equal(f.sync.status,'error');
 assert.equal(f.sync.invalidPending.rawDeviceCache,'{damaged disk copy');
 assert.equal(f.sync.invalidPending.inTabDeviceCache.pending.reflections[0].id,'open-tab-copy');
 assert.equal(f.sync.pending,null);
 assert.deepEqual(f.writes,[]);
});

test('repeated import through account sync retains one copy of the conflicting reflection',async t=>{
 const f=fixture(t);
 await f.sync.init();
 const account=record('same-reflection');
 account.reflections[0].learning='Account notes';
 f.sync.queue(account);
 await f.sync.flush();
 const backup=record('same-reflection');
 backup.reflections[0].learning='Different backup notes';
 await f.sync.combine(backup,true,false);
 assert.equal(f.sync.status,'saved');
 assert.equal(f.data.reflections.length,2);
 const first=structuredClone(f.data);
 await f.sync.combine(backup,true,false);
 assert.equal(f.sync.status,'saved');
 assert.deepEqual(f.data,first);
 assert.deepEqual(f.writes.at(-1).workspace,first);
});
