import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {privacyAPI,privacyDueDate} from '../worker/privacy.js';
function db(){const sqlite=new DatabaseSync(':memory:');for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync('drizzle/'+f,'utf8'));return{sqlite,prepare(sql){return{bind(...args){return{async first(){return sqlite.prepare(sql).get(...args)||null;},async run(){const result=sqlite.prepare(sql).run(...args);return{success:true,meta:{changes:Number(result.changes)}};}};}};}};}
function req(path='/api/privacy-requests',owner='a',method='GET',body,headers={}){return new Request('https://app.example'+path,{method,headers:{...(owner?{'oai-authenticated-user-id':owner,'oai-authenticated-user-email':owner+'@example.invalid'}:{}),origin:'https://app.example','content-type':'application/json',...headers},...(method==='POST'?{body:JSON.stringify(body)}:{})});}
const setup=()=>({DB:db(),PLUS_OWNER_EMAILS:'operator@example.invalid'});
test('privacy requests require verified identity, origin and bounded supported JSON',async()=>{
 const env=setup();assert.equal((await privacyAPI(req(undefined,null),env)).status,401);
 assert.equal((await privacyAPI(req(undefined,'a','POST',{kind:'access'},{origin:'https://other.example'}),env)).status,403);
 for(const body of [null,[],{kind:'unknown'},{kind:'access',owner:'victim'},{kind:'access',notes:'x'.repeat(3000)}])assert.equal((await privacyAPI(req(undefined,'a','POST',body),env)).status,400);
 assert.equal(env.DB.sqlite.prepare('SELECT count(*) AS n FROM privacy_requests').get().n,0);
});
test('requests deduplicate open types, use trusted account/email and expose no other user data',async()=>{
 const env=setup();const first=await privacyAPI(req(undefined,'a','POST',{kind:'erasure'}),env);assert.equal(first.status,201);const initial=await first.json();assert.ok(initial.request.id.startsWith('privacy_'));assert.equal(initial.alreadyOpen,false);
 const again=await (await privacyAPI(req(undefined,'a','POST',{kind:'erasure'}),env)).json();assert.equal(again.request.id,initial.request.id);assert.equal(again.alreadyOpen,true);
 await privacyAPI(req(undefined,'b','POST',{kind:'access'}),env);
 const a=await(await privacyAPI(req(),env)).json();assert.equal(a.requests.length,1);assert.equal(a.requests[0].kind,'erasure');assert.equal('email' in a.requests[0],false);assert.equal('owner' in a.requests[0],false);
 const row=env.DB.sqlite.prepare('SELECT * FROM privacy_requests WHERE owner_id = ?').get('a');assert.equal(row.contact_email,'a@example.invalid');assert.equal(row.owner_id,'a');assert.equal(row.status,'received');
});
test('only configured owner can review or close requests and closure does not erase learning data',async()=>{
 const env=setup();env.DB.sqlite.prepare('INSERT INTO workspaces VALUES (?, ?, ?, ?)').run('a','{"fictional":"keep"}',1,'2026-11-29');
 const posted=await(await privacyAPI(req(undefined,'a','POST',{kind:'erasure'}),env)).json(),id=posted.request.id;
 for(const method of ['GET','POST'])assert.equal((await privacyAPI(req('/api/privacy-admin','a',method,{id,status:'closed'}),env)).status,404);
 const inbox=await(await privacyAPI(req('/api/privacy-admin','operator'),env)).json();assert.equal(inbox.totalOpen,1);assert.equal(inbox.requests[0].email,'a@example.invalid');
 assert.equal((await privacyAPI(req('/api/privacy-admin','operator','POST',{id,status:'reviewing'}),env)).status,200);
 assert.equal((await privacyAPI(req('/api/privacy-admin','operator','POST',{id,status:'closed'}),env)).status,200);assert.equal(env.DB.sqlite.prepare('SELECT data FROM workspaces WHERE owner_id = ?').get('a').data,'{"fictional":"keep"}');
 assert.equal((await(await privacyAPI(req('/api/privacy-admin','operator'),env)).json()).totalOpen,0);
 assert.equal((await privacyAPI(req('/api/privacy-admin','operator','POST',{id,status:'closed'}),env)).status,409);
 assert.equal((await privacyAPI(req(undefined,'a','POST',{kind:'erasure'}),env)).status,201);
});
test('retention purge deletes only closed register rows older than three years',async()=>{
 const env=setup();let id=await(await privacyAPI(req(undefined,'a','POST',{kind:'access'}),env)).json();id=id.request.id;const old=new Date();old.setUTCFullYear(old.getUTCFullYear()-4);
 env.DB.sqlite.prepare("UPDATE privacy_requests SET status='closed',closed_at=?,open_key=NULL WHERE id=?").run(old.getTime(),id);
 await privacyAPI(req(undefined,'b','POST',{kind:'erasure'}),env);
 const result=await(await privacyAPI(req('/api/privacy-admin','operator','POST',{action:'purge_expired'}),env)).json();assert.equal(result.removed,1);assert.equal(env.DB.sqlite.prepare('SELECT count(*) AS n FROM privacy_requests').get().n,1);
});
test('privacy response targets handle short months and leap years without rolling into a later month',()=>{
 assert.equal(privacyDueDate(Date.parse('2027-01-31T12:00:00Z')),'2027-02-28');assert.equal(privacyDueDate(Date.parse('2028-01-31T12:00:00Z')),'2028-02-29');assert.equal(privacyDueDate(Date.parse('2026-11-29T12:00:00Z')),'2026-12-29');
});
test('storage failure does not falsely acknowledge receipt and supplies a contact alternative',async()=>{
 const env={DB:{prepare(){throw Error('Unavailable');}}};const response=await privacyAPI(req(undefined,'a','POST',{kind:'access'}),env);assert.equal(response.status,503);assert.match((await response.json()).error,/could not be confirmed/);
});

