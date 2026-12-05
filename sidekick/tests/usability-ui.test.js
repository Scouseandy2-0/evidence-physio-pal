// DOM/event regressions complement the real Chromium layout/keyboard runner.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('CPD controls retain focus, a persistent status announces results and dialogs restore the correct opener',async()=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const prior=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let active=document.body;
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 let hash='#cpd';
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 Object.assign(globalThis,{window,document,location:{get hash(){return hash;},set hash(value){hash=value;}},
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},requestAnimationFrame:fn=>setTimeout(fn,0),
  fetch:async()=>Response.json({account:{id:'fictional-usability'},revision:0,workspace:usabilityFixture()}),
  FormData:class{constructor(form){this.entries=[...form.querySelectorAll('[name]')].map(e=>[e.name,e.value]);}[Symbol.iterator](){return this.entries[Symbol.iterator]();}}});
 try{
  await import('../web/app.js?usability-focus');await new Promise(r=>setImmediate(r));
  for(const id of ['reset-portfolio','show-due-reviews','show-future-reviews','show-undated-reviews']){
   document.querySelector('#'+id).focus();document.querySelector('#'+id).click();
   assert.equal(document.activeElement.id,id);assert(document.activeElement.isConnected);
  }
  await new Promise(r=>setTimeout(r,110));
  const region=document.querySelector('#portfolio-live-status');
  assert.equal(region.getAttribute('role'),'status');
  assert.equal(region.getAttribute('aria-atomic'),'true');
  assert.equal(region.getAttribute('aria-live'),'polite');
  assert.match(region.textContent,/No review date/);
  document.querySelector('#portfolio-from').value='2026-12-01';document.querySelector('#portfolio-to').value='2026-11-01';
  document.querySelector('#portfolio-filters').dispatchEvent(new window.Event('submit',{cancelable:true}));
  assert.equal(document.activeElement.id,'apply-portfolio-filters');
  assert.match(document.querySelector('#portfolio-selection').textContent,/start date must be on or before/);
  assert.equal(document.querySelector('#portfolio-live-status'),region);
  await new Promise(r=>setTimeout(r,110));
  assert.match(region.textContent,/start date must be on or before/);
  document.querySelector('#reset-portfolio').click();
  const first=document.querySelector('#about-button'),second=document.querySelector('[data-set-review-date="included-start"]');
  first.focus();first.click();assert.equal(document.activeElement.id,'dialog-title');dialog.close();
  second.focus();dialog.dispatchEvent(new window.Event('close'));
  assert.equal(document.activeElement,second); // newer keyboard focus wins
  first.focus();first.click();dialog.close();
  second.focus();second.click();assert(dialog.open);
  dialog.dispatchEvent(new window.Event('close')); // delayed event from the first dialog
  assert(dialog.open);assert.equal(document.activeElement.id,'dialog-title');
  dialog.close();dialog.dispatchEvent(new window.Event('close'));
  assert.equal(document.activeElement,second);
  // Safari tap does not necessarily move document.activeElement to the button.
  document.body.focus();second.click();
  assert.equal(document.querySelector('#dialog-title').hasAttribute('autofocus'),true);
  dialog.close();document.body.focus();dialog.dispatchEvent(new window.Event('close'));
  assert.equal(document.activeElement,second);
  // A record action can replace the opener and focus a new destination before close fires.
  second.focus();second.click();dialog.close();second.remove();
  const destination=document.querySelector('[data-reflection="included-start"]');destination.focus();
  dialog.dispatchEvent(new window.Event('close'));assert.equal(document.activeElement,destination);
 }finally{for(const key of keys){if(prior[key]===undefined)delete globalThis[key];else globalThis[key]=prior[key];}}
});
