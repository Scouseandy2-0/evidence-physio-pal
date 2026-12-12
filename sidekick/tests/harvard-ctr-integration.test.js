import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';import {unzipSync,strFromU8} from 'fflate';
import {availableReferenceStyles,preferredReferenceStyle,rememberReferenceStyle,referenceSections,referenceListEntries,referenceVerificationText,referenceCopyHTML,copyFormattedReference,formatReference,referenceManagerRecords} from '../web/references.js';
import {ctrKey,ctrReferenceList} from '../web/harvard-ctr.js';
import {ctrSourceEditor,readCtrSourceEditor} from '../web/reference-source-review.js';
import {academicDocumentDefinition,documentWord,documentPDF} from '../src/portfolio-exports.js';
import {toRIS} from '../web/research.js';
const fixtures=JSON.parse(readFileSync(new URL('../qa/fixtures/ctr13-final-2026-12-12.json',import.meta.url)));
const rec=id=>{const c=fixtures.cases.find(c=>c.id===id);return {...structuredClone(c.input),type:c.type,ctrManual:true};};
test('Private style catalogue does not activate itself or migrate the Leeds preference',()=>{
 assert.equal(Object.keys(availableReferenceStyles()).length,4);assert.equal(Object.keys(availableReferenceStyles(true)).length,5);assert.equal(availableReferenceStyles()['harvard-ctr'],undefined);
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};assert.equal(preferredReferenceStyle(storage),'harvard');rememberReferenceStyle(storage,'harvard');assert.equal(preferredReferenceStyle(storage),'harvard');rememberReferenceStyle(storage,'harvard-ctr');assert.equal(preferredReferenceStyle(storage),'harvard-ctr');rememberReferenceStyle(storage,'harvard');assert.equal(preferredReferenceStyle(storage),'harvard');
 assert.doesNotMatch(readFileSync(new URL('../web/index.html',import.meta.url),'utf8'),/data-private-ctr-review/);
});
test('Leeds to CTR to Leeds preserves the actual date, input records and legacy style identity',()=>{
 const m=rec('J02'),metadata={...m,type:'journal-article'},p={...m,authors:'Bexley I, Cairn T'},before=JSON.stringify(p),opts={metadata,accessDate:m.accessDate};
 const first=formatReference(p,'harvard',opts),ctr=formatReference(p,'harvard-ctr',opts),last=formatReference(p,'harvard',opts);assert.deepEqual(first,last);assert.match(first.text,/Accessed 10 November 2026/);assert.doesNotMatch(ctr.text,/Accessed/);assert.equal(JSON.stringify(p),before);
});
test('Held and conditional outputs cannot enter academic lists or rich/plain copying',async()=>{
 for(const id of ['X03','X06','J11','C04','F02','A01','C01','R01','R02']){const p=rec(id);assert.throws(()=>referenceSections([p],'harvard-ctr'),/Resolve or exclude/);await assert.rejects(copyFormattedReference(formatReference(p,'harvard-ctr'),{clipboard:{writeText:()=>assert.fail('held clipboard write')}}),/held/);}
});
test('Excluded retraction stays in detailed report without entering the academic list',()=>{
 const source=rec('R01'),notice=rec('R02'),options={excludedPapers:[source],reviewedNoticeKeys:new Set([ctrKey(notice)])};const txt=referenceSections([notice],'harvard-ctr',options).map(s=>s.text).join(' ');assert.doesNotMatch(txt,/Lane, R/);const report=referenceVerificationText([notice],'harvard-ctr',options);assert.match(report,/RETRACTED_EXCLUDED_FROM_REFERENCE_LIST/);assert.match(report,/Testing a workshop scale/);assert.match(report,/notice linked to original/i);
});
test('Retention confirmation applies to each source independently',()=>{
 const a=rec('R01'),b={...rec('R01'),doi:'10.55555/another-original',title:'Another fictional retracted original'};const rows=referenceListEntries([a,b],'harvard-ctr',{retainedKeys:new Set([ctrKey(a)])});assert.equal(rows.find(r=>r.key===ctrKey(a)).canExport,true);assert.equal(rows.find(r=>r.key===ctrKey(b)).canExport,false);
});
test('Duplicate identities cannot hide a retraction, truncation or conflicting metadata',()=>{
 const clean=rec('J02'),flagged={...clean,notices:[{kind:'retraction',doi:'10.55555/notice'}]};let rows=ctrReferenceList([clean,flagged]);assert.equal(rows.length,1);assert.match(rows[0].text,/Retracted article/);assert.equal(rows[0].canExport,false);
 rows=ctrReferenceList([clean,{...clean,title:'Conflicting title'}]);assert.equal(rows[0].canExport,false);assert.ok(rows[0].warningCodes.includes('DUPLICATE_METADATA_CONFLICT'));
});
test('Conflicting assignment suffix map and incomplete nearby byline cannot create false certainty',()=>{
 const a=rec('D01'),b=rec('D02');assert.throws(()=>ctrReferenceList([a,b],{assignmentSuffixes:{d01:'a',d02:'a'}}),/Conflicting/);
 const rows=ctrReferenceList([a,b,{...a,recordId:'truncated',title:'Another source',authorsTruncated:true}]);assert.ok(rows.every(r=>!r.yearSuffix));
});
test('Safe rich HTML hyperlinks retain the original destination and plain fallback remains usable',async()=>{
 for(const id of ['J09','J03','A01']){const p=rec(id),r=formatReference(p,'harvard-ctr',{acceptedProfiles:['wolverhampton-manuscript']});const html=referenceCopyHTML(r);assert.ok(html.includes('href="'+r.hyperlink+'"'));assert.ok(!html.includes('href="'+r.hyperlink+'."'));let plain='';assert.equal(await copyFormattedReference(r,{clipboard:{write:async()=>{throw Error('permission denied');},writeText:async v=>plain=v},ClipboardItem:class{}}),'plain');assert.ok(plain.includes(r.hyperlink));}
 const r=formatReference(rec('J06'),'harvard-ctr');assert.match(referenceCopyHTML({...r,runs:r.inTextRuns}),/<em>et al\.<\/em>/);
});
test('Source editor preserves records, accepts typed creator roles, and cannot silently dismiss notices',()=>{
 const prior=rec('C02'),before=JSON.stringify(prior),{document}=parseHTML('<main>'+ctrSourceEditor(prior,3)+'</main>'),root=document.querySelector('main');
 // linkedom does not reflect option selected values like a browser; set readonly value for the reader.
 for(const [key,val]of Object.entries({type:prior.type,medium:prior.medium,publicationForm:''}))Object.defineProperty(root.querySelector('[data-source-field="'+key+'"]'),'value',{value:val,configurable:true});
 const next=readCtrSourceEditor(root,prior);assert.equal(next.authors[0].family,'Webb');assert.equal(next.editors[1].family,'Zell');assert.equal(JSON.stringify(prior),before);assert.equal(next.container,prior.container);
 root.querySelector('[data-source-field="authors"]').value='Unknown unstructured string';assert.throws(()=>readCtrSourceEditor(root,prior),/family name/);
});
test('Manual structured RIS retains all creators, editor roles and publication warnings',()=>{
 const records=referenceManagerRecords([rec('C02'),rec('E02'),rec('R01')]),ris=toRIS(records);assert.match(ris,/TY  - CHAP/);assert.match(ris,/A2  - Yarrow, Bo/);assert.match(ris,/A3  - Tern, Hana/);assert.match(ris,/AU  - Webb, Alix/);assert.match(ris,/Retraction notice/);assert.doesNotMatch(ris,/\[object Object\]/);
});
test('Word and PDF use real, scoped hyperlinks; full HTTPS destinations survive wrapping',async()=>{
 const papers=['J09','J03','A01'].map(rec);papers[1].url+='/'+'segment-'.repeat(18)+'x'.repeat(140);const options={acceptedProfiles:['wolverhampton-manuscript']},sections=referenceSections(papers,'harvard-ctr',options),definition=academicDocumentDefinition(sections);
 const expected=sections.flatMap(s=>s.runs||[]).filter(r=>r.link).map(r=>r.link);assert.equal(definition.defaultStyle.color,'#000000');assert.equal(definition.defaultStyle.fontSize,12);
 for(const target of expected)assert.ok(definition.content.some(c=>c.text?.some?.(r=>r.link===target)));
 const files=unzipSync(await documentWord(sections,'References')),rels=strFromU8(files['word/_rels/document.xml.rels']),xml=strFromU8(files['word/document.xml']);for(const target of expected)assert.ok(rels.includes(target));assert.match(xml,/w:hanging="720"/);assert.match(xml,/w:line="360"/);assert.equal(Buffer.from(await documentPDF(sections,'References')).subarray(0,5).toString(),'%PDF-');
 const hostile=[{kind:'title',text:'References',academicStyle:'apa'},{kind:'reference',text:'source',runs:[{text:'source',link:'https://example.org/arbitrary'}]}];const old=academicDocumentDefinition(hostile);assert.equal(old.content[1].text[0].link,undefined);
});

test('Unstructured imported bylines remain editable without a browser exception',()=>{assert.match(ctrSourceEditor({authors:'Example A',title:'Imported record'},0),/Check or enter source details/);});

test('Correction, concern, withdrawal and incomplete notice metadata survive the CTR route',()=>{const p=rec('J02');for(const kind of ['withdrawal','concern']){const r=formatReference({...p,notices:[{kind,doi:'10.55555/notice'}]},'harvard-ctr');assert.equal(r.canExport,false);assert.match(r.notes.join(' '),new RegExp(kind));}const corrected={...p,notices:[{kind:'correction',doi:'10.55555/correction'}]};assert.equal(formatReference(corrected,'harvard-ctr').canExport,false);assert.equal(formatReference(corrected,'harvard-ctr',{reviewedNotice:true}).canExport,true);assert.equal(formatReference({...p,publicationNoticesIncomplete:true},'harvard-ctr').canExport,false);});
