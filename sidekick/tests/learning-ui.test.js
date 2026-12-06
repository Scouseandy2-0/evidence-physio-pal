// Actual application DOM/events with fictional fixtures; no browser layout/device claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {questions} from '../web/content.js';
import {emptyWorkspace} from '../web/workspace-data.js';
import {newStudySet,saveStudyCard,rateStudyCard} from '../web/study.js';
import {newAppraisal} from '../web/appraisal.js';
import {newTeachingPlan,teachingSource} from '../web/teaching.js';
test('learning screens expose real PDF/Word actions, card filters/practice work, and due-date actions select only due records',async()=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8')),keys=['window','document','location','localStorage','fetch','requestAnimationFrame'],prior=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 window.HTMLInputElement.prototype.setCustomValidity=function(message){this.validationMessage=message;};window.HTMLInputElement.prototype.reportValidity=function(){return !this.validationMessage;};
 const paper={id:'MED:123',pmid:'123',title:'Fixture paper',authors:'Example Author'},set=newStudySet('s');set.cards=[saveStudyCard({question:'First question',answer:'My answer',paper,id:'c1'}),rateStudyCard(saveStudyCard({question:'Second question',answer:'Another answer',paper,id:'c2'}),'again')];
 const teaching=newTeachingPlan({},'t');teaching.sources=[teachingSource(paper)];
 const day=new Date(),today=`${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,'0')}-${String(day.getDate()).padStart(2,'0')}`;
 const base={date:today,minutes:15,kind:'Teaching',learning:'Fixture',action:'Review',source:''};
 const workspace={...emptyWorkspace(),saved:[paper],appraisals:[newAppraisal(paper,'a')],teachingPlans:[teaching],studySets:[set],reflections:[{...base,id:'due',title:'DUE QA record',followUpDate:today},{...base,id:'undated',title:'UNDATED QA record'}]};
 const local=new Map();
 let currentHash='#home';const pageLocation={get hash(){return currentHash;},set hash(value){currentHash=value.startsWith('#')?value:'#'+value;}};
 Object.assign(globalThis,{window,document,location:pageLocation,localStorage:{getItem(k){return local.get(k)??null},setItem(k,v){local.set(k,v)},removeItem(k){local.delete(k)}},requestAnimationFrame:fn=>setTimeout(fn,0)});
 const selects=new WeakMap();Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 let focusedId=null;window.HTMLElement.prototype.focus=function(){focusedId=this.id;};window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 globalThis.fetch=async()=>Response.json({account:{id:'qa'},revision:0,workspace});
 const route=hash=>{location.hash=hash;window.dispatchEvent(new window.Event('hashchange'));};
 try{
  await import('../web/app.js?learning-five-ui');await new Promise(r=>setImmediate(r));
  document.querySelector('#home-due-followups').click();window.dispatchEvent(new window.Event('hashchange'));assert.ok(document.querySelector('.paper-list'),document.querySelector('main').textContent);assert.match(document.querySelector('.paper-list').textContent,/DUE QA/);assert.doesNotMatch(document.querySelector('.paper-list').textContent,/UNDATED QA/);
  route('#learn');document.querySelector('[data-learn-tab="units"]').click();
  const bookmark=document.querySelector('[data-bookmark]:not([disabled])');
  assert.equal(bookmark.getAttribute('aria-pressed'),'false');bookmark.click();assert.equal(bookmark.getAttribute('aria-pressed'),'true');assert.equal(document.querySelector('[data-bookmark-shelf] button').textContent,document.querySelector('.student-units article h2').textContent);
  document.querySelector('[data-learn-tab="appraisal"]').click();
  document.querySelector('#quiz-area [data-answer]').dispatchEvent(new window.Event('click',{bubbles:true}));assert.equal(focusedId,'quiz-feedback');
  document.querySelector('#next-question').click();assert.equal(focusedId,'quiz-question');
  for(let i=1;i<questions.length;i++){
   const next=document.querySelector('#next-question');
   assert.equal(next.hidden,true);
   document.querySelector('#quiz-area [data-answer]').dispatchEvent(new window.Event('click',{bubbles:true}));
   assert.equal(next.textContent,i===questions.length-1?'Finish learning checks':'Next learning check');
   next.click();
  }
  assert.match(document.querySelector('#quiz-question').textContent,/complete/);
  assert.match(document.querySelector('#quiz-area').textContent,/does not record CPD/);
  assert.equal(focusedId,'quiz-question');
  document.querySelector('#restart-quiz').click();
  assert.equal(document.querySelector('#quiz-question').textContent,questions[0].question);
  assert.equal(focusedId,'quiz-question');
  document.querySelector('[data-learn-tab="units"]').click();
  assert.equal(document.querySelector('[data-bookmark]:not([disabled])').getAttribute('aria-pressed'),'true');
  document.querySelector('[data-bookmark]:not([disabled])').click();assert.match(document.querySelector('[data-bookmark-shelf]').textContent,/No bookmarks/);
  document.querySelector('[data-learn-tab="revision"]').click();
  document.querySelector('[data-review-study="s"]').click();window.dispatchEvent(new window.Event('hashchange'));
  assert.match(document.querySelector('.recall-card').textContent,/Second question/);assert.match(document.querySelector('.recall-card').textContent,/CARD 1 OF 1/);
  document.querySelector('#reveal-study-answer').click();assert.equal(focusedId,'recall-answer');
  document.querySelector('#end-study-practice').click();
  route('#learn');document.querySelector('[data-learn-tab="revision"]').click();document.querySelector('[data-open-study="s"]').click();window.dispatchEvent(new window.Event('hashchange'));
  assert.equal(document.querySelectorAll('.learning-exports [data-document-format]').length,2);
  document.querySelector('#study-filter-term').value='second';document.querySelector('#study-filter-rating').value='again';document.querySelector('#study-filters').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(document.querySelectorAll('[data-study-card]').length,1);assert.ok(document.querySelector('[data-study-card="c2"]'));
  document.querySelector('#new-study-card').click();document.querySelector('#revision-question').value='Unfinished draft stays';document.querySelector('#revision-card-form').dispatchEvent(new window.Event('input',{bubbles:true}));document.querySelector('#study-filters').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));assert.equal(document.querySelector('#revision-question').value,'Unfinished draft stays');document.querySelector('#cancel-study-card').click();assert.ok(document.querySelector('#discard-draft'));document.querySelector('#discard-draft').click();
  document.querySelector('#practise-filtered').click();assert.match(document.querySelector('.recall-card').textContent,/Second question/);assert.match(document.querySelector('.recall-card').textContent,/CARD 1 OF 1/);document.querySelector('#end-study-practice').click();
  route('#appraisal');document.querySelector('[data-open-appraisal="a"]').click();window.dispatchEvent(new window.Event('hashchange'));assert.equal(document.querySelectorAll('.learning-exports [data-document-format]').length,2);
  document.querySelector('#appraisal-reflect').click();assert.match(document.querySelector('#appraisal-reflect-status').textContent,/Record what you read/);assert.equal(focusedId,'appraisal-basis');assert.equal(document.querySelector('#reflection-form'),null);
  route('#fcp');assert.deepEqual([...document.querySelectorAll('main section h2')].map(h=>h.textContent).slice(1,3),['Your teaching sessions','FCP learning packs']);document.querySelector('[data-open-teaching="t"]').click();window.dispatchEvent(new window.Event('hashchange'));assert.equal(document.querySelectorAll('.learning-exports [data-document-format]').length,2);
 }finally{for(const k of keys){if(prior[k]===undefined)delete globalThis[k];else globalThis[k]=prior[k];}}
});

