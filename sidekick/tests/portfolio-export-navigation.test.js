import assert from 'node:assert/strict';
import test from 'node:test';
import {unzipSync,strFromU8} from 'fflate';
import {portfolioActivityBreakdown,portfolioReviewChecklist,portfolioSourceLink,portfolioHTML,portfolioMarkdown} from '../web/portfolio.js';
import {portfolioSections,portfolioPDF,portfolioWord} from '../src/portfolio-exports.js';
import {emptyWorkspace} from '../web/workspace-data.js';

const now=new Date(2026,11,5,12);
const make=(id,title,date,kind,minutes,source,followUpDate)=>({id,title,date,kind,minutes,source,followUpDate,learning:'Fictional learning note',action:'Review independently'});
const fixtures=[
 make('record-a','Selected knee record','2026-11-27','Reading',17,'PMID: 9123','2026-12-18'),
 make('record-b','Selected shoulder record','2026-11-26','Teaching',40,'https://doi.org/10.1234/Fiction%3Fpart%23note','2026-12-05'),
 make('record-c','Selected revision record','2026-11-25','Reading',13,'Supporting notes at https://unrelated.example.invalid/path','2026-12-03'),
 make('record-d','Selected undated record','2026-11-24','Reading',5,'',''),
 make('private','DO NOT INCLUDE THIS OLDER RECORD','2026-02-10','Unselected activity',98,'PMID: 899999','2026-12-02'),
];
const scope={from:'2026-11-01'};
const workspace=()=>({...emptyWorkspace(),reflections:structuredClone(fixtures)});
const plain=sections=>sections.map(x=>x.text).join('\n');

test('selected activity labels report their own counts and minutes without adding unselected work',()=>{
 const expected=[{kind:'Teaching',count:1,minutes:40},{kind:'Reading',count:3,minutes:35}];
 assert.deepEqual(portfolioActivityBreakdown(fixtures.slice(0,4)),expected);
 const w=workspace(),snapshot=structuredClone(w);
 for(const output of [portfolioHTML(w,scope,now),portfolioMarkdown(w,scope,now),plain(portfolioSections(w,scope,now))]){
  assert.match(output,/Time by activity type/);
  assert.match(output,/Teaching · 1 reflection · 40 recorded minutes/);
  assert.match(output,/Reading · 3 reflections · 35 recorded minutes/);
  assert.doesNotMatch(output,/Unselected activity|98 recorded minutes|DO NOT INCLUDE/);
 }
 assert.deepEqual(w,snapshot);
});

test('review checklist orders selected valid dates and labels due-today separately from reminders',()=>{
 const expected=[
  {title:'Selected revision record',date:'2026-12-03',when:'Due by export date'},
  {title:'Selected shoulder record',date:'2026-12-05',when:'Due by export date'},
  {title:'Selected knee record',date:'2026-12-18',when:'Future review date'},
 ];
 assert.deepEqual(portfolioReviewChecklist([...fixtures.slice(0,4),{title:'Invalid date',followUpDate:'2026-02-30'}],now),expected);
 for(const output of [portfolioHTML(workspace(),scope,now),portfolioMarkdown(workspace(),scope,now),plain(portfolioSections(workspace(),scope,now))]){
  const section=output.slice(output.indexOf('Review-date checklist'));
  assert.match(section,/not scheduled reminders or a record of completed actions/);
  assert.match(section,/2026-12-03 · Selected revision record · Due by export date/);
  assert.match(section,/2026-12-05 · Selected shoulder record · Due by export date/);
  assert.match(section,/2026-12-18 · Selected knee record · Future review date/);
  assert.doesNotMatch(section,/Selected undated|DO NOT INCLUDE/);
  assert(section.indexOf('2026-12-03')<section.indexOf('2026-12-05')&&section.indexOf('2026-12-05')<section.indexOf('2026-12-18'));
 }
});

test('only exact source identifiers gain fixed resolver links; arbitrary source notes stay plain',()=>{
 assert.equal(portfolioSourceLink('PMID: 9123'),'https://pubmed.ncbi.nlm.nih.gov/9123/');
 assert.equal(portfolioSourceLink(fixtures[1].source),'https://doi.org/10.1234/fiction%3Fpart%23note');
 for(const source of [fixtures[2].source,'https://unrelated.example.invalid/path','DOI: 10.1234/..','https://pubmed.ncbi.nlm.nih.gov.invalid/1/','See PMID: 9123'])
  assert.equal(portfolioSourceLink(source),null,source);
 const w=workspace();
 const sections=portfolioSections(w,scope,now),html=portfolioHTML(w,scope,now),markdown=portfolioMarkdown(w,scope,now);
 const inline=sections.filter(s=>s.url&&s.text!==s.url);
 assert.deepEqual(inline.map(s=>s.url),['https://pubmed.ncbi.nlm.nih.gov/9123/','https://doi.org/10.1234/fiction%3Fpart%23note']);
 assert.match(html,/<a href="https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/9123\/">PMID: 9123<\/a>/);
 assert.match(markdown,/Open source: <https:\/\/doi\.org\/10\.1234\/fiction%3Fpart%23note>/);
 assert.match(html,/Supporting notes at https:\/\/unrelated\.example\.invalid\/path/);
 assert.doesNotMatch(html,/href="https:\/\/unrelated|899999/);
});

test('actual PDF and Word include internal links to selected reflection headings, and no external navigation relationships',async()=>{
 const w=workspace();
 const expected=fixtures.slice(0,4).map((_,i)=>'psk_reflection_'+(i+1));
 const sections=portfolioSections(w,scope,now);
 assert.deepEqual(sections.filter(s=>s.jump).map(s=>s.jump),expected);
 assert.deepEqual(sections.filter(s=>s.id).map(s=>s.id),expected);
 assert.equal(portfolioSections(w,{...scope,kind:'Teaching'},now).filter(s=>s.jump||s.id).length,0);
 const word=unzipSync(await portfolioWord(w,scope,now)),xml=strFromU8(word['word/document.xml']),relationships=strFromU8(word['word/_rels/document.xml.rels']);
 for(const target of expected){
  assert.match(xml,new RegExp('w:anchor="'+target+'"'));
  assert.match(xml,new RegExp('w:name="'+target+'"'));
  assert.doesNotMatch(relationships,new RegExp(target));
 }
 assert.match(relationships,/https:\/\/doi\.org\/10\.1234\/fiction%3Fpart%23note/);
 assert.doesNotMatch(relationships,/unrelated|899999/);
 const pdf=Buffer.from(await portfolioPDF(w,scope,now)).toString('latin1');
 for(const target of expected){
  assert.match(pdf,new RegExp('/D\\s+\\('+target+'\\)'));
  assert.match(pdf,new RegExp('\\('+target+'\\)\\s+\\['));
 }
 assert.match(pdf,/https:\/\/doi\.org\/10\.1234\/fiction%3Fpart%23note/);
 assert.doesNotMatch(pdf,/unrelated|899999/);
});
