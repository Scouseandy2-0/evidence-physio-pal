// Real application DOM/events with fictional records. No layout or native-device claim.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {parseHTML} from 'linkedom';
import {WorkspaceSync} from '../web/sync.js';import {validateWorkspace} from '../web/workspace-data.js';
import {studyMarkdown} from '../web/study.js';import {teachingMarkdown} from '../web/teaching.js';
const f=JSON.parse(readFileSync('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures;
const tick=()=>new Promise(r=>setImmediate(r));
test('EDU-02 A–G and EDU-04 B/G composed editor controls preserve attribution and rejected drafts',async()=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame'];const prior=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let hash='#home',owner='qa',remote=validateWorkspace(f.revisionDraftScene.workspace),revision=1,rejectQueue=false,lastSync=null;
 remote.studySets[0].cards=[];
 remote.appraisals.find(a=>a.paperId===f.papers.medA.id).sourceRetracted=true;
 remote.appraisals.push({...f.appraisals.medA,id:'newer-a',updatedAt:f.frozenTimes.next,sourceRetracted:false});
 const blobs=[],createURL=URL.createObjectURL,revokeURL=URL.revokeObjectURL,queue=WorkspaceSync.prototype.queue;
 URL.createObjectURL=blob=>{blobs.push(blob);return 'blob:fixture-'+blobs.length;};URL.revokeObjectURL=()=>{};
 WorkspaceSync.prototype.queue=function(...args){lastSync=this;return rejectQueue?false:queue.apply(this,args);};
 const stored=new Map();Object.assign(globalThis,{window,document,location:{get hash(){return hash;},set hash(v){hash=v.startsWith('#')?v:'#'+v;}},localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},requestAnimationFrame:fn=>setTimeout(fn,0)});
 const values=new WeakMap();Object.defineProperty(window.HTMLSelectElement.prototype,'value',{configurable:true,get(){return values.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(v){values.set(this,String(v));}});
 let focus='';window.HTMLElement.prototype.focus=function(){focus=this.id;};window.HTMLTextAreaElement.prototype.setSelectionRange=function(){};
 window.HTMLInputElement.prototype.setCustomValidity=function(v){this.validationMessage=v;};window.HTMLInputElement.prototype.reportValidity=function(){return !this.validationMessage;};window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 globalThis.fetch=async(path,opts={})=>{
  if(path==='/api/workspace'){
   if(opts.method==='PUT'){const b=JSON.parse(opts.body);assert.equal(b.accountId,owner);remote=validateWorkspace(b.workspace);revision++;return Response.json({revision,updatedAt:f.frozenTimes.next});}
   return Response.json({account:{id:owner},membership:{kind:'free'},revision,workspace:remote});
  }
  return Response.json({error:'No provider fixture'},{status:503});
 };
 const $=s=>document.querySelector(s),click=s=>{assert.ok($(s),s);$(s).click();},route=h=>{location.hash=h;window.dispatchEvent(new window.Event('hashchange'));};
 const input=(s,v)=>{$(s).value=v;$(s).dispatchEvent(new window.Event('input',{bubbles:true}));};
 const choose=id=>{$('#revision-source').value=id;$('#revision-source').dispatchEvent(new window.Event('change'));};
 const submit=()=>$('#revision-card-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
 const flush=async()=>{click('#sync-status');click('#refresh-account');await tick();await tick();};
 const open=()=>{route('#learn');click('[data-learn-tab="revision"]');click('[data-open-study]');window.dispatchEvent(new window.Event('hashchange'));click('#new-study-card');};
 try{
  await import('../web/app.js?educational-editor-corrections');await tick();await tick();
  open();choose(f.papers.medA.id);click('#notes-to-card');
  assert.equal($('#revision-source').disabled,true);assert.match($('#revision-source-lock').textContent,/Source locked/);assert.equal(focus,'revision-answer');
  assert.match($('#revision-answer').value,/ASTER_FINDING/);
  choose(f.papers.medB.id);submit();assert.ok($('#revision-card-form'));assert.equal(document.querySelectorAll('[data-study-card]').length,0);
  // Download must remain pinned even when a DOM selector is forced.
  click('#download-card-draft');assert.match(await blobs.at(-1).text(),/Source: MED:999990001\nReading basis: Abstract only/);
  assert.doesNotMatch(await blobs.at(-1).text(),/MED:999990002/);
  choose(f.papers.medA.id);input('#revision-answer',$('#revision-answer').value+' My extra words.');
  click('#cancel-study-card');assert.ok($('#discard-draft'));click('#keep-draft');
  // Rerender through an existing filter, retaining origin and authored words.
  $('#study-filters').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
  assert.match($('#revision-answer').value,/My extra words/);assert.equal($('#revision-source').disabled,true);
  rejectQueue=true;submit();assert.ok($('#revision-card-form'));assert.match($('#revision-answer').value,/ASTER_FINDING/);assert.match($('#toast').textContent,/could not be queued/);assert.equal(remote.studySets[0].cards.length,0);
  rejectQueue=false;
  // Refresh is blocked by the open draft. Newer appraisal changes cannot replace its source snapshot.
  submit();await flush();assert.equal(remote.studySets[0].cards.length,1);
  const card=remote.studySets[0].cards[0];assert.equal(card.source.pmid,f.papers.medA.pmid);assert.equal(card.source.readingBasis,'abstract');assert.equal(card.source.retracted,true);assert.match(document.querySelector('[data-study-card]').textContent,/Source marked as retracted/);assert.match(card.answer,/ASTER_FINDING.*|My extra words/s);assert.equal(card.reviews,0);
  assert.match(studyMarkdown(remote.studySets[0]),/Abstract only/);
  // Ordinary manually authored cards still permit A to B changes.
  click('#new-study-card');choose(f.papers.medA.id);input('#revision-question','Manual fictional question');input('#revision-answer','Only my words');choose(f.papers.medB.id);submit();await flush();
  assert.equal(remote.studySets[0].cards[1].source.pmid,f.papers.medB.pmid);assert.equal(remote.studySets[0].cards[1].source.readingBasis,'fullText');assert.equal('origin' in remote.studySets[0].cards[1],false);
  click('#new-study-card');choose(f.papers.medB.id);click('#notes-to-card');assert.match($('#revision-answer').value,/BIRCH_FINDING/);click('#cancel-study-card');click('#discard-draft');assert.equal($('#revision-card-form'),null);
  // A new editor obtains a pinned abstract source; source disappears locally via another saved record operation.
  click('#new-study-card');choose(f.papers.medA.id);click('#notes-to-card');
  // Account/session reset must remove the former draft rather than transfer it.
  route('#home');owner='other';click('#sync-status'); // pending-free refresh is guarded while the card remains open
  click('#refresh-account');assert.ok(!$('#dialog-title')||!/saved/i.test($('#dialog-title').textContent));
  assert.equal(remote.studySets[0].cards.length,2);owner='qa';
  route('#study');click('#cancel-study-card');click('#discard-draft');
  // Existing DOI note update through real editor queue, including rejection.
  remote.teachingPlans[0].guidance=f.guidanceMixed.lf;remote.appraisals.push({...f.appraisals.doiA,sourceRetracted:true});
  await flush(); // explicit remote read after drafts cleared
  route('#fcp');click('[data-open-teaching]');window.dispatchEvent(new window.Event('hashchange'));
  $('#session-doi-paper').value=f.papers.doiA.id;rejectQueue=true;click('#add-session-doi-note');
  assert.match($('#session-guidance').value,/psk-fiction-a\nReading basis[^\n]+\nWARNING/);assert.match($('#toast').textContent,/warning kept in this tab/i);
  assert.equal(remote.teachingPlans[0].guidance,f.guidanceMixed.lf);rejectQueue=false;
  [...document.querySelectorAll('[data-edit-draft] button')].find(b=>b.textContent==='Retry these edits').click();await flush();assert.match(teachingMarkdown(remote.teachingPlans[0]),/WARNING: Source marked as retracted/);assert.equal(remote.teachingPlans[0].sources.length,4);
  // Composed removal uses the application's guarded handler and one workspace snapshot.
  remote.saved.find(p=>p.id===f.papers.doiA.id).retracted=true;revision++;await flush();route('#library');click('[data-save="'+f.papers.doiA.id+'"]');await flush();
  assert.ok(!remote.saved.some(p=>p.id===f.papers.doiA.id));assert.equal(remote.teachingPlans[0].sources.find(p=>p.paperId===f.papers.doiA.id).retracted,true);assert.equal(remote.teachingPlans[0].sources.find(p=>p.paperId===f.papers.doiB.id).retracted,false);
  open();choose(f.papers.medA.id);click('#notes-to-card');route('#library');click('[data-save="'+f.papers.medA.id+'"]');route('#study');submit();assert.match($('#toast').textContent,/source was removed/);assert.ok($('#revision-card-form'));click('#download-card-draft');assert.match(await blobs.at(-1).text(),/MED:999990001/);await lastSync.flush();
  owner='other';remote={saved:[],reflections:[],searches:[],appraisals:[],teachingPlans:[],studySets:[]};await lastSync.init();assert.equal($('#revision-card-form'),null);assert.doesNotMatch(document.querySelector('main').textContent,/ASTER_FINDING/);
 }finally{
  WorkspaceSync.prototype.queue=queue;URL.createObjectURL=createURL;URL.revokeObjectURL=revokeURL;
  for(const k of keys){if(prior[k]===undefined)delete globalThis[k];else globalThis[k]=prior[k];}
 }
});
