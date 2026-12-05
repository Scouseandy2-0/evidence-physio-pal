import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {privacyAPI} from '../worker/privacy.js';

const origin='https://privacy-fixture.example.invalid';
const basic='/api/privacy-requests',admin='/api/privacy-admin';
const receivedAt=Date.parse('2027-01-31T10:00:00Z');
const buildRequest=(path,owner,body,email=owner+'@example.invalid')=>new Request(origin+path,{
 method:body?'POST':'GET',
 headers:{origin,'content-type':'application/json','oai-authenticated-user-id':owner,'oai-authenticated-user-email':email},
 ...(body?{body:JSON.stringify(body)}:{})
});
function fixture(t,afterStatement=()=>{}){
 const db=new DatabaseSync(':memory:'),statements=[];
 t.after(()=>db.close());
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+file,'utf8'));
 const DB={prepare(sql){return{bind(...args){return{async first(){
  statements.push(sql);
  const row=db.prepare(sql).get(...args)??null;
  await afterStatement(sql,row,db);
  return row;
 }};}};}};
 const env={DB,PLUS_OWNER_EMAILS:'operator@example.invalid'};
 return {
  db,statements,
  submit:(owner='fixture-member',body={kind:'access'},email)=>privacyAPI(buildRequest(basic,owner,body,email),env),
  review:(id,status)=>privacyAPI(buildRequest(admin,'operator',{id,status}),env),
  member:owner=>privacyAPI(buildRequest(basic,owner),env)
 };
}
test('one write returns a stable privacy intake receipt even when closure wins before the client receives it',async t=>{
 t.mock.method(Date,'now',()=>receivedAt);
 let closeSimulated=false;
 const f=fixture(t,(sql,row,db)=>{
  if(sql.startsWith('INSERT INTO privacy_requests')&&!closeSimulated){
   assert.ok(row.id); closeSimulated=true;
   // Simulate an operator transaction winning immediately after commitment.
   db.prepare("UPDATE privacy_requests SET status='closed',closed_at=?,open_key=NULL WHERE id=?").run(receivedAt+10,row.id);
  }
 });
 const response=await f.submit();
 assert.equal(response.status,201);
 const receipt=await response.json();
 assert.equal(receipt.request.receivedAt,receivedAt);
 assert.equal(receipt.request.respondBy,'2027-02-28');
 assert.equal(receipt.alreadyOpen,false);
 assert.equal(f.statements.length,1);
 assert.match(f.statements[0],/RETURNING id,kind,status,received_at AS receivedAt/);
 const readback=await (await f.member('fixture-member')).json();
 assert.deepEqual(readback.requests.map(({id,status})=>[id,status]),[[receipt.request.id,'closed']]);
});
test('concurrent and later duplicates return one ticket with original deadline and verified contact',async t=>{
 let now=receivedAt;
 t.mock.method(Date,'now',()=>now);
 const f=fixture(t);
 const outcomes=await Promise.all([f.submit(),f.submit()]);
 assert.deepEqual(outcomes.map(r=>r.status).sort(),[200,201]);
 const [a,b]=await Promise.all(outcomes.map(r=>r.json()));
 assert.deepEqual(a.request,b.request);
 now+=24*60*60*1000;
 await f.review(a.request.id,'reviewing');
 const later=await (await f.submit('fixture-member',{kind:'access'},'changed@example.invalid')).json();
 assert.equal(later.alreadyOpen,true);
 assert.equal(later.request.respondBy,a.request.respondBy);
 assert.equal(later.request.status,'reviewing');
 assert.deepEqual(f.db.prepare('SELECT contact_email,updated_at FROM privacy_requests').all().map(row=>[row.contact_email,row.updated_at]),
  [['fixture-member@example.invalid',now]]);
});
test('invalid input and a wrong-owner key cannot receive or overwrite another request',async t=>{
 const f=fixture(t);
 for(const kind of [['access'],{toString:'access'},true])
  assert.equal((await f.submit('member-a',{kind})).status,400);
 assert.deepEqual(f.statements,[]);
 f.db.prepare('INSERT INTO privacy_requests(id,owner_id,contact_email,kind,status,received_at,updated_at,open_key) VALUES (?,?,?,?,?,?,?,?)')
  .run('privacy_fixture','member-b','member-b@example.invalid','access','received',receivedAt,receivedAt,'member-a:access');
 const result=await f.submit('member-a');
 assert.equal(result.status,503);
 assert.doesNotMatch(await result.text(),/member-b|privacy_fixture/);
 assert.equal(f.db.prepare('SELECT owner_id FROM privacy_requests').get().owner_id,'member-b');
});
test('review retries keep original activity, and stale mutations cannot reopen or re-date a closed item',async t=>{
 let now=receivedAt;
 t.mock.method(Date,'now',()=>now);
 const f=fixture(t);
 const id=(await (await f.submit()).json()).request.id;
 now+=2000;
 assert.deepEqual(await (await f.review(id,'reviewing')).json(),{updated:true});
 const firstReviewAt=now;
 now+=2000;
 assert.deepEqual(await (await f.review(id,'reviewing')).json(),{updated:false,alreadyReviewing:true});
 assert.equal(f.db.prepare('SELECT updated_at FROM privacy_requests WHERE id=?').get(id).updated_at,firstReviewAt);
 // A backwards clock must not move a confirmed action before prior activity.
 now=receivedAt-1000;
 assert.equal((await f.review(id,'closed')).status,200);
 now=receivedAt+20000;
 assert.equal((await f.review(id,'reviewing')).status,409);
 assert.equal((await f.review(id,'closed')).status,409);
 const stored=f.db.prepare('SELECT * FROM privacy_requests WHERE id=?').get(id);
 assert.equal(stored.received_at,receivedAt);assert.equal(stored.updated_at,firstReviewAt);
 assert.equal(stored.closed_at,firstReviewAt);assert.equal(stored.status,'closed');assert.equal(stored.open_key,null);
 const next=await f.submit();
 assert.equal(next.status,201);assert.notEqual((await next.json()).request.id,id);
});
test('operator controls refuse an inconsistent stored state instead of masking it as a normal transition',async t=>{
 const f=fixture(t);
 const id=(await (await f.submit()).json()).request.id;
 f.db.prepare("UPDATE privacy_requests SET status='unrecognised' WHERE id=?").run(id);
 for(const status of ['reviewing','closed'])assert.equal((await f.review(id,status)).status,409);
 assert.equal(f.db.prepare('SELECT status FROM privacy_requests WHERE id=?').get(id).status,'unrecognised');
});
