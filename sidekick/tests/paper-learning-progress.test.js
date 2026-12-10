import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyWorkspace} from '../web/workspace-data.js';
import {paperLearningState} from '../web/paper-details.js';
test('paper progress is a read-only snapshot of exact saved records and latest appraisal links',()=>{
 const workspace={...emptyWorkspace(),saved:[{id:'MED:123'}],appraisals:[
  {id:'old',paperId:'MED:123',basis:'fullText',updatedAt:'2026-01-01'},
  {id:'new',paperId:'MED:123',basis:'abstract',updatedAt:'2026-12-01'},
  {id:'other',paperId:'MED:456',basis:'fullText',updatedAt:'2026-12-02'}],
  reflections:[{id:'r1',appraisalId:'new'},{id:'r2',appraisalId:'other'}]};
 const before=JSON.stringify(workspace),state=paperLearningState(workspace,'MED:123');
 assert.equal(state.saved,true);assert.equal(state.appraisal.id,'new');assert.equal(state.appraisal.basis,'abstract');
 assert.deepEqual(state.reflections.map(r=>r.id),['r1']);assert.equal(JSON.stringify(workspace),before);
 assert.deepEqual(paperLearningState(workspace,'MED:789'),{saved:false,appraisal:null,reflections:[]});
});
