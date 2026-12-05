// Production entry points; every account, paper, reflection and write is fictional.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('collection rename and CPD outcome editor are explicit and preserve other records',async t=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const previous=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
 let active=document.body,lastScrolled;
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.HTMLElement.prototype.scrollIntoView=function(){lastScrolled=this;};
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const workspace=usabilityFixture(),writes=[],stored=new Map();
 workspace.saved=workspace.saved.map((paper,i)=>({...paper,collection:i===1?'Knee advanced':'Knee',notes:'Fictional note '+i}));
 Object.assign(globalThis,{window,document,location:{hash:'#library'},
  localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
  requestAnimationFrame:fn=>setTimeout(fn,0),
  fetch:async(path,req)=>{
   if(req?.method==='PUT'){
    const body=JSON.parse(req.body);writes.push({path,body});
    return Response.json({revision:body.revision+1,updatedAt:new Date().toISOString()});
   }
   return Response.json({account:{id:'fictional-ui'},membership:{kind:'owner'},revision:0,workspace});
  },
  FormData:class{constructor(form){this.entries=[...form.querySelectorAll('[name]')].map(e=>[e.name,e.value]);}[Symbol.iterator](){return this.entries[Symbol.iterator]();}}
 });
 const $=selector=>document.querySelector(selector);
 const submit=selector=>$(selector).dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
 const type=(selector,value)=>{const el=$(selector);el.value=value;el.dispatchEvent(new window.Event('input',{bubbles:true}));};
 const visit=route=>{location.hash='#'+route;window.dispatchEvent(new window.Event('hashchange'));};
 const tick=()=>new Promise(r=>setTimeout(r,750));
 try{
  await import('../web/app.js?collection-rename-cpd-outcome');await new Promise(r=>setImmediate(r));
  await t.test('rename requires an explicit click, refuses an existing name, and changes only the exact collection',async()=>{
   assert.equal($('#rename-library-collection').hidden,true);
   $('[data-library-collection="Knee"]').click();
   type('#library-search','199999991');
   assert.match($('#library-result-count').textContent,/1 of 3 saved papers/);
   const opener=$('#rename-library-collection');assert.equal(opener.hidden,false);opener.click();
   assert.match(dialog.textContent,/all 2 papers/);
   $('#cancel-rename-collection').click();assert.equal(writes.length,0);
   opener.click();
   $('#renamed-collection-name').value='  knee ADVANCED ';
   submit('#rename-collection-form');
   assert.match($('#rename-collection-status').textContent,/not merged/);
   assert.equal(dialog.open,true);assert.equal(writes.length,0);
   $('#renamed-collection-name').value=' UK teaching ';
   submit('#rename-collection-form');
   assert.equal(dialog.open,false);
   assert.equal($('#library-search').value,'');
   assert.equal(document.activeElement.dataset.libraryCollection,'UK teaching');
   assert.match($('#library-result-count').textContent,/2 of 3 saved papers/);
   await tick();
   assert.equal(writes.length,1);
   const [saved]=writes.map(w=>w.body.workspace.saved);
   assert.deepEqual(saved.map(r=>r.collection),['UK teaching','Knee advanced','UK teaching']);
   assert.deepEqual(saved.map(r=>r.notes),workspace.saved.map(r=>r.notes));
   assert.deepEqual(writes[0].body.workspace.appraisals,workspace.appraisals);
  });
  await t.test('outcome action focuses the relevant field and cannot replace another open draft',async()=>{
   visit('cpd');
   const prior=writes.length, first=$('[data-edit-outcome="included-start"]');
   assert.match(first.getAttribute('aria-label'),/Edit outcome: FICTIONAL INCLUDED knee/);
   first.click();
   assert.equal(document.activeElement,$('#reflection-outcome'));
   assert.equal(lastScrolled,$('#reflection-outcome'));
   assert.equal($('#reflection-outcome').value,'Fictional follow-up recorded.');
   const form=$('#reflection-form');
   type('#reflection-outcome','A fictional replacement outcome.');
   $('[data-edit-outcome="included-end"]').click();
   assert.equal($('#reflection-form'),form);
   assert.equal($('#reflection-outcome').value,'A fictional replacement outcome.');
   assert.match($('#toast').textContent,/Finish or cancel the open reflection/);
   $('[data-edit-reflection="included-end"]').click();
   assert.equal($('#reflection-form'),form);
   first.click();assert.equal(document.activeElement,$('#reflection-outcome'));
   assert.equal($('#reflection-form'),form);assert.equal(writes.length,prior);
   submit('#reflection-form');
   await tick();assert.equal(writes.length,prior+1);
   const actual=writes.at(-1).body.workspace.reflections;
   assert.equal(actual.find(r=>r.id==='included-start').outcome,'A fictional replacement outcome.');
   assert.deepEqual(actual.find(r=>r.id==='included-end'),workspace.reflections.find(r=>r.id==='included-end'));
   assert.deepEqual(writes.at(-1).body.workspace.saved,writes[0].body.workspace.saved);
  });
 }finally{
  for(const key of keys){if(previous[key]===undefined)delete globalThis[key];else globalThis[key]=previous[key];}
 }
});
