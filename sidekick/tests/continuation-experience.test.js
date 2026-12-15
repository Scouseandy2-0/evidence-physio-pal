import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {parseHTML} from 'linkedom';
import {WorkspaceSync} from '../web/sync.js';import {careerPathwayKey} from '../web/career-pathways.js';import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {formatCtrReference,ctrReferenceList} from '../web/harvard-ctr.js';import {studentUnits,studentUnitMarkdown} from '../web/student-units.js';import {sampleUnit} from '../web/learning-library.js';import {learningPacks,teachingFromPack,learningPackMarkdown} from '../web/learning-packs.js';
import {openAlexDOIPaper,citation} from '../web/research.js';import {newAppraisal} from '../web/appraisal.js';import {saveStudyCard} from '../web/study.js';
const f=JSON.parse(readFileSync('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures;
for(const stage of ['', 'student','professional','advanced'])test('UX-01–06 DOM: '+(stage||'General')+' retains routes, visible search/summary and completed guide',async()=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8')),keys=['window','document','location','localStorage','fetch','requestAnimationFrame'],prior=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 const values=new Map(),selects=new WeakMap();if(stage)values.set(careerPathwayKey('qa'),stage);
 const workspace={...structuredClone(f.revisionDraftScene.workspace),reflections:[f.linkedReflection]};let hash='#home',client;
 const initialize=WorkspaceSync.prototype.initialize;WorkspaceSync.prototype.initialize=function(...args){client=this;return initialize.apply(this,args);};
 Object.assign(globalThis,{window,document,location:{get hash(){return hash;},set hash(v){hash=v.startsWith('#')?v:'#'+v;}},localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},requestAnimationFrame:fn=>setTimeout(fn,0),fetch:async()=>Response.json({account:{id:'qa'},revision:1,workspace})});
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{configurable:true,get(){return selects.get(this)??this.querySelector('option')?.getAttribute('value')??'';},set(v){selects.set(this,String(v));}});
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});let focused='';window.HTMLElement.prototype.focus=function(){focused=this.id;};const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const $=s=>document.querySelector(s),route=h=>{location.hash=h;window.dispatchEvent(new window.Event('hashchange'));};
 try{
  await import('../web/app.js?experience-'+(stage||'general'));await new Promise(r=>setImmediate(r));
  assert.ok($('#home-search'));assert.equal($('#home-search').closest('.career-more'),null);
  assert.ok($('.completed-guide'));assert.equal($('.completed-guide').hasAttribute('open'),false);
  assert.match($('#sync-status').getAttribute('aria-label'),/Account saved/);assert.equal($('#sync-status').dataset.saved,'true');
  assert.equal($('#mobile-nav').children.length,5);assert.ok($('#mobile-more'));
  $('#mobile-more').click();assert.match(dialog.textContent,/Practice resources/);assert.ok(dialog.querySelector('a[href="#account-settings"]'));assert.ok(dialog.querySelector('a[href="#fcp"]'));dialog.close();
  if(stage){assert.equal($('.career-lead [data-career-action]').classList.contains('secondary'),false);assert.ok($('.career-more'));}
  assert.equal($('#home-review-version'),null);assert.ok(document.querySelector('.app-footer'));
  route('#practice');assert.ok(document.querySelector('main h1'));route('#home');
  client.emit('capacity','Capacity reached. Pending work remains on this device.');
  assert.match($('#sync-status').textContent,/Capacity reached/);assert.equal($('#sync-status').dataset.saved,'false');assert.ok($('#capacity-backup'));assert.match($('#sync-banner').textContent,/Pending work remains/);
  client.emit('conflict','Stale revision.');assert.match($('#sync-status').textContent,/Changes need review/);assert.ok($('#review-conflict'));
  route('#learn');$('#quiz-area [data-answer]')?.click(); // answer controls live in appraisal tab
  document.querySelector('[data-learn-tab="appraisal"]').click();$('#quiz-area [data-answer]').click();
  assert.ok($('#quiz-feedback a[href="https://casp-uk.net/casp-tools-checklists/"]'));assert.equal(focused,'quiz-feedback');
 }finally{WorkspaceSync.prototype.initialize=initialize;for(const k of keys){if(prior[k]===undefined)delete globalThis[k];else globalThis[k]=prior[k];}}
});
test('EDU-08/09 list holds remove active links; malformed names cannot produce undefined initials',()=>{
 const a=f.ctrA;
 for(const given of ['-','-Amira','Amira-','Amira--Rose']){const r=formatCtrReference({...a,authors:[{family:'Example',given}]});assert.equal(r.canExport,false);assert.ok(r.warningCodes.includes('STRUCTURED_BYLINE_REQUIRED'));assert.doesNotMatch(r.text,/undefined/);}
 assert.equal(formatCtrReference({...a,authors:[{family:'Example',given:'É'}]}).canExport,true);
 const compound=formatCtrReference({...a,authors:[{family:'Example',given:'Amira-Rose'}]});assert.match(compound.text,/A\.-R\./);assert.equal(compound.canExport,false); // existing journal profile restriction
 for(const rows of [[a,{...a,title:'Conflicting title'}],[a,{...a,doi:'10.5555/ambiguous'}]])for(const r of ctrReferenceList(rows))if(!r.canExport){assert.equal(r.complete,false);assert.equal(r.exportStatus,'blocked');assert.equal(r.hyperlink,null);assert.ok(!r.runs.some(run=>run.link));}
});
test('EDU-06 OpenAlex citation caveat survives appraisal, normalization and revision without schema fields',()=>{
 const p=openAlexDOIPaper({id:'https://openalex.org/W42',doi:'10.5555/fiction',title:'Fictional',authors:['Example A'],authorsTruncated:true});
 const raw=citation(p);assert.match(raw,/Byline completeness unverified/);assert.ok(raw.indexOf('unverified')<raw.indexOf('https://doi.org/'));
 const a=newAppraisal(p,'raw');const w=validateWorkspace({...emptyWorkspace(),saved:[p],appraisals:[a]});assert.match(w.appraisals[0].citation,/Byline completeness unverified/);assert.ok(!('authorsTruncated' in w.saved[0]));
 assert.doesNotMatch(citation(f.papers.medA),/Byline completeness/);
});
test('depth pilot retains stable catalogue, pending independent reviews and assessable versioned outputs',()=>{
 assert.equal(studentUnits.length,5);assert.equal(learningPacks.length,6);assert.equal(sampleUnit.version,'2026-12-15.1');
 const unit=studentUnits.find(u=>u.id==='interpreting-results'),text=studentUnitMarkdown(unit.id);assert.match(text,/10 percentage points/);assert.match(text,/1 percentage point/);assert.match(text,/does not demonstrate equivalence/);assert.match(text,/Self-check/);assert.match(text,/chapter-15/);
 const pack=learningPacks.find(p=>p.id==='diagnostic-uncertainty'),copy=teachingFromPack(pack,'candidate-copy');assert.equal(copy.minutes,30);assert.match(copy.takeaways,/two unresolved questions/);assert.match(learningPackMarkdown(pack),/colleague to challenge/);assert.match(copy.guidance,/2026-12-15.1/);
 assert.ok(studentUnits.every(u=>u.review.state==='pending'));assert.ok(learningPacks.every(p=>p.review.state==='pending'));
});
