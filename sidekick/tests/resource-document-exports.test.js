import test from 'node:test';import assert from 'node:assert/strict';
import {sampleUnit,samplePack,studentUnitMarkdown,learningPackMarkdown} from '../web/learning-library.js';
import {resourceDocumentSections} from '../web/learning-documents.js';
import {documentWord,documentPDF} from '../src/portfolio-exports.js';
import {unzipSync,strFromU8} from 'fflate';
test('student and teaching resource sections keep authored questions, sources, version and review limits',()=>{
 for(const [item,markdown]of [[sampleUnit,studentUnitMarkdown(sampleUnit)],[samplePack,learningPackMarkdown(samplePack)]]){
  const sections=resourceDocumentSections(markdown,item.title),text=sections.map(s=>s.text).join('\n');assert.equal(sections[0].kind,'title');assert.match(text,new RegExp(item.version.replaceAll('.','\\.')));assert.match(text,/review pending|not clinically reviewed|clinical review|Content review pending|NOT RECORDED|review/i);assert.match(text,/https:\/\//);assert.ok(sections.some(s=>s.kind==='heading'));assert.doesNotMatch(text,/^#{1,3} /m);
 }
 assert.throws(()=>resourceDocumentSections('','x'),/complete/);
});
test('student and teaching sample documents produce real PDF/Word without rewriting source content',async()=>{
 for(const [item,markdown]of [[sampleUnit,studentUnitMarkdown(sampleUnit)],[samplePack,learningPackMarkdown(samplePack)]]){
  const before=JSON.stringify(item),sections=resourceDocumentSections(markdown,item.title);const xml=strFromU8(unzipSync(await documentWord(sections,item.title))['word/document.xml']);assert.ok(xml.includes(item.title.replaceAll('&','&amp;')));assert.match(xml,/https:\/\//);const pdf=Buffer.from(await documentPDF(sections,item.title)).toString('latin1');assert.ok(pdf.startsWith('%PDF-'));assert.match(pdf,/%%EOF/);assert.equal(JSON.stringify(item),before);
 }
});
