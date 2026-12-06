import assert from 'node:assert/strict';
import test from 'node:test';
import {acceptanceGate} from '../scripts/private-beta-acceptance-gate.mjs';

const origin='https://qa.example.invalid';
const conf=()=>({origin,until:Date.now()+60_000,paths:['/','/app.js'],learning:['/api/learning/unit/finding-papers']});
const hit=(w,p,m='GET',headers={})=>w.fetch(new Request(new URL(p,origin),{method:m,headers}),{STRIPE_SECRET_KEY:'fixture-not-used',DOI_WORKSPACE:'true'});
test('unrecognised host, expired access and sealed feature paths never reach the candidate',async()=>{
 const candidate={fetch(){throw Error('scope escaped');}};
 const gate=acceptanceGate(candidate,conf());
 for(const [path,method] of [['https://elsewhere.invalid/','GET'],['/api/billing/checkout','POST'],
  ['/api/account/register','POST'],['/api/account/admin/invites','POST'],['/api/privacy-admin','GET'],['/api/library-preference','PUT'],
  ['/api/learning-preferences','PUT'],['/anatomy-viewer.js','GET'],['/api/learning/unit/anatomy-evidence','GET']]){
  const r=await hit(gate,path,method);assert.equal(r.status,404);assert.match(r.headers.get('cache-control'),/no-store/);
 }
 assert.equal((await hit(acceptanceGate(candidate,{...conf(),until:Date.now()-1}),'/app.js')).status,404);
});
test('allowed browser routes preserve origin for native security, without forwarding fake identity or optional bindings',async()=>{
 const candidate={fetch(r,env){
  assert.equal(r.headers.get('origin'),origin);assert.equal(r.headers.has('oai-authenticated-user-id'),false);
  assert.equal(r.headers.has('authorization'),false);assert.equal(env.DOI_WORKSPACE,'false');
  assert.equal(env.OPENALEX_PILOT,'false');assert.equal(env.CROSSREF_DOI_STATUS,'false');
  assert.equal(env.LEARNING_PREFERENCE_SYNC,'false');assert.equal(env.LIBRARY_PREFERENCE_SYNC,'false');
  assert.equal(env.PLUS_BILLING_ENABLED,'false');assert.equal(env.STRIPE_SECRET_KEY,undefined);
  return new Response('Candidate');
 }};
 assert.equal(await (await hit(acceptanceGate(candidate,conf()),'/api/learning/unit/finding-papers','GET',
  {origin,'oai-authenticated-user-id':'bad',authorization:'bad'})).text(),'Candidate');
});

test('only included footer pages admit the canonical redirect target',async()=>{
 const candidate={fetch:r=>new Response(new URL(r.url).pathname,{status:401})};
 const gate=acceptanceGate(candidate,{...conf(),paths:['/','/support.html','/terms.html','/cancellation.html']});
 for(const path of ['/support.html','/support','/terms.html','/terms','/cancellation.html','/cancellation'])
  assert.equal((await hit(gate,path)).status,401);
 for(const path of ['/storage','/terms/another-page','/other'])
  assert.equal((await hit(gate,path)).status,404);
});
