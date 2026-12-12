// Offline native review samples from an explicitly selected sealed R2 or R3 package.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const [packageArg,outArg,revision='--r2']=process.argv.slice(2);
assert.ok(['--r2','--r3'].includes(revision),'Explicitly choose --r2 or --r3');
const label=revision==='--r3'?'R3':'R2';
const expectedRelease=revision==='--r3'?'3cfef8a1c11f859f8a6dee4fa0ea65f4bcae081b5029820c0db43ff1a76ac057':'d8d3a02e21e5dfd17a0885392cd75e766c306b1802d3e6f861993327149e00c2';
assert.ok(packageArg&&outArg,'Usage: node prepare-premium-native-document-review.mjs EXACT_PACKAGE OUTPUT [--r2|--r3]');
const pkg=resolve(packageArg),out=resolve(outArg);
const releaseBytes=await readFile(join(pkg,'release.json'));
assert.equal(sha(releaseBytes),expectedRelease,'Wrong exact release for selected revision');
const release=JSON.parse(releaseBytes),assets=join(pkg,'candidate-assets'),inputs={};
for(const name of ['portfolio-exports.js','references.js','research.js']){
 const bytes=await readFile(join(assets,name));
 assert.equal(sha(bytes),release.overlays['/'+name].sha256,'Exact protected asset mismatch: '+name);
 inputs[name]=sha(bytes);
}
// These exports use bundled fonts/libraries and require no provider, server or browser session.
globalThis.fetch=()=>{throw Error('Network forbidden in native-document sample generation');};
const {documentPDF,documentWord}=await import(pathToFileURL(join(assets,'portfolio-exports.js')));
const {referenceSections,referenceListText,referenceListEntries,referenceManagerRecords,referenceStyles}=await import(pathToFileURL(join(assets,'references.js')));
const {toRIS}=await import(pathToFileURL(join(assets,'research.js')));
const person=(family,given)=>({family,given});
const inputsFixture=[
 {id:'chapter',doi:'10.0000/psk-fictional-chapter',type:'book-chapter',title:'FICTIONAL CPD and NHS learning.',year:'2024',authors:[person('Brown','Lee')],editors:[person('Smart','Pat'),person('Wise','Jo')],journal:'FICTIONAL learning handbook.',publisher:'Fictional Press',publisherPlace:'Test City',edition:'2nd ed.',pages:'31-48'},
 {id:'later-byline',doi:'10.0000/psk-fictional-clark',type:'journal-article',title:'FICTIONAL UK education: CPD in practice.',year:'2023',authors:[person('Anderson','Alex'),person('Clark','Bea')],journal:'Fictional Learning Journal',volume:'5',issue:'2',articleNumber:'e1002'},
 {id:'same-year-z',doi:'10.0000/psk-fictional-zulu',type:'journal-article',title:'FICTIONAL Zulu learning study.',year:'2025',authors:[person('Anderson','Alex'),person('Brown','Bea')],journal:'Fictional Learning Journal',volume:'7',issue:'1',pages:'31-40',authorsTruncated:true,publicationNotices:[{kind:'retraction',doi:'10.0000/psk-fictional-notice'}]},
 {id:'edited-book',doi:'10.0000/psk-fictional-editors',type:'edited-book',title:'FICTIONAL professional learning.',year:'2026',authors:[],editors:[person('Patel','Sam'),person('Jones','Alex')],publisher:'Fictional Press',publisherPlace:'Test City',edition:'3'},
 {id:'same-year-a',doi:'10.0000/psk-fictional-alpha',type:'journal-article',title:'FICTIONAL Alpha learning study.',year:'2025',authors:[person('Anderson','Alex'),person('Brown','Bea')],journal:'Fictional Learning Journal',volume:'7',issue:'1',articleNumber:'e1001'},
 {id:'book',doi:'10.0000/psk-fictional-book',type:'book',title:'FICTIONAL clinical education.',year:'2025',authors:[person("O’Connor",'Anne-Marie')],publisher:'Fictional Press',publisherPlace:'Test City',edition:'2nd ed.'}
];
const papers=inputsFixture.map(m=>({id:m.id,doi:m.doi,title:m.title,year:m.year,journal:m.journal||'',authors:'Fictional indexed names',types:[m.type],...(m.id==='same-year-z'?{retracted:true,openAlexURL:'https://openalex.org/W0000000000'}:{})}));
const metadata=new Map(inputsFixture.map(m=>[m.doi,m]));
assert.equal(papers.length,6);
await mkdir(out,{recursive:false});
const files={},sectionFixtures={};
async function save(name,bytes){await writeFile(join(out,name),bytes);files[name]={bytes:Buffer.byteLength(bytes),sha256:sha(bytes)};}
const expectedAlphabetical=['same-year-a','same-year-z','later-byline','chapter','book','edited-book'];
for(const style of Object.keys(referenceStyles)){
 const sections=referenceSections(papers,style,{metadata}),txt=referenceListText(papers,style,{metadata}),entries=referenceListEntries(papers,style,{metadata});
 sectionFixtures[style]=sections;
 assert.equal(txt,sections.map(s=>s.text).join('\n\n'));
 assert.ok(txt.includes('marked retracted')&&txt.includes('Retraction notice indexed by Crossref'));
 assert.ok(txt.includes('10.0000/psk-fictional-notice'));
 assert.doesNotMatch(txt,/education\.\.|learning\.\.|ed\.\./);
 if(['apa','harvard'].includes(style)){
  const ordered=entries.map(r=>papers.find(p=>r.text.includes(p.doi))?.id);
  assert.deepEqual(ordered,expectedAlphabetical);
  assert.ok(txt.includes('Same-author/same-year letters'));
 }
 if(style==='harvard')assert.ok(txt.includes('[Accessed: date required]'));
 if(['vancouver','ama'].includes(style))assert.ok(txt.includes('Journal abbreviation has not been verified'));
 await save(style+'.txt',txt+'\n');
 await save(style+'.pdf',await documentPDF(sections,'FICTIONAL '+label+' reference list'));
 await save(style+'.docx',await documentWord(sections,'FICTIONAL '+label+' reference list'));
}
const records=referenceManagerRecords(papers,metadata),ris=toRIS(records);
assert.equal((ris.match(/^TY  - /gm)||[]).length,6);
for(const type of ['BOOK','CHAP','JOUR'])assert.ok(ris.includes('TY  - '+type));
assert.ok(ris.includes('N1  - WARNING: Retraction notice indexed by Crossref'));
assert.ok(ris.includes('N1  - Author list may be incomplete'));
await save('fictional-references.ris',ris);
await save('README.txt',`PhysioSidekick ${label} native document review\n\nThese are six FICTIONAL records, exported offline by the exact ${label} application renderer. No real research or clinical claims are made. The 10.0000 DOI identifiers are dummy metadata; do not follow them or treat the examples as submission-ready references. No provider lookup took place.\n\nStart with apa.docx in Microsoft Word and apa.pdf in Preview. Compare the references and visible warnings with apa.txt. Check legible text, italics, Word hanging indents, margins, page breaks and footers. The other three styles are included for the same checks when convenient.\n\nFor reference-manager compatibility, import fictional-references.ris into a NEW temporary collection in Zotero or your chosen manager. Expect six records: three journal articles, two books (one edited) and one book chapter. Inspect author/editor roles, book editions, article numbers and retraction/truncation notes. Some managers may map edited-book roles differently; record the observed result. Delete only the temporary fictional collection afterwards. Do not enable extra lookup or enrichment for these dummy identifiers.\n\nUse the existing MAC-IPHONE-PRIVATE-ACCEPTANCE-2026-12-06.md document case. Report Word/PDF layout and RIS import passed/issues, application versions and any affected filename/page. This checks native file compatibility, not hosted functionality, browser clipboard, full institutional style compliance or independent academic review. Same-author/year letter assignment and automatic journal-abbreviation verification remain unsupported and visibly flagged.\n\nSource: ${release.source}\nRelease SHA-256: ${sha(releaseBytes)}\n`);
const receipt={date:'2026-12-12',source:release.source,releaseRecordSHA256:sha(releaseBytes),exactProtectedAssets:inputs,fixture:{records:6,journalArticles:3,books:2,bookChapters:1,allFictional:true,selectedIDs:papers.map(p=>p.id),expectedAlphabetical},files,checks:['Exact release and three protected asset SHA-256 pins','All four styles use the same section text for TXT/Word/PDF','Same-first-author complete-byline ordering and same-year title ordering','Visible same-year, case, access-date and abbreviation limits','Retraction and truncated-author warnings in document sections and RIS','Book punctuation, edition and editor-role fixtures'],networkRequests:0,hostedVerification:false,nativeOwnerAcceptance:false,independentReferenceReview:false};
await writeFile(join(out,'manifest.json'),JSON.stringify(receipt,null,2)+'\n');
await writeFile(join(out,'section-fixture.json'),JSON.stringify(sectionFixtures,null,2)+'\n');
console.log(JSON.stringify({output:out,files:Object.keys(files).length,source:release.source}));
