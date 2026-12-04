import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {parseHTML} from 'linkedom';
import {randomBytes} from 'node:crypto';
import recipient from '../qa/deploy/passkey-recipient-qa.mjs';
const origin='https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev';
const env={QA_SECRET:'F'.repeat(43),PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('recipient browser clears proofs before sending, never prompts automatically, and clears secrets on leaving',async()=>{
 const page=await recipient.fetch(new Request(origin+'/__qa/setup'),env);
 const script=await recipient.fetch(new Request(origin+'/__qa/setup/client.js'),env);
 const {document,window}=parseHTML(await page.text());
 let state={deliveryReady:true,level:null,mode:null},sent=0,prompts=0,proofsWereCleared=false;
 const first=randomBytes(32).toString('base64url'),second=randomBytes(32).toString('base64url'),recovery=randomBytes(32).toString('base64url');
 const fetch=async(url,options)=>{
  let data;
  if(url.endsWith('/state'))data=state;
  else if(url.endsWith('/assist')){
   sent++;proofsWereCleared=document.getElementById('first-code').value===''&&document.getElementById('second-code').value==='';
   const values=JSON.parse(options.body);assert.ok(values.firstCode===first&&values.secondCode===second);
   state={deliveryReady:true,level:'enroll',mode:'legacy'};data={enrollmentOnly:true};
  }else if(url.endsWith('/recovery-code'))data={recoveryCode:recovery};else throw Error('Unexpected UI request');
  return Response.json(data);
 };
 const context={document,window,fetch,PublicKeyCredential:function(){},navigator:{credentials:{create(){prompts++;throw Error('Unexpected prompt');},get(){prompts++;throw Error('Unexpected prompt');}}},AbortController,ArrayBuffer,Uint8Array,atob,btoa,console:{warn(){throw Error('Unexpected client warning');}}};
 vm.runInNewContext(await script.text(),context);await tick();await tick();
 assert.equal(prompts,0);assert.equal(document.getElementById('verify').disabled,false);
 document.getElementById('first-code').value=first;document.getElementById('second-code').value=second;
 document.getElementById('setup-form').dispatchEvent(new window.Event('submit',{cancelable:true}));
 await tick();await tick();assert.equal(sent,1);assert.equal(proofsWereCleared,true);assert.equal(document.getElementById('enroll').disabled,false);
 state={deliveryReady:false,level:'passkey',mode:'legacy'};
 document.getElementById('refresh').click();await tick();await tick();
 document.getElementById('recovery').click();await tick();await tick();
 assert.ok(document.getElementById('recovery-code').value===recovery);
 document.getElementById('first-code').value=first;document.getElementById('second-code').value=second;document.getElementById('saved').checked=true;
 window.dispatchEvent(new window.Event('pagehide'));
 assert.equal(document.getElementById('recovery-code').value,'');assert.equal(document.getElementById('first-code').value,'');assert.equal(document.getElementById('second-code').value,'');assert.equal(document.getElementById('saved').checked,false);assert.equal(prompts,0);
});
