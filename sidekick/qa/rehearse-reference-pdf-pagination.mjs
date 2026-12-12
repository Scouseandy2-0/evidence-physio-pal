// Actual PDF pagination, including a reference longer than one full page.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {documentPDF} from '../src/portfolio-exports.js';
const [baseArg,outArg]=process.argv.slice(2),base=resolve(baseArg),out=resolve(outArg);
const sectionFixtures=JSON.parse(await readFile(join(base,'section-fixture.json'),'utf8'));
await mkdir(out,{recursive:true});
// Preserve exact R2 section text AND inline italics for the changed renderer.
for(const style of ['apa','harvard','vancouver','ama']){
 const sections=sectionFixtures[style];
 assert.equal(sections.filter(s=>s.kind==='reference').length,6);
 await writeFile(join(out,style+'.pdf'),await documentPDF(sections,'FICTIONAL reference pagination follow-up'));
 await writeFile(join(out,style+'-references.json'),JSON.stringify(sections.filter(s=>s.kind==='reference').map(s=>s.text)));
}
const longText=Array.from({length:250},(_,i)=>`Fictional author ${i+1}: learning record content.`).join(' ');
const sections=[{kind:'title',text:'FICTIONAL oversized reference'},{kind:'reference',text:longText},{kind:'text',text:'FICTIONAL END OF LONG REFERENCE CONTROL'}];
await writeFile(join(out,'oversized.pdf'),await documentPDF(sections,'FICTIONAL oversized reference'));
await writeFile(join(out,'oversized.txt'),longText);
console.log(out);
