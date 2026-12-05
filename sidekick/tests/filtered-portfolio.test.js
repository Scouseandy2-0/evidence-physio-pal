import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {usabilityFixture,usabilityFilters,usabilityNow} from '../qa/usability-fixture.js';
import {filterReflections,portfolioEvidence,portfolioSummary,portfolioMarkdown,portfolioHTML} from '../web/portfolio.js';
import {portfolioSections,portfolioWord} from '../src/portfolio-exports.js';

test('multi-record combined scope keeps inclusive boundary dates and excludes each control record',()=>{
 const workspace=usabilityFixture(),before=structuredClone(workspace);
 const records=filterReflections(workspace.reflections,usabilityFilters,usabilityNow);
 assert.deepEqual(records.map(r=>r.id),['included-end','included-start']);
 assert.deepEqual(portfolioSummary(records),{count:2,minutes:55,activities:1,followedUp:2});
 const evidence=portfolioEvidence(workspace,records);
 assert.deepEqual(evidence.papers.map(p=>p.pmid),['199999992','199999991']);
 assert.deepEqual(evidence.appraisals.map(a=>a.id),['fixture-appraisal-1','fixture-appraisal-2']);
 for(const content of [portfolioSections(workspace,usabilityFilters,usabilityNow).map(s=>s.text).join('\n'),portfolioMarkdown(workspace,usabilityFilters,usabilityNow),portfolioHTML(workspace,usabilityFilters,usabilityNow)]){
  for(const expected of ['FICTIONAL INCLUDED knee learning','FICTIONAL INCLUDED shoulder learning','2026-11-01','2026-11-30','2026-12-15','55 recorded minutes','199999991','199999992','fixture-appraisal-1','fixture-appraisal-2','Included appraisal findings','Abstract only','café £ α'])assert(content.includes(expected),expected);
  assert.doesNotMatch(content,/EXCLUDED|199999993|fixture-appraisal-3|2026-10-31|2026-12-01/);
 }
 assert.deepEqual(workspace,before);
});

test('actual Word body and hyperlink relationships exclude unrelated saved evidence',async()=>{
 const files=unzipSync(await portfolioWord(usabilityFixture(),usabilityFilters,usabilityNow));
 const body=strFromU8(files['word/document.xml']),rels=strFromU8(files['word/_rels/document.xml.rels']);
 for(const expected of ['FICTIONAL INCLUDED knee learning','FICTIONAL INCLUDED shoulder learning','2026-11-01','2026-11-30','2026-12-15','55 recorded minutes','Included appraisal findings'])assert(body.includes(expected),expected);
 for(const content of [body,rels])assert.doesNotMatch(content,/EXCLUDED|199999993|fixture-appraisal-3|2026-10-31|2026-12-01/);
 for(const pmid of ['199999991','199999992'])assert(rels.includes(`https://pubmed.ncbi.nlm.nih.gov/${pmid}/`));
});
