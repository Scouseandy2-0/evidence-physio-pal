import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {workspaceAPI} from '../worker/api.js';
import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';
import {emptyWorkspace} from '../web/workspace-data.js';
import {freeLimits,plusPrices} from '../web/plans.js';

const date='2026-12-05', stamp=date+'T00:00:00Z', origin='https://billing-fixture.example.invalid';
const paper=n=>({id:'MED:'+n,pmid:String(n),title:'Fictional paper '+n});
const source={pmid:'1',title:'Fictional',citation:'Fictional citation',readingBasis:'abstract',attachedAt:stamp};
const card=n=>({id:'card-'+n,question:'Fictional question '+n,answer:'Fictional answer',updatedAt:stamp,rating:'unrated',reviews:0,source});
const row={
 saved:paper,
 appraisals:n=>({id:'appraisal-'+n,pmid:'1',paperId:'MED:1',title:'Fictional appraisal '+n,basis:'abstract',updatedAt:stamp}),
 reflections:n=>({id:'reflection-'+n,date,minutes:10,title:'Fictional reflection '+n,kind:'Reading',learning:'Fictional note',action:'Fictional follow-up'}),
 teachingPlans:n=>({id:'plan-'+n,title:'Fictional teaching '+n,minutes:15,updatedAt:stamp}),
 studySets:n=>({id:'set-'+n,title:'Fictional set '+n,updatedAt:stamp,cards:n===1?Array.from({length:11},(_,i)=>card(i+1)):[]}),
};
const expectedLimits={saved:10,appraisals:3,reflections:3,teachingPlans:1,studySets:1,cards:10};
function fixture(t){
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 sql.exec(readFileSync(new URL('../drizzle/0001_clean_lilith.sql',import.meta.url),'utf8'));
 sql.exec('CREATE TABLE workspaces(owner_id TEXT PRIMARY KEY,data TEXT NOT NULL,revision INTEGER NOT NULL,updated_at TEXT NOT NULL)');
 sql.prepare('INSERT INTO memberships(owner_id,paid_until) VALUES (?,?)').run('fixture-owner',Date.now()+86400000);
 const env={DB:{prepare(query){return {bind(...args){return {async first(){return sql.prepare(query).get(...args)||null;}};}};}}};
 const api=(method='GET',workspace,revision)=>workspaceAPI(new Request(origin+'/api/workspace',{
  method,headers:{origin,'content-type':'application/json','oai-authenticated-user-id':'fixture-owner','oai-authenticated-user-email':'qa@example.invalid'},
  ...(workspace?{body:JSON.stringify({workspace,revision,accountId:'fixture-owner'})}:{}),
 }),env);
 return {sql,api};
}
test('the accepted paid prices and Free limits cannot drift silently',()=>{
 assert.deepEqual(plusPrices,{monthly:{amount:799,label:'£7.99',period:'month'},annual:{amount:7900,label:'£79',period:'year'}});
 assert.deepEqual(freeLimits,expectedLimits);
});
for(const cause of ['paid period ended','refund hold']){
 test(cause+' preserves every over-limit record and export while stopping new additions',async t=>{
  const {sql,api}=fixture(t);
  const workspace={...emptyWorkspace(),...Object.fromEntries(Object.entries(row).map(([section,f])=>
   [section,Array.from({length:expectedLimits[section]+1},(_,i)=>f(i+1))]))};
  assert.equal((await api('PUT',workspace,0)).status,200);
  const paid=await (await api()).json();
  assert.equal(paid.membership.kind,'paid');
  if(cause==='refund hold')sql.prepare('UPDATE memberships SET risk_hold=1 WHERE owner_id=?').run('fixture-owner');
  else sql.prepare('UPDATE memberships SET paid_until=? WHERE owner_id=?').run(Date.now()-1,'fixture-owner');
  const free=await (await api()).json();
  assert.equal(free.membership.kind,'free');
  assert.deepEqual(free.workspace,paid.workspace);
  assert.deepEqual(parseWorkspaceBackup(workspaceBackup(free.workspace)),paid.workspace);
  for(const [section,f] of Object.entries(row)){
   const fresh=structuredClone(free.workspace);fresh[section].push(f(99));
   const denied=await api('PUT',fresh,free.revision);
   assert.equal(denied.status,402,section);assert.equal((await denied.json()).code,'PLUS_REQUIRED',section);
   fresh[section].shift();
   assert.equal((await api('PUT',fresh,free.revision)).status,402,section+' replacement still exceeds limit');
  }
  const moreCards=structuredClone(free.workspace);moreCards.studySets[0].cards.push(card(99));
  assert.equal((await api('PUT',moreCards,free.revision)).status,402,'cards');
  const afterDenied=await (await api()).json();
  assert.equal(afterDenied.revision,free.revision);
  assert.deepEqual(afterDenied.workspace,free.workspace);
  const edited=structuredClone(free.workspace);
  for(const section of Object.keys(row))edited[section][0].title='Edited fictional '+section;
  edited.studySets[0].cards[0].question='Edited existing question';
  assert.equal((await api('PUT',edited,free.revision)).status,200);
  const afterEdit=await (await api()).json();
  assert.deepEqual(afterEdit.workspace,edited);
  assert.deepEqual(parseWorkspaceBackup(workspaceBackup(afterEdit.workspace)),edited);
  for(const section of Object.keys(row))edited[section].pop();
  edited.studySets[0].cards.pop();
  assert.equal((await api('PUT',edited,afterEdit.revision)).status,200);
  const below=await (await api()).json();
  for(const [section,f] of Object.entries(row)){below.workspace[section].shift();below.workspace[section].push(f(100));}
  assert.equal((await api('PUT',below.workspace,below.revision)).status,200,'new IDs fit once at Free limits');
 });
}
