import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {workspaceAPI} from '../worker/api.js';
import {exportLearningPreferences} from '../worker/learning-preferences.js';
import {createLearningPreferenceClient,scheduledRevision} from '../web/study.js';

test('disposable SQL and real route: two devices share account choices, reject a stale overwrite, preserve the workspace',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec(`PRAGMA foreign_keys=ON; CREATE TABLE accounts(id TEXT PRIMARY KEY,disabled_at INTEGER);
  CREATE TABLE workspaces(owner_id TEXT PRIMARY KEY,data TEXT);
  INSERT INTO accounts VALUES ('a',NULL),('b',NULL);
  INSERT INTO workspaces VALUES('a','original-fictional-workspace');`);
 const DB={prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args)??null})})};
 const enabled={DB,ACCOUNT_MODE:'multi',LEARNING_PREFERENCE_SYNC:'true'};
 const fixture=(id,env=enabled,origin='https://sidekick.example')=>async(path,{method,body}={})=>workspaceAPI(new Request('https://sidekick.example'+path,{
  method,body,headers:{origin,'content-type':'application/json',...(id?{'oai-authenticated-user-id':id,'oai-authenticated-user-email':'qa@example.invalid'}:{})}
 }),env);
 assert.equal((await fixture('')('/api/learning-preferences')).status,401);
 assert.equal((await fixture('a',{...enabled,LEARNING_PREFERENCE_SYNC:'false'})('/api/learning-preferences')).status,503);
 assert.equal(await exportLearningPreferences(DB,'a'),undefined);
 db.exec(readFileSync('db/learning-preferences-pilot.sql','utf8'));
 const a=createLearningPreferenceClient('a',fixture('a')),otherDevice=createLearningPreferenceClient('a',fixture('a'));
 const b=createLearningPreferenceClient('b',fixture('b'));
 await a.load(); await otherDevice.load();
 assert.equal((await a.save({goalMinutes:60,unitBookmarks:['finding-papers'],packBookmarks:['knee-oa-evidence']})).revision,1);
 await assert.rejects(otherDevice.save({goalMinutes:30}),/Changed elsewhere/);
 await assert.rejects(otherDevice.save({goalMinutes:30}),/reload/);
 assert.equal((await b.load()).goalMinutes,0);
 assert.deepEqual((await otherDevice.load(true)).unitBookmarks,['finding-papers']);
 await otherDevice.save({goalMinutes:0,unitBookmarks:[],packBookmarks:[]});
 assert.deepEqual(await exportLearningPreferences(DB,'a'),{goalMinutes:0,unitBookmarks:[],packBookmarks:[]});
 assert.equal((await fixture('a',enabled,'https://wrong.example')('/api/learning-preferences',{method:'PUT',body:'{}'})).status,403);
 for(const [patch,status] of [[{accountId:'b'},409],[{goalMinutes:99},400],[{unitBookmarks:['unknown']},400],[{packBookmarks:['knee-oa-evidence','knee-oa-evidence']},400]]){
  const body=JSON.stringify({accountId:'a',revision:2,goalMinutes:0,unitBookmarks:[],packBookmarks:[],...patch});
  assert.equal((await fixture('a')('/api/learning-preferences',{method:'PUT',body})).status,status);
 }
 assert.equal((await fixture('a')('/api/learning-preferences',{method:'PUT',body:'x'.repeat(2049)})).status,400);
 assert.equal(db.prepare('SELECT data FROM workspaces WHERE owner_id=?').get('a').data,'original-fictional-workspace');
 db.exec("UPDATE accounts SET disabled_at=1 WHERE id='a'");
 assert.equal((await fixture('a')('/api/learning-preferences')).status,401);
 await assert.rejects(otherDevice.save({goalMinutes:30}),/Changed elsewhere/);
 db.exec("DELETE FROM accounts WHERE id='a'");
 assert.equal(await exportLearningPreferences(DB,'a'),undefined);
});

test('revision suggestions use the saved last rating, skip new or reset cards and do not mutate the set',()=>{
 const cards=[
  {id:'a',rating:'again',reviewedAt:'2026-12-01T14:00:00Z'},
  {id:'b',rating:'recalled',reviewedAt:'2026-12-01T14:00:00Z'},
  {id:'c',rating:'again',reviewedAt:'2026-12-02T14:00:00Z'},
  {id:'d',rating:'unrated',reviewedAt:''},
  {id:'e',rating:'again',reviewedAt:'2026-12-03T14:00:00Z'}
 ];
 const set={id:'set',cards},time=new Date('2026-12-02T14:00:00Z');
 assert.deepEqual(scheduledRevision([set],time)[0].due,['a']);
 assert.deepEqual(scheduledRevision([set],new Date('2026-12-04T14:00:00Z'))[0].due,['a','c','b','e']);
 assert.deepEqual(set.cards.map(x=>x.id),['a','b','c','d','e']);
});

test('preference recovery requires matching acknowledgements and reloads without resending writes',async()=>{
 let puts=0,gets=0,mode='normal';
 let remote={accountId:'a',revision:2,goalMinutes:30,unitBookmarks:['finding-papers'],packBookmarks:[]};
 const client=createLearningPreferenceClient('a',async(_,{method,body})=>{
  if(method==='GET'){gets++;return Response.json(remote);}
  puts++;
  const next={...JSON.parse(body),revision:remote.revision+1};
  if(mode==='mismatch')return Response.json({...next,goalMinutes:480});
  remote=next;
  if(mode==='lost')throw new TypeError('offline');
  return Response.json(remote);
 });
 const initial=await client.load();
 initial.unitBookmarks.push('bad-mutation');
 assert.deepEqual((await client.load()).unitBookmarks,['finding-papers']);
 await client.save({goalMinutes:30});
 assert.equal(puts,0);assert.equal(gets,1);
 mode='mismatch';await assert.rejects(client.save({goalMinutes:60}),/Save not confirmed/);
 await assert.rejects(client.save({goalMinutes:60}),/reload/);
 assert.equal((await client.load(true)).goalMinutes,30);
 mode='lost';await assert.rejects(client.save({goalMinutes:60}),/Nothing will retry automatically/);
 assert.equal((await client.load(true)).goalMinutes,60);
 assert.equal(puts,2);
 remote={...remote,revision:2};
 await assert.rejects(client.load(true),/older or inconsistent/);
 await assert.rejects(client.save({goalMinutes:120}),/reload/);
 assert.equal(puts,2);
});
