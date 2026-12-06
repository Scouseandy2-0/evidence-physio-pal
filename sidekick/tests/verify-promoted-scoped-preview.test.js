import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {assertCandidateServing,compareVersionSettings,sampleInSignedInTab,pins} from '../scripts/verify-promoted-scoped-preview.mjs';
const live='49165ebf-543b-4a10-be51-1a5bab44eb19';
const next='a0667ea8-487c-496d-b92e-aab38e6e997f';
const version=(id,bindings)=>({id,resources:{script_runtime:{compatibility_flags:[]},bindings}});
test('post-deployment verification accepts the exact single candidate at 100% only',()=>{
 const active={versions:[{version_id:next,percentage:100}]};
 assertCandidateServing(active);
 assert.throws(()=>assertCandidateServing({versions:[{version_id:live,percentage:100}]}));
 assert.throws(()=>assertCandidateServing({versions:[...active.versions,{version_id:live,percentage:0}]}));
 assert.throws(()=>assertCandidateServing({versions:[{version_id:next,percentage:99}]}));
});
test('binding comparison rejects a different D1, missing assets or duplicate names',()=>{
 const rows=[{name:'ASSETS',type:'assets'},{name:'DB',type:'d1',id:'fictional'},{name:'GATE',type:'secret_text'}];
 const source=version(live,rows);
 compareVersionSettings(source,version(next,[...rows].reverse()),next);
 for(const other of [[...rows.slice(0,1),{...rows[1],id:'other'},rows[2]],rows.slice(1),[...rows,rows[0]]])
  assert.throws(()=>compareVersionSettings(source,version(next,other),next));
});
test('browser readback checks pinned bytes and nonblank footer, not HTTP 200 alone',async t=>{
 const fixture='<h1>Help & support</h1>';
 const item=body=>({path:'/support',bytes:Buffer.byteLength(body),sha256:createHash('sha256').update(body).digest('hex')});
 const origin='https://fictional.invalid';
 t.mock.method(globalThis,'fetch',async ()=>new Response(fixture,{headers:{'content-type':'text/html'}}));
 globalThis.location={origin,pathname:'/'};
 globalThis.DOMParser=class{parseFromString(body){return {querySelector:()=>({textContent:body.match(/<h1>(.*)<\/h1>/)?.[1]})}}};
 try{
  const x={origin,items:[item(fixture)],headings:{'/support':'^Help & support$'}};
  assert.deepEqual(await sampleInSignedInTab(x),{checked:1,failures:[]});
  assert.deepEqual(await sampleInSignedInTab({...x,items:[item('<h1>Blank</h1>')]}),{checked:0,failures:['/support']});
  assert.deepEqual(await sampleInSignedInTab({...x,headings:{'/support':'wrong'}}),{checked:0,failures:['/support']});
  assert.equal(Object.keys(pins).length,32);
 }finally{delete globalThis.location;delete globalThis.DOMParser;}
});
test('home readback accounts for one exact legacy injection, not arbitrary markup',async t=>{
 const origin='https://fictional.invalid', html='<body>Fictional workspace</body>';
 const expected={path:'/',ownerShell:true,bytes:Buffer.byteLength(html),sha256:createHash('sha256').update(html).digest('hex')};
 const tag='<script defer src="/owner-account.js"></script>';
 let view=html.replace('</body>',tag+'</body>');
 t.mock.method(globalThis,'fetch',async()=>new Response(view,{headers:{'content-type':'text/html'}}));
 globalThis.location={origin,pathname:'/'};
 try{
  const q={origin,items:[expected],headings:{}};
  assert.deepEqual(await sampleInSignedInTab(q),{checked:1,failures:[]});
  view=html.replace('</body>',tag+tag+'</body>');
  assert.deepEqual(await sampleInSignedInTab(q),{checked:0,failures:['/']});
  view=html;
  assert.deepEqual(await sampleInSignedInTab(q),{checked:0,failures:['/']});
 }finally{delete globalThis.location;}
});
