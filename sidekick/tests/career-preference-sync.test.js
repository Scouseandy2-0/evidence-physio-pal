import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {workspaceAPI} from '../worker/api.js';
import {exportCareerPreference} from '../worker/career-preferences.js';
import {createCareerPreferenceClient} from '../web/career-pathways.js';
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec("PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,disabled_at INTEGER); INSERT INTO accounts VALUES('a',NULL),('b',NULL); CREATE TABLE workspaces(owner_id TEXT PRIMARY KEY,data TEXT); INSERT INTO workspaces VALUES('a','fictional-original');");
 const DB={prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args)??null})})};
 const env={DB,ACCOUNT_MODE:'multi',CAREER_PREFERENCE_SYNC:'true'};
 const send=(id,environment=env,origin='https://sidekick.example')=>async(path,{method='GET',body,headers={}}={})=>workspaceAPI(new Request('https://sidekick.example'+path,{method,body,headers:{origin,'content-type':'application/json',...(id?{'oai-authenticated-user-id':id,'oai-authenticated-user-email':'fictional@example.invalid'}:{}),...headers}}),environment);
 const schema=()=>db.exec(readFileSync('db/career-preferences-pilot.sql','utf8'));
 return {db,DB,env,send,schema};
}
test('career sync is independently off before database access, without changing existing workspace routes',async t=>{
 const {send,env,DB}=fixture(t);
 assert.equal((await send('')('/api/career-preference')).status,401);
 for(const patch of [{CAREER_PREFERENCE_SYNC:'false'},{ACCOUNT_MODE:'single'},{CAREER_PREFERENCE_SYNC:undefined}]){
  const response=await send('a',{...env,...patch,DB:{prepare(){throw Error('Must not touch storage');}}})('/api/career-preference');
  assert.equal(response.status,503);assert.equal((await response.json()).code,'CAREER_SYNC_DISABLED');
 }
 assert.equal(await exportCareerPreference(DB,'a'),undefined);
});
test('two real SQLite-backed devices sync, conflict, explicitly reload and persist a clear tombstone',async t=>{
 const {schema,send,DB,db,env}=fixture(t);schema();
 const a=createCareerPreferenceClient('a',send('a')),device=createCareerPreferenceClient('a',send('a')),b=createCareerPreferenceClient('b',send('b'));
 assert.deepEqual(await a.load(),{accountId:'a',choice:'',revision:0});await device.load();
 assert.equal((await a.save('student')).revision,1);
 await assert.rejects(device.save('advanced'),/Changed elsewhere/);
 await assert.rejects(device.save('professional'),/reload/);
 assert.equal((await b.load()).choice,'');assert.equal((await device.load(true)).choice,'student');
 assert.equal((await device.save('')).revision,2);
 await assert.rejects(a.save('professional'),/Changed elsewhere/);
 assert.deepEqual(await exportCareerPreference(DB,'a'),{careerPathway:null});
 assert.equal((await send('a',{...env,CAREER_PREFERENCE_SYNC:'false'})('/api/career-preference')).status,503);
 assert.deepEqual(await exportCareerPreference(DB,'a'),{careerPathway:null});
 assert.equal(db.prepare('SELECT data FROM workspaces WHERE owner_id=?').get('a').data,'fictional-original');
 db.exec("UPDATE accounts SET disabled_at=1 WHERE id='a'");
 assert.equal((await send('a')('/api/career-preference')).status,401);
 db.exec("DELETE FROM accounts WHERE id='a'");
 assert.equal(await exportCareerPreference(DB,'a'),undefined);
});
test('career endpoint rejects foreign account, origin, oversized data and unknown choices without writes',async t=>{
 const {schema,send,db}=fixture(t);schema();
 const put=(patch,options={})=>send('a')('/api/career-preference',{method:'PUT',body:JSON.stringify({accountId:'a',choice:'student',revision:0,...patch}),...options});
 for(const [patch,status] of [[{accountId:'b'},409],[{choice:'owner'},400],[{choice:{role:'student'}},400],[{revision:-1},400],[{revision:Number.MAX_SAFE_INTEGER-1},400],[{secret:'must-not-store'},400]])assert.equal((await put(patch)).status,status);
 assert.equal((await send('a',undefined,'https://foreign.example')('/api/career-preference',{method:'PUT',body:'{}'})).status,403);
 assert.equal((await put({},{headers:{'content-type':'text/plain'}})).status,415);
 assert.equal((await put({},{body:'x'.repeat(513)})).status,400);
 assert.equal((await send('a')('/api/career-preference',{method:'DELETE'})).status,405);
 assert.equal(db.prepare('SELECT count(*) AS n FROM account_career_preferences').get().n,0);
});
test('lost acknowledgement requires readback and never automatically replays a write',async()=>{
 let remote={accountId:'a',choice:'',revision:0},puts=0,lose=false;
 const client=createCareerPreferenceClient('a',async(_,{method,body})=>{
  if(method==='GET')return Response.json(remote);
  puts++;remote={...JSON.parse(body),revision:remote.revision+1};
  if(lose)throw TypeError('offline');return Response.json(remote);
 });
 await client.load();assert.equal(puts,0);lose=true;
 await assert.rejects(client.save('advanced'),/nothing retries automatically/);
 await assert.rejects(client.save('student'),/reload/);assert.equal(puts,1);
 assert.equal((await client.load(true)).choice,'advanced');assert.equal(puts,1);
 remote={...remote,revision:0};await assert.rejects(client.load(true),/did not match/);
});
test('mismatched acknowledgements and late replies after account disposal cannot become current choices',async()=>{
 let release,mode='normal';
 const client=createCareerPreferenceClient('a',async(_,{method,body})=>{
  if(mode==='late')return new Promise(resolve=>{release=()=>resolve(Response.json({accountId:'a',choice:'advanced',revision:3}));});
  if(method==='GET')return Response.json({accountId:'a',choice:'',revision:0});
  return Response.json({...JSON.parse(body),accountId:mode==='foreign'?'b':'a',choice:'professional',revision:1});
 });
 await client.load();mode='foreign';await assert.rejects(client.save('student'),/did not match/);assert.equal(client.peek(),null);
 mode='late';const loading=client.load(true);client.dispose();release();
 await assert.rejects(loading,/visit ended/);assert.equal(client.peek(),null);await assert.rejects(client.load(),/visit ended/);
});