test('Preview privacy access survives owner email change',async()=>{
 const env={
  ...setup(),
  ACCOUNT_MODE:'multi',
  PREVIEW_OWNER_ID:'preview-owner'
 };
 const owner=req('/api/privacy-admin','preview-owner','GET',undefined,{
  'oai-authenticated-user-email':'new@example.invalid'
 });
 assert.equal((await privacyAPI(owner,env)).status,200);
 const other=req('/api/privacy-admin','other','GET',undefined,{
  'oai-authenticated-user-email':'operator@example.invalid'
 });
 assert.equal((await privacyAPI(other,env)).status,404);
});

test('a multi-account request cannot recreate linked privacy intake after account closure',async()=>{
 const env={...setup(),ACCOUNT_MODE:'multi'};
 env.DB.sqlite.prepare("INSERT INTO accounts (id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES ('a','a@example.invalid','Fictional','member','none','none',0,1,1)").run();
 assert.equal((await privacyAPI(req(undefined,'a','POST',{kind:'access'}),env)).status,201);
 env.DB.sqlite.prepare("DELETE FROM accounts WHERE id='a'").run();
 assert.equal((await privacyAPI(req(undefined,'a','POST',{kind:'correction'}),env)).status,503);
 assert.equal(env.DB.sqlite.prepare("SELECT count(*) AS n FROM privacy_requests WHERE owner_id='a'").get().n,1);
});

test('support closure is a deduplicated privacy request independent of subscription status',async()=>{
 const env=setup();
 env.DB.sqlite.prepare("INSERT INTO memberships(owner_id,stripe_customer_id,paid_until) VALUES ('a','cus_Fixture',?)").run(Date.now()+86400000);
 const payload={kind:'account_closure'};
 const response=await privacyAPI(req(undefined,'a','POST',payload),env);
 assert.equal(response.status,201);
 const first=await response.json();
 const next=await privacyAPI(req(undefined,'a','POST',payload),env);
 assert.equal(next.status,200);
 assert.equal((await next.json()).request.id,first.request.id);
 assert.equal(env.DB.sqlite.prepare("SELECT stripe_customer_id FROM memberships WHERE owner_id='a'").get().stripe_customer_id,'cus_Fixture');
 for(let i=0;i<23;i++)env.DB.sqlite.prepare(`INSERT INTO privacy_requests
  (id,owner_id,contact_email,kind,status,received_at,updated_at,closed_at) VALUES (?, 'a','a@example.invalid','access','closed',?,?,?)`)
  .run('later-'+i,Date.now()+i,Date.now()+i,Date.now()+i);
 const result=await (await privacyAPI(req(),env)).json();
 assert.equal(result.requests[0].id,first.request.id);
});
