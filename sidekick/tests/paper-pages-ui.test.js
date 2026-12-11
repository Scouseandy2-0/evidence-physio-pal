// Actual app DOM/events with fictional metadata; no iPhone/VoiceOver claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {readFileSync} from 'node:fs';
import {emptyWorkspace} from '../web/workspace-data.js';
import {WorkspaceSync} from '../web/sync.js';
import {newAppraisal} from '../web/appraisal.js';
import {newTeachingPlan} from '../web/teaching.js';
const tick=()=>new Promise(r=>setImmediate(r));
const payload=ids=>({hitCount:ids.length,resultList:{result:ids.map(id=>({source:'MED',id,title:`Fictional paper ${id}`,authorString:'QA Author'}))}});
let serial=0;
test('optional career account pilot loads without uploading browser choices and explicitly saves and clears',async()=>{
 let remote={accountId:'qa',choice:'professional',revision:2},puts=0;
 const stored=new Map([['physiosidekick-career-pathway:account:v1:qa','advanced']]);
 const storage={getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 await app('#home',async(url,opts)=>{
  assert.equal(url,'/api/career-preference');
  if(opts.method==='PUT'){puts++;const body=JSON.parse(opts.body);assert.equal(body.revision,remote.revision);remote={...body,revision:body.revision+1};}
  return Response.json(remote);
 },async({document,window,workspaceWrites})=>{
  await tick();await tick();
  assert.match(document.querySelector('.career-lead').textContent,/Your CPD/);assert.equal(puts,0);
  document.querySelector('#change-career-pathway').click();
  document.querySelector('#use-browser-career').click();assert.equal(puts,0);
  assert.equal(document.querySelector('#career-pathway').value,'advanced');
  const submit=()=>document.querySelector('#career-pathway-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
  submit();await tick();await tick();assert.equal(remote.choice,'advanced');assert.equal(puts,1);
  document.querySelector('#change-career-pathway').click();document.querySelector('#career-pathway').value='';submit();await tick();await tick();
  assert.equal(remote.choice,'');assert.equal(remote.revision,4);assert.equal(document.querySelector('.career-cards'),null);
  assert.equal(stored.get('physiosidekick-career-pathway:account:v1:qa'),'advanced');assert.equal(workspaceWrites,0);
 },{account:{id:'qa',careerPreferences:true},storage});
});
test('a mismatched career save acknowledgement leaves editing blocked until explicit reload',async()=>{
 let puts=0;
 await app('#home',async(_,{method})=>{
  if(method==='PUT'){puts++;return Response.json({accountId:'other',choice:'student',revision:2});}
  return Response.json({accountId:'qa',choice:'professional',revision:1});
 },async({document,window})=>{
  await tick();document.querySelector('#change-career-pathway').click();document.querySelector('#career-pathway').value='student';
  document.querySelector('#career-pathway-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await tick();await tick();
  assert.match(document.querySelector('#career-account-status').textContent,/did not match/);assert.equal(puts,1);
  assert.equal(document.querySelector('#career-pathway').disabled,true);assert.equal(document.querySelector('#reload-career-pathway').disabled,false);
  document.querySelector('#reload-career-pathway').click();await tick();await tick();
  assert.equal(document.querySelector('#career-pathway').value,'professional');assert.equal(puts,1);
 },{account:{id:'qa',careerPreferences:true}});
});
function refuseQueue(action){const original=WorkspaceSync.prototype.queue;try{WorkspaceSync.prototype.queue=()=>false;action();}finally{WorkspaceSync.prototype.queue=original;}}
async function app(hash,publicationFetch,run,options={}){
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','FormData','requestAnimationFrame'],old=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let currentHash=hash,focus=null,scrolled=null,accountWorkspace=structuredClone(options.workspace||emptyWorkspace()),revision=0,workspaceWrites=0,waitForRead=null;const calls=[];
 const location={get hash(){return currentHash;},set hash(value){const next=value.startsWith('#')?value:'#'+value;if(next===currentHash)return;currentHash=next;queueMicrotask(()=>window.dispatchEvent(new window.Event('hashchange')));}};
 Object.assign(globalThis,{window,document,location,FormData:class{constructor(form){this.form=form;}get(name){return this.form.querySelector(`[name="${name}"]`)?.value;}*[Symbol.iterator](){for(const el of this.form.querySelectorAll("[name]"))yield[el.name,el.value];}},localStorage:options.storage||{getItem(){return null},setItem(){},removeItem(){}},requestAnimationFrame:fn=>setTimeout(fn,0)});
 window.scrollY=420;window.scrollTo=(x,y)=>{scrolled=y;};window.matchMedia=()=>({matches:false});window.HTMLElement.prototype.focus=function(){focus=this;};Object.defineProperty(document,'activeElement',{get(){return focus;}});
 window.HTMLInputElement.prototype.setCustomValidity=function(message){this.validationMessage=message;};window.HTMLInputElement.prototype.reportValidity=function(){return !this.validationMessage;};
 const selected=new WeakMap();Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selected.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(v){selected.set(this,String(v));}});
 const dialog=document.querySelector('dialog');dialog.open=false;dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const fixtureMembership=options.membership,fixtureAccount=options.account;
 globalThis.fetch=async(url,options={})=>{if(url==='/api/account')return Response.json({mode:'single'});if(url==='/api/workspace'){if(options.method==='PUT'){workspaceWrites++;const body=JSON.parse(options.body);accountWorkspace=body.workspace;revision=body.revision+1;return Response.json({revision,updatedAt:new Date().toISOString()});}if(waitForRead)await waitForRead;return Response.json({membership:fixtureMembership||{kind:'free',canStartTrial:true,billingEnabled:false},account:fixtureAccount||{id:'qa'},revision,workspace:accountWorkspace});}calls.push({url,options});return publicationFetch(url,options);};
 const follow=async link=>{link.click();location.hash=link.getAttribute('href');await tick();await new Promise(r=>setTimeout(r,5));};
 try{await import(`../web/app.js?paper-pages-${serial++}`);await tick();await tick();await run({window,document,location,calls,follow,get focus(){return focus;},get scrolled(){return scrolled;},get workspaceWrites(){return workspaceWrites;},get stored(){return accountWorkspace;},holdFixtureRead(){let release;waitForRead=new Promise(r=>{release=r;});return (next)=>{accountWorkspace=next;revision++;waitForRead=null;release();};}});}
 finally{for(const key of keys){if(old[key]===undefined)delete globalThis[key];else globalThis[key]=old[key];}}
}
test('five distinct paper titles open native pages, retain search state and return focus to the matching result',async()=>{
 const ids=['123','124','125','126','127'];
 await app('#research',async()=>Response.json(payload(ids)),async ctx=>{
  const {document,window}=ctx;document.querySelector('#research-search input').value='fictional topic';document.querySelector('#research-search').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await tick();await tick();
  for(const id of ids){
   const title=[...document.querySelectorAll('.paper-title')].find(a=>a.dataset.detail===`MED:${id}`);assert.equal(title.tagName,'A');assert.equal(title.getAttribute('aria-haspopup'),null);
   await ctx.follow(title);assert.equal(ctx.location.hash,`#paper/${id}`);assert.equal(document.querySelector('dialog').open,false);assert.equal(document.querySelector('#paper-heading').textContent,`Fictional paper ${id}`);assert.equal(ctx.focus.id,'paper-heading');assert.equal(document.querySelector('main').firstElementChild.getAttribute('data-paper-record'),`MED:${id}`);assert.equal(document.querySelector('main').lastElementChild.querySelector('a').id,'paper-back');
   const source=[...document.querySelectorAll('.paper-record a')].find(a=>a.textContent==='Open PubMed record (new tab)');assert.equal(source.getAttribute('href'),`https://pubmed.ncbi.nlm.nih.gov/${id}/`);assert.equal(source.getAttribute('target'),'_blank');
   await ctx.follow(document.querySelector('#paper-back'));assert.equal(ctx.location.hash,'#research');assert.equal(document.querySelectorAll('.paper-title').length,5);assert.equal(document.querySelector('#research-search input').value,'fictional topic');assert.equal(ctx.focus.dataset.detail,`MED:${id}`);assert.equal(ctx.scrolled,420);
  }
  assert.equal(ctx.calls.length,1);
  document.querySelector('#report-button').click();document.querySelector('#problem-description').value='Opening a paper returned unexpectedly.';
  document.querySelector('#problem-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
  const report=document.querySelector('#problem-text').value;assert.match(report,/Activate paper-title on research/);assert.match(report,/Page research → paper/);assert.match(report,/Activate paper-return on paper/);assert.doesNotMatch(report,/Fictional paper|fictional topic|#paper\/123/);
 });
});
test('a directly opened paper URL retrieves only its exact PMID and remains unsaved',async()=>{
 await app('#paper/456',async(url,options)=>{assert.equal(url,'/api/research');assert.equal(JSON.parse(options.body).term,'456');return Response.json(payload(['456']));},async ctx=>{
  assert.equal(ctx.document.querySelector('#paper-heading').textContent,'Fictional paper 456');assert.equal(ctx.document.querySelector('dialog').open,false);assert.equal(ctx.calls.length,1);assert.match(ctx.document.querySelector('.paper-record').textContent,/Save to my papers/);
 });
});
test('a late paper lookup cannot send the user back after they leave the record page',async()=>{
 let release;
 await app('#paper/789',()=>new Promise(resolve=>{release=()=>resolve(Response.json(payload(['789'])));}),async ctx=>{
  assert.match(ctx.document.querySelector('main').textContent,/Loading/);ctx.location.hash='#home';await tick();release();await tick();await tick();assert.equal(ctx.location.hash,'#home');assert.equal(ctx.document.querySelector('[data-paper-record]'),null);assert.match(ctx.document.title,/Overview/);
 });
});
test('an absent indexed record has a retry and source link rather than a fabricated paper',async()=>{
 let attempt=0;
 await app('#paper/888',async()=>Response.json(payload(++attempt===1?[]:['888'])),async ctx=>{
  assert.match(ctx.document.querySelector('main').textContent,/No matching indexed record/);assert.ok(ctx.document.querySelector('#retry-paper-record'));ctx.document.querySelector('#retry-paper-record').click();await tick();await tick();assert.equal(ctx.document.querySelector('#paper-heading').textContent,'Fictional paper 888');assert.equal(ctx.calls.length,2);
 });
});

const originalRecord=()=>({pmid:'456',title:'Fictional paper 456',abstract:'Fictional original-source abstract for software QA.',abstractStatus:'available',abstractSource:'PubMed (NCBI)',abstractURL:'https://pubmed.ncbi.nlm.nih.gov/456/',abstractRetrievedAt:new Date().toISOString(),abstractCopyright:'QA copyright',retracted:true});
test('abstract retrieval retains the paper heading, source link and reading position through loading and completion',async()=>{
 let release;
 await app('#paper/456',async(url)=>url==='/api/research'?Response.json(payload(['456'])):new Promise(resolve=>{release=()=>resolve(Response.json(originalRecord()));}),async ctx=>{
  const {document}=ctx,heading=document.querySelector('#paper-heading'),source=document.querySelector('.paper-record a'),warning=document.querySelector('#paper-source-warning');
  const button=document.querySelector('#paper-abstract-action');button.focus();button.click();assert.equal(document.querySelector('#paper-heading'),heading);assert.equal(document.querySelector('.paper-record a'),source);assert.match(document.querySelector('#paper-abstract-status').textContent,/Loading/);
  release();await tick();await tick();assert.equal(document.querySelector('#paper-heading'),heading);assert.equal(document.querySelector('.paper-record a'),source);assert.match(document.querySelector('.abstract-full').textContent,/Fictional original-source abstract/);assert.equal(warning.hidden,false);assert.equal(ctx.focus.id,'paper-abstract-heading');assert.equal(ctx.scrolled,null);
 });
});
test('failed abstract retrieval keeps the record in place and leaves an actionable retry',async()=>{
 await app('#paper/456',async url=>url==='/api/research'?Response.json(payload(['456'])):Response.json({error:'Fixture unavailable'},{status:503}),async ctx=>{
  const heading=ctx.document.querySelector('#paper-heading');ctx.document.querySelector('#paper-abstract-action').click();await tick();await tick();assert.equal(ctx.document.querySelector('#paper-heading'),heading);assert.ok(ctx.document.querySelector('#paper-abstract-action'));assert.match(ctx.document.querySelector('#paper-abstract-status').textContent,/unavailable|could not/i);assert.equal(ctx.location.hash,'#paper/456');
 });
});
test('save and unsave retain the same paper/button nodes, with queued work attempted on backgrounding',async()=>{
 await app('#paper/456',async()=>Response.json(payload(['456'])),async ctx=>{
  const {document,window}=ctx,heading=document.querySelector('#paper-heading'),button=document.querySelector('.paper-record [data-save]');button.focus();button.click();assert.equal(document.querySelector('#paper-heading'),heading);assert.equal(document.querySelector('.paper-record [data-save]'),button);assert.match(button.textContent,/Remove from saved/);assert.equal(ctx.focus,button);
  Object.defineProperty(document,'visibilityState',{value:'hidden'});document.dispatchEvent(new window.Event('visibilitychange'));await tick();await tick();assert.equal(ctx.workspaceWrites,1);assert.equal(ctx.stored.saved.length,1);
  button.click();assert.equal(document.querySelector('#paper-heading'),heading);assert.equal(document.querySelector('.paper-record [data-save]'),button);assert.match(button.textContent,/Save to my papers/);document.dispatchEvent(new window.Event('visibilitychange'));await tick();await tick();assert.equal(ctx.stored.saved.length,0);assert.equal(ctx.scrolled,null);
 });
});
test('closing and reopening a problem report retains its draft without uploading it',async()=>{
 await app('#home',async()=>{throw Error('No publication request expected');},async ctx=>{
  const {document,window}=ctx;document.querySelector('#report-button').click();document.querySelector('#problem-description').value='Fictional retained report details';document.querySelector('#problem-expected').value='Stay on the selected paper';document.querySelector('#problem-form').dispatchEvent(new window.Event('input',{bubbles:true}));document.querySelector('.dialog-close').click();document.querySelector('#report-button').click();assert.equal(document.querySelector('#problem-description').value,'Fictional retained report details');assert.equal(document.querySelector('#problem-expected').value,'Stay on the selected paper');assert.equal(ctx.workspaceWrites,0);assert.equal(ctx.calls.length,0);
 });
});

const submit=(ctx,id)=>ctx.document.querySelector(id).dispatchEvent(new ctx.window.Event('submit',{bubbles:true,cancelable:true}));
const input=(ctx,id,value,type='input')=>{const el=ctx.document.querySelector(id);el.value=value;el.dispatchEvent(new ctx.window.Event(type,{bubbles:true}));};
const flush=async ctx=>{ctx.window.dispatchEvent(new ctx.window.Event('pagehide'));await tick();await tick();};
async function revisionDraft(ctx){
 ctx.document.querySelector('.paper-record [data-save]').click();await flush(ctx);
 ctx.location.hash='#learn';await tick();ctx.document.querySelector('[data-learn-tab="revision"]').click();ctx.document.querySelector('[data-new-study]').click();await tick();
 ctx.document.querySelector('#new-study-card').click();input(ctx,'#revision-source','MED:456','change');input(ctx,'#revision-question','Fictional question?');input(ctx,'#revision-answer','Fictional verified answer');
}
test('skip link preserves the current page and focuses the workspace',async()=>{
 await app('#research',async()=>Response.json(payload([])),async ctx=>{const event=new ctx.window.Event('click',{bubbles:true,cancelable:true});ctx.document.querySelector('.skip').dispatchEvent(event);assert.equal(event.defaultPrevented,true);assert.equal(ctx.location.hash,'#research');assert.equal(ctx.focus.id,'main');assert.equal(ctx.scrolled,0);});
});
test('changed reflection drafts require discard confirmation and Keep editing retains values across a page visit',async()=>{
 await app('#cpd',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('#new-reflection').click();input(ctx,'#reflection-title','Fictional unfinished reflection');input(ctx,'#reflection-kind','Teaching','change');
  ctx.location.hash='#home';await tick();ctx.location.hash='#cpd';await tick();assert.equal(ctx.document.querySelector('#reflection-kind').value,'Teaching');ctx.document.querySelector('#cancel-reflection').click();assert.ok(ctx.document.querySelector('#keep-draft'));ctx.document.querySelector('#keep-draft').click();assert.equal(ctx.document.querySelector('#reflection-title').value,'Fictional unfinished reflection');
  ctx.document.querySelector('#cancel-reflection').click();ctx.document.querySelector('#discard-draft').click();assert.equal(ctx.document.querySelector('#reflection-form'),null);assert.equal(ctx.workspaceWrites,0);
 });
});
test('a refused reflection queue keeps the draft and a retry creates only one saved record',async()=>{
 await app('#cpd',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('#new-reflection').click();for(const [id,value] of [['title','Fictional reflection'],['date','2026-11-28'],['minutes','10'],['kind','Research reading'],['learning','Fictional learning'],['action','Fictional next step']])input(ctx,`#reflection-${id}`,value);
  const queue=WorkspaceSync.prototype.queue;try{WorkspaceSync.prototype.queue=()=>false;submit(ctx,'#reflection-form');}finally{WorkspaceSync.prototype.queue=queue;}
  assert.equal(ctx.document.querySelector('#reflection-learning').value,'Fictional learning');assert.match(ctx.document.querySelector('#toast').textContent,/could not be queued/);assert.equal(ctx.stored.reflections.length,0);
  submit(ctx,'#reflection-form');await flush(ctx);assert.equal(ctx.document.querySelector('#reflection-form'),null);assert.equal(ctx.stored.reflections.length,1);assert.equal(ctx.stored.reflections[0].title,'Fictional reflection');
  ctx.document.querySelector('[data-edit-reflection]').click();input(ctx,'#reflection-title','Changed title');
  try{WorkspaceSync.prototype.queue=()=>false;submit(ctx,'#reflection-form');}finally{WorkspaceSync.prototype.queue=queue;}
  assert.equal(ctx.document.querySelector('#reflection-title').value,'Changed title');await flush(ctx);assert.equal(ctx.stored.reflections[0].title,'Fictional reflection');
  submit(ctx,'#reflection-form');await flush(ctx);assert.equal(ctx.stored.reflections.length,1);assert.equal(ctx.stored.reflections[0].title,'Changed title');
 });
});
test('a refused revision queue retains text and retry does not duplicate the new card',async()=>{
 await app('#paper/456',async()=>Response.json(payload(['456'])),async ctx=>{
  await revisionDraft(ctx);const queue=WorkspaceSync.prototype.queue;try{WorkspaceSync.prototype.queue=()=>false;submit(ctx,'#revision-card-form');}finally{WorkspaceSync.prototype.queue=queue;}
  assert.equal(ctx.document.querySelector('#revision-answer').value,'Fictional verified answer');assert.match(ctx.document.querySelector('#toast').textContent,/could not be queued/);
  submit(ctx,'#revision-card-form');await flush(ctx);assert.equal(ctx.stored.studySets[0].cards.length,1);assert.equal(ctx.stored.studySets[0].cards[0].answer,'Fictional verified answer');
  ctx.document.querySelector('[data-edit-card]').click();input(ctx,'#revision-answer','Edited answer');try{WorkspaceSync.prototype.queue=()=>false;submit(ctx,'#revision-card-form');}finally{WorkspaceSync.prototype.queue=queue;}
  await flush(ctx);assert.equal(ctx.stored.studySets[0].cards[0].answer,'Fictional verified answer');assert.equal(ctx.document.querySelector('#revision-answer').value,'Edited answer');
  submit(ctx,'#revision-card-form');await flush(ctx);assert.equal(ctx.stored.studySets[0].cards.length,1);assert.equal(ctx.stored.studySets[0].cards[0].answer,'Edited answer');
 });
});
test('revision document exports and deletion cannot silently omit or erase a dirty card draft',async()=>{
 await app('#paper/456',async()=>Response.json(payload(['456'])),async ctx=>{
  await revisionDraft(ctx);ctx.document.querySelector('[data-document-format=pdf]').click();assert.match(ctx.document.querySelector('#toast').textContent,/before exporting/);assert.ok(ctx.document.querySelector('#revision-card-form'));
  ctx.document.querySelector('#remove-study').click();assert.match(ctx.document.querySelector('#toast').textContent,/before removing/);assert.equal(ctx.document.querySelector('dialog').open,false);
  ctx.document.querySelector('#cancel-study-card').click();assert.ok(ctx.document.querySelector('#keep-draft'));ctx.document.querySelector('#keep-draft').click();assert.equal(ctx.document.querySelector('#revision-question').value,'Fictional question?');
  ctx.document.querySelector('#cancel-study-card').click();ctx.document.querySelector('#discard-draft').click();assert.equal(ctx.document.querySelector('#revision-card-form'),null);await flush(ctx);assert.equal(ctx.stored.studySets[0].cards.length,0);
 });
});

test('Private anatomy is not sold, while paid learning keeps accessibility and existing-work exports',async()=>{
 await app('#learn',async()=>{throw Error('No publication request expected');},async ctx=>{
  const {document}=ctx;document.querySelector('[data-learn-tab="anatomy"]').click();assert.equal(document.querySelector('#load-anatomy'),null);assert.match(document.querySelector('#learning-content').textContent,/Anatomy is not part of the planned paid launch/);assert.doesNotMatch(document.querySelector('#learning-content').textContent,/Unlock with PhysioSidekick/);
  document.querySelector('[data-learn-tab="units"]').click();document.querySelectorAll('[data-open-unit]')[1].click();assert.match(document.querySelector('#dialog-title').textContent,/Make room/);assert.equal(ctx.calls.length,0);document.querySelector('.dialog-close').click();
  ctx.location.hash='#plans';await tick();assert.match(document.querySelector('main').textContent,/£7.99/);assert.match(document.querySelector('main').textContent,/£79/);assert.match(document.querySelector('main').textContent,/No card needed/);assert.match(document.querySelector('main').textContent,/Paid subscriptions are not open yet/);assert.equal(document.querySelector('[data-checkout]'),null);assert.match(document.querySelector('.plan-table').textContent,/Always accessible/);assert.match(document.querySelector('.plan-table').textContent,/All included/);
 });
});
test('Free creation limits open an upgrade without changing or uploading existing records',async()=>{
 const reflection=i=>({id:String(i),title:`Fictional reflection ${i}`,date:'2026-11-28',minutes:5,kind:'Teaching',learning:'QA learning',action:'QA action',source:''});
 await app('#cpd',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('#new-reflection').click();assert.equal(ctx.document.querySelector('#reflection-form'),null);assert.match(ctx.document.querySelector('#dialog-content').textContent,/3 CPD reflections/);assert.equal(ctx.stored.reflections.length,3);assert.equal(ctx.workspaceWrites,0);
 },{workspace:{...emptyWorkspace(),reflections:[0,1,2].map(reflection)}});
});

