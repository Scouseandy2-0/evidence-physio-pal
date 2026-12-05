import test from 'node:test';
import assert from 'node:assert/strict';
import {portfolioEvidence,portfolioHTML,portfolioMarkdown} from '../web/portfolio.js';
const record=(id,source,props={})=>({id,source,date:'2026-12-05',kind:'Reading',title:id,minutes:10,learning:'Fictional note',action:'Review',...props});
const saved=[
 {pmid:'12345',doi:'10.1234/Knee-ABC',title:'Fictional knee reference'},
 {pmid:'56789',doi:'10.1234/Other',title:'Excluded saved reference'}
];
const fixture={saved,appraisals:[],reflections:[
 record('Included by DOI','https://doi.org/10.1234/Knee%2DABC'),
 record('Included PubMed copy','https://pubmed.ncbi.nlm.nih.gov/12345?utm_source=example',{sourceRetracted:true}),
 record('Excluded reflection','PMID 56789',{kind:'Teaching'})
]};
test('filtered exports group exact PubMed and DOI references, keep warnings and exclude unselected records',()=>{
 const selected=fixture.reflections.filter(r=>r.kind==='Reading');
 assert.deepEqual(portfolioEvidence(fixture,selected).papers,[{pmid:'12345',title:'Fictional knee reference',citation:'',url:'https://pubmed.ncbi.nlm.nih.gov/12345/',retracted:true}]);
 for(const build of [portfolioHTML,portfolioMarkdown]){
  const output=build(fixture,{kind:'Reading'});
  assert.match(output,/Fictional knee reference/);
  assert.match(output,/https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/12345\//);
  assert.match(output,/WARNING/);
  assert.doesNotMatch(output,/56789|Excluded saved reference|Excluded reflection/);
 }
});
test('unresolved DOI is retained as authored but never invents an appendix citation',()=>{
 const r=record('Unresolved citation','https://doi.org/10.1234/no-match');
 const subject={...fixture,reflections:[r]};
 assert.deepEqual(portfolioEvidence(subject,[r]).papers,[]);
 assert.match(portfolioMarkdown(subject),/https:\/\/doi\.org\/10\.1234\/no-match/);
});
test('record association wins over pasted text and an ambiguous DOI does not guess',()=>{
 const r=record('Linked','https://doi.org/10.1234/Other',{paperId:'MED:12345'});
 assert.equal(portfolioEvidence(fixture,[r]).papers[0].pmid,'12345');
 const ambiguous={...fixture,saved:[...saved,{pmid:'333',doi:'10.1234/knee-abc',title:'Another record'}]};
 assert.deepEqual(portfolioEvidence(ambiguous,[fixture.reflections[0]]).papers,[]);
});
