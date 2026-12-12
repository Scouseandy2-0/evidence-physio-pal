import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formatCtrReference,ctrReferenceList,ctrProfiles,ctrWebLink} from '../web/harvard-ctr.js';
const fixtures=JSON.parse(readFileSync(new URL('../qa/fixtures/ctr13-final-2026-12-12.json',import.meta.url)));
const byId=id=>fixtures.cases.find(c=>c.id===id);
const record=c=>({...c.input,type:c.type});
const italicSpans=runs=>runs.filter(r=>r.italic).map(r=>r.text);
for(const c of fixtures.cases)test('Independent final CTR example '+c.id+' ('+c.evidenceStatus+')',()=>{
 const group=c.input.listGroup?fixtures.cases.filter(x=>x.input.listGroup===c.input.listGroup):[c];
 const r=ctrReferenceList(group.map(record)).find(r=>r.inputIndex===group.indexOf(c)),e=c.expected;
 assert.equal(r.text||null,e.reference);assert.deepEqual(italicSpans(r.runs),e.referenceItalicSpans);
 assert.equal(r.inText||null,e.parentheticalCitation);assert.deepEqual(italicSpans(r.inTextRuns),e.citationItalicSpans);
 assert.equal(r.hyperlink,e.hyperlink);assert.deepEqual([...r.warningCodes].sort(),[...e.warningCodes].sort());assert.equal(r.exportStatus,e.exportStatus);
 assert.equal(r.canExport,e.academicExportEligible===true);
 if(e.hyperlinkSpan){const link=r.runs.filter(r=>r.link);assert.equal(link.length,1);assert.equal(link[0].text,e.hyperlink);assert.equal(link[0].link,e.hyperlink);const prefix=r.runs.slice(0,r.runs.indexOf(link[0])).map(r=>r.text).join('');assert.equal([...prefix].length,e.hyperlinkSpan.startCodePoints);assert.equal([...prefix+link[0].text].length,e.hyperlinkSpan.endExclusiveCodePoints);}
 if(c.evidenceStatus==='profile_choice'){const accepted=formatCtrReference(record(c),{acceptedProfiles:Object.keys(ctrProfiles)});assert.equal(accepted.canExport,true);}
});
for(const c of fixtures.listAndRenderingChecks.slice(0,4))test('Independent selected-list check '+c.id,()=>{
 const inputs=c.inputFixtureIds.map(id=>record(byId(id))),rows=ctrReferenceList(inputs,{assignmentSuffixes:c.suppliedAssignments});
 assert.deepEqual(rows.map(r=>c.inputFixtureIds[r.inputIndex]),c.expectedOrder);
 for(const r of rows)assert.equal(r.yearSuffix,c.expectedYearSuffixes[c.inputFixtureIds[r.inputIndex]]);
 for(const code of c.expectedWarnings)assert.ok(rows.some(r=>r.warningCodes.includes(code)));
});
test('Truncated bylines never supply a complete citation identity or suffix',()=>{
 const rows=ctrReferenceList(['J06','X06'].map(id=>record(byId(id))));const held=rows.find(r=>!r.canExport);assert.equal(held.yearSuffix,'');assert.equal(held.text,'');assert.equal(held.inText,'');
});
test('Narrative and pinpoint fixture expectations',()=>{
 const c=fixtures.listAndRenderingChecks.find(c=>c.id==='narrative-and-pinpoint');for(const [id,expected]of Object.entries(c.expectedNarrativeByFixture))assert.equal(formatCtrReference(record(byId(id))).narrative,expected);
});
test('Mutable manuscript requires both documented profile acceptance and actual date',()=>{
 const m=record(byId('A01'));assert.equal(formatCtrReference(m,{acceptedProfiles:['wolverhampton-manuscript']}).canExport,true);assert.equal(formatCtrReference({...m,accessDate:null},{acceptedProfiles:['wolverhampton-manuscript']}).canExport,false);assert.equal(formatCtrReference(record(byId('X10')),{acceptedProfiles:['wolverhampton-manuscript']}).canExport,false);
});
test('Unsafe locators never become links and dates are not invented',()=>{
 for(const url of ['http://example.org/x','javascript:alert(1)','https://user:password@example.org/x','https://example.org/?token=secret','https://example.org/white space','https://example.org/\nunsafe'])assert.equal(ctrWebLink(url),null);
 const before=JSON.stringify(byId('X01'));const r=formatCtrReference(record(byId('X01')));assert.equal(r.canExport,false);assert.equal(r.hyperlink,null);assert.equal(JSON.stringify(byId('X01')),before);
});
test('Retraction retention is an explicit export decision, never metadata alone',()=>{
 const m=record(byId('R01'));assert.equal(formatCtrReference(m).canExport,false);assert.equal(formatCtrReference(m,{retainFlagged:true}).canExport,true);assert.equal(formatCtrReference(record(byId('X09')),{retainFlagged:true}).canExport,false);
});
test('Published locator absence requires affirmative source evidence',()=>{
 assert.equal(formatCtrReference(record(byId('J12'))).canExport,true);assert.equal(formatCtrReference({...record(byId('J12')),locatorAbsenceConfirmed:false}).canExport,false);
});
