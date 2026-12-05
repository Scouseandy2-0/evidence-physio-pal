// Optional local QA only: not imported by either Worker build.
import {composeCancellationNotice} from '../worker/billing-cancellation-notices.js';
const guard=(ok,code)=>{if(!ok)throw Error(code);};
const address=/^[A-Za-z0-9._%+-]+@gmail\.com$/i;
export function approvedDraft(to,end){
 guard(typeof to==='string'&&to.length<=100&&address.test(to),'TEST_GMAIL_REQUIRED');
 const notice=composeCancellationNotice(end);
 return {from:'PhysioSidekick <notifications@mail.physiosidekick.com>',to:[to],
  subject:'[TEST] '+notice.subject,
  text:'This is a sandbox test. No real subscription was cancelled and no payment was taken.\n\n'+notice.text};
}
export function makeDispatch({run,to,end,send,readCurrent,findPending,now=()=>Date.now()}){
 guard(/^[a-f0-9]{24}$/.test(run),'INVALID_FIXTURE');
 const expected=approvedDraft(to,end);
 let started=false;
 return async (approved,subscription)=>{
  guard(!started,'QA_SEND_ALREADY_ATTEMPTED');
  guard(JSON.stringify(approved)===JSON.stringify(expected),'APPROVED_DRAFT_CHANGED');
  guard(end>Math.floor(now()/1000),'TEST_TERM_ENDED');
  const current=await readCurrent();
  const row=findPending();
  guard(current?.livemode===false&&current.id===subscription&&current.metadata?.sidekick_qa_run===run&&
   current.status==='active'&&current.cancel_at===end&&current.items?.data?.length===1&&current.items.data[0].current_period_end===end&&
   row?.fixture_run===run&&row.subscription_id===subscription&&row.status==='pending'&&row.scheduled_end===end,
   'VERIFIED_PENDING_CANCELLATION_REQUIRED');
  guard(!started,'QA_SEND_ALREADY_ATTEMPTED');
  started=true;
  return send(expected,'psk-cancellation-notice-qa-'+run);
 };
}
export function resendTransport(key,http=fetch){
 guard(typeof key==='string'&&/^re_[A-Za-z0-9_-]{12,200}$/.test(key),'SENDING_KEY_REQUIRED');
 return async(payload,idempotencyKey)=>{
  let response;
  try{
   response=await http('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':idempotencyKey},
    body:JSON.stringify(payload)});
  }catch{throw Error('RESEND_OUTCOME_UNCERTAIN_DO_NOT_RERUN');}
  if(!response.ok){
   if(response.status>=500||response.status===409)throw Error('RESEND_OUTCOME_UNCERTAIN_DO_NOT_RERUN');
   throw Error('RESEND_SEND_NOT_ACCEPTED_HTTP_'+response.status);
  }
  let data;
  try{data=await response.json();}catch{throw Error('RESEND_OUTCOME_UNCERTAIN_DO_NOT_RERUN');}
  guard(typeof data?.id==='string'&&/^[a-f0-9-]{36}$/i.test(data.id),'RESEND_OUTCOME_UNCERTAIN_DO_NOT_RERUN');
  return {accepted:true};
 };
}
