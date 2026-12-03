import test from 'node:test';
import assert from 'node:assert/strict';
import {readSigninResponse} from '../qa/signin-response.js';
test('HTML provider failures identify phase/status/code without echoing body or secrets',async()=>{
 const response=new Response('<!DOCTYPE html><html>private-token-do-not-print <span class="cf-error-code">1102</span></html>',{status:500,headers:{'content-type':'text/html'}});
 await assert.rejects(readSigninResponse(response,'Disposable sign-in self-test'),error=>{
  assert.match(error.message,/Disposable sign-in self-test.*HTML.*HTTP 500.*1102/);
  assert.doesNotMatch(error.message,/private-token|DOCTYPE/);return true;
 });
});
test('readiness HTML and malformed JSON have safe diagnostics; valid JSON is preserved',async()=>{
 await assert.rejects(readSigninResponse(new Response('<!DOCTYPE html>secret',{status:404}),'Readiness'),/Readiness:.*HTML.*HTTP 404/);
 await assert.rejects(readSigninResponse(new Response('<!DOCTYPE html>secret',{headers:{'content-type':'application/json'}}),'Readiness'),/Readiness:.*HTML/);
 await assert.rejects(readSigninResponse(new Response('{secret',{headers:{'content-type':'application/json'}}),'Self-test'),/invalid JSON/);
 assert.deepEqual(await readSigninResponse(Response.json({ready:true}),'Readiness'),{ready:true});
});
test('oversized responses are cancelled before parsing or echoing',async()=>{
 let cancelled=false;
 const response=new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(65537));},cancel(){cancelled=true;}}));
 await assert.rejects(readSigninResponse(response,'Self-test'),/64 KB/);
 assert.equal(cancelled,true);
});

test('readiness is authenticated and does not run DB or sign-in mutations',async()=>{
 const {default:worker}=await import('../qa/signin-entry.js');
 const secret='x'.repeat(43);
 const env={PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',ACCOUNT_MODE:'multi',QA_SECRET:secret,DB:{prepare(){throw new Error('Readiness must not access the database');}}};
 assert.equal((await worker.fetch(new Request('https://qa.invalid/__qa/status'),env,{})).status,404);
 const response=await worker.fetch(new Request('https://qa.invalid/__qa/status',{headers:{authorization:`Bearer ${secret}`}}),env,{});
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{ready:true,qaOnly:true,revision:'signin-qa-r2'});
});
