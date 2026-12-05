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

import {libraryRouteURL,readLibraryChoice,saveLibraryChoice} from '../web/paper-details.js';
import {appraisalReadingLinks} from '../web/appraisal.js';
test('library shortcuts are fixed, removable and isolated per account on a shared browser',()=>{
 const map=new Map([['physiosidekick-library-route','athens']]);
 const storage={getItem:key=>map.get(key),setItem:(k,v)=>map.set(k,v),removeItem:key=>map.delete(key)};
 assert.equal(readLibraryChoice(storage,'account-a'),''); // legacy choice was shared, not safely attributable
 assert.equal(saveLibraryChoice(storage,'account-a','nhs'),true);
 assert.equal(readLibraryChoice(storage,'account-a'),'nhs');
 assert.equal(readLibraryChoice(storage,'account-b'),'');
 assert.equal(saveLibraryChoice(storage,'account-b','https://example.test/'),false);
 assert.equal(libraryRouteURL('constructor'),null);
 assert.equal(saveLibraryChoice(storage,'account-a',''),true);
 assert.equal(readLibraryChoice(storage,'account-a'),'');
 assert.equal(readLibraryChoice(undefined,'account-a'),'');
});
test('appraisal reading links distinguish DOI from PubMed and avoid unrelated or unsafe links',()=>{
 const paper={id:'DOI:10.1234/qa',pmid:'',fullText:'https://example.test/open-paper'};
 const a={paperId:paper.id,pmid:''};
 assert.deepEqual(appraisalReadingLinks(a,paper),{original:'https://doi.org/10.1234/qa',label:'Open publisher via DOI',fullText:'https://example.test/open-paper',linked:true});
 for(const source of [{...paper,fullText:'javascript:alert(1)'},{...paper,fullText:'https://u:p@example.test/'},{...paper,id:'MED:999'}]){
  assert.equal(appraisalReadingLinks(a,source).fullText,null);
 }
 assert.equal(appraisalReadingLinks({paperId:'MED:123',pmid:'123'}).label,'Open original PubMed record');
 assert.equal(appraisalReadingLinks({paperId:'MED:123',pmid:'999'}).original,null);
});