test('account-learning controls save explicit preferences and do not replay after a conflict',async()=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8')),keys=['window','document','location','localStorage','fetch','requestAnimationFrame'],prior=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let hash='#home',writes=0,fail=false;
 const tick=()=>new Promise(r=>setImmediate(r));
 const location={get hash(){return hash;},set hash(value){hash=value.startsWith('#')?value:'#'+value;}};
 const stored=new Map();
 Object.assign(globalThis,{window,document,location,localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},requestAnimationFrame:fn=>setTimeout(fn,0)});
 const selects=new WeakMap();Object.defineProperty(window.HTMLSelectElement.prototype,'value',{configurable:true,get(){return selects.get(this)??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const account={id:'qa-pilot',learningPreferences:true};
 let preference={accountId:account.id,revision:0,goalMinutes:0,unitBookmarks:[],packBookmarks:[]};
 globalThis.fetch=async(path,options={})=>{
  if(path==='/api/learning-preferences'){
   if(options.method==='PUT'){
    writes++;const next=JSON.parse(options.body);assert.equal(next.accountId,account.id);
    if(fail)return Response.json({error:'Stale'},{status:409});
    preference={...next,revision:preference.revision+1};
   }
   return Response.json(preference);
  }
  return Response.json({account,revision:1,workspace:emptyWorkspace()});
 };
 try {
  await import('../web/app.js?account-learning-pilot-ui');await tick();await tick();
  const goal=document.querySelector('#home-monthly-goal');
  assert.equal(goal.value,'0');assert.equal(goal.disabled,false);
  goal.value='60';goal.dispatchEvent(new window.Event('change'));await tick();await tick();
  assert.equal(writes,1);assert.equal(preference.goalMinutes,60);
  location.hash='#learn';window.dispatchEvent(new window.Event('hashchange'));await tick();
  const button=document.querySelector('[data-bookmark="finding-papers"]');
  assert.equal(button.disabled,false);button.click();await tick();
  assert.deepEqual(preference.unitBookmarks,['finding-papers']);assert.equal(button.getAttribute('aria-pressed'),'true');
  fail=true;button.click();await tick();
  assert.equal(writes,3);assert.equal(button.disabled,true);
  assert.match(document.querySelector('[data-account-learning-status]').textContent,/Changed elsewhere/);
  document.querySelector('[data-account-learning-refresh]').click();await tick();
  assert.equal(writes,3);assert.equal(button.getAttribute('aria-pressed'),'true');
 }finally{for(const k of keys){if(prior[k]===undefined)delete globalThis[k];else globalThis[k]=prior[k];}}
});
