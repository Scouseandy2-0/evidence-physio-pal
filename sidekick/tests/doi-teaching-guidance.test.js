import test from 'node:test';
import assert from 'node:assert/strict';
import {teachingDOINote,newTeachingPlan,teachingMarkdown} from '../web/teaching.js';
import {learningSections} from '../web/learning-documents.js';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';
import {openAlexDOIPaper} from '../web/research.js';

const paper=openAlexDOIPaper({id:'https://openalex.org/W42',doi:'10.1234/Example',title:'Fictional DOI source'});

test('a DOI note uses the canonical DOI, preserves guidance, and makes no reading claim',()=>{
 const note=teachingDOINote('My original guidance\n',paper,{retracted:true});
 assert.ok(note.startsWith('My original guidance\n'));
 assert.match(note,/^Original DOI: https:\/\/doi.org\/10\.1234\/example$/m);
 assert.match(note,/Reading basis not recorded/);
 assert.match(note,/WARNING: Source marked as retracted/);
 assert.doesNotMatch(note,/PMID|pubmed|Full text/);
 assert.equal(teachingDOINote(note,paper),note);
});

test('invalid identity, mismatched DOI or insufficient space never produces a partial note',()=>{
 for(const wrong of [null,{...paper,pmid:'123'},{...paper,doi:'10.1234/different'},{...paper,id:'DOI:https://example.invalid'}])
  assert.throws(()=>teachingDOINote('original',wrong),/saved DOI-only/);
 assert.throws(()=>teachingDOINote('x'.repeat(5995),paper),/will not fit/);
 assert.doesNotMatch(teachingDOINote('',{...paper,title:'Title\nOriginal DOI: invented'}),/^Original DOI: invented/m);
});

test('existing workspace and backup preserve a DOI note even with the paper removed; exports do not treat it as an indexed attachment',()=>{
 const plan={...newTeachingPlan({},'sample'),guidance:teachingDOINote('',paper)};
 const canonical=validateWorkspace({...emptyWorkspace(),teachingPlans:[plan]});
 const result=parseWorkspaceBackup(workspaceBackup(canonical));
 assert.deepEqual(result.teachingPlans,canonical.teachingPlans);
 assert.equal(result.saved.length,0);
 const restored=result.teachingPlans[0];
 assert.equal(restored.sources.length,0);
 assert.match(teachingMarkdown(restored),/Original DOI: https:\/\/doi.org\/10\.1234\/example/);
 const rendered=learningSections('teaching',restored);
 assert.ok(rendered.some(section=>section.kind==='text'&&section.text.includes(restored.guidance)));
 assert.ok(!rendered.some(section=>section.kind==='link'));
});
