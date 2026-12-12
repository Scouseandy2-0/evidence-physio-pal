import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {papers,options} from './academic-reference-fixture.js';
import {referenceSections,referenceVerificationSections,referenceVerificationText,referenceListText,referenceListEntries,referenceManagerRecords,academicReferenceLayout} from '../web/references.js';
import {toRIS} from '../web/research.js';
import {documentPDF,documentWord} from '../web/portfolio-exports.js';
const out=resolve(process.argv[2]);await mkdir(out,{recursive:false});
globalThis.fetch=()=>{throw Error('No network in academic file generation');};
const hash=b=>createHash('sha256').update(b).digest('hex'),files={},expected={};
const save=async(name,bytes)=>{await writeFile(join(out,name),bytes);files[name]={bytes:Buffer.byteLength(bytes),sha256:hash(bytes)};};
for(const style of ['apa','harvard','vancouver','ama']){
 const sections=referenceSections(papers,style,options),rows=referenceListEntries(papers,style,options);
 expected[style]={layout:academicReferenceLayout(style,papers.length),sections,entries:rows.map(r=>({text:r.text,runs:r.runs,number:r.number,yearSuffix:r.yearSuffix,inText:r.inText,journalVerification:r.journalVerification}))};
 await save(style+'.pdf',await documentPDF(sections,'References'));await save(style+'.docx',await documentWord(sections,'References'));await save(style+'.txt',referenceListText(papers,style,options)+'\n');await save(style+'-verification.txt',referenceVerificationText(papers,style,options)+'\n');const report=referenceVerificationSections(papers,style,options);await save(style+'-verification.pdf',await documentPDF(report,'Reference verification report'));await save(style+'-verification.docx',await documentWord(report,'Reference verification report'));
}
await save('fictional-references.ris',toRIS(referenceManagerRecords(papers,options.metadata)));
await save('font-license.txt',await readFile('docs/liberation-font-license.txt'));
await save('README.txt',`PhysioSidekick academic reference-format review\n\nAll 12 sources are FICTIONAL. Journal names exercise verified NLM abbreviations; these are not actual publications in those journals. Dummy DOIs must not be looked up. Fictional access dates were entered explicitly for this test.\n\nAcademic Word and PDF lists have black text and no visible app branding or repeated guidance. Verification details are in separate per-style Word/PDF/TXT reports. Retraction identification deliberately remains in the affected reference. Font faces are embedded; report any substitution observed.\n\nAPA: centred bold References, double spacing and 0.5-inch hanging indent. Harvard: Leeds-specific text and user-entered access dates; different line/paragraph spacing. Vancouver and AMA: named variants and first-citation order, aligned number column. Selected-list letters must match the complete assignment and in-text citations. Unknown author data and unverified journal titles remain flagged in the separate report. These are not certified submission-ready references.\n\nPrior R3 opening and independently inspected R4 layout/text-equivalence evidence are retained. This successor corrects the targeted academic audit findings and adds real DOI hyperlinks. Native spot-check of those changes remains pending.\n`);
const manifest={date:'2026-12-12',source:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),rendererSHA256:hash(await readFile('web/portfolio-exports.js')),referencesSHA256:hash(await readFile('web/references.js')),files,expected,realNetworkRequests:0,nativeFormattingAccepted:false,hostedVerified:false};
await writeFile(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify({out,files:Object.keys(files).length,rendererSHA256:manifest.rendererSHA256}));
