// Fictional interactions through the production app DOM entry point.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('workspace, CPD and report controls operate without modifying fictional records',async t=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const prior=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let active=document.body,lastScrolled=null;
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.HTMLElement.prototype.scrollIntoView=function(){lastScrolled=this;};
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');
 dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const workspace=usabilityFixture(),requests=[];
 Object.assign(globalThis,{window,document,location:{hash:'#workspace-search'},
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},
  requestAnimationFrame:fn=>setTimeout(fn,0),
  fetch:async(url,options)=>{requests.push({url,method:options?.method??'GET'});return Response.json({account:{id:'fictional-improvements'},revision:0,workspace});},
  FormData:class{constructor(form){this.entries=[...form.querySelectorAll('[name]')].map(e=>[e.name,e.value]);}[Symbol.iterator](){return this.entries[Symbol.iterator]();}}
 });
 const $=selector=>document.querySelector(selector);
 const submit=selector=>$(selector).dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
 const visit=route=>{location.hash='#'+route;window.dispatchEvent(new window.Event('hashchange'));};
 try{
  await import('../web/app.js?workspace-cpd-report');await new Promise(r=>setImmediate(r));
  await t.test('workspace search can safely broaden or clear without announcing entire results',()=>{
   $('#workspace-query').value='knee';$('#workspace-type').value='teaching';submit('#workspace-search-form');
   assert.match($('#workspace-search-status').textContent,/0 matching records/);
   assert.match($('#workspace-matches').textContent,/No saved records match/);
   $('#broaden-workspace-search').click();
   assert.equal($('#workspace-type').value,'all');
   assert.equal($('#workspace-query').value,'knee');
   assert.equal(document.activeElement,$('#workspace-query'));
   assert.match($('#workspace-search-status').textContent,/\d+ matching records/);
   assert.equal($('#workspace-search-status').getAttribute('role'),'status');
   assert.equal($('#workspace-matches').hasAttribute('aria-live'),false);
   assert.match($('#workspace-matches').textContent,/Fictional knee reference/i);
   $('#reset-workspace-search').click();
   assert.equal($('#workspace-query').value,'');
   assert.equal($('#workspace-search-status').textContent,'');
   assert.equal(document.querySelectorAll('[data-open-workspace-result]').length,0);
   assert.equal(document.activeElement,$('#workspace-query'));
  });
  await t.test('CPD jump controls keep the filtered list and move keyboard focus both ways',()=>{
   visit('cpd');
   $('#portfolio-term').value='knee';submit('#portfolio-filters');
   assert.match($('#portfolio-selection').textContent,/1 of 7 reflections/);
   const selectedBefore=$('#portfolio-records').querySelectorAll('[data-reflection]').length;
   $('#jump-portfolio-records').click();
   assert.equal(document.activeElement,$('#portfolio-records-heading'));
   assert.equal(lastScrolled,$('#portfolio-records-heading'));
   $('#jump-portfolio-filters').click();
   assert.equal(document.activeElement,$('#portfolio-from'));
   assert.equal(lastScrolled,$('#portfolio-from'));
   assert.equal($('#portfolio-term').value,'knee');
   assert.equal($('#portfolio-records').querySelectorAll('[data-reflection]').length,selectedBefore);
   $('#portfolio-term').value='no match anywhere';submit('#portfolio-filters');
   assert.equal($('#jump-portfolio-records'),null);
  });
  await t.test('problem-report recent events are removable and clearing removes the preview and draft',()=>{
   $('#report-button').click();
   $('#problem-description').value='A fictional report about the new options.';
   submit('#problem-form');
   assert.match($('#problem-text').value,/Page workspace-search → cpd/);
   const checkbox=$('#problem-include-navigation');checkbox.checked=false;
   checkbox.dispatchEvent(new window.Event('change',{bubbles:true}));
   assert.equal($('#problem-preview').hidden,true);
   assert.equal($('#problem-text').value,'');
   submit('#problem-form');
   assert.doesNotMatch($('#problem-text').value,/Page workspace-search → cpd/);
   assert.match($('#problem-status').textContent,/events were left out/);
   dialog.close();$('#report-button').click();
   assert.equal($('#problem-include-navigation').checked,false);
   assert.equal($('#problem-description').value,'A fictional report about the new options.');
   $('#clear-problem-draft').click();
   assert.equal($('#problem-description').value,'');
   assert.equal($('#problem-text').value,'');
   assert.equal($('#problem-preview').hidden,true);
   assert.equal(document.activeElement,$('#problem-description'));
   assert.match($('#problem-status').textContent,/Nothing was sent/);
  });
  assert.ok(requests.every(r=>r.method==='GET'));
 }finally{
  for(const key of keys){if(prior[key]===undefined)delete globalThis[key];else globalThis[key]=prior[key];}
 }
});
