import test from 'node:test';
import assert from 'node:assert/strict';
import {careerPathways,careerPathwayKey,createCareerPreferences,careerDashboard} from '../web/career-pathways.js';
import {emptyWorkspace} from '../web/workspace-data.js';
test('career preferences allow only fixed account-scoped choices, clear and isolate accounts',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const p=createCareerPreferences(()=>storage);
 for(const id of [null,'','../owner','x'.repeat(101)])assert.equal(careerPathwayKey(id),null);
 for(const choice of Object.keys(careerPathways)){assert.equal(p.save('a',choice),true);assert.equal(p.read('a'),choice);assert.equal(p.read('b'),'');}
 assert.equal(p.save('a','administrator'),false);assert.equal(p.read('a'),'advanced');
 values.set(careerPathwayKey('b'),'owner');assert.equal(p.read('b'),'');
 assert.equal(p.save('a',''),true);assert.equal(p.read('a'),'');assert.equal(values.has(careerPathwayKey('a')),false);
});
test('denied storage retains only the selected account choice for the visit and clears on sign-out',()=>{
 const p=createCareerPreferences(()=>{throw Error('Denied');});
 assert.equal(p.read('a'),'');assert.equal(p.save('a','student'),false);assert.equal(p.read('a'),'student');
 assert.equal(p.read('b'),'');assert.equal(p.read(null),'');assert.equal(p.save('b','advanced'),false);
 assert.equal(p.read('a'),'student');p.forgetVisit();assert.equal(p.read('a'),'');assert.equal(p.read('b'),'');
});
test('all pathways offer available empty-state actions without changing records or entitlements',()=>{
 const w=emptyWorkspace(),before=JSON.stringify(w);
 const student=careerDashboard('student',w),professional=careerDashboard('professional',w),advanced=careerDashboard('advanced',w);
 assert.equal(student[0].action,'units');assert.equal(professional[0].action,'reflection');assert.equal(advanced[0].action,'new-teaching');
 assert.equal(careerDashboard('professional',w,{due:2})[0].action,'due');
 for(const choice of ['',null,'owner','__proto__'])assert.deepEqual(careerDashboard(choice,w),[]);
 assert.equal(JSON.stringify(w),before);
});
test('populated dashboards resume genuine latest records and preserve original saved-search routing',()=>{
 const w={...emptyWorkspace(),studySets:[{id:'old',title:'Old',updatedAt:'2026-01-01'},{id:'new',title:'New',updatedAt:'2026-12-01'}],teachingPlans:[{id:'t',title:'Teaching'}],appraisals:[{id:'a',title:'Appraisal'}],searches:[{term:'Fictional query',filters:{author:'Fixture',sort:'newest'}}]};
 const before=JSON.stringify(w);
 assert.equal(careerDashboard('student',w)[0].record,'new');
 assert.equal(careerDashboard('advanced',w)[0].record,'t');
 assert.equal(careerDashboard('advanced',w)[1].record,'a');
 assert.equal(careerDashboard('advanced',w)[2].action,'saved-search');
 assert.equal(JSON.stringify(w),before);
});
