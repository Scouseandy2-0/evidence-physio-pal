import test from 'node:test';import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {formatReference,referenceSections,preferredReferenceStyle,rememberReferenceStyle} from '../web/references.js';
import {documentPDF,documentWord} from '../src/portfolio-exports.js';
const p={title:'A fictional research question',authors:'Example A, Researcher B',authorList:['Example A','Researcher B'],doi:'10.1234/fictional',journal:'Fictional Journal',year:'2024',volume:'12',issue:'2',pages:'14-21'};
const metadata={...p,type:'journal-article',authors:[{family:'Example',given:'Alice'},{family:'Researcher',given:'Ben'}]};
test('four journal styles preserve DOI and metadata; APA punctuation and italics match its journal pattern',()=>{
 const apa=formatReference(p,'apa',{metadata});
 assert.equal(apa.text,'Example, A., & Researcher, B. (2024). A fictional research question. Fictional Journal, 12(2), 14-21. https://doi.org/10.1234/fictional');
 assert.equal(apa.inText,'(Example & Researcher, 2024)');assert.deepEqual(apa.runs.filter(r=>r.italic).map(r=>r.text),['Fictional Journal','12']);
 assert.match(formatReference(p,'harvard',{metadata}).text,/Example, A. and Researcher, B. 2024/);
 assert.match(formatReference(p,'vancouver',{metadata,number:4}).text,/Example A, Researcher B/);assert.equal(formatReference(p,'vancouver',{metadata,number:4}).inText,'[4]');
 assert.equal(formatReference(p,'ama',{metadata,number:12}).inText,'¹²');assert.match(formatReference(p,'ama',{metadata}).text,/doi:10.1234\/fictional/);
});
test('long names, organisations, missing metadata and unsupported publication types are explicit',()=>{
 const authors=Array.from({length:21},(_,i)=>({family:'Author'+i,given:'First'}));
 const apa=formatReference(p,'apa',{metadata:{...metadata,authors}});assert.match(apa.text,/Author18, F., … Author20, F./);assert.doesNotMatch(apa.text,/Author19/);
 assert.match(formatReference(p,'ama',{metadata:{...metadata,authors}}).text,/Author2 F, et al/);
 assert.match(formatReference(p,'vancouver',{metadata:{...metadata,authors}}).text,/Author5 F, et al./);
 const raw=formatReference(p,'apa');assert.equal(raw.inText,'');assert.match(raw.notes.join(' '),/not guessed/);
 const mismatch=formatReference(p,'apa',{metadata:{...metadata,doi:'10.1234/other',title:'Wrong paper'}});assert.doesNotMatch(mismatch.text,/Wrong paper/);
 assert.equal(formatReference(p,'apa',{metadata:{...metadata,type:'book-chapter'}}).complete,false);
 assert.match(formatReference(p,'apa',{metadata:{...metadata,type:'book-chapter'}}).notes.join(' '),/book-chapter/);
 const org=formatReference(p,'apa',{metadata:{...metadata,authors:[{name:'Fictional Research Group'}]}});assert.equal(org.inText,'(Fictional Research Group, 2024)');
 assert.throws(()=>formatReference(p,'bad'));assert.throws(()=>formatReference(p,'ama',{number:0}));
});
test('preference persistence fails safely and a filtered reference list does not mutate saved papers',()=>{
 const unavailable={getItem(){throw Error();},setItem(){throw Error();}};assert.equal(preferredReferenceStyle(unavailable),'harvard');assert.equal(rememberReferenceStyle(unavailable,'apa'),false);
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};assert.equal(rememberReferenceStyle(storage,'apa'),true);assert.equal(preferredReferenceStyle(storage),'apa');assert.equal(rememberReferenceStyle(storage,'bad'),false);
 const before=JSON.stringify(p);const s=referenceSections([p],'apa',{metadata:new Map([[p.doi,metadata]])});assert.match(s.map(x=>x.text).join('\n'),/fictional research question/);assert.equal(JSON.stringify(p),before);assert.throws(()=>referenceSections([],'apa'),/at least one/);
});
test('reference list Word and PDF are genuine files and Word preserves reference italics',async()=>{
 const sections=referenceSections([p],'apa',{metadata:new Map([[p.doi,metadata]])});
 const word=await documentWord(sections,'My reference list');const xml=strFromU8(unzipSync(word)['word/document.xml']);assert.match(xml,/A fictional research question/);assert.match(xml,/w:i/);assert.match(xml,/https:\/\/doi.org\/10.1234\/fictional/);
 const pdf=Buffer.from(await documentPDF(sections,'My reference list')).toString('latin1');assert.ok(pdf.startsWith('%PDF-'));assert.match(pdf,/%%EOF/);
});
