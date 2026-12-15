import test from 'node:test';import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {readFileSync,readdirSync} from 'node:fs';
import {workspaceAPI} from '../worker/api.js';import {validateWorkspace} from '../web/workspace-data.js';
import {workspaceCapacity,workspaceStorageLimit} from '../web/workspace-capacity.js';
import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';import {WorkspaceSync} from '../web/sync.js';
const f=JSON.parse(readFileSync('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures;
function workload(){
 const narrative='Fictional learner interpretation: uncertainty, source limitations and next learning action. 中文 🦊\n';
 return validateWorkspace({saved:Array.from({length:50},(_,i)=>({...f.papers.medA,id:'MED:'+String(999910000+i),pmid:String(999910000+i),abstract:narrative.repeat(40),notes:narrative.repeat(5)})),
 appraisals:Array.from({length:20},(_,i)=>({...f.appraisals.medA,id:'heavy-appraisal-'+i,findings:narrative.repeat(20),limitations:narrative.repeat(20)})),
 reflections:Array.from({length:80},(_,i)=>({...f.linkedReflection,id:'heavy-reflection-'+i,learning:narrative.repeat(20),action:narrative.repeat(10)})),
 teachingPlans:Array.from({length:20},(_,i)=>({...f.base.teachingPlans[0],id:'heavy-plan-'+i,sources:[f.sourceSnapshots.medA],guidance:narrative.repeat(25),preparation:narrative.repeat(15)})),
 studySets:Array.from({length:20},(_,i)=>({...f.base.studySets[0],id:'heavy-set-'+i,cards:Array.from({length:10},(_,j)=>({...f.base.studySets[0].cards[0],id:'heavy-card-'+j,source:f.sourceSnapshots.medA,answer:narrative.repeat(10)}))})),searches:[]});
}
function atBytes(w,target){const next=structuredClone(w);let remaining=target-workspaceCapacity(next).bytes;assert.ok(remaining>=0);for(const p of next.saved){const add=Math.min(remaining,20000-p.notes.length);p.notes+='x'.repeat(add);remaining-=add;}assert.equal(remaining,0);assert.equal(workspaceCapacity(validateWorkspace(next)).bytes,target);return next;}
test('mixed fictional heavy-user workload: byte rejection, pending recovery/export, account isolation and reduction',async t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());for(const n of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+n,'utf8'));
 const env={DB:{prepare(sql){return {bind(...a){return {async first(){return db.prepare(sql).get(...a)||null;}};}};}},PLUS_OWNER_EMAILS:'heavy@example.invalid'};
 const req=(owner,method='GET',body)=>new Request('https://example.invalid/api/workspace',{method,headers:{origin:'https://example.invalid','content-type':'application/json','oai-authenticated-user-id':owner,'oai-authenticated-user-email':'heavy@example.invalid'},...(body?{body:JSON.stringify(body)}:{})});
 const raw=workload();assert.ok(workspaceCapacity(raw).bytes<1800000);const accepted=atBytes(raw,1850000),rejected=atBytes(raw,workspaceStorageLimit+1);
 const save=(owner,w,revision)=>workspaceAPI(req(owner,'PUT',{workspace:w,accountId:owner,revision,learningSourceVersion:1}),env);
 assert.equal((await save('heavy',accepted,0)).status,200);assert.equal((await save('other',validateWorkspace(f.base),0)).status,409); // typed DOI data remains held
 assert.equal((await save('other',validateWorkspace({saved:[f.papers.medB],reflections:[]}),0)).status,200);
 const before=db.prepare('SELECT * FROM workspaces WHERE owner_id=?').get('heavy'),other=db.prepare('SELECT * FROM workspaces WHERE owner_id=?').get('other');
 const cache=new Map(),storage={getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)},fetcher=async(path,options={})=>{
  if(options.method==='PUT')return workspaceAPI(req('heavy','PUT',JSON.parse(options.body)),env);
  const response=await workspaceAPI(req('heavy'),env);const body=await response.json();return Response.json({...body,account:{id:'heavy'}});
 };
 const create=()=>new WorkspaceSync({storage,fetcher,delay:60000,onData(){},onStatus(){}}),sync=create();await sync.init();
 assert.equal(sync.queue(rejected),true);await sync.flush();assert.equal(sync.status,'capacity');assert.deepEqual(db.prepare('SELECT * FROM workspaces WHERE owner_id=?').get('heavy'),before);
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup(sync.pending)),rejected);
 const reopened=create();await reopened.init();assert.equal(reopened.status,'capacity');assert.deepEqual(reopened.pending,rejected);
 const recovered=parseWorkspaceBackup(workspaceBackup(reopened.pending));recovered.saved.forEach(p=>p.notes='Reduced after verifying the fictional backup.');assert.equal(reopened.queue(recovered),true);await reopened.flush();assert.equal(reopened.pending,null);
 const stored=JSON.parse(db.prepare('SELECT data FROM workspaces WHERE owner_id=?').get('heavy').data);assert.deepEqual(stored,validateWorkspace(recovered));assert.deepEqual(parseWorkspaceBackup(workspaceBackup(stored)),stored);
 assert.deepEqual(db.prepare('SELECT * FROM workspaces WHERE owner_id=?').get('other'),other);
 assert.equal(stored.studySets.reduce((n,s)=>n+s.cards.length,0),200);assert.equal(stored.reflections.length,80);assert.equal(stored.appraisals.length,20);assert.equal(stored.teachingPlans.length,20);
});
