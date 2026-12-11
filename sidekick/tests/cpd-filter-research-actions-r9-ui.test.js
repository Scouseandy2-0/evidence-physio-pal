// Production app interactions using fixture books and mocked local APIs only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';
import {defaultFilters} from '../web/research.js';
import {localDay} from '../web/portfolio.js';

test('saved search, research focus, and CPD filter safety with fictional records',async t=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const previous=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
 const originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL,downloads=[];
 URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:https://fixture.invalid/file';};URL.revokeObjectURL=()=>{};
 let active=document.body,hash='#research';
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.HTMLElement.prototype.scrollIntoView=function(){};
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const workspace=usabilityFixture(),writes=[],stored=new Map(),indexCalls=[];
 workspace.searches=['Fictional saved query','Keep this saved query'].map(term=>({term,filters:{...defaultFilters},savedAt:'2026-12-05T09:00:00Z'}));
 const paper=(n)=>({source:'MED',id:'19999999'+n,title:'Fictional result '+n});
 let resolveMore;
 Object.assign(globalThis,{window,document,location:{get hash(){return hash;},set hash(value){hash=value.startsWith('#')?value:'#'+value;queueMicrotask(()=>window.dispatchEvent(new window.Event('hashchange')));}},
  localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
  requestAnimationFrame:fn=>setTimeout(fn,0),
  fetch:async(path,req)=>{
   assert.match(path,/^\/api\//);
   if(path==='/api/research'){
    const body=JSON.parse(req.body);indexCalls.push(body);
    if(body.cursor==='*')return Response.json({hitCount:3,resultList:{result:[paper(4)]},nextCursorMark:'c2'});
    return new Promise(resolve=>{resolveMore=()=>resolve(Response.json({hitCount:3,resultList:{result:[paper(body.cursor==='c2'?5:6)]},nextCursorMark:'c3'}));});
   }
   if(req?.method==='PUT'){const body=JSON.parse(req.body);writes.push({path,body});return Response.json({revision:body.revision+1,updatedAt:new Date().toISOString()});}
   return Response.json({account:{id:'fictional-r9'},membership:{kind:'owner'},revision:0,workspace});
  },
  FormData:class{constructor(form){this.form=form;}get(key){return this.form.querySelector(`[name="${key}"]`)?.value;}*[Symbol.iterator](){for(const el of this.form.querySelectorAll('[name]'))yield[el.name,el.value];}}
 });
 const $=selector=>document.querySelector(selector),next=()=>new Promise(r=>setImmediate(r));
 const submit=selector=>$(selector).dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
 const type=(selector,value)=>{const el=$(selector);el.value=value;el.dispatchEvent(new window.Event('input',{bubbles:true}));};
 const visit=async v=>{location.hash=v;await next();};
 try{
  await import('../web/app.js?cpd-filter-research-actions-r9');await next();
  await t.test('saved search removal confirms a scoped shortcut and preserves research results',async()=>{
   type('#research-search input','fictional applied search');submit('#research-search');await next();
   const first=$('[data-remove-search="0"]'),card=$('[data-paper="MED:199999994"]');
   first.focus();first.click();
   assert.match(dialog.textContent,/Fictional saved query/);
   assert.match(dialog.textContent,/current research results are not changed/);
   $('#keep-saved-search').click();assert.equal(writes.length,0);
   first.click();$('#confirm-remove-saved-search').click();
   assert.equal(indexCalls.length,1);
   assert.equal($('[data-paper="MED:199999994"]'),card);
   assert.equal($('#research-search input').value,'fictional applied search');
   assert.equal(document.activeElement,$('[data-run-search="0"]'));
   assert.equal(document.activeElement.textContent,'Keep this saved query');
   window.dispatchEvent(new window.Event('pagehide'));await next();await next();
   assert.equal(writes.length,1);
   assert.deepEqual(writes[0].body.workspace.searches.map(s=>s.term),['Keep this saved query']);
   assert.deepEqual(writes[0].body.workspace.saved.map(p=>p.id),workspace.saved.map(p=>p.id));
  });
  await t.test('keyboard pagination keeps control while fetching and does not steal new focus',async()=>{
   const more=$('#load-more');more.focus();more.click();
   assert.equal(document.activeElement,$('#cancel-search'));
   resolveMore();await next();
   assert.equal(document.activeElement.dataset.detail,'MED:199999995');
   const third=$('#load-more');third.focus();third.click();
   assert.equal(document.activeElement,$('#cancel-search'));
   $('#research-search input').focus();
   resolveMore();await next();
   assert.equal(document.activeElement,$('#research-search input'));
   assert.ok($('[data-paper="MED:199999996"]'));
  });
  await t.test('unapplied CPD edits block every export and Discard restores the actual selection',async()=>{
   await visit('#cpd');
   $('#export-portfolio-print').click();assert.equal(downloads.length,1);
   type('#portfolio-term','knee');
   assert.match($('#portfolio-draft-status').textContent,/not been applied/);
   assert.match($('#portfolio-selection').textContent,/7 of 7/);
   for(const id of ['export-portfolio-print','export-portfolio-word','export-portfolio-pdf']){
    assert.equal($('#'+id).disabled,true);$('#'+id).click();
   }
   assert.equal(downloads.length,1);
   $('#discard-portfolio-filter-edits').click();
   assert.equal($('#portfolio-term').value,'');
   assert.equal(document.activeElement,$('#apply-portfolio-filters'));
   assert.equal($('#export-portfolio-print').disabled,false);
   type('#portfolio-term','knee');submit('#portfolio-filters');
   assert.match($('#portfolio-selection').textContent,/1 of 7/);
   $('#export-portfolio-print').click();
   assert.equal(downloads.length,2);
   const exported=await downloads[1].text();
   assert.match(exported,/FICTIONAL INCLUDED knee learning/);
   assert.doesNotMatch(exported,/FICTIONAL INCLUDED shoulder learning/);
  });
  await t.test('calendar presets fill exact boundaries but do not apply or erase another criterion',()=>{
   const now=new Date(),year=now.getFullYear(),month=now.getMonth();
   $('#portfolio-current-month').click();
   assert.equal($('#portfolio-from').value,localDay(new Date(year,month,1)));
   assert.equal($('#portfolio-to').value,localDay(new Date(year,month+1,0)));
   assert.equal($('#portfolio-term').value,'knee');
   assert.equal(document.activeElement,$('#apply-portfolio-filters'));
   assert.match($('#portfolio-selection').textContent,/1 of 7/);
   assert.equal($('#export-portfolio-print').disabled,true);
   $('#portfolio-current-year').click();
   assert.equal($('#portfolio-from').value,localDay(new Date(year,0,1)));
   assert.equal($('#portfolio-to').value,localDay(new Date(year,11,31)));
   assert.equal($('#portfolio-term').value,'knee');
   assert.match($('#portfolio-draft-status').textContent,/Apply or discard/);
   $('#discard-portfolio-filter-edits').click();
   assert.equal($('#portfolio-from').value,'');
   assert.equal($('#portfolio-to').value,'');
   assert.equal($('#portfolio-term').value,'knee');
   assert.equal(writes.length,1);
  });
 }finally{
  URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;
  for(const key of keys){if(previous[key]===undefined)delete globalThis[key];else globalThis[key]=previous[key];}
 }
});
