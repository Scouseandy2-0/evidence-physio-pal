// Fictional library and support interactions through the app's DOM entry points.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('library filters by exact collection and independent search; support drafts use the branded address',async()=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const prior=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 const priorCreateObjectURL=URL.createObjectURL,priorRevokeObjectURL=URL.revokeObjectURL;
 let active=document.body;
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const workspace=usabilityFixture();
 const collections=['Knee','Knee advanced','Knee'];
 const notes=['Fictional reading note one','This note mentions Knee','Fictional reading note two'];
 workspace.saved=workspace.saved.map((paper,i)=>({...paper,collection:collections[i],notes:notes[i]}));
 const requests=[], downloads=[];
 URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:https://fixture.invalid/report';};
 URL.revokeObjectURL=()=>{};
 const fetch=async(url,opts)=>{
  requests.push({url,method:opts?.method??'GET'});
  if(url==='/api/privacy-requests')return Response.json({requests:[]});
  return Response.json({account:{id:'fictional-library',email:'private-fixture@example.invalid'},revision:0,workspace});
 };
 const formData=class{
  constructor(form){this.entries=[...form.querySelectorAll('[name]')].map(e=>[e.name,e.value]);}
  [Symbol.iterator](){return this.entries[Symbol.iterator]();}
 };
 Object.assign(globalThis,{window,document,location:{hash:'#library'},
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},requestAnimationFrame:fn=>setTimeout(fn,0),fetch,FormData:formData});
 const reader=()=>new Promise(r=>setImmediate(r));
 try{
  await import('../web/app.js?library-support-qa');await reader();
  const $=selector=>document.querySelector(selector);
  const ids=()=>[...document.querySelectorAll('#library-results [data-paper]')].map(node=>node.dataset.paper);
  const search=$('#library-search'), knee=$('[data-library-collection="Knee"]');
  assert.equal(ids().length,3);
  knee.focus();knee.click();
  assert.equal(document.activeElement,knee);
  assert.equal(knee.getAttribute('aria-pressed'),'true');
  assert.deepEqual(ids(),['MED:199999991','MED:199999993']);
  assert.match($('#library-result-count').textContent,/2 of 3 saved papers/);
  search.focus();search.value='  199999991  ';search.dispatchEvent(new window.Event('input'));
  assert.equal(document.activeElement,search);
  assert.equal($('#library-search'),search);
  assert.deepEqual(ids(),['MED:199999991']);
  assert.match($('#export-ris').textContent,/Export 1 reference/);
  $('#export-ris').click();
  assert.equal(downloads.length,0);assert.equal($('#reference-export-confirm').disabled,true);assert.match($('#reference-review-summary').textContent,/1 of 1/);$('#reference-review-ack').checked=true;$('#reference-review-ack').dispatchEvent(new window.Event('change'));$('#reference-export-confirm').click();
  assert.equal(downloads.length,2);assert.match(await downloads[1].text(),/Reference verification report/);dialog.close();
  const ris=await downloads[0].text();
  assert.match(ris,/Fictional knee reference/);
  assert.doesNotMatch(ris,/EXCLUDED reference|Fictional shoulder reference/);
  search.value='199999992';search.dispatchEvent(new window.Event('input'));
  assert.match($('#library-results').textContent,/No matching saved papers/);
  assert.equal($('#export-ris').disabled,true);
  assert.equal($('#export-citations').disabled,true);
  $('#clear-library-filters').click();
  assert.equal(document.activeElement,search);
  assert.equal(search.value,'');assert.equal(ids().length,3);

  $('#report-button').click();
  const draft=$('#problem-preview a[href^="mailto:"]');
  assert.equal(draft.getAttribute('href'),'mailto:support@physiosidekick.com?subject=PhysioSidekick%20support');
  assert.match(dialog.textContent,/verification codes/);
  $('#problem-description').value='A fictional report about one missing button.';
  $('#problem-form').dispatchEvent(new window.Event('submit',{cancelable:true}));
  assert.equal($('#problem-preview').hidden,false);
  assert.match($('#problem-text').value,/It has not been sent/);
  assert.doesNotMatch($('#problem-text').value,/private-fixture@example.invalid|Fictional knee reference/);
  dialog.close();
  $('#privacy-requests-button').click();await reader();
  assert.equal($('dialog a[href^="mailto:"]').getAttribute('href'),'mailto:support@physiosidekick.com?subject=PhysioSidekick%20privacy%20request');
  assert.match(dialog.textContent,/Do not email patient information, passwords, verification codes or identity documents/);
  assert.ok(requests.every(r=>r.method==='GET'));
 }finally{
  URL.createObjectURL=priorCreateObjectURL;URL.revokeObjectURL=priorRevokeObjectURL;
  for(const key of keys){if(prior[key]===undefined)delete globalThis[key];else globalThis[key]=prior[key];}
 }
});
