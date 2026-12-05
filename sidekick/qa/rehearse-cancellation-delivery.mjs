// Run only a deterministic fictional rehearsal in a private in-memory database.
import { DatabaseSync } from 'node:sqlite';
import {approvedDraft,makeDispatch} from './dispatch-cancellation-notice.mjs';
import {setupFictionalLedger,createFictionalDelivery,auditFictionalDelivery} from './cancellation-delivery-ledger.mjs';
const assert=(condition)=>{if(!condition)throw Error('FICTIONAL_DELIVERY_ASSERTION_FAILED');};

async function run(mode){
 const db=new DatabaseSync(':memory:');
 try{
  setupFictionalLedger(db);
  const clock=Date.parse('2027-01-03T10:00:00Z'), end=Math.floor(clock/1000)+86400;
  const run='e'.repeat(24);
  // The existing dispatch helper requires a Gmail address; use a hard-coded
  // synthetic value strictly within this no-network fixture.
  const fixtureAddress='synthetic-no-network@gmail.com';
  const subscription='sub_fictional_delivery';
  let simulatedAttempts=0;
  const open=()=>createFictionalDelivery(db,run);
  const buildDispatcher=()=>makeDispatch({run,to:fixtureAddress,end,now:()=>clock,
   readCurrent:async()=>({id:subscription,livemode:false,metadata:{sidekick_qa_run:run},status:'active',
    cancel_at:end,items:{data:[{current_period_end:end}]}}),
   findPending:()=>({fixture_run:run,subscription_id:subscription,status:'pending',scheduled_end:end}),
   send:async()=>{
    const ledger=open();ledger.attempt();
    simulatedAttempts++;
    if(mode==='interrupted')return;
    ledger.recordProviderOutcome(mode==='uncertain'?'uncertain':'accepted');
   }
  });
  const draft=approvedDraft(fixtureAddress,end);
  await buildDispatcher()(draft,subscription);
  let refused=false;
  try{await buildDispatcher()(draft,subscription);}catch(e){refused=e.message==='QA_SEND_ALREADY_ATTEMPTED_DO_NOT_RETRY';}
  assert(refused&&simulatedAttempts===1);
  if(mode==='received')open().recordIndependentReceipt();
  const receipt=auditFictionalDelivery(db,run);
  const expected={received:'received',accepted:'accepted',uncertain:'uncertain',interrupted:'attempted'};
  assert(receipt.status===expected[mode]);
  return receipt;
 }finally{db.close();}
}
const mode=process.argv[2]??'received';
if(process.argv.length>3||!['received','accepted','uncertain','interrupted'].includes(mode)){
 console.error('STOP: expected received, accepted, uncertain or interrupted.');
 process.exitCode=1;
}else{
 try{console.log(JSON.stringify(await run(mode)));}
 catch{console.error('STOP: fictional cancellation delivery proof failed.');process.exitCode=1;}
}
