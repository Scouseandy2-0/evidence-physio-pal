import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {applyReading,watchReadingStorage,readingKey,readingDefaults} from '../web/reading.js';
import {setupScrollableTabs} from '../web/tab-navigation.js';

function viewport(){
 const doc={activeElement:null,defaultView:new EventTarget()}, attrs=new Map();
 const list=Object.assign(new EventTarget(),{ownerDocument:doc,clientWidth:220,scrollWidth:440,scrollLeft:0,
  getBoundingClientRect:()=>({left:20,right:20+list.clientWidth}),
  querySelectorAll:()=>tabs,contains:tab=>tabs.includes(tab),getAttribute:key=>attrs.get(key),
  setAttribute:(key,value)=>attrs.set(key,value),removeAttribute:key=>attrs.delete(key)});
 const tabs=[[0,130],[130,260],[260,440]].map(([left,right],i)=>({
  focus(options){assert.equal(options.preventScroll,true);doc.activeElement=this;},
  getAttribute(key){return key==='aria-selected'?String(i===0):null;},
  getBoundingClientRect:()=>({left:20+left-list.scrollLeft,right:20+right-list.scrollLeft})
 }));
 const previous=new EventTarget(),next=new EventTarget(),controls={},hint={id:'overflow'};
 const setup=()=>setupScrollableTabs({tablist:list,selected:tabs[0],previous,next,controls,hint,ResizeObserverClass:null});
 return {list,tabs,previous,next,controls,hint,doc,setup};
}

test('scroll buttons advance to the next clipped tab boundary, then back to the preceding tab',()=>{
 const f=viewport(),off=f.setup();
 f.next.dispatchEvent(new Event('click'));
 assert.equal(f.list.scrollLeft,130); // not a blind 75% viewport move
 assert.equal(f.next.disabled,false);
 f.next.dispatchEvent(new Event('click'));
 assert.equal(f.list.scrollLeft,220);
 assert.equal(f.next.disabled,true);
 f.previous.dispatchEvent(new Event('click'));
 assert.equal(f.list.scrollLeft,130);
 off();
});
test('focused scroll buttons transfer to a visible tab at the end or selected tab when overflow disappears',()=>{
 const f=viewport(),off=f.setup();
 f.doc.activeElement=f.next;
 f.next.dispatchEvent(new Event('click'));
 assert.equal(f.doc.activeElement,f.next);
 f.next.dispatchEvent(new Event('click'));
 assert.equal(f.doc.activeElement,f.tabs.at(-1));
 f.doc.activeElement=f.previous;
 f.list.clientWidth=440;f.list.scrollLeft=0;
 f.doc.defaultView.dispatchEvent(new Event('resize'));
 assert.equal(f.controls.hidden,true);
 assert.equal(f.doc.activeElement,f.tabs[0]);
 off();
});
test('larger modes multiply an existing percentage or absolute baseline, and restore its original priority',()=>{
 const style={fontSize:'160%',priority:'important',getPropertyPriority(){return this.priority;},
  setProperty(name,value,priority){assert.equal(name,'font-size');this.fontSize=value;this.priority=priority;}};
 const root={style,dataset:{}};
 applyReading({size:'larger'},root);assert.equal(style.fontSize,'180%');
 applyReading({size:'largest'},root);assert.equal(style.fontSize,'200%');
 assert.equal(style.priority,'important');
 applyReading({},root);assert.equal(style.fontSize,'160%');
 const derived={style:{fontSize:'calc(100% + 4px)'},dataset:{},ownerDocument:{defaultView:{getComputedStyle:()=>({fontSize:'20px'})}}};
 applyReading({size:'larger'},derived);assert.equal(derived.style.fontSize,'22.5px');
 applyReading({},derived);assert.equal(derived.style.fontSize,'calc(100% + 4px)');
});
test('the stylesheet respects the browser base and comfortably spaces supporting text',()=>{
 const css=readFileSync('web/styles.css','utf8');
 assert.match(css,/^:root\{[^}]*font-size:100%\}/);
 for(const scope of ['main','.dialog-body']){
  assert.ok(css.includes(`html[data-reading-spacing="comfortable"] ${scope} :is(dt,dd,blockquote,figcaption,summary)`));
 }
});
test('cross-tab reading follows verified current preference events only, without writing back',()=>{
 const target=new EventTarget(),events=[],reads=[];
 let value=JSON.stringify({size:'largest',spacing:'comfortable',motion:'reduced'});
 const storage={getItem(k){reads.push(k);return value;},setItem(){assert.fail('must not write back');}};
 const dispatch=(key=readingKey,storageArea=storage,newValue=value)=>
  target.dispatchEvent(Object.assign(new Event('storage'),{key,storageArea,newValue}));
 const off=watchReadingStorage(storage,target,v=>events.push(v));
 dispatch('private-account-key');dispatch(readingKey,{});assert.deepEqual(reads,[]);
 dispatch(readingKey,storage,'{"size":"larger"}');assert.deepEqual(events,[]);
 dispatch();assert.deepEqual(events,[{size:'largest',spacing:'comfortable',motion:'reduced'}]);
 value='not json';dispatch();assert.equal(events.length,1);
 value=null;dispatch();assert.deepEqual(events.at(-1),readingDefaults);
 off();value='{"size":"larger"}';dispatch();assert.equal(events.length,2);
 assert.ok(reads.every(k=>k===readingKey));
});
