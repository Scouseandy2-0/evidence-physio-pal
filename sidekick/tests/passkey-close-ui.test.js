import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {build} from 'esbuild';
import {passkeyPage} from '../worker/passkey-page.js';
test('closure UI requires explicit confirmation, clears private fields and disables actions after server success',async()=>{
 const {document,window}=parseHTML(await passkeyPage({assisted:true}).text());
 // linkedom does not implement HTMLFormControlsCollection; model that browser API.
 for(const form of document.querySelectorAll('form'))Object.defineProperty(form,'elements',{value:Object.fromEntries([...form.querySelectorAll('input')].map(input=>[input.name,input]))});
 // The initial read-only status fetch is not a closure attempt.
 let calls=0;
 const client=await build({entryPoints:['web/passkey-client.js'],bundle:true,platform:'browser',format:'iife',target:'es2022',minify:true,write:false});
 vm.runInNewContext(client.outputFiles[0].text,{document,window,PublicKeyCredential:function(){},AbortController,ArrayBuffer,Uint8Array,atob,btoa,console:{warn(){throw Error('Unexpected client warning');}},fetch:async(url,options)=>{if(url==='/api/account/passkeys'&&options.method==='GET')return Response.json({mode:'legacy',level:'passkey',recoveryReady:false,credentials:[]});calls++;assert.equal(url,'/api/account/passkeys/close');assert.equal(JSON.parse(options.body).confirm,'DELETE');return Response.json({deleted:true});}});
 const form=document.querySelector('#close-account'),tick=()=>new Promise(resolve=>setImmediate(resolve));
 form.elements.confirm.value='delete';form.dispatchEvent(new window.Event('submit',{cancelable:true}));await tick();assert.equal(calls,0);
 document.querySelector('#recovery-code').value='fictional-private-value';document.querySelector('#assist-first').value='fictional-private-value';
 form.elements.confirm.value='DELETE';form.dispatchEvent(new window.Event('submit',{cancelable:true}));await tick();await tick();
 assert.equal(calls,1);assert.ok([...document.querySelectorAll('input')].every(input=>input.value===''));assert.ok([...document.querySelectorAll('button')].every(button=>button.disabled));assert.match(document.querySelector('#status').textContent,/closed/);
 form.dispatchEvent(new window.Event('submit',{cancelable:true}));await tick();assert.equal(calls,1);
});
