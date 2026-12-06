import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {WorkspaceSync} from '../web/sync.js';
import {emptyWorkspace} from '../web/workspace-data.js';
import {workspaceAPI} from '../worker/api.js';

const cacheKey='physiosidekick.account.fixture-owner';
const origin='https://sync-fixture.example.invalid';
const dataFor=id=>({...emptyWorkspace(),reflections:[{
 id,date:'2026-12-05',minutes:15,kind:'Reading',title:'Fictional reflection',learning:'Practice note',action:'Revisit'
}]});
function memory(){
 const rows=new Map();
 return {getItem:key=>rows.get(key)??null,setItem:(key,value)=>rows.set(key,value),removeItem:key=>rows.delete(key)};
}
function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 for(const name of readdirSync('drizzle').filter(s=>s.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+name,'utf8'));
 const DB={prepare(sql){return{bind(...args){return{async first(){return db.prepare(sql).get(...args)??null;}};}};}};
 const writes=[];
 const fetcher=async(path,options)=>{
  if(options.method==='PUT')writes.push(JSON.parse(options.body));
  const headers={...options.headers,origin,'oai-authenticated-user-id':'fixture-owner','oai-authenticated-user-email':'fixture-owner@example.invalid'};
  return workspaceAPI(new Request(origin+path,{...options,headers}),{DB,PLUS_OWNER_EMAILS:'fixture-owner@example.invalid'});
 };
 const client=(storage=memory(),override=fetcher)=>{
  let records;
  const sync=new WorkspaceSync({storage,fetcher:override,onData:data=>{records=data;},onStatus:()=>{},delay:60000});
  t.after(()=>clearTimeout(sync.timer));
  return {sync,storage,get records(){return records;}};
 };
 return {client,writes,fetcher};
}

test('editing a reloaded conflict keeps the original cache revision and cannot silently overwrite another device',async t=>{
 const f=fixture(t),storage=memory();
 const phone=f.client(storage,(path,options)=>options.method==='PUT'?Promise.reject(Error('Simulated offline')):f.fetcher(path,options));
 const mac=f.client();
 await phone.sync.init(); await mac.sync.init();
 phone.sync.queue(dataFor('phone-offline')); await phone.sync.flush();
 assert.equal(phone.sync.status,'offline');
 mac.sync.queue(dataFor('mac-newer')); await mac.sync.flush();
 const reload=f.client(storage);
 await reload.sync.init();
 assert.equal(reload.sync.status,'conflict');assert.equal(reload.sync.revision,1);
 assert.equal(reload.sync.queue(dataFor('phone-edited-in-conflict')),true);
 assert.equal(JSON.parse(storage.getItem(cacheKey)).revision,0);
 const reopened=f.client(storage);
 await reopened.sync.init();
 assert.equal(reopened.sync.status,'conflict');
 assert.equal(reopened.sync.pending.reflections[0].id,'phone-edited-in-conflict');
 assert.equal(f.writes.length,1);
 await mac.sync.refresh();assert.equal(mac.records.reflections[0].id,'mac-newer');
 // Explicit combination can use the newly verified base and keep both copies.
 await reopened.sync.combine();
 assert.equal(reopened.sync.status,'saved');
 await mac.sync.refresh();assert.deepEqual(mac.records.reflections.map(r=>r.id),['mac-newer','phone-edited-in-conflict']);
});
test('falsy malformed cached snapshots cannot become a misleading no-work or saved state',async t=>{
 const f=fixture(t);
 for(const field of ['pending','invalidPending']){
  for(const invalid of [false,0,'']){
   const storage=memory(),raw=JSON.stringify({revision:0,[field]:invalid});
   storage.setItem(cacheKey,raw);
   const reopened=f.client(storage);
   await reopened.sync.init();
   assert.equal(reopened.sync.status,'error');assert.equal(reopened.sync.recoveryRequired,true);
   assert.equal(reopened.sync.invalidPending.rawDeviceCache,raw);
   assert.equal(reopened.sync.queue(dataFor('unrelated-edit')),false);
   const last=f.client(storage);
   await last.sync.init();assert.equal(last.sync.invalidPending.rawDeviceCache,raw);
   assert.equal(await last.sync.replaceRecords('account',{revision:last.sync.revision,sequence:last.sync.sequence}),true);
   assert.equal(last.sync.status,'saved');assert.equal(last.sync.recoveryRequired,false);
  }
 }
 assert.deepEqual(f.writes,[]);
});