test('existing subscribers can reach Manage subscription when new sales are closed',async()=>{
 await app('#plans',async()=>{throw Error('No research request expected');},async ctx=>{
  assert.ok(ctx.document.querySelector('#manage-subscription'));assert.equal(ctx.document.querySelector('[data-checkout]'),null);await new Promise(resolve=>setTimeout(resolve,70));
 },{membership:{kind:'paid',expiresAt:Date.now()+50,billingEnabled:false,billingManageable:true,hasBillingAccount:true}});
});

test('refused appraisal creation rolls back both records and retry creates one appraisal and paper',async()=>{
 await app('#paper/456',async()=>Response.json(payload(['456'])),async ctx=>{
  refuseQueue(()=>ctx.document.querySelector('[data-appraise]').click());await tick();
  assert.equal(ctx.location.hash,'#paper/456');assert.equal(ctx.stored.appraisals.length,0);assert.equal(ctx.stored.saved.length,0);
  ctx.document.querySelector('[data-appraise]').click();await tick();await flush(ctx);
  assert.equal(ctx.stored.appraisals.length,1);assert.equal(ctx.stored.saved.length,1);
 });
});
test('refused teaching creation and duplication leave the list intact and retry creates one copy',async()=>{
 await app('#fcp',async()=>Response.json(payload([])),async ctx=>{
  refuseQueue(()=>ctx.document.querySelector('[data-new-teaching]').click());await tick();assert.equal(ctx.location.hash,'#fcp');
  ctx.document.querySelector('[data-new-teaching]').click();await tick();await flush(ctx);assert.equal(ctx.stored.teachingPlans.length,1);
  ctx.location.hash='#fcp';await tick();refuseQueue(()=>ctx.document.querySelector('[data-copy-teaching]').click());await tick();assert.equal(ctx.location.hash,'#fcp');assert.equal(ctx.stored.teachingPlans.length,1);
  ctx.document.querySelector('[data-copy-teaching]').click();await tick();await flush(ctx);assert.equal(ctx.stored.teachingPlans.length,2);
 },{membership:{kind:'owner'}});
});
test('refused revision-set creation and recall rating remain on the same step until retry',async()=>{
 await app('#paper/456',async()=>Response.json(payload(['456'])),async ctx=>{
  ctx.document.querySelector('[data-save]').click();await flush(ctx);ctx.location.hash='#learn';await tick();ctx.document.querySelector('[data-learn-tab="revision"]').click();
  refuseQueue(()=>ctx.document.querySelector('[data-new-study]').click());await tick();assert.equal(ctx.location.hash,'#learn');assert.equal(ctx.stored.studySets.length,0);
  ctx.document.querySelector('[data-new-study]').click();await tick();ctx.document.querySelector('#new-study-card').click();input(ctx,'#revision-source','MED:456','change');input(ctx,'#revision-question','Question');input(ctx,'#revision-answer','Answer');submit(ctx,'#revision-card-form');await flush(ctx);
  ctx.document.querySelector('#practise-study').click();ctx.document.querySelector('#reveal-study-answer').click();
  refuseQueue(()=>ctx.document.querySelector('#rate-recalled').click());assert.ok(ctx.document.querySelector('#rate-recalled'));assert.equal(ctx.stored.studySets[0].cards[0].reviews,0);
  ctx.document.querySelector('#rate-recalled').click();await flush(ctx);assert.match(ctx.document.querySelector('main').textContent,/round is complete/);assert.equal(ctx.stored.studySets[0].cards[0].reviews,1);
 });
});
test('refused reflection and teaching removals retain confirmation and survive navigating away',async()=>{
 const reflection={id:'r',title:'Keep reflection',date:'2026-11-28',minutes:5,kind:'Teaching',learning:'QA',action:'QA'};
 const teaching=newTeachingPlan({},'t');
 await app('#cpd',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('[data-delete-reflection]').click();refuseQueue(()=>ctx.document.querySelector('#confirm-delete').click());assert.equal(ctx.document.querySelector('dialog').open,true);ctx.document.querySelector('.dialog-close').click();
  ctx.location.hash='#home';await tick();ctx.location.hash='#cpd';await tick();assert.ok(ctx.document.querySelector('[data-delete-reflection]'));assert.equal(ctx.stored.reflections.length,1);
  ctx.location.hash='#fcp';await tick();ctx.document.querySelector('[data-open-teaching]').click();await tick();ctx.document.querySelector('#remove-teaching').click();refuseQueue(()=>ctx.document.querySelector('#confirm-remove-teaching').click());assert.equal(ctx.document.querySelector('dialog').open,true);ctx.document.querySelector('.dialog-close').click();
  ctx.location.hash='#fcp';await tick();assert.ok(ctx.document.querySelector('[data-open-teaching]'));assert.equal(ctx.stored.teachingPlans.length,1);
 },{workspace:{...emptyWorkspace(),reflections:[reflection],teachingPlans:[teaching]}});
});
test('an existing linked reflection opens on Free even at its creation quota',async()=>{
 const a=newAppraisal({id:'MED:456',pmid:'456',title:'Fictional paper'},'a');
 const reflections=[0,1,2].map(i=>({id:'r'+i,title:'Reflection '+i,date:'2026-11-28',minutes:5,kind:'Teaching',learning:'QA',action:'QA',...(i===0?{appraisalId:a.id,paperId:a.paperId,basis:'abstract'}:{})}));
 await app('#appraisal',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('[data-open-appraisal]').click();await tick();ctx.document.querySelector('#appraisal-reflect').click();await tick();
  assert.equal(ctx.location.hash,'#cpd');assert.equal(ctx.document.querySelector('#reflection-title').value,'Reflection 0');assert.equal(ctx.workspaceWrites,0);assert.equal(ctx.document.querySelector('dialog').open,false);
 },{workspace:{...emptyWorkspace(),appraisals:[a],reflections}});
});

