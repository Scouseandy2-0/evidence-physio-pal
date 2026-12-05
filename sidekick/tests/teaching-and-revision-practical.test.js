import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {newTeachingPlan,suggestedAgenda,teachingAgendaCheck,teachingSource,teachingSourceCheck,teachingMarkdown} from '../web/teaching.js';
import {filterStudyCards,newStudySet,saveStudyCard,rateStudyCard,studyMarkdown} from '../web/study.js';
import {learningSections} from '../web/learning-documents.js';
import {learningPDF,learningWord} from '../src/portfolio-exports.js';

const now=new Date('2026-12-05T12:00:00Z'), later=new Date('2026-12-06T12:00:00Z');
const paper={pmid:'91441',id:'MED:91441',title:'Fictional reference',authors:'Example Taylor',year:'2025',doi:'10.1234/fixture/a?b#c'};
const other={...paper,pmid:'914419',id:'MED:914419',title:'Other fictional reference',doi:'10.1234/not-a-match'};
const makeCard=(id,overrides={})=>saveStudyCard({question:'What did I learn from the café example?',answer:'Fictional answer - line one\nFictional line two.',paper,id,now,...overrides});
const text=sections=>sections.map(s=>s.text).join('\n');

test('teaching agenda flags edited timing, allocation gaps and unrecognised lines in exports',()=>{
 const capture=newTeachingPlan({},'personal-plan',now);
 assert.match(teachingAgendaCheck(15,suggestedAgenda(15)),/15 min.*fit the planned duration/);
 assert.match(teachingAgendaCheck(15,'- 9 minutes: Discuss\n8 min – Recheck'),/17 min.*2 min over/);
 assert.match(teachingAgendaCheck(15,'6 min: Intro\r\n2 mins: Review\rUntimed item'),/8 min.*7 min not yet allocated.*1 line has no recognised duration/);
 assert.match(teachingAgendaCheck(15,'15 min: Review\nAnother item'),/timed items alone.*1 line/);
 assert.match(teachingAgendaCheck(15,'Plan to discuss 5 min into this example'),/No timed items recognised/);
 const edited={...capture,agenda:'12 min: Discussion\n8 min: Reflection'};
 const before=JSON.stringify(edited);
 for(const output of [teachingMarkdown(edited),text(learningSections('teaching',edited,now))])
  assert.match(output,/20 min in timed items; 5 min over the plan/);
 assert.equal(JSON.stringify(edited),before);
});
test('exported facilitator source checks combine recorded reading states and caution without judging quality',()=>{
 const refs=[
  teachingSource(paper,{paperId:paper.id,pmid:paper.pmid,basis:'fullText'}),
  teachingSource({...other,retracted:true},{basis:'abstract'}),
  teachingSource({...other,pmid:'91442'},null),
 ];
 assert.match(teachingSourceCheck([]),/No papers attached/);
 const plan={...newTeachingPlan({},'personal-plan',now),sources:refs};
 for(const out of [teachingMarkdown(plan),text(learningSections('teaching',plan,now))]){
  assert.match(out,/1 full text · 1 abstract only · 0 not yet read · 1 not recorded/);
  assert.match(out,/1 source is marked as retracted/);
  assert.match(out,/not evidence quality or clinical approval/);
  assert.match(out,/https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/914419\//);
 }
});
test('revision filters resolve exact PMID or DOI from the card source and not incidental notes',()=>{
 const related=makeCard('related'), d=paper.doi;
 const incidental=rateStudyCard(makeCard('incidental',{paper:other,answer:'Possible comparison DOI '+d+' and PMID 91441.'}),'again',now);
 const items=[related,incidental];
 for(const term of ['PMID:91441','https://europepmc.org/article/MED/91441','https://pubmed.ncbi.nlm.nih.gov/91441/',
  'DOI:'+d,'https://doi.org/10.1234/FIXTURE/a%3Fb%23c']){
  assert.deepEqual(filterStudyCards(items,{term}).map(c=>c.id),['related'],term);
 }
 assert.deepEqual(filterStudyCards(items,{term:'PMID:91441',rating:'again'}),[]);
 assert.deepEqual(filterStudyCards(items,{term:'CAFE'}).map(c=>c.id),['related','incidental']);
});
test('revision exports put every practice prompt before any saved answer',async()=>{
 const set={...newStudySet('private-fixture',now),cards:[
  makeCard('one',{question:'Fictional first prompt',answer:'Hidden first answer'}),
  makeCard('two',{question:'Fictional second prompt',answer:'Hidden second answer',paper:other})
 ]};
 const word=unzipSync(await learningWord('revision',set,now));
 const xml=strFromU8(word['word/document.xml']);
 for(const output of [studyMarkdown(set),text(learningSections('revision',set,now)),xml]){
  const first=output.indexOf('Questions for practice'),last=output.indexOf('Saved answers and sources');
  assert.ok(first>=0&&last>first);
  const questionBlock=output.slice(first,last);
  assert.ok(questionBlock.includes('Fictional first prompt')&&questionBlock.includes('Fictional second prompt'));
  assert.doesNotMatch(questionBlock,/Hidden .* answer/);
  assert.ok(output.slice(last).includes('Hidden first answer'));
 }
 assert.match(xml,/w:pStyle w:val="Heading2"/);
 const pdf=Buffer.from(await learningPDF('revision',set,now)).toString('latin1');
 assert.ok(pdf.startsWith('%PDF-'));assert.match(pdf,/https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/91441\//);
 assert.doesNotMatch(studyMarkdown(newStudySet('empty',now)),/Questions for practice/);
});
test('formatting-only revision edits persist spelling bytes but do not reset the recall record',()=>{
 const original=rateStudyCard(makeCard('form'),'recalled',now);
 const question='  '+original.question.normalize('NFD')+'   ',answer=original.answer.replace('\n','  \r\n')+'\r\n';
 const formatted=saveStudyCard({question,answer,source:original.source,existing:original,now:later});
 assert.equal(formatted.question,question);
 assert.equal(formatted.answer,answer);
 assert.equal(formatted.updatedAt,later.toISOString());
 assert.equal(formatted.reviewedAt,original.reviewedAt);
 assert.equal(formatted.rating,'recalled');
 assert.equal(formatted.reviews,1);
 const changed=saveStudyCard({question,answer:answer+'Changed meaning.',source:original.source,existing:formatted,now:later});
 assert.equal(changed.rating,'unrated');
 assert.equal(changed.reviewedAt,'');
 const sourceChange=saveStudyCard({question,answer,source:{...original.source,retracted:true},existing:formatted,now:later});
 assert.equal(sourceChange.rating,'unrated');
 assert.equal(sourceChange.source.retracted,true);
});
