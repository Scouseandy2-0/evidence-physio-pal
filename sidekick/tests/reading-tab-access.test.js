import assert from 'node:assert/strict';
import test from 'node:test';
import {applyReading} from '../web/reading.js';
import {setupScrollableTabs} from '../web/tab-navigation.js';

function layout(){
 const listeners=new Map(), attrs=new Map(), doc={activeElement:null,defaultView:new EventTarget()};
 const list={ownerDocument:doc,scrollLeft:0,clientWidth:300,scrollWidth:700,
  getBoundingClientRect:()=>({left:20,right:20+list.clientWidth}),
  getAttribute:name=>attrs.get(name),setAttribute:(name,value)=>attrs.set(name,value),removeAttribute:name=>attrs.delete(name),
  addEventListener:(name,listener)=>listeners.set(name,listener),
  removeEventListener:(name,listener)=>{if(listeners.get(name)===listener)listeners.delete(name);},
  contains:target=>tabs.includes(target),querySelectorAll:()=>tabs
 };
 let secondWidth=125;
 const first={closest:()=>first,getBoundingClientRect:()=>({left:20-list.scrollLeft,right:110-list.scrollLeft})};
 const second={closest:()=>second,getBoundingClientRect:()=>({left:410-list.scrollLeft,right:410+secondWidth-list.scrollLeft})};
 const tabs=[first,second];
 const previous=new EventTarget(), next=new EventTarget();
 const controls={},hint={id:'overflow-hint'};
 return {list,listeners,attrs,doc,tabs,previous,next,controls,hint,widen:n=>{secondWidth=n;},
  setup(options={}){return setupScrollableTabs({tablist:list,selected:first,previous,next,controls,hint,ResizeObserverClass:null,...options});}};
}
test('keyboard focus reveal is row-local and resize keeps the focused tab, not stale selection',()=>{
 const f=layout();const cleanup=f.setup();
 assert.equal(f.list.scrollLeft,0);
 f.doc.activeElement=f.tabs[1];
 f.listeners.get('focusin')({target:{closest:()=>f.tabs[1]}});
 assert.equal(f.list.scrollLeft,215);
 f.list.clientWidth=200;f.doc.defaultView.dispatchEvent(new Event('resize'));
 assert.equal(f.list.scrollLeft,315);
 f.widen(500);f.list.scrollWidth=1010;
 f.doc.defaultView.dispatchEvent(new Event('resize'));
 assert.equal(f.list.scrollLeft,390);
 f.doc.defaultView.dispatchEvent(new Event('resize'));
 assert.equal(f.list.scrollLeft,390);
 cleanup();
 assert.equal(f.listeners.has('focusin'),false);
 f.list.clientWidth=1000;f.doc.defaultView.dispatchEvent(new Event('resize'));
 assert.equal(f.list.scrollLeft,390);
});
test('observing tab sizes recalculates overflow at a fixed viewport width; later callbacks ignored',()=>{
 const f=layout();let observer;
 f.list.scrollWidth=300;
 const cleanup=f.setup({ResizeObserverClass:class{
  constructor(callback){observer=this;this.callback=callback;this.watched=[];}
  observe(node){this.watched.push(node);}
  disconnect(){this.disconnected=true;}
 }});
 assert.deepEqual(observer.watched,[f.list,...f.tabs]);
 assert.equal(f.controls.hidden,true);
 f.list.scrollWidth=500;
 observer.callback();
 assert.equal(f.list.clientWidth,300);
 assert.equal(f.controls.hidden,false);
 cleanup();
 assert.equal(observer.disconnected,true);
 f.list.scrollWidth=300;
 observer.callback();
 assert.equal(f.controls.hidden,false);
});
test('overflow hint preserves other descriptive IDs across toggles, resizing and cleanup',()=>{
 const f=layout();
 f.list.setAttribute('aria-describedby','context keyboard-keys');
 const cleanup=f.setup();
 assert.equal(f.list.getAttribute('aria-describedby'),'context keyboard-keys overflow-hint');
 f.list.setAttribute('aria-describedby','context keyboard-keys overflow-hint additional');
 f.list.scrollWidth=300;f.doc.defaultView.dispatchEvent(new Event('resize'));
 assert.equal(f.list.getAttribute('aria-describedby'),'context keyboard-keys additional');
 f.list.scrollWidth=600;f.doc.defaultView.dispatchEvent(new Event('resize'));
 assert.equal(f.list.getAttribute('aria-describedby'),'context keyboard-keys additional overflow-hint');
 cleanup();
 assert.equal(f.list.getAttribute('aria-describedby'),'context keyboard-keys additional');
});
test('Standard restores independent site inline baselines or clears the enhancement override',()=>{
 const defaultRoot={style:{},dataset:{}};
 const originalStyle={
  fontSize:'18px',priority:'important',
  getPropertyPriority(){return this.priority;},
  setProperty(key,size,priority){assert.equal(key,'font-size');this.fontSize=size;this.priority=priority;}
 };
 const siteRoot={style:originalStyle,dataset:{}};
 applyReading({size:'larger'},defaultRoot);
 applyReading({size:'largest',spacing:'comfortable',motion:'reduced'},siteRoot);
 assert.equal(defaultRoot.style.fontSize,'112.5%');
 assert.equal(siteRoot.style.fontSize,'22.5px');
 applyReading({},siteRoot);
 applyReading({},defaultRoot);
 assert.equal(siteRoot.style.fontSize,'18px');
 assert.equal(siteRoot.style.priority,'important');
 assert.equal(defaultRoot.style.fontSize,'');
 assert.equal(siteRoot.dataset.readingSpacing,'standard');
 assert.equal(siteRoot.dataset.readingMotion,'system');
});
test('standard, enlargement and reset remain usable with a partial DOM CSS implementation',async()=>{
 const {parseHTML}=await import('linkedom');
 const root=parseHTML('<html><body></body></html>').document.documentElement;
 assert.doesNotThrow(()=>applyReading({},root));
 applyReading({size:'largest'},root);
 assert.equal(root.style.fontSize,'125%');
 assert.doesNotThrow(()=>applyReading({},root));
 assert.notEqual(root.style.fontSize,'125%');
});