test('refused saved-search creation remains retryable without a ghost duplicate',async()=>{
 await app('#research',async()=>Response.json(payload(['456'])),async ctx=>{
  input(ctx,'#research-search input','fictional topic');submit(ctx,'#research-search');await tick();await tick();
  refuseQueue(()=>ctx.document.querySelector('#save-search').click());assert.equal(ctx.stored.searches.length,0);assert.match(ctx.document.querySelector('#toast').textContent,/could not be queued/);
  ctx.document.querySelector('#save-search').click();await flush(ctx);assert.equal(ctx.stored.searches.length,1);
  ctx.document.querySelector('#save-search').click();await flush(ctx);assert.equal(ctx.stored.searches.length,1);
 });
});
const teachingPaper={id:'MED:456',pmid:'456',title:'Fictional source',authors:'QA Author',notes:'',collection:''};
async function openFixtureTeaching(ctx){ctx.document.querySelector('[data-open-teaching]').click();await tick();}
test('teaching references are unchanged on refused attach or detach and each operation can be retried',async()=>{
 await app('#fcp',async()=>Response.json(payload([])),async ctx=>{
  await openFixtureTeaching(ctx);input(ctx,'#session-paper','MED:456','change');
  refuseQueue(()=>ctx.document.querySelector('#attach-session-paper').click());assert.equal(ctx.document.querySelector('[data-remove-source]'),null);
  ctx.document.querySelector('#attach-session-paper').click();await flush(ctx);assert.equal(ctx.stored.teachingPlans[0].sources.length,1);
  refuseQueue(()=>ctx.document.querySelector('[data-remove-source]').click());assert.ok(ctx.document.querySelector('[data-remove-source]'));assert.equal(ctx.stored.teachingPlans[0].sources.length,1);
  ctx.document.querySelector('[data-remove-source]').click();await flush(ctx);assert.equal(ctx.stored.teachingPlans[0].sources.length,0);assert.equal(ctx.focus.id,'session-paper');
 },{workspace:{...emptyWorkspace(),saved:[teachingPaper],teachingPlans:[newTeachingPlan({},'t')]}});
});
test('refused reading-basis edit restores the visible selection and saved snapshot',async()=>{
 const t=newTeachingPlan({},'t');t.sources=[{pmid:'456',title:'Fictional source',citation:'QA citation',readingBasis:'abstract',attachedAt:new Date().toISOString()}];
 await app('#fcp',async()=>Response.json(payload([])),async ctx=>{
  await openFixtureTeaching(ctx);refuseQueue(()=>input(ctx,'[data-session-basis]','fullText','change'));assert.equal(ctx.document.querySelector('[data-session-basis]').value,'abstract');assert.equal(ctx.stored.teachingPlans[0].sources[0].readingBasis,'abstract');
  input(ctx,'[data-session-basis]','fullText','change');await flush(ctx);assert.equal(ctx.stored.teachingPlans[0].sources[0].readingBasis,'fullText');
 },{workspace:{...emptyWorkspace(),teachingPlans:[t]}});
});
test('invalid teaching duration survives navigation, blocks exports and can restore the saved value',async()=>{
 await app('#fcp',async()=>Response.json(payload([])),async ctx=>{
  await openFixtureTeaching(ctx);input(ctx,'#session-minutes','');assert.equal(ctx.document.querySelector('#session-minutes').getAttribute('aria-invalid'),'true');
  ctx.document.querySelector('[data-document-format=pdf]').click();assert.ok(ctx.document.querySelector('#session-duration-status'));assert.equal(ctx.stored.teachingPlans[0].minutes,15);
  ctx.location.hash='#fcp';await tick();await openFixtureTeaching(ctx);assert.equal(ctx.document.querySelector('#session-minutes').value,'');assert.match(ctx.document.querySelector('#session-duration-status').textContent,/has not been saved/);
  const event=new ctx.window.Event('beforeunload',{cancelable:true});ctx.window.dispatchEvent(event);assert.equal(event.defaultPrevented,true);
  ctx.document.querySelector('#restore-session-duration').click();assert.equal(ctx.document.querySelector('#session-minutes').value,'15');assert.equal(ctx.document.querySelector('#session-minutes').getAttribute('aria-invalid'),'false');
  input(ctx,'#session-minutes','30');await flush(ctx);assert.equal(ctx.stored.teachingPlans[0].minutes,30);assert.match(ctx.stored.teachingPlans[0].agenda,/min:/);
 },{workspace:{...emptyWorkspace(),teachingPlans:[newTeachingPlan({},'t')]}});
});
test('confirmed appraisal removal preserves linked learning records and refused removal can be retried',async()=>{
 const a=newAppraisal(teachingPaper,'a');const reflection={id:'r',title:'Keep linked learning',date:'2026-11-28',minutes:5,kind:'Research reading',learning:'Saved learning',action:'Next step',appraisalId:'a',paperId:'MED:456',basis:'abstract'};
 await app('#appraisal',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('[data-open-appraisal]').click();await tick();ctx.document.querySelector('#remove-appraisal').click();ctx.document.querySelector('#cancel-remove-appraisal').click();assert.ok(ctx.document.querySelector('#appraisal-form'));
  ctx.document.querySelector('#remove-appraisal').click();refuseQueue(()=>ctx.document.querySelector('#confirm-remove-appraisal').click());assert.equal(ctx.document.querySelector('dialog').open,true);assert.equal(ctx.stored.appraisals.length,1);
  ctx.document.querySelector('#confirm-remove-appraisal').click();await flush(ctx);assert.equal(ctx.stored.appraisals.length,0);assert.equal(ctx.stored.reflections[0].learning,'Saved learning');assert.equal(ctx.stored.saved.length,1);assert.equal(ctx.stored.teachingPlans.length,1);
  ctx.location.hash='#cpd';await tick();assert.match(ctx.document.querySelector('main').textContent,/Original appraisal removed/);assert.equal(ctx.document.querySelector('[data-open-appraisal]'),null);
 },{workspace:{...emptyWorkspace(),saved:[teachingPaper],appraisals:[a],reflections:[reflection],teachingPlans:[newTeachingPlan({},'t')]}});
});

