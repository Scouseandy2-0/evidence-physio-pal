import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {referenceSections,referenceListEntries,referenceListText,referenceReview,referenceVerificationSections,actualAccessDate,verifiedJournalAbbreviation} from '../web/references.js';
import {documentWord,documentPDF,academicDocumentDefinition} from '../src/portfolio-exports.js';
const papers=Array.from({length:3},(_,i)=>({id:'fictional-'+i,doi:'10.1234/academic-'+i,title:['Zulu learning','Alpha learning','Beta learning'][i],year:'2024'}));
const metadata=new Map(papers.map((p,i)=>[p.doi,{...p,type:'journal-article',authors:[{family:'Example',given:'Alice'},{family:'Brown',given:'Ben'}],journal:'Physical therapy',volume:'12',issue:'2',articleNumber:'e'+(10+i)}]));
const options={metadata,accessDates:new Map(papers.map(p=>[p.doi,'2026-12-01']))};
test('same complete byline/year is lettered by title within the selection and in-text mapping agrees',()=>{
 for(const style of ['apa','harvard']){const rows=referenceListEntries(papers,style,options);assert.deepEqual(rows.map(r=>r.yearSuffix),['a','b','c']);assert.ok(rows[0].text.includes('Alpha learning'));assert.match(rows[0].inText,/2024a/);assert.match(rows[2].inText,/2024c/);const single=referenceListEntries([papers[0]],style,options);assert.equal(single[0].yearSuffix,'');}
 assert.equal(papers[0].year,'2024');assert.equal(metadata.get(papers[0].doi).year,'2024');
});
test('incomplete bylines, duplicate IDs and indistinguishable titles never receive guessed letters',()=>{
 const truncated=new Map([...metadata].map(([k,v])=>[k,{...v,authorsTruncated:true}]));assert.ok(referenceListEntries(papers,'apa',{metadata:truncated}).every(r=>r.yearSuffix===''));
 const mixed=new Map(metadata);mixed.set(papers[0].doi,{...metadata.get(papers[0].doi),authorsTruncated:true});assert.ok(referenceListEntries(papers,'apa',{metadata:mixed}).every(r=>r.yearSuffix===''));
 const initialsMissing=new Map([...metadata].map(([k,v])=>[k,{...v,authors:[{family:'Example'}]}]));assert.ok(referenceListEntries(papers,'apa',{metadata:initialsMissing}).every(r=>r.yearSuffix===''&&r.notes.some(n=>n.includes('incomplete given-name'))));
 const repeated=referenceListEntries([papers[0],papers[0]],'apa',options);assert.ok(repeated.every(r=>r.yearSuffix===''&&r.notes.some(n=>n.includes('cannot be assigned safely'))));
 const sameTitle=new Map([...metadata].map(([k,v])=>[k,{...v,title:'Same title'}]));assert.ok(referenceListEntries(papers,'harvard',{...options,metadata:sameTitle}).every(r=>r.yearSuffix===''));
});
test('academic lists omit branding/guidance while a separate report preserves source warnings and style-specific checks',()=>{
 const p={...papers[0],retracted:true},opts={...options,metadata:new Map([[p.doi,{...metadata.get(p.doi),publicationNotices:[{kind:'retraction',doi:'10.1234/notice'}]}]])};
 for(const style of ['apa','harvard','vancouver','ama']){
  const sections=referenceSections([p],style,opts),text=referenceListText([p],style,opts),report=referenceVerificationSections([p],style,opts).map(s=>s.text).join('\n');
  assert.equal(sections[0].text,'References');assert.ok(sections.slice(1).every(s=>s.kind==='reference'));assert.match(text,/\[Retracted article\]/);assert.doesNotMatch(text,/PhysioSidekick|Check:|Numeric reference order|WARNING:/);assert.match(report,/10.1234\/notice/);assert.match(report,/WARNING: This source is marked retracted/);assert.doesNotMatch(report,/Check: Check/);
  if(['apa','harvard'].includes(style))assert.doesNotMatch(report,/first-citation order/);else assert.doesNotMatch(report,/APA sentence case|Same-author\/same-year/);
 }
});
test('Leeds exports require genuine valid user access dates and preserve article number syntax',()=>{
 assert.throws(()=>referenceSections(papers,'harvard',{metadata}),/actual access date/);
 assert.equal(actualAccessDate('2026-02-30'),'');assert.equal(actualAccessDate('2999-01-01'),'');assert.equal(actualAccessDate('2026-12-01'),'1 December 2026');
 const t=referenceListText(papers,'harvard',options);assert.match(t,/\[Accessed 1 December 2026\]/);assert.match(t,/article no: e11 \[no pagination\]/);assert.doesNotMatch(t,/date required|Numeric reference order/);
 assert.equal(referenceReview(papers,'harvard',{metadata}).missingAccessDates.length,3);
});
test('numeric variants preserve selected first-citation order and keep number separate from citation content',()=>{
 for(const style of ['ama','vancouver']){const rows=referenceSections(papers,style,options).slice(1);assert.deepEqual(rows.map(r=>r.number),[1,2,3]);assert.match(rows[0].text,/Zulu learning/);assert.match(referenceListText(papers,style,options),/1\. Example/);}
});
test('authoritative abbreviation coverage is exact and limited; metadata cannot invent NLM provenance',()=>{
 assert.equal(verifiedJournalAbbreviation('Physical therapy','2024').abbreviation,'Phys Ther');assert.equal(verifiedJournalAbbreviation('Physical therapy','1950'),null);assert.equal(verifiedJournalAbbreviation('Physiotherapy','2024'),null);
 const p=papers[0],opts={metadata:new Map([[p.doi,{...metadata.get(p.doi),journal:'Fictional Journal',journalAbbreviation:'Invent J',journalAbbreviationSource:'NLM'}]])};const row=referenceListEntries([p],'ama',opts)[0];assert.match(row.text,/Fictional Journal/);assert.doesNotMatch(row.text,/Invent J/);assert.ok(row.notes.some(n=>n.includes('not been verified')));
});
test('shared academic renderer measures APA half-inch indent/double spacing, and style-specific numeric layouts',async()=>{
 for(const style of ['apa','harvard','vancouver','ama']){
  const sections=referenceSections(papers,style,options),definition=academicDocumentDefinition(sections),word=await documentWord(sections,'References'),files=unzipSync(word),xml=strFromU8(files['word/document.xml']),styles=strFromU8(files['word/styles.xml']);
  assert.deepEqual(definition.pageMargins,[72,72,72,72]);assert.equal(definition.defaultStyle.color,'#000000');assert.equal(definition.defaultStyle.fontSize,12);assert.match(xml,/w:top="1440"/);assert.match(styles,/Liberation Serif/);assert.doesNotMatch(xml,/PhysioSidekick|Check:|WARNING:/);assert.equal(Object.keys(files).filter(k=>k.startsWith('word/fonts/')&&k.endsWith('.odttf')).length,4);
  if(style==='apa'){assert.match(xml,/w:hanging="720"/);assert.match(xml,/w:line="480"/);assert.match(xml,/w:val="center"/);assert.ok(Math.abs(definition.defaultStyle.lineHeight-2*(1825+443+87)/(1825+443))<1e-9);assert.equal(definition.content[1].leadingIndent,-36);assert.equal(definition.content[1].margin[0],36);}
  if(['ama','vancouver'].includes(style)){assert.match(xml,/w:tab/);assert.ok(definition.content[1].columns);assert.equal(definition.content[1].columns[1].width,595.28-144-24);assert.notEqual(definition.defaultStyle.lineHeight,2);}
  assert.equal(definition.pageBreakBefore({headlineLevel:2,pageNumbers:[1,2],startPosition:{top:100}},{getPreviousNodesOnPage:()=>[{headlineLevel:1}]}),false);assert.equal(definition.pageBreakBefore({headlineLevel:2,pageNumbers:[1,2],startPosition:{top:300}},{getPreviousNodesOnPage:()=>[{headlineLevel:2}]}),true);
  const pdf=await documentPDF(sections,'References');assert.ok(Buffer.from(pdf).subarray(0,5).equals(Buffer.from('%PDF-')));
 }
});

test('RIS review retains integrity warnings without imposing rendered-style dates, letters or abbreviations',()=>{
 const review=referenceReview(papers,'harvard',{metadata,managerTransfer:true});assert.equal(review.missingAccessDates.length,0);assert.ok(review.entries.every(r=>!r.accessDateRequired));assert.doesNotMatch(JSON.stringify(review.guidance),/first-citation|APA sentence|actual access date/);
});
