import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {teachingReflectionReference,teachingMarkdown} from '../web/teaching.js';import {validateWorkspace,emptyWorkspace} from '../web/workspace-data.js';import {formatReference,referenceListEntries,referenceSections,referenceReview} from '../web/references.js';import {ctrReferenceList} from '../web/harvard-ctr.js';import {retainWorkspaceSourceWarnings} from '../worker/source-warnings.js';import {newAppraisal} from '../web/appraisal.js';import {openAlexDOIPaper} from '../web/research.js';
const f=JSON.parse(readFileSync('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures;
test('teaching provenance text identifies the exact plan/time and retains warning without new persisted fields',()=>{
 const p=structuredClone(f.base.teachingPlans[0]);p.sources[0].retracted=true;
 const ref=teachingReflectionReference(p);assert.match(ref,/ID tp-1/);assert.ok(ref.includes(p.updatedAt));assert.match(ref,/WARNING/);assert.ok(ref.length<1000);
 const reflection={...f.linkedReflection,appraisalId:undefined,paperId:undefined,basis:undefined,source:ref,sourceRetracted:true};
 const saved=validateWorkspace({...emptyWorkspace(),reflections:[reflection]});assert.equal(saved.reflections[0].source,ref);assert.equal(saved.reflections[0].minutes,11);
 const original=teachingMarkdown(p);p.sources=[];assert.match(original,/marked as retracted/);assert.match(original,/Abstract only/);
 assert.throws(()=>teachingReflectionReference({...p,id:'../foreign'}));
});
test('Leeds journal medium is explicit/export-only: URL-only online, print and unknown are distinct',()=>{
 const p={id:'MED:999990001',pmid:'999990001',title:'Fictional',authors:'Example A',authorList:['Example A'],year:'2024',journal:'Fixture journal',pages:'1-4',url:'https://example.invalid/original'};
 const online=formatReference(p,'harvard',{readingMedium:'online',accessDate:'2026-12-01'});assert.match(online.text,/\[Online\]/);assert.match(online.text,/1 December 2026/);
 const print=formatReference({...p,doi:'10.5555/fixture'},'harvard',{readingMedium:'print'});assert.doesNotMatch(print.text,/Online|Accessed|Available from/);
 const unknown=formatReference(p,'harvard',{accessDate:'2026-12-01'});assert.doesNotMatch(unknown.text,/\[Online\]/);assert.match(unknown.notes.join(' '),/Confirm whether/);
 const missing=referenceReview([{...p,doi:'10.5555/unknown'}],'harvard',{readingMedia:new Map()});assert.equal(missing.missingReadingMedia.length,1);assert.doesNotMatch(missing.entries[0].text,/\[Online\]|Accessed|Available from/);assert.throws(()=>referenceSections([p],'harvard',{readingMedia:new Map()}),/printed or online/);
 const map=new Map([[p.id,'print']]);assert.equal(referenceListEntries([p],'harvard',{readingMedia:map})[0].accessDateRequired,false);
 assert.ok(referenceSections([p],'harvard',{readingMedia:map}));assert.equal('medium' in p,false);
 assert.doesNotMatch(formatReference(p,'apa',{readingMedium:'online'}).text,/\[Online\]/);
});
test('distinct truncated in-text identities receive a review warning without invented suffixes or new eligibility policy',()=>{
 const a={...f.ctrA,authors:[{family:'Example',given:'Amira'},{family:'Birch',given:'Bo'},{family:'Cedar',given:'Ci'},{family:'Fir',given:'Do'}]},b={...a,doi:'10.5555/other',title:'Different fictional work',authors:[a.authors[0],{family:'Juniper',given:'Ju'},a.authors[2],a.authors[3]]};
 const rows=ctrReferenceList([a,b]);assert.equal(rows[0].inText,rows[1].inText);assert.ok(rows.every(r=>r.warningCodes.includes('SHORT_CITATION_AMBIGUOUS')));assert.ok(rows.every(r=>r.canExport));assert.ok(rows.every(r=>r.yearSuffix===''));
 assert.ok(!ctrReferenceList([a,a])[0].warningCodes.includes('SHORT_CITATION_AMBIGUOUS'));
 const p1={...f.papers.medA,doi:a.doi},p2={...f.papers.medB,doi:b.doi};const metadata=new Map([[a.doi,{...a,type:'journal-article'}],[b.doi,{...b,type:'journal-article'}]]);
 const normal=referenceListEntries([p1,p2],'apa',{metadata});assert.ok(normal.every(r=>r.notes.some(n=>n.includes('same shortened'))));
});
test('canonical publication warnings persist across all records, but not through IDs reattached to another publication',()=>{
 const prior=structuredClone(f.base);prior.saved[0].retracted=true;prior.appraisals=[{...f.appraisals.medA,sourceRetracted:true}];
 const next=validateWorkspace({...f.base,appraisals:[{...f.appraisals.medB,id:prior.appraisals[0].id}],reflections:[{...f.linkedReflection,paperId:f.papers.medB.id}]});
 retainWorkspaceSourceWarnings(next,prior);assert.equal(next.saved[0].retracted,true);assert.equal(next.teachingPlans[0].sources[0].retracted,true);assert.equal(next.appraisals[0].sourceRetracted,false);assert.equal(next.reflections[0].sourceRetracted,undefined);assert.equal(next.saved[1].retracted,false);
 const malformed=structuredClone(f.base);malformed.saved[0].id='MED:777';malformed.saved[0].retracted=true;
 const clean=validateWorkspace(f.base);retainWorkspaceSourceWarnings(clean,malformed);assert.equal(clean.teachingPlans[0].sources[0].retracted,false);
});
test('OpenAlex completeness is deliberately unverified after legacy normalization; appraisals retain the caveat',()=>{
 const p=openAlexDOIPaper({id:'https://openalex.org/W123',doi:'10.5555/capped',title:'Fictional',authors:Array.from({length:9},(_,i)=>'Example '+i),authorsTruncated:true});assert.equal(p.authorList.length,8);
 const w=validateWorkspace({...emptyWorkspace(),saved:[p]});assert.match(newAppraisal(w.saved[0],'a').citation,/Byline completeness unverified/);assert.ok(!Object.hasOwn(w.saved[0],'authorsTruncated'));
});
