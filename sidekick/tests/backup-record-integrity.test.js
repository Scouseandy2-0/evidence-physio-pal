import test from 'node:test';
import assert from 'node:assert/strict';
import {parseWorkspaceBackup,workspaceBackup} from '../web/backup.js';
import {emptyWorkspace,mergeWorkspaces,validateWorkspace} from '../web/workspace-data.js';

const date='2026-12-01',time=date+'T10:00:00.000Z';
const source={pmid:'123',title:'Fictional source',citation:'Example, 2026',readingBasis:'abstract',attachedAt:time};
const reflection=(learning,id='fixture-cpd')=>({
 id,date,minutes:15,title:'Fictional learning',kind:'Reading',learning,
 action:'Review later',appraisalId:'appraisal',paperId:'MED:123',basis:'abstract'
});
const records=()=>({
 ...emptyWorkspace(),
 saved:[{id:'MED:123',pmid:'123',title:'Fictional paper',notes:'Backup note',
  fullTextLinks:[{url:'https://example.invalid/paper',style:'HTML',provider:'Fixture'}]}],
 reflections:[reflection('Notes from backup')],
 appraisals:[{id:'appraisal',paperId:'MED:123',pmid:'123',title:'Fictional paper',basis:'abstract',updatedAt:time,findings:'Backup appraisal'}],
 searches:[{term:'Shoulders',filters:{openAccess:true},savedAt:time}],
 teachingPlans:[{id:'teaching',title:'Fictional class',minutes:20,updatedAt:time,sources:[{...source}]}],
 studySets:[{id:'set',title:'Fictional revision',updatedAt:time,cards:[{
  id:'card',question:'What am I revising?',answer:'A fictional study question.',updatedAt:time,rating:'unrated',reviews:0,source:{...source}
 }]}]
});

test('unknown nested or envelope content rejects import instead of silently dropping fields',()=>{
 for(const pick of [
  w=>w.saved[0].fullTextLinks[0],w=>w.searches[0].filters,w=>w.reflections[0],
  w=>w.teachingPlans[0].sources[0],w=>w.studySets[0].cards[0].source
 ]){
  const workspace=records();
  pick(workspace).futureNote='Preserve this unseen data';
  assert.throws(()=>parseWorkspaceBackup(workspaceBackup(workspace)),/unsupported record field.*no records have been imported/);
  assert.throws(()=>parseWorkspaceBackup(JSON.stringify({version:3,workspace})),/unsupported record field/);
 }
 const envelope={version:7,workspace:records(),futureWorkspace:{notes:'Not supported'}};
 assert.throws(()=>parseWorkspaceBackup(JSON.stringify(envelope)),/unsupported record field/);
});
test('a nested structure cannot be silently replaced by an empty default; known older omissions still restore',()=>{
 const data=records();
 data.searches[0].filters=false;
 assert.throws(()=>parseWorkspaceBackup(workspaceBackup(data)),/unsupported record field/);
 delete data.searches[0].filters;
 const legacy=parseWorkspaceBackup(JSON.stringify({version:3,workspace:data}));
 assert.deepEqual(legacy,validateWorkspace(data));
 const standalone={...reflection('Unlinked'),appraisalId:'',paperId:'',basis:'',sourceRetracted:false};
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup({...emptyWorkspace(),reflections:[standalone]})).reflections,
  validateWorkspace({...emptyWorkspace(),reflections:[standalone]}).reflections);
});
test('repeating raw or escaped field names at envelope, section and record level rejects ambiguous backup',()=>{
 const json=workspaceBackup(records());
 for(const duplicate of [
  json.replace('"version": 7','"version": 5, "\\u0076ersion": 7'),
  json.replace('"saved": [','"saved": [], "saved": ['),
  json.replace('"notes": "Backup note"', '"notes": "Would otherwise be lost", "no\\u0074es" : "Backup note"'),
  json.replace('"filters": {','"filters": {"openAccess":false,')
 ])assert.throws(()=>parseWorkspaceBackup(duplicate),/repeats a JSON field.*no records have been imported/);
});
test('matching key names in separate records and JSON-like characters inside legitimate notes stay intact',()=>{
 const data=records();
 data.reflections[0].learning='Quoting: "notes": { "example" } and [brackets] \\ path.';
 data.reflections.push(reflection('Another note','fixture-cpd-second'));
 const original=validateWorkspace(data);
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup(original)),original);
});
test('the actual import parser and workspace merge keep both copies of conflicting learning and correctly remap linked CPD',()=>{
 const account=records();
 account.saved[0].notes='Existing account note';
 account.appraisals[0].findings='Existing appraisal';
 account.reflections[0].learning='Existing CPD';
 account.teachingPlans[0].title='Existing teaching plan';
 account.studySets[0].cards[0].answer='Existing card answer';
 const accountBefore=structuredClone(account),file=workspaceBackup(records());
 let left=0;
 const merged=mergeWorkspaces(account,parseWorkspaceBackup(file),()=>`fixture-copy-${++left}`);
 assert.deepEqual(account,accountBefore);
 assert.equal(merged.saved.length,1);
 assert.match(merged.saved[0].notes,/Existing account note.*Backup note/s);
 assert.deepEqual(merged.appraisals.map(x=>x.findings),['Existing appraisal','Backup appraisal']);
 assert.deepEqual(merged.reflections.map(x=>[x.learning,x.appraisalId]),[
  ['Existing CPD','appraisal'],['Notes from backup',merged.appraisals[1].id]
 ]);
 assert.deepEqual(merged.teachingPlans.map(x=>x.title),['Existing teaching plan','Fictional class']);
 assert.deepEqual(merged.studySets.map(x=>x.cards[0].answer),['Existing card answer','A fictional study question.']);
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup(merged)),merged);
});

