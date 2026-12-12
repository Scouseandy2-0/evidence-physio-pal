import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {papers,options} from './academic-reference-fixture.js';
import {referenceSections,referenceVerificationSections,referenceVerificationText,referenceListText,referenceListEntries,referenceManagerRecords,academicReferenceLayout} from '../web/references.js';
import {toRIS} from '../web/research.js';
import {documentPDF,documentWord} from '../web/portfolio-exports.js';
const five=process.argv[3]==='--five-style';
const ctrData=five?JSON.parse(await readFile('qa/fixtures/ctr13-final-2026-12-12.json')):null;
const ctrIds=['J02','J03','J06','J09','B02','E02','C02','W03','G01','T01','R01','R02'];
const ctrPapers=five?ctrIds.map(id=>{const c=ctrData.cases.find(c=>c.id===id);return {...c.input,type:c.type,ctrManual:true};}):[];
const out=resolve(process.argv[2]);await mkdir(out,{recursive:false});
globalThis.fetch=()=>{throw Error('No network in academic file generation');};
const hash=b=>createHash('sha256').update(b).digest('hex'),files={},expected={};
const save=async(name,bytes)=>{await writeFile(join(out,name),bytes);files[name]={bytes:Buffer.byteLength(bytes),sha256:hash(bytes)};};
for(const style of [...['apa','harvard','vancouver','ama'],...(five?['harvard-ctr']:[])]){
 const selected=style==='harvard-ctr'?ctrPapers:papers,settings=style==='harvard-ctr'?{acceptedProfiles:['newcastle-chapter'],retainFlagged:true,reviewedNotice:true}:options;
 const sections=referenceSections(selected,style,settings),rows=referenceListEntries(selected,style,settings);
 expected[style]={layout:academicReferenceLayout(style,selected.length),sections,entries:rows.map(r=>({text:r.text,runs:r.runs,number:r.number,yearSuffix:r.yearSuffix,inText:r.inText,journalVerification:r.journalVerification}))};
 await save(style+'.pdf',await documentPDF(sections,'References'));await save(style+'.docx',await documentWord(sections,'References'));await save(style+'.txt',referenceListText(selected,style,settings)+'\n');await save(style+'-verification.txt',referenceVerificationText(selected,style,settings)+'\n');const report=referenceVerificationSections(selected,style,settings);await save(style+'-verification.pdf',await documentPDF(report,'Reference verification report'));await save(style+'-verification.docx',await documentWord(report,'Reference verification report'));
}
await save('fictional-references.ris',toRIS(referenceManagerRecords(papers,options.metadata)));
if(five)await save('ctr-fictional-references.ris',toRIS(referenceManagerRecords(ctrPapers)));
await save('font-license.txt',await readFile('docs/liberation-font-license.txt'));
await save('README.txt',`PhysioSidekick academic reference-format review\n\nAll 12 sources are FICTIONAL. Journal names exercise verified NLM abbreviations; these are not actual publications in those journals. Dummy DOIs must not be looked up. Fictional access dates were entered explicitly for this test.\n\nAcademic Word and PDF lists have black text and no visible app branding or repeated guidance. Verification details are in separate per-style Word/PDF/TXT reports. Retraction identification deliberately remains in the affected reference. Font faces are embedded; report any substitution observed.\n\nAPA: centred bold References, double spacing and 0.5-inch hanging indent. Harvard: Leeds-specific text and user-entered access dates; different line/paragraph spacing. Vancouver and AMA: named variants and first-citation order, aligned number column. Selected-list letters must match the complete assignment and in-text citations. Unknown author data and unverified journal titles remain flagged in the separate report. These are not certified submission-ready references.\n\nPrior R3 opening and independently inspected R4 layout/text-equivalence evidence are retained. This successor corrects the targeted academic audit findings and adds real DOI hyperlinks. Native spot-check of those changes remains pending.\n`);
if(five)await save('CTR-REVIEW.txt','Private Harvard (Cite Them Right) sample: 12 fictional records selected from the final 56-case independent dataset. The other four styles retain their accepted 12-record R5 fixture. Compare each Word/PDF pair within its style. These are different datasets, not a five-way text-equivalence claim. Newcastle chapter punctuation is explicitly accepted for this private fixture. Retraction retention and notice review are explicit fictional test decisions. No metadata or access dates are invented. Public naming/activation remains held. Seven format uncertainties and ten additional metadata/safety cases remain held; this pack does not claim all 56 cases are exportable. Do not resolve fictional DOIs or enable automatic enrichment during temporary RIS import.\n');
const manifest={date:'2026-12-12',source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),rendererSHA256:hash(await readFile('web/portfolio-exports.js')),referencesSHA256:hash(await readFile('web/references.js')),files,expected,realNetworkRequests:0,nativeFormattingAccepted:false,hostedVerified:false};
await writeFile(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify({out,files:Object.keys(files).length,rendererSHA256:manifest.rendererSHA256}));
