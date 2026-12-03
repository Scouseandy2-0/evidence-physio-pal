import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceFailure,recordServiceFailure} from '../worker/operations.js';
import preview from '../preview/entry.js';
import {createSession} from '../preview/auth.js';
test('operational signals whitelist service categories, omit query/identities and ignore expected denials or disabled billing',()=>{
 for(const [path,service] of [['/api/workspace','workspace'],['/api/research','publications'],['/api/paper','publications'],['/api/account/delete','accounts'],['/__preview/account/login','accounts'],['/api/privacy-admin','privacy'],['/__preview/login','preview_gate']]) {
  const request=new Request('https://qa.invalid'+path+'?token=private-fixture',{headers:{cookie:'secret-fixture','oai-authenticated-user-email':'private@example.invalid'}});
  assert.deepEqual(serviceFailure(request,new Response('private body',{status:503})),{service,status:503});
  for(const status of [200,400,401,403,409,429])assert.equal(serviceFailure(request,new Response(null,{status})),null);
 }
 for(const path of ['/api/billing/checkout','/api/billing/webhook','/app.js','/unknown'])assert.equal(serviceFailure(new Request('https://qa.invalid'+path),new Response(null,{status:503})),null);
});
test('safe outage drill records fixed failure fields while preserving the exact response object',t=>{
 const logs=[],original=console.warn;console.warn=(...args)=>logs.push(args);t.after(()=>{console.warn=original;});
 const request=new Request('https://qa.invalid/api/workspace?private=1',{headers:{cookie:'private-token'}});
 const response=new Response('private body',{status:503});
 assert.equal(recordServiceFailure(request,response),response);
 assert.deepEqual(logs,[['service_unavailable','{"service":"workspace","status":503}']]);
});
test('actual preview reports unavailable quota storage without logging the owner or search term; disabled billing emits no outage',async t=>{
 const logs=[],original=console.warn;console.warn=(...args)=>logs.push(args.join(' '));t.after(()=>{console.warn=original;});
 const env={ACCOUNT_MODE:'single',PREVIEW_OWNER_ID:'private-fixture',PREVIEW_OWNER_EMAIL:'private@example.invalid',PREVIEW_PASSWORD:'fictional-gate-password',PREVIEW_SESSION_SECRET:'fictional-session-key-long-enough-12345'};
 const token=await createSession(env.PREVIEW_SESSION_SECRET);
 const headers={cookie:`__Host-psk_preview=${token}`,origin:'https://qa.invalid','content-type':'application/json'};
 const response=await preview.fetch(new Request('https://qa.invalid/api/research',{method:'POST',headers,body:JSON.stringify({term:'private fictional search'})}),env,{});
 assert.equal(response.status,503);assert.equal((await response.json()).code,'PUBLICATION_LIMIT_UNAVAILABLE');
 assert.deepEqual(logs,['publication_budget {"status":503}','service_unavailable {"service":"publications","status":503}']);
 assert.doesNotMatch(logs.join('\n'),/private|example.invalid|session|token/);
 const before=logs.length;
 const billing=await preview.fetch(new Request('https://qa.invalid/api/billing/checkout',{method:'POST',headers,body:'{}'}),env,{});
 assert.equal(billing.status,503);assert.equal(logs.length,before);
});