test('refused appraisal text stays separate from accepted notes, survives navigation and retry saves once',async()=>{
 const a=newAppraisal(teachingPaper,'a');a.findings='Accepted finding';
 await app('#appraisal',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('[data-open-appraisal]').click();await tick();refuseQueue(()=>input(ctx,'#appraisal-findings','Unqueued finding'));
  assert.equal(ctx.stored.appraisals[0].findings,'Accepted finding');assert.equal(ctx.document.querySelector('#unsubmitted-drafts').hidden,false);
  ctx.location.hash='#home';await tick();ctx.location.hash='#appraisal';await tick();assert.equal(ctx.document.querySelector('#appraisal-findings').value,'Unqueued finding');
  ctx.document.querySelector('[data-document-format=pdf]').click();assert.match(ctx.document.querySelector('#toast').textContent,/unsaved text/);
  const panel=ctx.document.querySelector('[data-edit-draft]');panel.querySelector('button').click();await flush(ctx);assert.equal(ctx.stored.appraisals[0].findings,'Unqueued finding');assert.equal(ctx.document.querySelector('#unsubmitted-drafts').hidden,true);
 },{workspace:{...emptyWorkspace(),appraisals:[a]}});
});
test('teaching autosave refusal retains title, agenda and duration together until retry',async()=>{
 await app('#fcp',async()=>Response.json(payload([])),async ctx=>{
  await openFixtureTeaching(ctx);refuseQueue(()=>input(ctx,'#session-title','Unqueued title'));refuseQueue(()=>input(ctx,'#session-minutes','30'));
  assert.equal(ctx.stored.teachingPlans[0].minutes,15);ctx.location.hash='#fcp';await tick();await openFixtureTeaching(ctx);
  assert.equal(ctx.document.querySelector('#session-title').value,'Unqueued title');assert.equal(ctx.document.querySelector('#session-minutes').value,'30');
  ctx.document.querySelector('[data-edit-draft] button').click();await flush(ctx);assert.equal(ctx.stored.teachingPlans[0].title,'Unqueued title');assert.equal(ctx.stored.teachingPlans[0].minutes,30);
 },{workspace:{...emptyWorkspace(),teachingPlans:[newTeachingPlan({},'t')]}});
});
test('paper notes and collections stay recoverable after a refused autosave and discard keeps accepted records',async()=>{
 await app('#library',async()=>Response.json(payload([])),async ctx=>{
  refuseQueue(()=>input(ctx,'[data-note]','Unqueued paper note'));refuseQueue(()=>input(ctx,'[data-collection]','Unqueued collection'));
  assert.equal(ctx.stored.saved[0].notes,'');ctx.location.hash='#home';await tick();ctx.location.hash='#library';await tick();
  assert.equal(ctx.document.querySelector('[data-note]').value,'Unqueued paper note');assert.equal(ctx.document.querySelector('[data-collection]').value,'Unqueued collection');
  const buttons=ctx.document.querySelector('[data-edit-draft]').querySelectorAll('button');buttons[2].click();ctx.document.querySelector('#keep-draft').click();assert.equal(ctx.document.querySelector('[data-note]').value,'Unqueued paper note');
  buttons[2].click();ctx.document.querySelector('#discard-draft').click();assert.equal(ctx.document.querySelector('[data-note]').value,'');assert.equal(ctx.stored.saved[0].notes,'');assert.equal(ctx.document.querySelector('#unsubmitted-drafts').hidden,true);
 },{workspace:{...emptyWorkspace(),saved:[teachingPaper]}});
});
test('revision title autosave refusal cannot disappear on navigation or record export',async()=>{
 await app('#learn',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('[data-learn-tab="revision"]').click();ctx.document.querySelector('[data-new-study]').click();await tick();await flush(ctx);
  refuseQueue(()=>input(ctx,'#study-title','Unqueued revision title'));ctx.location.hash='#home';await tick();ctx.location.hash='#study';await tick();assert.equal(ctx.document.querySelector('#study-title').value,'Unqueued revision title');
  ctx.document.querySelector('[data-document-format=pdf]').click();assert.match(ctx.document.querySelector('#toast').textContent,/unsaved text/);
  ctx.document.querySelector('[data-edit-draft] button').click();await flush(ctx);assert.equal(ctx.stored.studySets[0].title,'Unqueued revision title');
 });
});

