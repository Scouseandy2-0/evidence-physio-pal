import test from 'node:test';
import assert from 'node:assert/strict';
import {formatReference,referenceSections,referenceListText,referenceCopyHTML,referenceCopyText,copyFormattedReference,referenceManagerRecords,mergeReferenceMetadata} from '../web/references.js';
import {toRIS} from '../web/research.js';
import {documentWord,documentPDF} from '../src/portfolio-exports.js';
import {unzipSync,strFromU8} from 'fflate';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
const p={doi:'10.1234/audit',title:'A fictional book',year:'2024',authorList:['Example A'],retracted:true};
const m={doi:p.doi,title:'Learning in Liverpool: NHS and McKenzie methods.',type:'book',year:'2024',authors:[{family:'Example',given:'Alice'}],publisher:'Fictional Press.',publisherPlace:'Leeds',edition:'2nd edition'};
test('punctuated books, chapters and publishers do not gain duplicate periods; standard edition spellings agree',()=>{
 for(const style of ['apa','harvard','ama','vancouver']){
  const result=formatReference(p,style,{metadata:m});assert.doesNotMatch(result.text,/\.\./);assert.match(result.text,/2nd ed\./);assert.match(result.text,/Liverpool: NHS and McKenzie/);
  const chapter=formatReference(p,style,{metadata:{...m,type:'book-chapter',journal:'Methods.',editors:[{family:'Jones',given:'Ben'}],pages:'13-21'}});assert.doesNotMatch(chapter.text,/\.\./);assert.match(chapter.text,/Jones/);
 }
 for(const edition of ['2','2nd','2nd ed.','2nd edition'])assert.match(formatReference(p,'apa',{metadata:{...m,edition}}).text,/\(2nd ed\.\)/);
 assert.doesNotMatch(formatReference(p,'apa',{metadata:{...m,edition:'1st edition'}}).text,/1st/);
});
test('APA preserves proper names and acronyms and explicitly identifies unverified sentence case and year-letter cases',()=>{
 const result=formatReference(p,'apa',{metadata:m});assert.match(result.notes.join(' '),/sentence case/);assert.match(result.notes.join(' '),/Same-author\/same-year letters/);assert.equal(result.complete,false);assert.match(result.text,/NHS and McKenzie/);
});
test('author-date lists compare full bylines, single authors, years and titles; TXT uses the same ordered sections',()=>{
 const papers=Array.from({length:5},(_,i)=>({...p,doi:'10.1234/'+i,title:'Saved '+i}));
 const authors=[m.authors,[...m.authors,{family:'Zebra',given:'Ben'}],[...m.authors,{family:'Abbott',given:'Ben'}],m.authors,m.authors];
 const metadata=new Map(papers.map((paper,i)=>[paper.doi,{...m,doi:paper.doi,authors:authors[i],title:['Z title','Coauthor Z','Coauthor A','B title','A title'][i],year:i===0?'2023':'2024'}]));
 for(const style of ['apa','harvard']){const sections=referenceSections(papers,style,{metadata,accessDates:new Map(papers.map(p=>[p.doi,'2026-12-01']))});const refs=sections.filter(s=>s.kind==='reference');assert.deepEqual(refs.map(r=>r.text.match(/(?:Z title|Coauthor Z|Coauthor A|B title|A title)/)[0]),['Z title','B title','A title','Coauthor A','Coauthor Z']);assert.equal(referenceListText(papers,style,{metadata,accessDates:new Map(papers.map(p=>[p.doi,'2026-12-01']))}),sections.map(s=>s.text).join('\n\n'));}
 const numeric=referenceSections(papers,'ama',{metadata}).filter(s=>s.kind==='reference');assert.equal(numeric[0].number,1);assert.match(numeric[0].text,/Z Title/);
});
test('Leeds online journal pattern distinguishes article numbers and flags a missing actual access date',()=>{
 const r=formatReference(p,'harvard',{metadata:{...m,type:'journal-article',journal:'Fictional Journal',volume:'12',articleNumber:'e104'}});
 assert.match(r.text,/\[Online\]\. 12, article no: e104 \[no pagination\]/);assert.match(r.text,/\[Accessed: date required\]\. Available from: https:\/\/doi.org/);assert.match(r.notes.join(' '),/actually accessed/);assert.doesNotMatch(r.text,/p\.e104/);
});
test('unattested abbreviated journal names are not silently presented as NLM verified',()=>{
 for(const style of ['ama','vancouver']){const r=formatReference(p,style,{metadata:{...m,type:'journal-article',journal:'Fictional Journal',journalAbbreviation:'Fic J'}});assert.match(r.text,/Fictional Journal/);assert.match(r.notes.join(' '),/not been verified/);}
});
test('exact DOI notices cannot disappear on a later unknown result and survive every citation export',()=>{
 const data={doi:p.doi,matched:true,metadata:m,notices:[{kind:'retraction',doi:'10.1234/notice'},{kind:'concern',doi:'10.1234/concern'}]};
 const first=mergeReferenceMetadata(p.doi,null,data),second=mergeReferenceMetadata(p.doi,first,{...data,notices:[]});assert.equal(second.publicationNotices.length,2);assert.equal(mergeReferenceMetadata('10.1234/other',first,data),null);
 for(const type of ['book','book-chapter','journal-article','dataset'])for(const style of ['apa','harvard','ama','vancouver']){const r=formatReference(p,style,{metadata:{...second,type}});assert.match(r.notes.join(' '),/WARNING:.*retracted/);assert.match(referenceCopyText(r),/10.1234\/notice/);assert.match(referenceCopyHTML(r),/10.1234\/concern/);}
 const metadata=new Map([[p.doi,second]]),ris=toRIS(referenceManagerRecords([p],metadata));assert.match(ris,/N1  - WARNING: Retraction/);assert.match(ris,/concern/);assert.equal(p.publicationNotices,undefined);
});
test('rich copying escapes hostile metadata and falls back to plain text when HTML is denied',async()=>{
 const r={text:'<img src=x onerror=alert(1)> & text',runs:[{text:'<img src=x onerror=alert(1)> & text',italic:true}],notes:['WARNING: <script>bad</script>']};
 assert.doesNotMatch(referenceCopyHTML(r),/<img|<script/);assert.match(referenceCopyHTML(r),/<em>&lt;img/);
 class Item{constructor(parts){this.parts=parts;}}
 let rich,plain;assert.equal(await copyFormattedReference(r,{ClipboardItem:Item,clipboard:{write:async items=>rich=items[0],writeText:async v=>plain=v}}),'rich');assert.equal(await rich.parts['text/plain'].text(),referenceCopyText(r));assert.equal(plain,undefined);
 assert.equal(await copyFormattedReference(r,{ClipboardItem:Item,clipboard:{write:async()=>{throw Error('Denied');},writeText:async v=>plain=v}}),'plain');assert.match(plain,/WARNING/);
 await assert.rejects(()=>copyFormattedReference(r,{clipboard:{},ClipboardItem:null}));
});
test('OpenAlex provenance and Crossref truncation never export as a complete byline',()=>{
 const paper={...p,openAlexURL:'https://openalex.org/W123'};assert.match(toRIS(referenceManagerRecords([paper])),/Author list may be incomplete/);
 const r=formatReference(p,'apa',{metadata:{...m,authorsTruncated:true}});assert.match(r.notes.join(' '),/truncated/);
});
test('genuine Word/PDF lists contain the same ordered text and warnings as TXT, with Word hanging indentation',async()=>{
 const sections=referenceSections([p],'apa',{metadata:new Map([[p.doi,m]])}),word=await documentWord(sections,'References');const xml=strFromU8(unzipSync(word)['word/document.xml']);assert.match(xml,/w:hanging="720"/);assert.match(xml,/Retracted source/);assert.doesNotMatch(xml,/WARNING:|Check: Check/);assert.match(xml,/w:i/);
 const dir=await mkdtemp(join(tmpdir(),'psk-reference-'));
 try{const path=join(dir,'references.pdf');await writeFile(path,await documentPDF(sections,'References'));const text=execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'}).replace(/\s+/g,'');let at=0;for(const section of sections){const value=section.text.replace(/\s+/g,''),found=text.indexOf(value,at);assert.ok(found>=at,'PDF section missing or out of order: '+value);at=found+value.length;}}finally{await rm(dir,{recursive:true,force:true});}
});
