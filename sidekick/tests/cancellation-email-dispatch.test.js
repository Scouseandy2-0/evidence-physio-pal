import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedDraft,makeDispatch,resendTransport} from '../qa/dispatch-cancellation-notice.mjs';
const run='987654321012345678909876', sub='sub_fixture', to='fictional.test@gmail.com';
const now=Date.parse('2026-12-05T12:00:00Z'),end=Date.parse('2027-01-05T12:00:00Z')/1000;
const draft=approvedDraft(to,end);
function testFixture(){
 const row={fixture_run:run,subscription_id:sub,scheduled_end:end,status:'pending'};
 const current={livemode:false,id:sub,metadata:{sidekick_qa_run:run},status:'active',cancel_at:end,items:{data:[{current_period_end:end}]}};
 const sends=[];
 const dispatch=makeDispatch({run,to,end,findPending:()=>row,readCurrent:async()=>current,now:()=>now,
  send:async(p,k)=>{sends.push([p,k]);return {accepted:true};}});
 return {dispatch,sends,row,current};
}
test('matches the approved test-only draft and claims one attempt across duplicate dispatch',async()=>{
 const f=testFixture();
 const x=await Promise.allSettled([f.dispatch(draft,sub),f.dispatch(draft,sub)]);
 assert.equal(x.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(f.sends.length,1);
 assert.deepEqual(f.sends[0],[draft,'psk-cancellation-notice-qa-'+run]);
 assert.match(draft.subject,/^\[TEST\]/);
 assert.match(draft.text,/5 January 2027.*12:00 GMT/);
 assert.throws(()=>approvedDraft('to@example.invalid',end),/TEST_GMAIL_REQUIRED/);
});
test('a changed approved draft, stale notice or live/foreign provider state cannot send',async()=>{
 const f=testFixture();
 await assert.rejects(f.dispatch({...draft,to:['other@gmail.com']},sub),/APPROVED_DRAFT_CHANGED/);
 f.row.status='withdrawn';
 await assert.rejects(f.dispatch(draft,sub),/VERIFIED_PENDING_CANCELLATION_REQUIRED/);
 f.row.status='pending';
 for(const [key,value] of [['livemode',true],['cancel_at',null],['id','sub_other']]){
  const previous=f.current[key];f.current[key]=value;
  await assert.rejects(f.dispatch(draft,sub),/VERIFIED_PENDING_CANCELLATION_REQUIRED/);
  f.current[key]=previous;
 }
 assert.deepEqual(f.sends,[]);
});
test('Resend transport uses only fixed HTTPS API, plaintext draft and stable idempotency key',async()=>{
 const fn=resendTransport('re_fixture_only_key_123',async(url,init)=>{
  assert.equal(url,'https://api.resend.com/emails');
  assert.equal(init.redirect,'error');
  assert.equal(init.method,'POST');
  assert.equal(init.headers['Idempotency-Key'],'psk-cancellation-notice-qa-'+run);
  assert.deepEqual(JSON.parse(init.body),draft);
  return Response.json({id:'c1fce727-ec17-41d4-9f0f-62a4d95ad874'});
 });
 assert.deepEqual(await fn(draft,'psk-cancellation-notice-qa-'+run),{accepted:true});
});
test('uncertain provider success is written as do-not-rerun, never retried',async()=>{
 const fn=resendTransport('re_fixture_only_key_123',async()=>{throw Error('redacted');});
 let calls=0;const row={fixture_run:run,subscription_id:sub,status:'pending',scheduled_end:end};
 const current={id:sub,livemode:false,status:'active',metadata:{sidekick_qa_run:run},items:{data:[{current_period_end:end}]},cancel_at:end};
 const dispatch=makeDispatch({run,to,end,now:()=>now,findPending:()=>row,readCurrent:async()=>current,
  send:async(...args)=>{calls++;return fn(...args);}});
 await assert.rejects(dispatch(draft,sub),/RESEND_OUTCOME_UNCERTAIN_DO_NOT_RERUN/);
 await assert.rejects(dispatch(draft,sub),/QA_SEND_ALREADY_ATTEMPTED/);
 assert.equal(calls,1);
});