test('an open reflection draft cannot be removed accidentally and has a separate draft download',async()=>{
 const r={id:'r',title:'Original reflection',date:'2026-11-28',minutes:5,kind:'Teaching',learning:'Original learning',action:'Next step'};
 await app('#cpd',async()=>Response.json(payload([])),async ctx=>{
  ctx.document.querySelector('[data-edit-reflection]').click();input(ctx,'#reflection-learning','Unsubmitted reflection text');assert.ok(ctx.document.querySelector('#download-reflection-draft'));
  ctx.document.querySelector('[data-delete-reflection]').click();assert.equal(ctx.document.querySelector('#confirm-delete'),null);assert.equal(ctx.document.querySelector('#reflection-learning').value,'Unsubmitted reflection text');assert.equal(ctx.stored.reflections.length,1);
 },{workspace:{...emptyWorkspace(),reflections:[r]}});
});

test('privacy request UI confirms only server receipt, retains a reference and does not send email or erase records',async()=>{
 let created=false;
 await app('#home',async(url,options)=>{assert.equal(url,'/api/privacy-requests');if(options.method==='POST'){assert.deepEqual(JSON.parse(options.body),{kind:'erasure'});created=true;return Response.json({request:{id:'privacy_fixture',kind:'erasure',status:'received',receivedAt:Date.now(),respondBy:'2026-12-29'},alreadyOpen:false},{status:201});}return Response.json({requests:created?[{id:'privacy_fixture',kind:'erasure',status:'received',receivedAt:Date.now(),respondBy:'2026-12-29'}]:[]});},async ctx=>{
  ctx.document.querySelector('#privacy-requests-button').click();await tick();await tick();input(ctx,'#privacy-kind','erasure','change');submit(ctx,'#privacy-request-form');await tick();await tick();
  assert.match(ctx.document.querySelector('#privacy-request-status').textContent,/Request recorded: privacy_fixture/);assert.match(ctx.document.querySelector('#privacy-request-status').textContent,/No automatic email was sent/);assert.equal(ctx.workspaceWrites,0);assert.equal(ctx.document.querySelector('#privacy-owner-inbox'),null);
 });
});
test('failed privacy request does not claim receipt and offers email; trial never posts an account request',async()=>{
 await app('#home',async()=>Response.json({error:'Request could not be confirmed. Email support instead.'},{status:503}),async ctx=>{
  ctx.document.querySelector('#privacy-requests-button').click();await tick();await tick();input(ctx,'#privacy-kind','access','change');submit(ctx,'#privacy-request-form');await tick();await tick();assert.match(ctx.document.querySelector('#privacy-request-status').textContent,/could not be confirmed/);assert.doesNotMatch(ctx.document.querySelector('#privacy-request-status').textContent,/Request recorded/);
 });
});