test('an acknowledged save advances only to that write, never to a competing device revision',async t=>{
 const f=fixture(t);
 let began,release;
 const started=new Promise(r=>{began=r;});
 const hold=new Promise(r=>{release=r;});
 let first=true;
 const phone=f.client(memory(),async(path,options)=>{
  const response=await f.fetcher(path,options);
  if(options.method==='PUT'&&first){
   first=false;began();await hold;
  }
  return response;
 });
 await phone.sync.init();
 phone.sync.queue(dataFor('phone-first'));
 const saving=phone.sync.flush();
 await started;
 phone.sync.queue(dataFor('phone-second'));
 const mac=f.client();
 await mac.sync.init();
 assert.equal(mac.sync.revision,1);
 mac.sync.queue(dataFor('mac-newer'));await mac.sync.flush();
 release();await saving;
 assert.equal(f.writes.at(-1).revision,1);
 assert.equal(phone.sync.status,'conflict');
 assert.equal(JSON.parse(phone.storage.getItem(cacheKey)).revision,1);
 const reload=f.client(phone.storage);await reload.sync.init();
 assert.equal(reload.sync.status,'conflict');assert.equal(reload.sync.pending.reflections[0].id,'phone-second');
 await mac.sync.refresh();assert.equal(mac.records.reflections[0].id,'mac-newer');
});

test('recovering a corrected backup preserves valid pending work from before the invalid edit',async t=>{
 const f=fixture(t),storage=memory(),phone=f.client(storage);
 await phone.sync.init();
 phone.sync.queue(dataFor('prior-valid-pending'));
 const invalid=dataFor('later-invalid');
 invalid.reflections[0].date='invalid';
 assert.equal(phone.sync.queue(invalid),false);
 const reopened=f.client(storage);
 await reopened.sync.init();
 assert.equal(reopened.sync.status,'error');
 assert.equal(reopened.sync.pending.reflections[0].id,'prior-valid-pending');
 assert.equal(reopened.sync.invalidPending.reflections[0].id,'later-invalid');
 await reopened.sync.flush();assert.deepEqual(f.writes,[]);
 await reopened.sync.combine(dataFor('corrected-import'),true,false);
 assert.equal(reopened.sync.status,'saved');
 const account=f.client();await account.sync.init();
 assert.deepEqual(account.records.reflections.map(r=>r.id),['prior-valid-pending','corrected-import']);
});

test('reload confirms an identical committed copy after the connection lost the acknowledgement',async t=>{
 const f=fixture(t),storage=memory();
 const phone=f.client(storage,async(path,options)=>{
  const response=await f.fetcher(path,options);
  if(options.method==='PUT'){assert.equal(response.status,200);throw Error('Connection dropped before response');}
  return response;
 });
 await phone.sync.init();
 phone.sync.queue(dataFor('committed-before-timeout'));
 await phone.sync.flush();
 assert.equal(phone.sync.status,'offline');
 assert.equal(JSON.parse(storage.getItem(cacheKey)).revision,0);
 const reopened=f.client(storage);
 await reopened.sync.init();
 assert.equal(reopened.sync.status,'saved');
 assert.equal(reopened.sync.pending,null);
 assert.equal(reopened.records.reflections[0].id,'committed-before-timeout');
 assert.equal(JSON.parse(storage.getItem(cacheKey)).pending,null);
 assert.equal(f.writes.length,1);
});

test('same-account connection check cannot replace a newer confirmed workspace with an older read',async t=>{
 const f=fixture(t);
 let stale;
 const phone=f.client(memory(),async(path,options)=>{
  if(stale&&options.method==='GET')return Response.json(stale);
  return f.fetcher(path,options);
 });
 await phone.sync.init();
 stale=await (await f.fetcher('/api/workspace',{method:'GET'})).json();
 phone.sync.queue(dataFor('newer-confirmed'));
 await phone.sync.flush();
 await phone.sync.init();
 assert.equal(phone.sync.status,'offline');
 assert.equal(phone.sync.revision,1);
 assert.equal(f.writes.length,1);
});
