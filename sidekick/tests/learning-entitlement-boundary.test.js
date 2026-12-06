import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {learningLibraryAPI} from '../worker/learning-library.js';
import {studentUnits} from '../web/student-units.js';
import {learningPacks} from '../web/learning-packs.js';

test('server learning admission distinguishes Free, active members and expiry using stored state',async t=>{
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(readFileSync('drizzle/0001_clean_lilith.sql','utf8'));
 const DB={prepare:q=>({bind:(...args)=>({first:async()=>sql.prepare(q).get(...args)??null})})};
 const env={DB,ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'fictional-owner'};
 const now=Date.now(),member='fictional-member';
 const update=(paid,trial,hold)=>sql.prepare(`INSERT INTO memberships(owner_id,paid_until,trial_ends_at,risk_hold) VALUES(?,?,?,?)
   ON CONFLICT(owner_id) DO UPDATE SET paid_until=excluded.paid_until,trial_ends_at=excluded.trial_ends_at,risk_hold=excluded.risk_hold`).run(member,paid,trial,hold);
 const check=(kind,item)=>learningLibraryAPI(new Request('https://learning-fixture.example.invalid/api/learning/'+kind+'/'+item.id,
  {headers:{'oai-authenticated-user-id':member,'oai-authenticated-user-email':'fictional-member@example.invalid'}}),env);
 for(const [label,paid,trial,hold,expected] of [
  ['free',0,0,0,403],['expired paid',now-1,0,0,403],['expired trial',0,now-1,0,403],
  ['paid on hold',now+600000,0,1,403],['active paid',now+600000,0,0,200],['active trial',0,now+600000,0,200]
 ]){
  update(paid,trial,hold);
  for(const [kind,items] of [['unit',studentUnits],['pack',learningPacks]]){
   const sample=await check(kind,items[0]);
   assert.equal(sample.status,200,label+' sample '+kind);
   for(const item of items.slice(1)){
    const restricted=await check(kind,item);
    assert.equal(restricted.status,expected,label+' restricted '+item.id);
    assert.match(restricted.headers.get('cache-control'),/no-store, private/);
    const response=await restricted.json();
    if(expected===403)assert.deepEqual(Object.keys(response),['error']);
    else assert.equal(response.item.id,item.id);
   }
  }
 }
});
