import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {openAlexDOIPaper,toRIS,paperReference} from '../web/research.js';
import {appraisalMarkdown,newAppraisal,reflectionFromAppraisal} from '../web/appraisal.js';
import {portfolioMarkdown,portfolioEvidence,portfolioHTML} from '../web/portfolio.js';
import {learningSections} from '../web/learning-documents.js';
import {searchWorkspace} from '../web/workspace-search.js';
const source={id:'https://openalex.org/W123',title:'Fictional DOI paper',doi:'10.1234/Case',retracted:true};
test('DOI-only records round-trip, link appraisal and CPD, and export with honest source metadata',()=>{
 const paper=openAlexDOIPaper(source);
 const appraisal={...newAppraisal(paper,'appt'),basis:'fullText',findings:'Fictional findings',nextStep:'Read another paper'};
 const reflection={...reflectionFromAppraisal(appraisal),id:'reflect',date:'2026-12-05',minutes:15};
 const workspace=validateWorkspace({...emptyWorkspace(),saved:[paper],appraisals:[appraisal],reflections:[reflection]});
 assert.equal(workspace.saved[0].id,'DOI:10.1234/case');
 assert.equal(workspace.saved[0].pmid,'');
 assert.equal(workspace.saved[0].indexedURL,source.id);
 assert.equal(workspace.reflections[0].source,'https://doi.org/10.1234/case');
 assert.equal(workspace.reflections[0].sourceRetracted,true);
 assert.match(toRIS(workspace.saved),/DO  - 10\.1234\/case/);
 assert.doesNotMatch(toRIS(workspace.saved),/pubmed\.ncbi/);
 assert.match(appraisalMarkdown(workspace.appraisals[0]),/https:\/\/doi\.org\/10\.1234\/case/);
 const evidence=portfolioEvidence(workspace,workspace.reflections);
 assert.equal(evidence.papers[0].url,'https://doi.org/10.1234/case');
 assert.equal(evidence.appraisals.length,1);
 assert.match(portfolioMarkdown(workspace),/10\.1234\/case/);
 const html=portfolioHTML(workspace);
 assert.match(html,/<a href="https:\/\/doi\.org\/10\.1234\/case">Open publisher via DOI<\/a>/);
 assert.doesNotMatch(html,/pubmed\.ncbi/);
 assert.equal(learningSections('appraisal',workspace.appraisals[0]).find(x=>x.kind==='link').url,'https://doi.org/10.1234/case');
 assert.equal(searchWorkspace(workspace,'DOI:10.1234/CASE').total,3);
});
test('mixed PMID and DOI identities, redirects and mismatched DOI records are rejected',()=>{
 const valid=openAlexDOIPaper(source);
 for(const p of [{...valid,pmid:'123'},{...valid,doi:'10.1234/different'},{...valid,openAlexURL:'https://openalex.org.evil.example/W123'}]){
  assert.throws(()=>validateWorkspace({...emptyWorkspace(),saved:[p]}));
 }
 assert.equal(paperReference('DOI:10.1234/x/../y'),null);
 assert.equal(openAlexDOIPaper({...source,pmid:'123'}),null);
});
