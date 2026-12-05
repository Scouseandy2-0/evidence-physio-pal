import assert from 'node:assert/strict';
import test from 'node:test';
import {searchWorkspace,workspaceIdentifier} from '../web/workspace-search.js';
import {citation} from '../web/research.js';

const pmid='12345',doi='10.1234/Knee/a?b#c';
const paper={id:'MED:'+pmid,pmid,doi,title:'Fictional knee paper',authors:'Example A',year:'2026',journal:'Fictional journal'};
const savedCitation=citation(paper);
const source={pmid,citation:savedCitation,title:paper.title};
const example=()=>({
 saved:[paper],
 appraisals:[{id:'app',pmid,title:paper.title,citation:savedCitation}],
 reflections:[
  {id:'linked',paperId:paper.id,appraisalId:'app',title:'Linked learning',date:'2026-12-05',kind:'Reading'},
  {id:'mismatch',paperId:'MED:123456',appraisalId:'app',title:'Different linked paper',date:'2026-12-05',kind:'Reading'},
  {id:'unlinked',title:'Unlinked learning',learning:savedCitation,date:'2026-12-05',kind:'Reading'},
 ],
 teachingPlans:[
  {id:'teaching',title:'Teaching snapshot',sources:[source]},
  {id:'different',title:'Different source',sources:[{pmid:'12346',citation:savedCitation+' was mentioned but is not the attached reference'}]},
 ],
 studySets:[{id:'set',title:'Study',cards:[{id:'card',question:'What was reported?',source}]}],
});
test('exact DOI finds linked citation snapshots even after removing a separately saved paper',()=>{
 const workspace=example();
 assert.equal(searchWorkspace(workspace,doi).total,5);
 workspace.saved=[];
 const frozen=JSON.stringify(workspace), result=searchWorkspace(workspace,'https://doi.org/10.1234/KNEE/a%3Fb%23c');
 assert.equal(result.total,4);
 assert.deepEqual(new Set(result.results.map(r=>r.id)),new Set(['app','linked','teaching','set']));
 assert.equal(result.results.find(r=>r.id==='set').childId,'card');
 assert.ok(!result.results.some(r=>Object.hasOwn(r,'references')));
 assert.equal(JSON.stringify(workspace),frozen);
});
test('fallback is only for missing saved DOI and never searches arbitrary notes or lookalike resolver links',()=>{
 const f=example();
 f.saved=[{...paper,doi:'10.1234/revised'}];
 assert.equal(searchWorkspace(f,doi).total,0);
 assert.equal(searchWorkspace(f,'10.1234/revised').total,5);
 f.saved=[{...paper,doi:''}];
 assert.equal(searchWorkspace(f,doi).total,4);
 f.teachingPlans[0]={...f.teachingPlans[0],sources:[{...source,
  citation:'Fictional publication. https://doi.org.example.invalid/10.1234/Knee/a%3Fb%23c'}]};
 assert.equal(searchWorkspace(f,doi).total,3);
 assert.equal(searchWorkspace(f,'10.1234/Knee').total,0);
});
test('official Europe PMC and legacy PubMed article URLs resolve the precise PMID locally',()=>{
 const f=example();
 for(const link of [
  'https://europepmc.org/article/MED/12345',
  'https://www.europepmc.org/article/MED/12345/?utm_source=fixture',
  'https://www.ncbi.nlm.nih.gov/pubmed/12345/',
  'https://pubmed.ncbi.nlm.nih.gov/12345/#abstract',
 ]){
  assert.deepEqual(workspaceIdentifier(link),{type:'pmid',value:pmid});
  assert.equal(searchWorkspace(f,link).total,5);
 }
 for(const invalid of [
  'https://europepmc.org/article/PMC/12345','https://europepmc.org/article/MED/12345/extra',
  'https://europepmc.org.evil.invalid/article/MED/12345',
  'https://user@europepmc.org/article/MED/12345',
  'https://europepmc.org:9999/article/MED/12345',
  'https://europepmc.org/article/MED/123\n45','https://europepmc.org\\article\\MED\\12345',
  'https://doi.org/10.1234/bad%00suffix','10.1234/hide\u2066suffix'
 ]) assert.equal(workspaceIdentifier(invalid),null,invalid);
 assert.equal(workspaceIdentifier('2026'),null);
 assert.ok(searchWorkspace(f,'2026',{type:'reflection'}).total>0);
});
