// Real app DOM entry points, with fictional workspaces and no outbound requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseHTML} from 'linkedom';
import {usabilityFixture} from '../qa/usability-fixture.js';

test('four record workflow improvements with keyboard and save-state checks',async t=>{
 const {document,window}=parseHTML(readFileSync('web/index.html','utf8'));
 const keys=['window','document','location','localStorage','fetch','requestAnimationFrame','FormData'];
 const previous=Object.fromEntries(keys.map(k=>[k,globalThis[k]]));
 let active=document.body,scrolled=null,lastScrolled=null,currentHash='#workspace-search';
 Object.defineProperty(document,'activeElement',{get:()=>active});
 window.HTMLElement.prototype.focus=function(){active=this;};
 window.HTMLElement.prototype.scrollIntoView=function(){lastScrolled=this;};
 window.scrollTo=(_x,y)=>{scrolled=y;};window.scrollY=314;window.matchMedia=()=>({matches:false});
 const selects=new WeakMap();
 Object.defineProperty(window.HTMLSelectElement.prototype,'value',{get(){return selects.get(this)??this.querySelector('option[selected]')?.getAttribute('value')??this.querySelector('option')?.getAttribute('value')??'';},set(value){selects.set(this,String(value));}});
 const dialog=document.querySelector('dialog');dialog.showModal=()=>{dialog.open=true;};dialog.close=()=>{dialog.open=false;};
 const workspace=usabilityFixture(),writes=[],research=[],stored=new Map();
 workspace.saved=workspace.saved.map((paper,i)=>({...paper,notes:`Fictional note ${i}`,collection:'Fictional library'}));
 workspace.reflections=workspace.reflections.map(r=>r.id==='included-start'?{...r,followUpDate:''}:r);
 Object.assign(globalThis,{window,document,
  location:{get hash(){return currentHash;},set hash(next){currentHash=next.startsWith('#')?next:'#'+next;queueMicrotask(()=>window.dispatchEvent(new window.Event('hashchange')));}},
  localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
  requestAnimationFrame:fn=>setTimeout(fn,0),
  fetch:async(path,req)=>{
   if(path==='/api/research'){
    research.push(JSON.parse(req.body));
    return Response.json({hitCount:1,resultList:{result:[{source:'MED',id:'199999994',title:'Fictional unsaved paper'}]}});
   }
   assert.match(path,/^\/api\//);
   if(req?.method==='PUT'){
    const body=JSON.parse(req.body);writes.push({path,body});return Response.json({revision:body.revision+1,updatedAt:new Date().toISOString()});
   }
   return Response.json({account:{id:'round20-fixture'},membership:{kind:'owner'},revision:0,workspace});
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
 const visit=async hash=>{location.hash=hash;await next();};
 const flush=async()=>{window.dispatchEvent(new window.Event('pagehide'));await next();await next();};
 try{
  await import('../web/app.js?record-workflows-round20');await next();
  await t.test('early paper Back links, exact prior workspace result focus and no new lookup',async()=>{
   type('#workspace-query','199999992');$('#workspace-type').value='paper';submit('#workspace-search-form');
   const source=$('[data-workspace-paper-return="MED:199999992"]');
   source.click();await next();await new Promise(r=>setTimeout(r,5));
   assert.equal(location.hash,'#paper/199999992');
   assert.equal(document.activeElement.id,'paper-heading');
   const early=$('#paper-back-top');
   assert.equal(early.getAttribute('href'),'#workspace-search');
   assert.equal(early.textContent,'Back to workspace results');
   assert.equal(early.closest('.paper-record'),$('.paper-record'));
   assert.equal($('#paper-back').getAttribute('href'),'#workspace-search');
   early.click();await visit('#workspace-search');
   assert.equal(document.activeElement.dataset.workspacePaperReturn,'MED:199999992');
   assert.equal(scrolled,314);
   assert.equal($('#workspace-query').value,'199999992');
   assert.equal(research.length,0);assert.equal(writes.length,0);
  });
  await t.test('saving keeps focus on equivalent paper action; Cancel and Confirm are unambiguous',async()=>{
   await visit('#research');type('#research-search input','fictional topic');submit('#research-search');await next();
   const first=$('[data-save="MED:199999994"]');first.focus();first.click();
   assert.notEqual($('[data-save="MED:199999994"]'),first);
   assert.equal(document.activeElement,$('[data-save="MED:199999994"]'));
   assert.match(document.activeElement.getAttribute('aria-label'),/Remove saved paper/);
   await flush();
   await visit('#library');
   const remove=$('[data-save="MED:199999991"]');
   remove.click();
   assert.match(dialog.textContent,/Fictional knee reference/);
   $('#keep-saved-paper').click();assert.equal(dialog.open,false);
   assert.equal(writes.length,1);
   remove.click();$('#confirm-unsave').click();
   assert.equal($('[data-paper="MED:199999991"]'),null);
   assert.equal(document.activeElement,$('#library-search'));
   await flush();assert.equal(writes.length,2);
   assert.equal(writes.at(-1).body.workspace.saved.some(p=>p.id==='MED:199999991'),false);
   assert.equal(writes.at(-1).body.workspace.saved.find(p=>p.id==='MED:199999992').notes,'Fictional note 1');
   assert.ok(writes.at(-1).body.workspace.appraisals.some(a=>a.paperId==='MED:199999991'));
  });
  await t.test('reflection mistakes describe and focus the first invalid field without dropping the draft',async()=>{
   await visit('#cpd');$('#new-reflection').click();
   for(const [field,value] of Object.entries({title:'  ',date:'2026-12-05',minutes:'15',kind:'Research reading',learning:'  ',action:'Fictional next step.'})){
    type(`#reflection-form [name="${field}"]`,value);
   }
   submit('#reflection-form');
   assert.equal(document.activeElement,$('#reflection-title'));
   assert.equal(lastScrolled,$('#reflection-title'));
   assert.equal($('#reflection-title').getAttribute('aria-invalid'),'true');
   assert.equal($('#reflection-title').getAttribute('aria-describedby'),'reflection-form-error');
   assert.match($('#reflection-form-error').textContent,/Enter a learning title/);
   type('#reflection-title','Fictional revised title');
   assert.equal($('#reflection-title').hasAttribute('aria-invalid'),false);
   submit('#reflection-form');
   assert.equal(document.activeElement,$('#reflection-learning'));
   assert.match($('#reflection-form-error').textContent,/Enter what you learned/);
   assert.equal($('#reflection-title').value,'Fictional revised title');
   assert.equal($('#reflection-action').value,'Fictional next step.');
   assert.equal(writes.length,2);
   $('#cancel-reflection').click();$('#discard-draft').click();
  });
  await t.test('setting a date keeps filters and reveals only on request; saving the same date is a no-op',async()=>{
   $('#portfolio-term').value='knee';$('#portfolio-review').value='undated';submit('#portfolio-filters');
   $('[data-set-review-date="included-start"]').click();
   assert.match(dialog.textContent,/Saving keeps your current portfolio filters/);
   type('#review-date-value','2100-01-15');submit('#review-date-form');
   assert.equal($('#portfolio-term').value,'knee');
   assert.equal($('#portfolio-review').value,'undated');
   assert.equal($('[data-reflection="included-start"]'),null);
   assert.match($('#hidden-saved-reflection').textContent,/review date change was queued/);
   assert.equal(document.activeElement,$('#reveal-saved-reflection'));
   $('#reveal-saved-reflection').click();
   assert.equal($('#portfolio-term').value,'');
   assert.match($('[data-reflection="included-start"]').textContent,/2100-01-15/);
   assert.match(document.activeElement.textContent,/FICTIONAL INCLUDED knee learning/);
   await flush();assert.equal(writes.length,3);
   assert.equal(writes.at(-1).body.workspace.reflections.find(r=>r.id==='included-start').followUpDate,'2100-01-15');
   $('[data-set-review-date="included-start"]').click();
   submit('#review-date-form');
   assert.match($('#review-date-status').textContent,/already has that review date/);
   await flush();assert.equal(writes.length,3);
   $('#cancel-review-date').click();
  });
 }finally{for(const key of keys){if(previous[key]===undefined)delete globalThis[key];else globalThis[key]=previous[key];}}
});
