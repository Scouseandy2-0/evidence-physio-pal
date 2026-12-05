import test from 'node:test';
import assert from 'node:assert/strict';
import {EditDrafts} from '../web/edit-drafts.js';
test('rejected edits retain all text without mutating accepted records and retry commits once',()=>{
 const d=new EditDrafts(),record={id:'a',findings:'Saved',basis:'abstract'};let calls=0;
 d.stage('a',record,{findings:'Unqueued'});assert.equal(d.attempt('a',record,()=>false),false);assert.equal(record.findings,'Saved');
 d.stage('a',record,{basis:'fullText'});assert.deepEqual(d.view('a',record),{id:'a',findings:'Unqueued',basis:'fullText'});assert.match(d.text('a'),/Unqueued/);
 assert.equal(d.attempt('a',record,next=>{calls++;Object.assign(record,next);return true;}),true);assert.equal(d.size,0);assert.equal(record.findings,'Unqueued');assert.equal(d.attempt('a',record,()=>{calls++;}),true);assert.equal(calls,1);
});
test('a newer saved field blocks stale draft overwrite, but unrelated source updates do not',()=>{
 const d=new EditDrafts(),record={id:'a',findings:'Base',sourceRetracted:false};d.stage('a',record,{findings:'Mine'});record.sourceRetracted=true;
 assert.equal(d.attempt('a',record,()=>false),false);record.findings='Other device';let called=false;
 assert.equal(d.attempt('a',record,()=>{called=true;return true;}),false);assert.equal(called,false);assert.match(d.error('a'),/saved record changed/);assert.match(d.text('a'),/Mine/);
 d.forget('a');assert.equal(d.size,0);
});
test('validation errors and account pauses keep drafts downloadable until explicitly discarded',()=>{
 const d=new EditDrafts(),r={title:'Saved'};d.stage('one',r,{title:'Oversized text'});
 assert.equal(d.attempt('one',r,()=>{throw Error('Title too long');}),false);assert.equal(d.error('one'),'Title too long');assert.equal(r.title,'Saved');
 d.stage('two',r,{title:'Another draft'});assert.equal(d.size,2);d.clear();assert.equal(d.size,0);assert.equal(d.text('one'),'');
});
test('reverting one unsaved field keeps the other and reverting all never queues a write',()=>{
 const drafts=new EditDrafts(),saved={notes:'Saved',collection:'Knee'};let calls=0;
 drafts.stage('paper',saved,{notes:'Draft',collection:'Hip'});drafts.stage('paper',saved,{notes:'Saved'});
 assert.doesNotMatch(drafts.text('paper'),/notes:/);
 assert.match(drafts.text('paper'),/Hip/);
 drafts.stage('paper',saved,{collection:'Knee'});
 assert.equal(drafts.size,0);assert.equal(drafts.attempt('paper',saved,()=>{calls++;return true;}),true);
 assert.equal(calls,0);
});
