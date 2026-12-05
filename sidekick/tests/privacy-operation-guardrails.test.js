import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {privacyAPI,privacyRetentionCutoff} from '../worker/privacy.js';
import {serviceFailure} from '../worker/operations.js';
import preview from '../preview/entry.js';
import {createSession} from '../preview/auth.js';

const origin='https://privacy-ops.example.invalid';
const request=(path,body,owner='operator')=>new Request(origin+path,{
 method:body===undefined?'GET':'POST',
 headers:{origin,'content-type':'application/json','oai-authenticated-user-id':owner,'oai-authenticated-user-email':owner+'@example.invalid'},
 ...(body===undefined?{}:{body:JSON.stringify(body)})
});
function fixture(t){
 const sql=new DatabaseSync(':memory:'),queries=[];
 t.after(()=>sql.close());
 for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
 return {sql,queries,PLUS_OWNER_EMAILS:'operator@example.invalid',DB:{prepare(s){return{bind(...args){return{
  async first(){queries.push(s);return sql.prepare(s).get(...args)??null;},
  async run(){queries.push(s);const result=sql.prepare(s).run(...args);return {success:true,meta:{changes:Number(result.changes)}};}
 };}};}}};
}
const ids=Array.from({length:5},(_,i)=>'privacy_00000000-0000-4000-8000-00000000000'+i);
const admin='/api/privacy-admin';

test('purge reports actual removed count, retaining recent, exact-cutoff and non-closed rows across retries',async t=>{
 const env=fixture(t),now=Date.parse('2028-02-29T10:00:00Z'),older=Date.parse('2025-02-28T09:59:59Z'),boundary=older+1000;
 t.mock.method(Date,'now',()=>now);
 const insert=env.sql.prepare('INSERT INTO privacy_requests(id,owner_id,contact_email,kind,status,received_at,updated_at,closed_at) VALUES (?,?,?,?,?,?,?,?)');
 for(const [n,state,closedAt] of [[0,'closed',older],[1,'closed',boundary],[2,'reviewing',older],[3,'closed',null],[4,'closed',boundary+1000]])
  insert.run(ids[n],'synthetic-member','synthetic@example.invalid','access',state,older,older,closedAt);
 env.sql.prepare('INSERT INTO workspaces VALUES (?,?,?,?)').run('synthetic-member','{"fixture":"kept"}',1,'2026-12-05');

 const purge=()=>privacyAPI(request(admin,{action:'purge_expired'}),env);
 assert.deepEqual(await (await purge()).json(),{removed:1});
 assert.deepEqual(await (await purge()).json(),{removed:0});
 assert.equal(env.queries.length,2);
 assert.ok(env.queries.every(s=>s.startsWith('DELETE FROM privacy_requests')));
 assert.deepEqual(env.sql.prepare('SELECT id FROM privacy_requests ORDER BY id').all().map(r=>r.id),ids.slice(1));
 assert.equal(env.sql.prepare('SELECT data FROM workspaces').get().data,'{"fixture":"kept"}');
 assert.equal(privacyRetentionCutoff(now),boundary);
});

test('administrative operations reject mixed intents, unexpected data and malformed IDs without touching storage',async t=>{
 const env=fixture(t);
 for(const data of [{action:'purge_expired',id:ids[0]},{action:'purge_expired',notes:'do not store this'},
  {action:'other',id:ids[0],status:'closed'},{id:'privacy_'+'-'.repeat(36),status:'closed'},
  {id:ids[0],status:'closed',extra:'do not store this'}])
  assert.equal((await privacyAPI(request(admin,data),env)).status,400);
 assert.equal((await privacyAPI(request(admin,{action:'purge_expired'},'member'),env)).status,404);
 assert.deepEqual(env.queries,[]);
});

test('storage error uses public support alias for members, not an invitation to mail the register',async()=>{
 const unavailable={PLUS_OWNER_EMAILS:'operator@example.invalid',DB:{prepare(){throw Error('private database detail');}}};
 const member=await privacyAPI(request('/api/privacy-requests',{kind:'access'},'member'),unavailable);
 assert.equal(member.status,503);
 assert.match((await member.json()).error,/support@physiosidekick\.com/);
 const owner=await privacyAPI(request(admin,{action:'purge_expired'}),unavailable);
 assert.equal(owner.status,503);
 const body=await owner.json();
 assert.match(body.error,/Refresh before retrying/);
 assert.doesNotMatch(body.error,/@|database detail/);
});

test('outage classification emits only fixed labels for supported passkey and membership routes',()=>{
 const response=new Response('private body',{status:503});
 for(const [path,service] of [['/api/account/passkeys/auth/finish','accounts'],['/__preview/passkeys','accounts'],
  ['/api/membership','membership'],['/api/membership/trial','membership']]){
  assert.deepEqual(serviceFailure(request(path+'?secret=fictional',{fake:'not logged'}),response),{service,status:503});
 }
 for(const path of ['/api/account/unknown','/api/account/passkeys/unrecognised','/__preview/account/unknown',
  '/api/membership/not-a-route','/api/billing/webhook'])
  assert.equal(serviceFailure(request(path),response),null);
});

test('actual gated preview logs exposed account outage without treating arbitrary account URLs as a signal',async t=>{
 const env={ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'private-fixture',PREVIEW_OWNER_EMAIL:'private@example.invalid',
  PREVIEW_PASSWORD:'fictional-gate-password',PREVIEW_SESSION_SECRET:'fictional-session-key-long-enough-12345'};
 const token=await createSession(env.PREVIEW_SESSION_SECRET),logs=[];
 t.mock.method(console,'warn',(...args)=>logs.push(args));
 const get=path=>preview.fetch(new Request(origin+path+'?secret=private-fixture',{
  headers:{cookie:`__Host-psk_preview=${token}`}
 }),env,{});
 assert.equal((await get('/api/account')).status,503);
 assert.equal((await get('/api/account/unknown')).status,503);
 assert.deepEqual(logs,[['service_unavailable','{"service":"accounts","status":503}']]);
});