test('IME edits stay local until committed; draft review keeps focus and recovers a missing record without writing',async()=>{
 const other={...teachingPaper,id:'MED:45678',pmid:'45678',title:'Different fictional paper'};
 await app('#library',async()=>{throw Error('No publication calls expected');},async ctx=>{
  const {document,window}=ctx, $=s=>document.querySelector(s);
  const note=$(`[data-note="${teachingPaper.id}"]`);
  function compose(value) {
   note.value=value;const ev=new window.Event('input',{bubbles:true});
   Object.defineProperty(ev,'isComposing',{value:true});note.dispatchEvent(ev);
  }
  compose('A fictional in-progress draft');
  const summary=$('#unsubmitted-drafts'),review=summary.querySelector('button'),status=$(`[data-edit-draft="${teachingPaper.id.replace(/^/,'saved:')}"] [role="status"]`);
  compose('A fictional complete draft');
  assert.equal(summary.querySelector('button'),review);assert.equal(status.textContent,'Unsaved text: This text is not yet queued. Use Save collection & notes to save it now.');
  await flush(ctx);assert.equal(ctx.workspaceWrites,0);
  note.dispatchEvent(new window.Event('compositionend',{bubbles:true}));await flush(ctx);
  assert.equal(ctx.stored.saved[0].notes,'A fictional complete draft');assert.equal(ctx.workspaceWrites,1);
  assert.equal(summary.hidden,true);$('[data-save-notes]').click();await flush(ctx);assert.equal(ctx.workspaceWrites,1);
  refuseQueue(()=>input(ctx,`[data-note="${teachingPaper.id}"]`,'Recover this fictional note'));
  input(ctx,'#library-search',teachingPaper.title);
  summary.querySelector('button').click();
  assert.equal($('#library-search').value,teachingPaper.title);
  assert.equal(ctx.focus.closest('[data-edit-draft]').dataset.editDraft,'saved:'+teachingPaper.id);
  ctx.location.hash='#home';await tick();summary.querySelector('button').click();await tick();
  assert.equal(ctx.focus.closest('[data-edit-draft]').dataset.editDraft,'saved:'+teachingPaper.id);
  assert.equal($(`[data-note="${teachingPaper.id}"]`).value,'Recover this fictional note');
  // Refresh remains blocked when a draft already exists. Re-create the draft
  // while a previously requested account read is waiting for its response.
  $('[data-edit-draft]').querySelectorAll('button')[2].click();$('#discard-draft').click();
  const finishRead=ctx.holdFixtureRead();
  $('#sync-status').click();$('#refresh-account').click();
  refuseQueue(()=>input(ctx,`[data-note="${teachingPaper.id}"]`,'Recover this fictional note'));
  finishRead({...emptyWorkspace(),saved:[other]});await tick();await tick();
  assert.match(summary.textContent,/no longer available/);
  assert.equal(ctx.workspaceWrites,1);
  let downloaded;
  const original=URL.createObjectURL;
  try{URL.createObjectURL=blob=>{downloaded=blob;return 'blob:https://fixture.invalid/draft';};summary.querySelector('button').click();}
  finally{URL.createObjectURL=original;}
  assert.match(await downloaded.text(),/Recover this fictional note/);
  summary.querySelectorAll('button')[1].click();$('#keep-draft').click();assert.equal(summary.hidden,false);
  summary.querySelectorAll('button')[1].click();$('#discard-draft').click();
  assert.equal(summary.hidden,true);assert.equal(ctx.workspaceWrites,1);assert.deepEqual(ctx.stored.saved,[other]);
 },{workspace:{...emptyWorkspace(),saved:[teachingPaper,other]}});
});

