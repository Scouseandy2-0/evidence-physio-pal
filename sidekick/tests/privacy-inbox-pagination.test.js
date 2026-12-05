import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {privacyAPI} from '../worker/privacy.js';

const origin='https://preview.example.invalid';
const path='/api/privacy-admin';
const stamp=Date.parse('2026-12-05T10:00:00.000Z');
const id=n=>'privacy_aabbccdd-1122-4333-8444-'+String(n).padStart(12,'0');
function req(body,{owner='operator',site=origin,refer=path}={}){
 return new Request(origin+refer,{method:body?'POST':'GET',headers:{origin:site,'content-type':'application/json',
  'oai-authenticated-user-id':owner,'oai-authenticated-user-email':owner+'@example.invalid'},
  ...(body?{body:JSON.stringify(body)}:{})});
}
function fixture(t,count){
 const db=new DatabaseSync(':memory:'),queries=[];
 t.after(()=>db.close());
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+file,'utf8'));
 const insert=db.prepare('INSERT INTO privacy_requests (id,owner_id,contact_email,kind,status,received_at,updated_at) VALUES (?,?,?,?,?,?,?)');
 // Deliberately insert the same timestamp in reverse order.
 for(let n=count;n>=1;n--)insert.run(id(n),'fixture-member-'+n,'member-'+n+'@example.invalid','access','received',stamp,stamp);
 const DB={prepare(sql){return{bind(...args){return{async first(){queries.push(sql);return db.prepare(sql).get(...args)??null;}};}};}};
 return {db,queries,env:{PLUS_OWNER_EMAILS:'operator@example.invalid',DB}};
}
async function readPage(env,body){
 const reply=await privacyAPI(req(body),env);
 assert.equal(reply.status,200);
 assert.match(reply.headers.get('cache-control'),/no-store/);
 return reply.json();
}
test('owner gets a deterministic, snapshot-counted inbox across multiple pages and tied receipt times',async t=>{
 const {env,queries}=fixture(t,103);
 const all=[];
 let page=await readPage(env);
 for(const n of [50,50,3]){
  assert.equal(page.totalOpen,103);assert.equal(page.requests.length,n);
  all.push(...page.requests.map(r=>r.id));
  if(n===50){assert.deepEqual(page.nextCursor,{id:all.at(-1),receivedAt:stamp});page=await readPage(env,{action:'list',cursor:page.nextCursor});}
  else assert.equal(page.nextCursor,null);
 }
 assert.deepEqual(all,Array.from({length:103},(_,i)=>id(i+1)));
 assert.equal(queries.length,3);
 assert.ok(queries.every(s=>s.includes('count(*)')&&s.includes('next_requests')));
});
test('closing the prior marker does not shift the next page; closing a pending row updates the next total',async t=>{
 const {env}=fixture(t,52);
 const first=await readPage(env);
 for(const ref of [first.nextCursor.id,id(51)]){
  assert.equal((await privacyAPI(req({id:ref,status:'closed'}),env)).status,200);
 }
 const second=await readPage(env,{action:'list',cursor:first.nextCursor});
 assert.equal(second.totalOpen,50);
 assert.deepEqual(second.requests.map(x=>x.id),[id(52)]);
 assert.equal(second.nextCursor,null);
});
test('list enforces authorization and origin, validates exact fields and never includes operator data in a member page',async t=>{
 const {env,queries}=fixture(t,2);
 const cursor={id:id(1),receivedAt:stamp},list={action:'list',cursor};
 assert.equal((await privacyAPI(req(list,{owner:'fixture-member-1'}),env)).status,404);
 assert.equal((await privacyAPI(req(list,{site:'https://other.example.invalid'}),env)).status,403);
 for(const malformed of [
  {action:'list'}, {...list,id:id(2)}, {...list,cursor:{...cursor,owner:'another'}},
  {...list,cursor:{...cursor,id:'invalid'}}, {...list,cursor:{...cursor,receivedAt:'1234'}}
 ])assert.equal((await privacyAPI(req(malformed),env)).status,400);
 assert.deepEqual(queries,[]);
 const member=await privacyAPI(req(undefined,{owner:'fixture-member-1',refer:'/api/privacy-requests'}),env);
 const result=await member.json();
 assert.deepEqual(Object.keys(result),['requests']);
 assert.equal(result.requests.length,1);
 assert.equal('email' in result.requests[0],false);
 assert.equal('owner' in result.requests[0],false);
});
