import test from 'node:test';
import assert from 'node:assert/strict';
import {searchWorkspace,workspaceIdentifier} from '../web/workspace-search.js';
const workspace={
 saved:[{id:'MED:12345',pmid:'12345',title:'Knee fixture',doi:'10.1234/Knee-A'},
        {id:'MED:123456',pmid:'123456',title:'Near match',doi:'10.1234/Knee-AB'}],
 appraisals:[{id:'a',pmid:'12345',title:'Appraisal fixture'}],
 reflections:[{id:'r',date:'2026-12-05',paperId:'MED:12345',title:'Reflection fixture'},
              {id:'r2',date:'2026-12-05',title:'Reflection mentions 12345 but has no link',learning:'Unlinked fixture'}],
 teachingPlans:[{id:'t',title:'Teaching fixture',sources:[{pmid:'12345',citation:'Fictional citation'}]}],
 studySets:[{id:'s',title:'Revision fixture',cards:[{id:'c',question:'Recall this',source:{pmid:'12345'}}]}]
};
test('pasted PubMed link and prefixed PMIDs match the precise saved reference and its linked records',()=>{
 for(const term of ['PMID 12345','pmid:12345','MED:12345','https://pubmed.ncbi.nlm.nih.gov/12345/?utm_source=example']){
  const result=searchWorkspace(workspace,term);
  assert.equal(result.total,5,term);
  assert.equal(result.results[0].id,'MED:12345');
  assert.deepEqual(new Set(result.results.map(r=>r.type)),new Set(['paper','appraisal','reflection','teaching','revision']));
 }
 assert.equal(searchWorkspace(workspace,'PMID 12345',{type:'reflection'}).results[0].id,'r');
 assert.equal(searchWorkspace(workspace,'PMID 1234').total,0);
});
test('DOI and official DOI link matching is case-insensitive, decoded and exact',()=>{
 for(const term of ['doi:10.1234/knee-a','10.1234/Knee-A','https://doi.org/10.1234/Knee%2DA']){
  const result=searchWorkspace(workspace,term);
  assert.equal(result.total,5);
  assert.equal(result.results[0].id,'MED:12345');
 }
 assert.equal(searchWorkspace(workspace,'10.1234/Knee').total,0);
 assert.equal(workspaceIdentifier('https://doi.org.example.invalid/10.1234/Knee-A'),null);
});
test('ordinary search still supports general text and identifier output excludes private snapshots',()=>{
 assert.equal(searchWorkspace(workspace,'unlinked').results[0].id,'r2');
 const exact=searchWorkspace(workspace,'PMID 12345',{limit:1});
 assert.equal(exact.total,5);
 assert.equal(exact.results.length,1);
 assert.equal('pmids' in exact.results[0],false);
});
