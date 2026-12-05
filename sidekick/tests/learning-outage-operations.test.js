import test from 'node:test';
import assert from 'node:assert/strict';
import {studentUnits} from '../web/student-units.js';
import {learningPacks} from '../web/learning-packs.js';
import {serviceFailure} from '../worker/operations.js';
import preview from '../preview/entry.js';
import {createSession} from '../preview/auth.js';

const site='https://learning-ops.example.invalid';
test('learning 5xx classification accepts exact catalogued unit and pack routes but not fabricated paths',()=>{
 const response=new Response('not for logs',{status:503});
 for(const [kind,id] of [['unit',studentUnits[1].id],['pack',learningPacks[1].id]]){
  const path=site+'/api/learning/'+kind+'/'+id;
  assert.deepEqual(serviceFailure(new Request(path+'?private=fictional'),response),{service:'learning',status:503});
  assert.equal(serviceFailure(new Request(path,{method:'POST'}),response),null);
  assert.equal(serviceFailure(new Request(path+'/unknown'),response),null);
  assert.equal(serviceFailure(new Request(path),new Response(null,{status:403})),null);
 }
 assert.equal(serviceFailure(new Request(site+'/api/learning/unit/unrecognised-fictional-id'),response),null);
});
test('gated preview logs a genuine learning entitlement dependency outage without exposing its input',async t=>{
 const logs=[];
 t.mock.method(console,'warn',(...args)=>logs.push(args));
 const env={ACCOUNT_MODE:'single',PREVIEW_OWNER_ID:'fictional-learner',
  PREVIEW_OWNER_EMAIL:'fictional-member@example.invalid',PREVIEW_PASSWORD:'fictional-gate-password',
  PREVIEW_SESSION_SECRET:'fictional-preview-session-long-enough-12345',
  DB:{prepare(){throw Error('private identifier about failing entitlement');}}};
 const token=await createSession(env.PREVIEW_SESSION_SECRET);
 const req=path=>new Request(site+path+'?private=fictional-input',{headers:{cookie:`__Host-psk_preview=${token}`}});
 const paid=await preview.fetch(req('/api/learning/unit/'+studentUnits[1].id),env,{});
 assert.equal(paid.status,503);
 const sample=await preview.fetch(req('/api/learning/unit/'+studentUnits[0].id),env,{});
 assert.equal(sample.status,200);
 const unknown=await preview.fetch(req('/api/learning/unit/not-a-real-unit'),env,{});
 assert.equal(unknown.status,404);
 assert.deepEqual(logs,[['service_unavailable','{"service":"learning","status":503}']]);
});
