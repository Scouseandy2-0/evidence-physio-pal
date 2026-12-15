import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFileSync} from 'node:child_process';
import {unzipSync,strFromU8} from 'fflate';
import {learningWord,learningPDF} from '../src/portfolio-exports.js';
import {validateWorkspace} from '../web/workspace-data.js';import {retainSourceWarning} from '../web/paper-details.js';
import {teachingDOINote,teachingMarkdown,teachingSource} from '../web/teaching.js';import {saveStudyCard,studyMarkdown} from '../web/study.js';
const f=JSON.parse(readFileSync('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures;
const textPDF=bytes=>{const dir=mkdtempSync(join(tmpdir(),'psk-edu-'));try{const path=join(dir,'fiction.pdf');writeFileSync(path,bytes);return execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'});}finally{rmSync(dir,{recursive:true,force:true});}};
test('EDU-01-D exact DOI removal retains warnings/reading basis in real Markdown, DOCX and PDF',async()=>{
 const w=structuredClone(f.base),paper=w.saved.find(p=>p.id===f.papers.doiA.id);paper.retracted=true;retainSourceWarning(w,paper);w.saved=w.saved.filter(p=>p.id!==paper.id);
 const saved=validateWorkspace(w);
 for(const [kind,item,markdown] of [['teaching',saved.teachingPlans[0],teachingMarkdown],['revision',saved.studySets[0],studyMarkdown]]){
  const xml=strFromU8(unzipSync(await learningWord(kind,item))['word/document.xml']);const pdf=textPDF(await learningPDF(kind,item));
  for(const text of [markdown(item),xml,pdf]){assert.match(text,/marked as retracted/i);assert.match(text,/psk-fiction-a/);assert.match(text,/Reading basis not recorded/i);assert.match(text,/Aster task observation/);}
 }
 assert.equal(saved.teachingPlans[0].sources.find(s=>s.paperId===f.papers.doiB.id).retracted,false);
});
test('EDU-02-B/G pinned source basis remains abstract despite a newer full text appraisal; warning and recall semantics survive exports',async()=>{
 const origin=teachingSource(f.papers.medA,f.appraisals.medA),paper={...f.papers.medA,retracted:true};
 const card=saveStudyCard({id:'pinned',question:'Fictional prompt',answer:f.appraisals.medA.findings,paper,appraisal:{...f.appraisals.medA,basis:'fullText'},source:origin});
 assert.equal(card.source.readingBasis,'abstract');assert.equal(card.source.retracted,true);assert.equal(card.reviews,0);
 const set={...f.base.studySets[0],cards:[card]},xml=strFromU8(unzipSync(await learningWord('revision',set))['word/document.xml']);
 for(const text of [studyMarkdown(set),xml,textPDF(await learningPDF('revision',set))]){assert.match(text,/ASTER_FINDING/);assert.match(text,/Abstract only/);assert.match(text,/marked as retracted/i);assert.doesNotMatch(text,/BIRCH_FINDING/);}
 const existing={...card,rating:'recalled',reviews:3,reviewedAt:f.frozenTimes.time};
 const unchanged=saveStudyCard({question:' '+card.question+' ',answer:card.answer+'\r\n',source:card.source,existing});assert.equal(unchanged.rating,'recalled');assert.equal(unchanged.reviews,3);
});
test('EDU-04-B actual artifacts retain upgraded free-text guidance and no structured DOI attachment',async()=>{
 const plan={...f.base.teachingPlans[0],sources:[],guidance:teachingDOINote(f.guidanceMixed.lf,f.papers.doiA,{retracted:true})};
 for(const text of [teachingMarkdown(plan),strFromU8(unzipSync(await learningWord('teaching',plan))['word/document.xml']),textPDF(await learningPDF('teaching',plan))]){
  assert.match(text,/WARNING: Source marked as retracted/);assert.match(text,/Reading basis not recorded/);assert.match(text,/Keep my ordinary footer/);
 }
 assert.deepEqual(plan.sources,[]);
});
