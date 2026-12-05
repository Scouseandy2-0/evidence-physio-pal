import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePaper,doiURL,identifyPaper,externalResearchLinks} from '../web/research.js';

const paper={source:'MED',id:'123',title:'Fictional paper'};

test('a PubMed Central identifier does not on its own imply free or open access',()=>{
 for(const extra of [{inPMC:'Y',isOpenAccess:'N'},{inPMC:'N',isOpenAccess:'Y'},{inPMC:'Y',isOpenAccess:'Y',pmcid:'PMC1/../../other'}]){
  assert.equal(normalizePaper({...paper,pmcid:'PMC123',...extra}).fullText,null);
 }
});
test('a matching indexed PMC link is not duplicated',()=>{
 const url='https://pmc.ncbi.nlm.nih.gov/articles/PMC123';
 const p=normalizePaper({...paper,isOpenAccess:'Y',inPMC:'Y',pmcid:'PMC123',fullTextUrlList:{fullTextUrl:[{availabilityCode:'OA',url,documentStyle:'HTML'}]}});
 assert.equal(p.fullTextLinks.length,1);assert.equal(p.fullText,url);
});
test('exact public handoffs preserve identifiers without URL traversal',()=>{
 assert.equal(externalResearchLinks('PMID:123').pubmed,'https://pubmed.ncbi.nlm.nih.gov/123/');
 assert.equal(externalResearchLinks('DOI:10.1234/a#b').publisher,'https://doi.org/10.1234/a%23b');
 assert.equal(externalResearchLinks('ordinary keywords').publisher,null);
 assert.equal(doiURL('10.1234/a/../b'),null);
 assert.equal(identifyPaper('10.1234/a/../b'),null);
});