test('paper access offers an indexed repository copy and external institutional routes without account data',async()=>{
 const data=payload(['456']);
 Object.assign(data.resultList.result[0],{isOpenAccess:'Y',inPMC:'Y',pmcid:'PMC123456',doi:'10.1234/fixture'});
 await app('#paper/456',async()=>Response.json(data),async({document,calls})=>{
  const panel=document.querySelector('.access-panel');
  assert.ok([...panel.querySelectorAll('a')].some(a=>a.getAttribute('href')==='https://pmc.ncbi.nlm.nih.gov/articles/PMC123456/'));
  const access=[...document.querySelectorAll('.paper-record details')].find(d=>d.querySelector('summary').textContent==='Check access through your institution');
  assert.match(access.textContent,/Access is not confirmed/);
  assert.deepEqual([...access.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')),['https://library.nhs.uk/knowledgehub/','https://my.openathens.net/']);
  assert.ok([...access.querySelectorAll('a')].every(a=>a.getAttribute('rel')==='noopener noreferrer'&&a.getAttribute('target')==='_blank'));
  assert.equal(calls.length,1);
 });
});
test('an exact DOI missing from the PubMed index offers the publisher, not a falsely matching record',async()=>{
 await app('#research',async()=>Response.json(payload([])),async({document,window})=>{
  document.querySelector('#research-search input').value='10.1234/missing';
  document.querySelector('#research-search').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
  await tick();await tick();
  const fallback=[...document.querySelectorAll('#results a')].find(a=>a.textContent.includes('Check publisher via DOI'));
  assert.equal(fallback?.getAttribute('href'),'https://doi.org/10.1234/missing');
  assert.match(document.querySelector('#results .empty').textContent,/paper may still exist/);
 });
});

test('OpenAlex is user initiated, keeps results separate and opens the existing PMID paper workflow',async()=>{
 await app('#research',async(url,options)=>{
  const search=JSON.parse(options.body);
  if(search.provider==='openalex')return Response.json({provider:'OpenAlex',doiWorkspace:true,papers:[
    {id:'https://openalex.org/W123',title:'Fictional with PMID',pmid:'456',doi:'10.1234/work'},
    {id:'https://openalex.org/W124',title:'Fictional DOI only',doi:'10.1234/other'}
  ]});
  return Response.json(payload(['456']));
 },async ctx=>{
  const {document,calls}=ctx;
  assert.equal(calls.length,0);
  document.querySelector('#research-search input').value='fictional paper';
  document.querySelector('#openalex-search').click();await tick();await tick();
  assert.equal(calls.length,1);
  assert.equal(JSON.parse(calls[0].options.body).provider,'openalex');
  const links=[...document.querySelectorAll('#openalex-results a')].filter(a=>a.getAttribute('href').startsWith('#paper/'));
  assert.equal(links.length,2);assert.match(links[1].getAttribute('href'),/^#paper\/doi\//);
  assert.match(document.querySelector('#results').textContent,/Your next discovery/);
  await ctx.follow(links[0]);
  assert.equal(document.querySelector('#paper-heading').textContent,'Fictional paper 456');
  assert.ok(document.querySelector('[data-save]'));assert.ok(document.querySelector('[data-appraise]'));
 });
});

test('OpenAlex DOI-only paper is saved and appraised with its DOI, not a synthetic PubMed ID',async()=>{
 await app('#research',async()=>Response.json({provider:'OpenAlex',doiWorkspace:true,papers:[{id:'https://openalex.org/W124',title:'Fictional DOI only',doi:'10.1234/other'}]}),async ctx=>{
  const {document}=ctx;document.querySelector('#research-search input').value='fictional';
  document.querySelector('#openalex-search').click();await tick();await tick();
  await ctx.follow(document.querySelector('#openalex-results [data-detail]'));
  assert.match(document.querySelector('#paper-heading').textContent,/Fictional DOI only/);
  assert.equal(document.querySelector('#paper-abstract-action'),null);
  document.querySelector('[data-appraise]').click();await tick();await flush(ctx);
  assert.equal(ctx.stored.saved[0].id,'DOI:10.1234/other');assert.equal(ctx.stored.saved[0].pmid,'');
  assert.equal(ctx.stored.appraisals[0].paperId,ctx.stored.saved[0].id);
  assert.equal(ctx.calls.length,1);
 });
});

test('library route preference can select or clear an approved institutional entry point',async()=>{
 await app('#paper/456',async()=>Response.json(payload(['456'])),async({document,window,calls})=>{
  const choice=document.querySelector('#library-preference'),link=document.querySelector('#preferred-library');
  choice.value='athens';choice.dispatchEvent(new window.Event('change',{bubbles:true}));
  assert.equal(link.hidden,false);assert.equal(link.getAttribute('href'),'https://my.openathens.net/');
  choice.value='';choice.dispatchEvent(new window.Event('change',{bubbles:true}));
  assert.equal(link.hidden,true);assert.equal(link.getAttribute('href'),null);
  assert.equal(calls.length,1);
 });
});

test('back from an OpenAlex DOI record restores focus and the exact search without another request',async()=>{
 await app('#research',async()=>Response.json({provider:'OpenAlex',doiWorkspace:true,papers:[{id:'https://openalex.org/W126',title:'Fictional return target',doi:'10.1234/return'}]}),async ctx=>{
  const {document,window,calls}=ctx;
  const topic=document.querySelector('#research-search input');topic.value='fictional';
  topic.dispatchEvent(new window.Event('input',{bubbles:true}));
  document.querySelector('#openalex-search').click();await tick();await tick();
  await ctx.follow(document.querySelector('[data-openalex-return]'));
  assert.match(document.querySelector('#paper-heading').textContent,/return target/);
  await ctx.follow(document.querySelector('#paper-back'));
  const reopened=document.querySelector('[data-openalex-return]');
  assert.equal(calls.length,1);assert.ok(ctx.focus===reopened,'Expected return focus on OpenAlex link, got '+ctx.focus?.id);
  assert.ok(document.querySelector('#openalex-panel').hasAttribute('open'));
  assert.equal(document.querySelector('#research-search input').value,'fictional');
 });
});

test('OpenAlex keeps previous results on failure and clearing a search discards the late reply',async()=>{
 let count=0,release;
 await app('#research',async()=>{
  count++;
  if(count===2)return Response.json({error:'Provider is temporarily unavailable.'},{status:503});
  if(count===3)await new Promise(resolve=>{release=resolve;});
  return Response.json({provider:'OpenAlex',doiWorkspace:true,papers:[{id:'https://openalex.org/W127',title:'Fictional retained result',doi:'10.1234/retained'}]});
 },async({document,window})=>{
  const topic=document.querySelector('#research-search input'), run=document.querySelector('#openalex-search');
  topic.value='first';run.click();await tick();await tick();
  topic.value='second';topic.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.match(document.querySelector('#openalex-status').textContent,/topic has changed/);
  run.click();await tick();await tick();
  assert.match(document.querySelector('#openalex-status').textContent,/unavailable.*first/);
  assert.ok(document.querySelector('[data-openalex-return]'));
  run.click();await tick();document.querySelector('#openalex-clear').click();
  release();await tick();await tick();
  assert.equal(document.querySelector('[data-openalex-return]'),null);
  assert.equal(document.querySelector('#openalex-status').textContent,'');
 });
});

test('open paper access from an existing appraisal and return to the same appraisal without a fetch or write',async()=>{
 const w=emptyWorkspace();
 const paper={id:'MED:456',pmid:'456',title:'Existing fictional paper',recordURL:'https://pubmed.ncbi.nlm.nih.gov/456/',indexedURL:'https://europepmc.org/article/MED/456',fullText:'https://example.test/open',fullTextLinks:[],retrievedAt:'2026-12-05T00:00:00Z',doi:'10.1234/qa'};
 w.saved=[paper];
 w.appraisals=[{...newAppraisal(paper,'qa-appraisal'),basis:'fullText',findings:'Existing fictional findings',nextStep:'Read another study'}];
 await app('#appraisal',async()=>{throw Error('No publication or external library request expected');},async ctx=>{
  const $=s=>ctx.document.querySelector(s);
  $('[data-open-appraisal]').click();await tick();
  const full=[...ctx.document.querySelectorAll('.appraisal-source a')].find(a=>a.textContent.includes('full-text'));
  assert.equal(full.getAttribute('href'),'https://example.test/open');
  assert.match(full.getAttribute('rel'),/noreferrer/);
  await ctx.follow($('#appraisal-paper-access'));
  assert.equal($('#paper-back-top').textContent,'Back to your appraisal');
  await ctx.follow($('#paper-back-top'));
  assert.equal($('#appraisal-findings').value,'Existing fictional findings');
  assert.equal(ctx.focus.id,'appraisal-paper-access');
  assert.equal(ctx.workspaceWrites,0);assert.equal(ctx.calls.length,0);
 },{workspace:w});
});

test('overview reopens a deliberately chosen saved search with its filters and no background requests',async()=>{
 let search;
 const workspace={...emptyWorkspace(),searches:[{term:'fictional exercise query',filters:{author:'Fictional A',openAccess:true,type:'review'},savedAt:'2026-12-05T00:00:00Z'}]};
 await app('#home',async(url,options)=>{assert.equal(url,'/api/research');search=JSON.parse(options.body);return Response.json(payload(['456']));},async ctx=>{
  assert.equal(ctx.calls.length,0);
  const btn=ctx.document.querySelector('[aria-labelledby="home-research-shortcuts"] [data-run-search]');
  assert.equal(btn.textContent,'fictional exercise query');btn.click();
  await tick();await tick();
  assert.equal(ctx.location.hash,'#research');
  assert.equal(ctx.calls.length,1);assert.equal(ctx.workspaceWrites,0);
  assert.equal(search.term,'fictional exercise query');
  assert.equal(search.filters.author,'Fictional A');
  assert.equal(search.filters.openAccess,true);assert.equal(search.filters.type,'review');
 },{workspace});
});

const paperWithDOI=()=>Response.json({hitCount:1,resultList:{result:[{source:'MED',id:'456',title:'Fictional paper',doi:'10.1234/doi'}]}});

test('DOI status panel checks only on request, names the notice and never presents no notice as clearance',async()=>{
 let checks=0;
 await app('#paper/456',async(url,opts)=>{
  assert.equal(url,'/api/research');
  const body=JSON.parse(opts.body);
  if(body.provider!=='crossref-doi-status')return paperWithDOI();
  assert.deepEqual(body,{provider:'crossref-doi-status',term:'10.1234/doi'});
  return Response.json(++checks===1?{doi:'10.1234/doi',matched:true,status:'retracted',notices:[{kind:'retraction',doi:'10.1234/notice',source:'retraction-watch'}]}:
    {doi:'10.1234/doi',matched:true,status:'unknown',notices:[]});
 },async ctx=>{
  const $=s=>ctx.document.querySelector(s);
  assert.equal(checks,0);
  $('#check-doi-status').click();await tick();assert.equal(checks,1);
  assert.match($('#doi-status-result').textContent,/Retraction notice indexed/);
  assert.match($('#doi-status-notices a').textContent,/Retraction Watch/);
  assert.equal($('#doi-status-notices a').getAttribute('href'),'https://doi.org/10.1234/notice');
  $('#check-doi-status').click();await tick();assert.equal(checks,2);
  assert.match($('#doi-status-result').textContent,/Publication status unknown/);
  assert.equal($('#doi-status-notices').hidden,true);
  assert.equal(ctx.workspaceWrites,0);
 });
});

test('library preference saved on one browser is read on another without copying institution credentials',async()=>{
 let record={accountId:'qa',choice:'',revision:0}, profileCalls=0;
 const network=async(url,opts)=>{
  if(url!=='/api/library-preference')return paperWithDOI();
  profileCalls++;
  if(opts.method==='PUT'){
    const {accountId,choice,revision}=JSON.parse(opts.body);
    assert.equal(accountId,'qa');assert.equal(choice,'athens');assert.equal(revision,0);
    record={accountId,choice,revision:revision+1};
  }
  return Response.json(record);
 };
 const openLibrary=async ctx=>{
  const choice=ctx.document.querySelector('#library-preference'),panel=choice.closest('details');
  panel.open=true;panel.dispatchEvent(new ctx.window.Event('toggle'));await tick();return choice;
 };
 await app('#paper/456',network,async ctx=>{
  assert.equal(profileCalls,0);
  const choice=await openLibrary(ctx);
  choice.value='athens';choice.dispatchEvent(new ctx.window.Event('change',{bubbles:true}));await tick();
  assert.match(ctx.document.querySelector('#library-preference-status').textContent,/saved to your account/);
  assert.equal(ctx.workspaceWrites,0);
 });
 await app('#paper/456',network,async ctx=>{
  const choice=await openLibrary(ctx);assert.equal(choice.value,'athens');
  assert.equal(ctx.document.querySelector('#preferred-library').getAttribute('href'),'https://my.openathens.net/');
  assert.equal(profileCalls,3);assert.equal(ctx.workspaceWrites,0);
 });
});

test('overview offers the most recent appraisal without implying reflection or reading completion',async()=>{
 const paper={id:'MED:456',pmid:'456',title:'Fictional latest appraisal'};
 const newer=newAppraisal(paper,'appraisal-new',new Date('2026-12-05T17:00:00Z'));
 const older=newAppraisal({...paper,title:'Fictional older appraisal'},'appraisal-old',new Date('2026-12-04T17:00:00Z'));
 await app('#home',async()=>{throw Error('No publication request expected');},async ctx=>{
  const card=ctx.document.querySelector('[aria-labelledby="home-research-shortcuts"]');
  assert.match(card.textContent,/Not yet read · No CPD reflection linked/);
  assert.doesNotMatch(card.textContent,/Fictional older appraisal/);
  card.querySelector('[data-open-appraisal]').click();await tick();
  assert.equal(ctx.location.hash,'#appraisal');
  assert.equal(ctx.document.querySelector('.appraisal-source h2').textContent,paper.title);
  assert.equal(ctx.calls.length,0);assert.equal(ctx.workspaceWrites,0);
 },{workspace:{...emptyWorkspace(),appraisals:[older,newer]}});
});

test('personal dashboard filters CPD by this month and opens a saved collection without editing records',async()=>{
 const {localDay}=await import('../web/portfolio.js');
 const today=localDay(),workspace={...emptyWorkspace(),reflections:[
  {id:'month-one',title:'Current learning',date:today,minutes:25,kind:'Research reading',learning:'Fictional learning',action:'A follow-up'},
  {id:'prior-one',title:'Old learning',date:'2020-01-01',minutes:400,kind:'Teaching',learning:'Fictional learning',action:'Earlier follow-up'}
 ],saved:[
  {id:'MED:456',pmid:'456',title:'Fictional collection paper',collection:'Shoulder',savedAt:today,authorList:[],fullTextLinks:[],types:[]},
  {id:'MED:789',pmid:'789',title:'Fictional unfiled paper',collection:'',savedAt:today,authorList:[],fullTextLinks:[],types:[]}
 ]};
 await app('#home',async()=>{throw Error('Dashboard must not contact a publication provider');},async ctx=>{
  const $=s=>ctx.document.querySelector(s);
  assert.match($('[aria-label="Your personal learning this month"]').textContent,/25 recorded minutes from 1 reflection/);
  const goal=$('#home-monthly-goal');goal.value='60';goal.dispatchEvent(new ctx.window.Event('change',{bubbles:true}));
  assert.match($('#home-goal-progress').textContent,/35 minutes to your goal/);
  $('[data-home-collection="Shoulder"]').click();await tick();
  assert.equal(ctx.location.hash,'#library');
  assert.deepEqual([...ctx.document.querySelectorAll('[data-paper]')].map(r=>r.dataset.paper),['MED:456']);
  ctx.location.hash='#home';await tick();
  $('#home-monthly-cpd').click();await tick();
  assert.equal(ctx.location.hash,'#cpd');
  assert.equal($('#portfolio-filters [name="from"]').value,today.slice(0,7)+'-01');
  assert.equal($('#portfolio-filters [name="to"]').value,today);
  assert.equal(ctx.workspaceWrites,0);assert.equal(ctx.calls.length,0);
 },{workspace});
});

test('paper without an indexed full-text link offers a DOAJ lookup, not a certified copy',async()=>{
 await app('#paper/456',async()=>paperWithDOI(),async ctx=>{
  const link=ctx.document.querySelector('a[href^="https://doaj.org/openurl"]');
  const u=new URL(link.getAttribute('href'));
  assert.equal(u.searchParams.get('rft.doi'),'10.1234/doi');
  assert.equal(u.searchParams.get('rft.genre'),'article');
  assert.match(link.parentElement.nextElementSibling.textContent,/not a confirmed full-text link/);
  assert.match(link.getAttribute('rel'),/noreferrer/);
  assert.equal(ctx.calls.length,1);
 });
});
