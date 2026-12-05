import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {searchWorkspace} from '../web/workspace-search.js';
import {parseWorkspaceBackup,workspaceBackup} from '../web/backup.js';

const date='2026-12-05',time=date+'T10:00:00.000Z';
const fixture=()=>({...emptyWorkspace(),
 saved:[{id:'MED:101',pmid:'101',title:'Fictional balance study',authorList:['Ana García'],
  year:'2019',date:'2019-03-14',types:['Randomized Controlled Trial']},
 {id:'MED:102',pmid:'102',title:'Fictional gait study',year:'2026',types:['Review']}],
 reflections:[{id:'reflection',date,minutes:15,title:'Fictional evidence reflection',kind:'Reading',
  learning:'A fictional exercise',action:'Review later',followUpDate:'2027-02-15'}],
 teachingPlans:[{id:'teaching',title:'Fictional discussion',minutes:20,updatedAt:time,sources:[
  {pmid:'103',title:'Kiné teaching source',citation:'Fixture et al. 2020',readingBasis:'abstract',attachedAt:time}
 ]}]
});
const restored=()=>parseWorkspaceBackup(workspaceBackup(validateWorkspace(fixture()),new Date(time)));
const find=(data,term,type)=>searchWorkspace(data,term,{type}).results;

test('saved-paper metadata supports author, publication dates and indexed design searches after restore',()=>{
 const data=restored();
 for(const term of ['garcia 2019','2019-03-14','randomized trial','balance 2019']){
  const result=find(data,term,'paper');
  assert.deepEqual(result.map(r=>r.id),['MED:101'],term);
 }
 assert.match(find(data,'2019-03-14','paper')[0].snippet,/2019-03-14/);
 assert.deepEqual(find(data,'trial 2026','paper'),[]);
 assert.deepEqual(find(data,'PMID 101','paper').map(r=>r.id),['MED:101']);
});
test('CPD follow-up date is searchable independently of the activity date and survives export',()=>{
 const data=restored();
 const [result]=find(data,'reading 2027-02-15','reflection');
 assert.equal(result.id,'reflection');
 assert.match(result.snippet,/2027-02-15/);
 assert.equal(find(data,date,'reflection').length,1);
 assert.deepEqual(find(data,'2027-02-16','reflection'),[]);
});
test('teaching source title matches independently of a sparse citation and does not require a saved paper',()=>{
 const data=restored();
 assert.ok(!data.saved.some(p=>p.pmid==='103'));
 const [result]=find(data,'kine fixture','teaching');
 assert.equal(result.id,'teaching');
 assert.match(result.snippet,/Kiné teaching source/);
 assert.deepEqual(find(data,'kine','paper'),[]);
});
test('unrelated JSON with no workspace sections fails while empty real backups remain portable',()=>{
 for(const raw of [{},{version:3,workspace:{}}])
  assert.throws(()=>parseWorkspaceBackup(JSON.stringify(raw)),/no workspace record sections.*no records have been imported/);
 for(const raw of [{saved:[],reflections:[]},{version:3,workspace:{saved:[],reflections:[]}},{version:7,workspace:emptyWorkspace()}])
  assert.deepEqual(parseWorkspaceBackup(JSON.stringify(raw)),emptyWorkspace());
});
test('malformed empty-looking full-text link values cannot silently become no link',()=>{
 for(const value of [false,0]){
  const data=fixture(); data.saved[0].fullText=value;
  assert.throws(()=>parseWorkspaceBackup(workspaceBackup(data)),/invalid full-text link.*no records have been imported/);
  assert.throws(()=>parseWorkspaceBackup(JSON.stringify(data)),/invalid full-text link/);
 }
 for(const value of [null,'','https://example.invalid/paper']){
  const data=fixture(); data.saved[0].fullText=value;
  assert.equal(parseWorkspaceBackup(JSON.stringify(data)).saved[0].fullText,value||null);
 }
});
