import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {filterReflections,followUpSummary,portfolioEvidence,portfolioHTML,portfolioMarkdown,portfolioReviewChecklist} from '../web/portfolio.js';
import {portfolioSections,portfolioWord} from '../src/portfolio-exports.js';
import {newAppraisal} from '../web/appraisal.js';
import {emptyWorkspace} from '../web/workspace-data.js';

const now=new Date(2026,11,5,12);
const r=(id,override={})=>({id,title:id,date:'2026-11-27',kind:'Reading',minutes:20,learning:'Reviewed a fictional record',action:'Check its source',...override});
const make=(reflections,appraisals=[])=>({...emptyWorkspace(),reflections,appraisals});
const outputs=(w,filters)=>[portfolioMarkdown(w,filters,now),portfolioHTML(w,filters,now),portfolioSections(w,filters,now).map(x=>x.text).join('\n')];
const a=(id,pmid,title)=>({...newAppraisal({id:'MED:'+pmid,pmid,title},id,now),findings:'Fictional evidence note'});

test('CPD text filtering accepts unaccented and reordered terms across fields, and exports the same selection',()=>{
 const records=[r('Included résumé',{learning:'Read the café study',outcome:'Followed up privately'}),r('Not selected',{learning:'Café only'})];
 const filters={term:'CAFE   PRIVATELY RESUME'};
 assert.deepEqual(filterReflections(records,filters,now).map(x=>x.id),['Included résumé']);
 for(const content of outputs(make(records),filters)){
  assert.match(content,/Included résumé/);
  assert.doesNotMatch(content,/Not selected|Café only/);
 }
});
test('review date summary, filters, checklist and exports agree on dates that cannot be used',()=>{
 const records=[r('Due today',{followUpDate:'2026-12-05'}),r('Future',{followUpDate:'2026-12-10'}),
  r('Impossible date',{followUpDate:'2026-11-31'}),r('Before learning',{followUpDate:'2026-11-25'}),r('No date')];
 assert.deepEqual(followUpSummary(records,now),{today:'2026-12-05',due:1,upcoming:1,undated:3});
 assert.deepEqual(filterReflections(records,{review:'due'},now).map(v=>v.title),['Due today']);
 assert.deepEqual(filterReflections(records,{review:'undated'},now).map(v=>v.title),['Before learning','Impossible date','No date']);
 assert.deepEqual(portfolioReviewChecklist(records,now).map(v=>v.title),['Due today','Future']);
 for(const content of outputs(make(records),{review:'undated'})){
  assert.match(content,/Review date: Not recorded/);
  assert.doesNotMatch(content,/2026-11-31|2026-11-25|Due today|Future/);
 }
});
test('an appraisal ID referencing a different paper cannot include its notes or source in an export',()=>{
 const p=a('candidate','77661','Do not attach unrelated candidate');
 const q=a('valid','77662','Retained associated evidence');
 const unrelated=r('Mismatched entry',{appraisalId:p.id,paperId:'MED:77888',basis:'abstract'});
 const related=r('Matching entry',{appraisalId:q.id,paperId:q.paperId,basis:'abstract'});
 const w=make([related,unrelated],[p,q]);
 const evidence=portfolioEvidence(w,w.reflections);
 assert.deepEqual(evidence.appraisals.map(x=>x.id),['valid']);
 assert.deepEqual(evidence.missingAppraisals,['candidate']);
 for(const content of outputs(w,{})){
  assert.match(content,/Retained associated evidence/);
  assert.match(content,/Linked appraisal unavailable: candidate/);
  assert.doesNotMatch(content,/77661|Do not attach unrelated candidate/);
 }
});
test('printable HTML jump list has descriptive links to each selected entry, with unique anchors for matching titles',()=>{
 const included=[r('Duplicate title'),r('Duplicate title',{id:'second',date:'2026-11-26'})];
 const w=make([...included,r('Out of range',{date:'2024-01-01'})]);
 const html=portfolioHTML(w,{from:'2026-01-01'},now);
 const nav=html.match(/<nav class="no-print" aria-label="Jump to a reflection">([\s\S]*?)<\/nav>/)?.[1];
 assert.ok(nav);
 assert.match(nav,/<a href="#psk-reflection-1">2026-11-27 · Duplicate title<\/a>/);
 assert.match(nav,/<a href="#psk-reflection-2">2026-11-26 · Duplicate title<\/a>/);
 assert.deepEqual([...html.matchAll(/<article id="(psk-reflection-\d+)" tabindex="-1"/g)].map(m=>m[1]),['psk-reflection-1','psk-reflection-2']);
 assert.doesNotMatch(html,/Out of range/);
 assert.doesNotMatch(portfolioHTML(make(included.slice(0,1)),{},now),/aria-label="Jump to a reflection"/);
});
test('Word Navigation pane receives real nested heading styles for reflections and appraisals',async()=>{
 const evidence=a('one','77422','Fictional link');
 const w=make([r('Fictional selected entry',{appraisalId:evidence.id,paperId:evidence.paperId})],[evidence]);
 const words=unzipSync(await portfolioWord(w,{},now));
 const xml=strFromU8(words['word/document.xml']);
 const paragraphs=[...xml.matchAll(/<w:p(?: [^>]*)?>.*?<\/w:p>/gs)].map(match=>match[0]);
 for(const [label,style] of [['Selected learning','Heading1'],['Time by activity type','Heading2'],['Fictional selected entry','Heading2'],['Evidence appendix','Heading1'],['Paper appraisal: Fictional link','Heading2']]){
  const paragraph=paragraphs.find(p=>p.includes('>'+label+'</w:t>'));
  assert.ok(paragraph,label);
  assert.match(paragraph,new RegExp('w:pStyle w:val="'+style+'"'));
 }
});
