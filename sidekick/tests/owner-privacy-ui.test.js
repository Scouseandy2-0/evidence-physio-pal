// Fictional register interaction through the standard app dialogs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('owner inbox pagination, legacy fallback and app-target triage keep all open cases visible by default',async t=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame'];
 const previous=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
 let active=document.body;
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const mk=(seq,respondBy)=>({id:'privacy_11111111-1111-4444-8111-'+String(seq).padStart(12,'0'),
  kind:'access',status:'received',receivedAt:970000000000+seq,respondBy,owner:'fictional-'+seq,email:'fixture'+seq+'@example.invalid'});
 const one=mk(1,'2000-01-01'),two=mk(2,'2100-01-01'),three=mk(3,'2000-01-02');
 const marker={id:two.id,receivedAt:two.receivedAt};
 let oldServer=false,badPage=true;const requests=[];
 const fetch=async(path,opts={})=>{
  const post=opts.method==='POST',body=post?JSON.parse(opts.body):null;
  requests.push({path,post,body});
  if(path==='/api/membership')return Response.json({kind:'owner'});
  if(path==='/api/privacy-requests')return Response.json({requests:[]});
  if(path==='/api/privacy-admin'){
   if(!post)return Response.json({requests:[one,two],totalOpen:3,...(oldServer?{}:{nextCursor:marker})});
   if(body.action==='list')return Response.json(badPage?
     {requests:[two],totalOpen:3,nextCursor:marker}:{requests:[two,three],totalOpen:3,nextCursor:null});
   if(body.status==='reviewing')return Response.json({updated:true});
  }
  return Response.json({account:{id:'fictional-owner'},membership:{kind:'owner'},revision:0,workspace:usabilityFixture()});
 };
 Object.assign(globalThis,{window,document,location:{hash:'#home'},fetch,
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},requestAnimationFrame:fn=>setTimeout(fn,0)});
 const read=()=>new Promise(r=>setImmediate(r)), $=selector=>document.querySelector(selector);
 const ids=()=>[...document.querySelectorAll('[data-owner-privacy-case]')].map(el=>el.dataset.ownerPrivacyCase);
 const owner=async()=>{$('#privacy-requests-button').click();await read();$('#privacy-owner-inbox').click();await read();};
 try{
  await import('../web/app.js?owner-register-pagination');await read();
  await t.test('open cases stay visible by default; app-target filter is explicit and reverses locally',async()=>{
   await owner();
   assert.deepEqual(ids(),[one.id,two.id]);
   assert.equal($('#privacy-target-filter').value,'all');
   assert.match($('#privacy-page-status').textContent,/2 loaded · 3 open/);
   assert.match($('#privacy-triage-summary').textContent,/1 loaded case has an app target/);
   assert.match(dialog.textContent,/planning aids, not legal deadlines/);
   const select=$('#privacy-target-filter');select.value='target';select.dispatchEvent(new window.Event('change'));
   assert.deepEqual(ids(),[one.id]);assert.match($('#privacy-triage-summary').textContent,/Showing 1 of 2 loaded/);
   select.value='all';select.dispatchEvent(new window.Event('change'));
   assert.deepEqual(ids(),[one.id,two.id]);
  });
  await t.test('load more uses a body cursor, rejects nonprogress, then deduplicates a valid retry',async()=>{
   const control=$('#load-more-privacy');assert.equal(control.hidden,false);
   control.click();await read();
   assert.match($('#privacy-page-status').textContent,/Previously loaded cases are kept/);
   assert.deepEqual(ids(),[one.id,two.id]);
   badPage=false;control.focus();control.click();await read();
   assert.deepEqual(ids(),[one.id,two.id,three.id]);
   assert.equal(control.hidden,true);
   assert.equal(document.activeElement,$('#privacy-admin-list-heading'));
   assert.match($('#privacy-page-status').textContent,/3 loaded · 3 open/);
   const attempts=requests.filter(r=>r.body?.action==='list');
   assert.equal(attempts.length,2);
   assert.deepEqual(attempts[0],{path:'/api/privacy-admin',post:true,body:{action:'list',cursor:marker}});
   const mark=$(`[data-privacy-review="${three.id}"]`);mark.focus();mark.click();await read();
   assert.deepEqual(ids(),[one.id,two.id,three.id]);
   assert.match($(`[data-owner-privacy-case="${three.id}"] h4`).textContent,/In review/);
   assert.match($('#privacy-request-status').textContent,/No email was sent/);
  });
  await t.test('older backend shows a truthful first-page limit without sending a cursor',async()=>{
   oldServer=true;dialog.close();
   const before=requests.filter(r=>r.post).length;
   await owner();
   assert.deepEqual(ids(),[one.id,two.id]);
   assert.equal($('#load-more-privacy').hidden,true);
   assert.match($('#privacy-page-status').textContent,/only shows the first page/);
   assert.equal(requests.filter(r=>r.post).length,before);
  });
 }finally{for(const key of keys){if(previous[key]===undefined)delete globalThis[key];else globalThis[key]=previous[key];}}
});
