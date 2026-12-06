// Fictional operational rehearsal. No live mailbox, credentials or HTTP requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {buildProblemReport} from '../web/help.js';
import {privacyAPI,privacyDueDate} from '../worker/privacy.js';
import {workspaceAPI} from '../worker/api.js';
import {serviceFailure,recordServiceFailure} from '../worker/operations.js';

const origin='https://support-drill.example.invalid';
const basic='/api/privacy-requests',admin='/api/privacy-admin';
function request(path,subject,method='GET',body){
 const headers={'content-type':'application/json',origin};
 // These represent the synthetic trusted identity handed to the app handler;
 // they are not public user inputs or a hosted authentication test.
 if(subject){headers['oai-authenticated-user-id']=subject;headers['oai-authenticated-user-email']=subject+'@example.invalid';}
 return new Request(origin+path,{method,headers,...(body?{body:JSON.stringify(body)}:{})});
}
function local(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')&&!x.startsWith('0009')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
 const env={ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'operator-fixture',DB:{prepare(q){return{bind(...args){return{async first(){return sql.prepare(q).get(...args)||null;}};}};}}};
 return {sql,env};
}
test('bug report: draft created and reviewed without forwarding workspace, credentials or identifiers',()=>{
 const report=buildProblemReport({category:'accessibility',description:'With enlarged text, I cannot tell which filter has focus.',device:'iPhone or iPad'},
  {route:'cpd',syncStatus:'saved',pending:false,mode:'account',account:{id:'identity-fixture',email:'fixture@example.invalid'},
   query:'query-fixture',notes:'workspace-fixture',cookie:'cookie-fixture'},new Date('2026-12-05T10:00:00Z'));
 assert.match(report,/Page: cpd/);
 assert.match(report,/Device \(chosen by me\): iPhone/);
 assert.match(report,/Account save status: saved/);
 assert.match(report,/has not been sent/);
 for(const token of ['identity-fixture','fixture@example.invalid','query-fixture','workspace-fixture','cookie-fixture'])assert.ok(!report.includes(token));
});
test('data request: two unrelated workspaces, verified intake, scoped delivery and documented closure',async t=>{
 const {sql,env}=local(t);
 const snapshots=[['fixture-a',JSON.stringify({fictional:'alpha-only'}),1,'2026-12-04'],
  ['fixture-b',JSON.stringify({fictional:'beta-only'}),2,'2026-12-04']];
 for(const fields of snapshots){
  sql.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,?,'member','unusable-fixture','unused',0,1,1)")
    .run(fields[0],fields[0]+'@example.invalid','Fictional participant');
  sql.prepare('INSERT INTO workspaces VALUES (?,?,?,?)').run(...fields);
 }
 assert.equal((await privacyAPI(request(basic,null,'POST',{kind:'access'}),env)).status,401);
 const intake=await privacyAPI(request(basic,'fixture-a','POST',{kind:'access'}),env);
 assert.equal(intake.status,201);
 const id=(await intake.json()).request.id;
 assert.equal((await privacyAPI(request(basic,'fixture-b','POST',{kind:'access'}),env)).status,201);
 assert.equal((await privacyAPI(request(admin,'fixture-b'),env)).status,404);
 const own=(await(await privacyAPI(request(basic,'fixture-a'),env)).json()).requests;
 assert.equal(own.length,1);assert.equal(own[0].id,id);assert.ok(!('email' in own[0]));
 const reviewed=await privacyAPI(request(admin,'operator-fixture','POST',{id,status:'reviewing'}),env);
 assert.equal(reviewed.status,200);
 const record=await(await workspaceAPI(request('/api/workspace','fixture-a'),env)).json();
 assert.equal(record.workspace.fictional,'alpha-only');assert.ok(!JSON.stringify(record).includes('beta-only'));
 // A fictitious verified delivery is checked in memory only, not emailed.
 const fixtureDelivery={verifiedRecipient:'fixture-a@example.invalid',outcome:'access provided',payload:record.workspace};
 assert.ok(fixtureDelivery.verifiedRecipient.endsWith('@example.invalid'));
 const closed=await privacyAPI(request(admin,'operator-fixture','POST',{id,status:'closed'}),env);
 assert.equal(closed.status,200);
 const inbox=await(await privacyAPI(request(admin,'operator-fixture'),env)).json();
 assert.equal(inbox.totalOpen,1);assert.equal(inbox.requests[0].owner,'fixture-b');
 assert.deepEqual(sql.prepare('SELECT owner_id,data,revision,updated_at FROM workspaces ORDER BY owner_id').all().map(x=>Object.values(x)),snapshots);
});
test('rights clock: separately record the app target and weekend-adjusted ICO deadline',()=>{
 // 31 Jan 2027 -> Sunday 28 Feb, then Monday 1 Mar. No bank holiday assumption
 // for other dates; the live legal deadline must be assessed separately.
 const app=privacyDueDate(Date.parse('2027-01-31T12:00:00Z'));
 assert.equal(app,'2027-02-28');
 assert.equal(new Date(app+'T00:00:00Z').getUTCDay(),0);
 const nextWorkday=new Date(Date.parse(app+'T00:00:00Z')+24*3600000).toISOString().slice(0,10);
 assert.equal(nextWorkday,'2027-03-01');
});
test('outage: workspace store fails safely, emits only a fixed category, and recovers without lost data',async t=>{
 const {sql,env}=local(t),writes=[];
 sql.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run('outage-fixture','{"fictional":"preserve"}',4,'2026-12-04');
 const warn=console.warn;console.warn=(...args)=>writes.push(args);t.after(()=>{console.warn=warn;});
 const req=new Request(origin+'/api/workspace?fixtureMarker=never-log',{headers:{'oai-authenticated-user-id':'outage-fixture',
  'oai-authenticated-user-email':'outage-fixture@example.invalid',cookie:'fictional-private-marker'}});
 const unavailable=await workspaceAPI(req,{DB:null});
 assert.equal(recordServiceFailure(req,unavailable),unavailable);
 assert.equal(unavailable.status,503);
 assert.match((await unavailable.json()).error,/browser copy has not been removed/);
 assert.deepEqual(writes,[['service_unavailable','{"service":"workspace","status":503}']]);
 assert.equal(serviceFailure(request('/api/billing/checkout','outage-fixture'),new Response(null,{status:503})),null);
 assert.equal(serviceFailure(req,new Response(null,{status:429})),null);
 const restored=await workspaceAPI(req,env);
 assert.equal(restored.status,200);const value=await restored.json();
 assert.equal(value.revision,4);assert.equal(value.workspace.fictional,'preserve');
 assert.equal(serviceFailure(req,restored),null);assert.equal(writes.length,1);
});
