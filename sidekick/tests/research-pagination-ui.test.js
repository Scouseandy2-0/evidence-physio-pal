// Production research entry point with fictional responses; no index or account requests leave the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('research pagination keeps the applied search separate from draft topic and author edits',async t=>{
 const {window,document}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const previous=Object.fromEntries(keys.map(key=>[key,globalThis[key]]));
 let active=document.body;
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.scrollTo=()=>{};window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const requests=[];
 let thirdAttempts=0,aborts=0;
 const record=(id,label)=>({source:'MED',id,title:label});
 const one=record('199999991','Fictional result one'),two=record('199999992','Fictional result two'),three=record('199999993','Fictional result three');
 const page=(cursor,result)=>Response.json({hitCount:4,resultList:{result},nextCursorMark:cursor});
 const fetch=async (path,req)=>{
  if(String(path).startsWith('https://www.ebi.ac.uk/'))return Response.json({hitCount:0,resultList:{result:[]}});
  if(path!=='/api/research'){
   assert.match(path,/^\/api\//);
   return Response.json({account:{id:'fictional-research'},membership:{kind:'owner'},revision:0,workspace:usabilityFixture()});
  }
  const body=JSON.parse(req.body);requests.push(body);
  if(body.cursor==='*')return page('page-2',[one]);
  if(body.cursor==='page-2'&&body.term==='new ankle draft')return Response.json({hitCount:0,resultList:{result:[]}});
  if(body.cursor==='page-2')return page('page-3',[two]);
  if(body.cursor==='page-3'){
   if(++thirdAttempts===1)return new Promise((_,reject)=>req.signal.addEventListener('abort',()=>{
    aborts++;reject(new DOMException('Aborted','AbortError'));
   },{once:true}));
   if(thirdAttempts===2)return Response.json({error:'Fictional rate limit; retry later.'},{status:429});
   return page('page-4',[two,three]);
  }
  throw Error('Unexpected research call');
 };
 Object.assign(globalThis,{window,document,location:{hash:'#research'},fetch,
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},requestAnimationFrame:fn=>setTimeout(fn,0),
  FormData:class{constructor(form){this.values=new Map([...form.querySelectorAll('[name]')].map(e=>[e.name,e.value]));}get(name){return this.values.get(name)??null;}}
 });
 const $=selector=>document.querySelector(selector),next=()=>new Promise(r=>setImmediate(r));
 const type=(selector,value)=>{const el=$(selector);el.value=value;el.dispatchEvent(new window.Event('input',{bubbles:true}));};
 const papers=()=>[...document.querySelectorAll('#results [data-paper]')].map(el=>el.dataset.paper);
 const term='#research-search [name="topic"]',author='#author-filter';
 try{
  await import('../web/app.js?research-pagination-pending-edit');await next();
  await t.test('load more keeps unsent words and applied filters separate and merges visible results',async()=>{
   type(term,'knee exercise');type(author,'Smith A');
   $('#research-search').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
   await next();
   assert.equal(requests.length,1);
   assert.deepEqual(papers(),['MED:199999991']);
   assert.match($('#results').textContent,/Results for “knee exercise” · Author: Smith A/);
   type(term,'new ankle draft');type(author,'Brown B');
   assert.equal(requests.length,1);
   assert.match($('#research-draft-status').textContent,/edits are not applied yet/);
   $('#load-more').click();await next();
   assert.equal(requests[1].cursor,'page-2');
   assert.equal(requests[1].term,'knee exercise');
   assert.equal(requests[1].filters.author,'Smith A');
   assert.equal($(term).value,'new ankle draft');assert.equal($(author).value,'Brown B');
   assert.deepEqual(papers(),['MED:199999991','MED:199999992']);
   assert.match($('#results').textContent,/Results for “knee exercise” · Author: Smith A/);
  });
  await t.test('stop, continue and retry all retain existing cards and reuse the interrupted cursor',async()=>{
   $('#load-more').click();
   assert.match($('#cancel-search').textContent,/Stop search/);
   $('#cancel-search').click();await next();
   assert.equal(aborts,1);
   assert.equal($('#load-more'),null);
   assert.match($('#resume-search').textContent,/Continue loading papers/);
   assert.deepEqual(papers(),['MED:199999991','MED:199999992']);
   $('#resume-search').click();await next();
   assert.match($('#retry-search').textContent,/Retry loading more papers/);
   assert.equal($('#load-more'),null);
   assert.deepEqual(papers(),['MED:199999991','MED:199999992']);
   $('#retry-search').click();await next();
   assert.deepEqual(requests.slice(2).map(r=>r.cursor),['page-3','page-3','page-3']);
   assert.ok(requests.slice(2).every(r=>r.term==='knee exercise'&&r.filters.author==='Smith A'));
   assert.deepEqual(papers(),['MED:199999991','MED:199999992','MED:199999993']);
   assert.equal($(term).value,'new ankle draft');
   assert.equal($(author).value,'Brown B');
   assert.match($('#research-draft-status').textContent,/edits are not applied yet/);
  });
  await t.test('a normal view rebuild preserves the draft until explicit submission',async()=>{
   location.hash='#home';window.dispatchEvent(new window.Event('hashchange'));
   location.hash='#research';window.dispatchEvent(new window.Event('hashchange'));
   assert.equal($(term).value,'new ankle draft');
   assert.equal($(author).value,'Brown B');
   assert.equal(requests.length,5);
   $('#research-search').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));
   await next();
   assert.equal(requests.length,6);assert.equal(requests.at(-1).cursor,'*');
   assert.equal(requests.at(-1).term,'new ankle draft');assert.equal(requests.at(-1).filters.author,'Brown B');
   assert.equal($('#research-draft-status').textContent,'');
   assert.match($('#results').textContent,/Results for “new ankle draft” · Author: Brown B/);
  });
  await t.test('a stale follow-up page keeps already loaded cards and does not replace their count with zero',async()=>{
   assert.deepEqual(papers(),['MED:199999991']);
   $('#load-more').click();await next();
   assert.equal(requests.at(-1).cursor,'page-2');
   assert.equal(requests.at(-1).term,'new ankle draft');
   assert.deepEqual(papers(),['MED:199999991']);
   assert.match($('#results').textContent,/result list changed before more papers could load/i);
   assert.doesNotMatch($('#results').textContent,/0 results|No matching papers found/);
  });
 }finally{for(const key of keys){if(previous[key]===undefined)delete globalThis[key];else globalThis[key]=previous[key];}}
});