test('re-importing the same conflicting backup reuses each device copy and its CPD link',()=>{
 const account=records(), backup=records();
 account.appraisals[0].findings='Account edit';
 account.reflections[0].learning='Account learning';
 account.teachingPlans[0].title='Account title';
 account.studySets[0].cards[0].answer='Account answer';
 const input=parseWorkspaceBackup(workspaceBackup(backup));
 const once=mergeWorkspaces(account,input);
 assert.deepEqual([once.appraisals.length,once.reflections.length,once.teachingPlans.length,once.studySets.length],[2,2,2,2]);
 assert.equal(once.reflections[1].appraisalId,once.appraisals[1].id);
 const twice=mergeWorkspaces(parseWorkspaceBackup(workspaceBackup(once)),input);
 assert.deepEqual(twice,once);
});

test('occupied copy IDs never replace an edited version or a later imported record',()=>{
 const account=records(), backup=records();
 account.teachingPlans[0].title='Original account edit';
 const once=mergeWorkspaces(account,backup);
 const copy=once.teachingPlans[1];
 copy.title='A later change to the recovered plan';
 const next=mergeWorkspaces(once,backup);
 assert.equal(next.teachingPlans.find(t=>t.id===copy.id).title,copy.title);
 assert.equal(next.teachingPlans.length,3);
 assert.deepEqual(mergeWorkspaces(next,backup),next);
 const alongside=structuredClone(backup);
 alongside.teachingPlans.push({...copy,title:'A separate record with the generated ID'});
 const coexist=mergeWorkspaces(account,alongside);
 assert.equal(coexist.teachingPlans.find(t=>t.id===copy.id).title,'A separate record with the generated ID');
 assert.equal(coexist.teachingPlans.length,3);
});

test('re-import preserves the stronger account warning without duplicating appraisals or linked CPD',()=>{
 const account=records(), old=records();
 account.saved[0].retracted=true;
 account.appraisals[0].findings='Newer notes with a known retracted source';
 account.reflections[0].learning='Latest notes';
 const original=parseWorkspaceBackup(workspaceBackup(old));
 const once=mergeWorkspaces(account,original);
 assert.equal(once.appraisals.length,2);
 assert.equal(once.reflections.length,2);
 assert.ok(once.appraisals.every(a=>a.sourceRetracted));
 assert.ok(once.reflections.every(r=>r.sourceRetracted));
 const twice=mergeWorkspaces(parseWorkspaceBackup(workspaceBackup(once)),original);
 assert.deepEqual(twice,once);
 assert.equal(twice.reflections[1].appraisalId,twice.appraisals[1].id);
 // A genuine edit still remains a separate distinct copy.
 const changed=structuredClone(original);
 changed.appraisals[0].findings='A distinct earlier appraisal';
 const different=mergeWorkspaces(twice,changed);
 assert.equal(different.appraisals.length,3);
 assert.ok(different.appraisals.every(a=>a.sourceRetracted));
});

test('a warning on a typed learning snapshot survives repeat import without creating extra copies',()=>{
 const account=records(), old=records();
 const doi={id:'DOI:10.1234/fictional',doi:'10.1234/fictional',pmid:'',title:'Fictional DOI'};
 account.saved=[{...doi,retracted:true}];old.saved=[doi];
 const typed={...source,pmid:'',paperId:doi.id};
 for(const w of [account,old]){
  w.reflections=[];w.appraisals=[];
  w.teachingPlans[0].sources=[typed];
  w.studySets[0].cards[0].source=typed;
 }
 account.teachingPlans[0].title='Changed account plan';
 account.studySets[0].cards[0].answer='Changed account answer';
 const once=mergeWorkspaces(account,old), twice=mergeWorkspaces(once,old);
 assert.equal(once.teachingPlans.length,2);
 assert.equal(once.studySets.length,2);
 assert.ok(once.teachingPlans.flatMap(p=>p.sources).every(s=>s.retracted));
 assert.ok(once.studySets.flatMap(w=>w.cards).every(c=>c.source.retracted));
 assert.deepEqual(twice,once);
});
