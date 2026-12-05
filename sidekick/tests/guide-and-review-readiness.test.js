import assert from 'node:assert/strict';
import test from 'node:test';
import {guideProgress,guideHidden,setGuideHidden,guideKey,versionReviewSteps,buildVersionReview,buildProblemReport} from '../web/help.js';
import {createNavigationDiagnostics,formatNavigationDiagnostics} from '../web/navigation-diagnostics.js';

test('guide routes an empty library to Research and describes optional standalone CPD',()=>{
 const empty=guideProgress({saved:'unavailable',reflections:null});
 assert.deepEqual(empty.map(s=>[s.route,s.done]),[['research',false],['research',false],['cpd',false]]);
 assert.match(empty[1].detail,/Open a paper and choose Appraise/);
 assert.match(empty[2].detail,/without a paper/);
 const saved=guideProgress({saved:[{id:'MED:1'}],appraisals:[],reflections:[{}]});
 assert.equal(saved[1].route,'appraisal');
 assert.equal(saved[1].done,false);
 assert.match(saved[2].detail,/planned action/);
 const completed=guideProgress({appraisals:[{}]});
 assert.equal(completed[1].route,'appraisal');
 assert.equal(completed[1].done,true);
 assert.match(completed[1].detail,/since read more/);
});
test('guide dismissal and restoration reflect actual readback, not an ignored write',()=>{
 const off={setItem(){},getItem(){return null;}};
 assert.equal(setGuideHidden(off,true),false);
 assert.equal(setGuideHidden(off,false),false);
 let marker='yes',writable=false,writeCount=0;
 const device={setItem(key,value){assert.equal(key,guideKey);writeCount++;if(writable)marker=value;},getItem(){return marker;}};
 assert.equal(setGuideHidden(device,false),false);
 assert.equal(guideHidden(device),true);
 assert.equal(setGuideHidden(device,'no'),false);
 assert.equal(writeCount,1);
 writable=true;
 assert.equal(setGuideHidden(device,false),true);
 assert.equal(guideHidden(device),false);
});
test('owner version review uses useful reading checks rather than reopening paused anatomy',()=>{
 assert.ok(versionReviewSteps.every(s=>!s.anatomy));
 const row=versionReviewSteps.find(s=>s.title==='Check reading and navigation');
 assert.equal(row.route,'home');
 assert.match(row.detail,/enlarged text reflows.*focus stays visible/i);
 const output=buildVersionReview({notes:'Fictional device observations',device:'Mac'},new Date('2026-12-05T12:00:00Z'));
 assert.match(output,/Anatomy is paused/i);
 assert.match(output,/the devices and accessibility tools you actually used/i);
 assert.doesNotMatch(output,/Inspect anatomy|Choose Anatomy/);
 assert.match(output,/not clinical approval/);
});
test('relevant plan and account navigation survives while route IDs and secrets stay out',()=>{
 const log=createNavigationDiagnostics();
 log.record({kind:'route',from:'#plans',to:'#account-settings',account:'fixture-secret'});
 log.record({kind:'route',from:'#account-settings',to:'#paper/987654321'});
 const formatted=formatNavigationDiagnostics(log.snapshot());
 assert.match(formatted,/Page plans → account-settings/);
 assert.match(formatted,/Page account-settings → paper/);
 assert.doesNotMatch(formatted,/fixture-secret|987654321/);
 const input={category:'other',description:'The plan page did not return to the prior page.'};
 const report=buildProblemReport(input,{route:'#plans',mode:'browse',navigation:log.snapshot()});
 assert.match(report,/Page: plans/);
 assert.match(report,/Account saving: not enabled/);
 assert.match(buildProblemReport(input,{route:'#paper/987654321'}),/Page: paper\n/);
 assert.doesNotMatch(buildProblemReport(input,{route:'#paper/987654321'}),/987654321/);
});
