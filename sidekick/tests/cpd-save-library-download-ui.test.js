// Exercise the production controls against local fictional data only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('library download status and just-saved CPD reflection navigation',async t=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const prior=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 const oldURLCreate=URL.createObjectURL,oldURLRevoke=URL.revokeObjectURL;
 let active=document.body,lastScrolled=null;
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.HTMLElement.prototype.scrollIntoView=function(){lastScrolled=this;};
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const workspace=usabilityFixture(),writes=[],downloads=[];
 const stored=new Map();
 const storage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)};
 let failDownload=false;
 URL.createObjectURL=blob=>{if(failDownload)throw Error('fake browser blocked download');downloads.push(blob);return 'blob:https://fixture.invalid/download';};
 URL.revokeObjectURL=()=>{};
 Object.assign(globalThis,{window,document,location:{hash:'#library'},localStorage:storage,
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
 const visit=route=>{location.hash='#'+route;window.dispatchEvent(new window.Event('hashchange'));};
 try{
  await import('../web/app.js?cpd-save-library-download');await new Promise(r=>setImmediate(r));
  await t.test('review names selected scope, separates reports, handles blocked files and can retry',async()=>{
   const search=$('#library-search'),status=$('#library-export-status');
   assert.equal(status.getAttribute('role'),'status');
   const approve=()=>{$('#reference-review-ack').checked=true;$('#reference-review-ack').dispatchEvent(new window.Event('change'));$('#reference-export-confirm').click();};
   $('#export-ris').click();assert.equal(downloads.length,0);assert.equal($('#reference-export-confirm').disabled,true);assert.match($('#reference-review-summary').textContent,/3 of 3/);approve();
   assert.match($('#reference-export-status').textContent,/Files prepared/);assert.equal($('#reference-download').querySelectorAll('a').length,2);
   assert.match(await downloads[0].text(),/Fictional knee reference/);assert.match(await downloads[1].text(),/Reference verification report/);dialog.close();
   search.value='199999992';search.dispatchEvent(new window.Event('input'));assert.equal(status.textContent,'');
   $('#library-reference-style').value='apa';failDownload=true;$('#export-citations').click();assert.match($('#reference-review-summary').textContent,/1 of 1/);approve();
   assert.match($('#reference-export-status').textContent,/Files could not be prepared/);assert.equal(downloads.length,2);assert.equal($('#reference-download').querySelectorAll('a').length,0);
   failDownload=false;$('#reference-export-confirm').click();assert.match($('#reference-export-status').textContent,/Files prepared/);
   const text=await downloads[2].text();assert.match(text,/Fictional shoulder reference/);assert.doesNotMatch(text,/Fictional knee reference|EXCLUDED reference|PhysioSidekick/);assert.match(await downloads[3].text(),/Reference verification report/);dialog.close();assert.equal(writes.length,0);
  });
  await t.test('saving a reflection leaves filters in place and allows revealing the exact saved card',async()=>{
   visit('cpd');
   $('#portfolio-term').value='knee';submit('#portfolio-filters');
   $('#new-reflection').click();
   for(const [field,value] of Object.entries({title:'Fictional ankle learning',kind:'Research reading',date:'2026-12-05',minutes:'15',learning:'A fictional learning note',action:'Review the sample source'})){
    $(`#reflection-form [name="${field}"]`).value=value;
   }
   submit('#reflection-form');
   const reveal=$('#reveal-saved-reflection');
   assert.ok(reveal, $('#toast').textContent);
   assert.equal(document.activeElement,reveal);
   assert.equal($('#portfolio-term').value,'knee');
   assert.doesNotMatch($('#portfolio-records').textContent,/Fictional ankle learning/);
   assert.match($('#hidden-saved-reflection').textContent,/queued for saving, but the current filters hide it/);
   reveal.click();
   assert.equal($('#portfolio-term').value,'');
   assert.equal($('#reveal-saved-reflection'),null);
   assert.equal(document.activeElement.textContent,'Fictional ankle learning');
   assert.equal(lastScrolled,document.activeElement);
   assert.match($('#portfolio-selection').textContent,/8 of 8 reflections/);
   await new Promise(r=>setTimeout(r,900));
   assert.equal(writes.length,1);
   assert.equal(writes[0].path,'/api/workspace');
   assert.equal(writes[0].body.workspace.reflections[0].title,'Fictional ankle learning');
  });
  await t.test('saving under a matching filter focuses the new card without clearing the view',async()=>{
   $('#portfolio-term').value='ankle';submit('#portfolio-filters');
   $('#new-reflection').click();
   for(const [field,value] of Object.entries({title:'Fictional ankle follow-up',kind:'Research reading',date:'2026-12-05',minutes:'10',learning:'A fictional follow-up',action:'Review the sample notes'})){
    $(`#reflection-form [name="${field}"]`).value=value;
   }
   submit('#reflection-form');
   assert.equal($('#reveal-saved-reflection'),null);
   assert.equal($('#portfolio-term').value,'ankle');
   assert.equal(document.activeElement.textContent,'Fictional ankle follow-up');
   assert.equal(lastScrolled,document.activeElement);
   assert.match($('#portfolio-selection').textContent,/2 of 9 reflections/);
   await new Promise(r=>setTimeout(r,750));
   assert.equal(writes.length,2);
   assert.equal(writes[1].body.workspace.reflections[0].title,'Fictional ankle follow-up');
  });
 }finally{
  URL.createObjectURL=oldURLCreate;URL.revokeObjectURL=oldURLRevoke;
  for(const key of keys){if(prior[key]===undefined)delete globalThis[key];else globalThis[key]=prior[key];}
 }
});
