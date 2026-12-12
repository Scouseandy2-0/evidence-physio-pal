// The real app DOM entry points with fictional account data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('workspace and saved-paper workflow improvements preserve scope and accessible return',async t=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const previous=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
 const originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL;
 const downloads=[];
 URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:https://fixture.invalid/local-citations';};URL.revokeObjectURL=()=>{};
 let active=document.body,scrollY=null,hash='#library';
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.HTMLElement.prototype.scrollIntoView=function(){};
 window.scrollY=286;window.scrollTo=(_x,y)=>{scrollY=y;};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const workspace=usabilityFixture(),writes=[],stored=new Map();
 const years=['2021','2025',''];
 const collections=['Without a collection','   ','Knee'];
 workspace.saved=workspace.saved.map((p,i)=>({...p,year:years[i],collection:collections[i],notes:'Fictional note '+i}));
 workspace.appraisals=workspace.appraisals.slice(0,2);
 workspace.reflections=workspace.reflections.filter((r,i)=>i===0||!r.appraisalId);
 Object.assign(globalThis,{window,document,location:{get hash(){return hash;},set hash(value){hash=value.startsWith('#')?value:'#'+value;queueMicrotask(()=>window.dispatchEvent(new window.Event('hashchange')));}},
  localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
  requestAnimationFrame:fn=>setTimeout(fn,0),
  fetch:async(path,req)=>{
   assert.match(path,/^\/api\//);
   if(req?.method==='PUT'){const body=JSON.parse(req.body);writes.push({path,body});return Response.json({revision:body.revision+1,updatedAt:new Date().toISOString()});}
   return Response.json({account:{id:'fictional-r8'},membership:{kind:'owner'},revision:0,workspace});
  },
  FormData:class{
   constructor(form){this.form=form;}
   get(name){return this.form.querySelector(`[name="${name}"]`)?.value;}
   *[Symbol.iterator](){for(const el of this.form.querySelectorAll('[name]'))yield [el.name,el.value];}
  }
 });
 const $=selector=>document.querySelector(selector),next=()=>new Promise(r=>setImmediate(r));
 const submit=selector=>$(selector).dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
 const type=(selector,value)=>{const el=$(selector);el.value=value;el.dispatchEvent(new window.Event('input',{bubbles:true}));};
 const ids=()=>[...document.querySelectorAll('#library-results [data-paper]')].map(el=>el.dataset.paper);
 const visit=async v=>{location.hash=v;await next();};
 const flush=async()=>{window.dispatchEvent(new window.Event('pagehide'));await next();await next();};
 try{
  await import('../web/app.js?workspace-library-r8');await next();
  await t.test('uncategorised papers are distinct from an identically named collection',()=>{
   const unfiled=$('#library-without-collection'),named=$('[data-library-collection="Without a collection"]');
   assert.notEqual(unfiled.textContent,named.textContent);
   assert.match(named.textContent,/named collection/);
   unfiled.focus();unfiled.click();
   assert.deepEqual(ids(),['MED:199999992']);
   assert.equal(unfiled.getAttribute('aria-pressed'),'true');
   assert.equal(named.getAttribute('aria-pressed'),'false');
   assert.equal(document.activeElement,unfiled);
   assert.equal($('#rename-library-collection').hidden,true);
   named.click();
   assert.deepEqual(ids(),['MED:199999991']);
   assert.equal(named.getAttribute('aria-pressed'),'true');
   assert.equal(unfiled.getAttribute('aria-pressed'),'false');
   assert.equal($('#rename-library-collection').hidden,false);
   $('#clear-library-filters').click();
   assert.equal(ids().length,3);
   assert.equal(writes.length,0);
  });
  await t.test('learning progress filters combine with collections and control exports without writes',async()=>{
   const select=$('#library-progress');
   const filter=value=>{select.value=value;select.dispatchEvent(new window.Event('change'));};
   filter('cpd');assert.deepEqual(ids(),['MED:199999991']);
   assert.match($('#library-results .paper-learning-status').textContent,/Appraisal saved · Linked CPD reflection/);
   $('#library-reference-style').value='vancouver';$('#export-citations').click();assert.equal($('#reference-export-confirm').disabled,true);$('#reference-review-ack').checked=true;$('#reference-review-ack').dispatchEvent(new window.Event('change'));$('#reference-export-confirm').click();
   const result=await downloads.at(-2).text();assert.match(await downloads.at(-1).text(),/Reference verification report/);dialog.close();
   assert.match(result,/Fictional knee reference/);
   assert.doesNotMatch(result,/Fictional shoulder reference|EXCLUDED/);
   $('#library-without-collection').click();
   assert.deepEqual(ids(),[]);assert.equal($('#export-ris').disabled,true);
   $('#clear-library-filters').click();assert.equal(select.value,'');
   filter('appraisal');assert.deepEqual(ids(),['MED:199999991','MED:199999992']);
   filter('not-started');assert.deepEqual(ids(),['MED:199999993']);
   $('#clear-library-filters').click();assert.equal(ids().length,3);
   assert.equal(writes.length,0);
  });
  await t.test('sort is independent of current filters, and citations follow the displayed order',async()=>{
   const sort=$('#library-sort');sort.focus();sort.value='title';sort.dispatchEvent(new window.Event('change'));
   assert.deepEqual(ids(),['MED:199999993','MED:199999991','MED:199999992']);
   assert.equal(document.activeElement,sort);
   $('#library-reference-style').value='vancouver';$('#export-citations').click();$('#reference-review-ack').checked=true;$('#reference-review-ack').dispatchEvent(new window.Event('change'));$('#reference-export-confirm').click();
   const citation=await downloads.at(-2).text();dialog.close();
   assert.ok(citation.indexOf('EXCLUDED reference')<citation.indexOf('Fictional knee reference'));
   assert.ok(citation.indexOf('Fictional knee reference')<citation.indexOf('Fictional shoulder reference'));
   type('#library-search','fictional');$('#clear-library-filters').click();
   assert.equal($('#library-sort').value,'title');
   sort.value='year';sort.dispatchEvent(new window.Event('change'));
   assert.deepEqual(ids(),['MED:199999992','MED:199999991','MED:199999993']);
   assert.equal(writes.length,0);
  });
  await t.test('explicit note and collection save refreshes stale membership without silently changing filters',async()=>{
   $('[data-library-collection="Knee"]').click();
   type('#library-search','EXCLUDED');
   const card=$('[data-paper="MED:199999993"]'),save=card.querySelector('[data-save-notes]');
   type('#collection-199999993','Teaching');type('#note-199999993','Fictional revised note.');
   assert.equal($('[data-paper="MED:199999993"]'),card,'keep the editing DOM while typing');
   save.click();
   assert.equal($('#library-search').value,'EXCLUDED');
   assert.equal($('[data-library-collection="Knee"]').getAttribute('aria-pressed'),'true');
   assert.equal(ids().length,0);
   assert.match($('#hidden-edited-paper').textContent,/filters hide this paper/);
   const reveal=$('#reveal-edited-paper');assert.equal(document.activeElement,reveal);
   reveal.click();
   assert.equal($('#library-search').value,'');
   assert.equal($('#library-sort').value,'year');
   assert.deepEqual(ids(),['MED:199999992','MED:199999991','MED:199999993']);
   assert.equal(document.activeElement.dataset.saveNotes,'MED:199999993');
   await flush();
   assert.equal(writes.length,1);
   const updated=writes[0].body.workspace.saved.find(p=>p.id==='MED:199999993');
   assert.equal(updated.collection,'Teaching');assert.equal(updated.notes,'Fictional revised note.');
   assert.deepEqual(writes[0].body.workspace.saved[1].notes,workspace.saved[1].notes);
  });
  await t.test('leaving and returning from a non-paper result preserves exact result, filter and scroll',async()=>{
   await visit('#workspace-search');
   $('#workspace-query').value='199999992';$('#workspace-type').value='appraisal';submit('#workspace-search-form');
   const result=$('[data-workspace-result-key]');
   assert.deepEqual(JSON.parse(result.dataset.workspaceResultKey),['appraisal','fixture-appraisal-2','']);
   result.click();await next();
   assert.equal(location.hash,'#appraisal');
   const back=$('#back-to-workspace-results');
   assert.equal(back.getAttribute('href'),'#workspace-search');
   assert.match($('main').textContent,/Fictional shoulder reference/);
   back.click();await visit('#workspace-search');
   assert.equal(document.activeElement.dataset.workspaceResultKey,result.dataset.workspaceResultKey);
   assert.equal($('#workspace-query').value,'199999992');
   assert.equal($('#workspace-type').value,'appraisal');
   assert.equal(scrollY,286);
   assert.equal(writes.length,1);
  });
 }finally{
  URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;
  for(const key of keys){if(previous[key]===undefined)delete globalThis[key];else globalThis[key]=previous[key];}
 }
});
