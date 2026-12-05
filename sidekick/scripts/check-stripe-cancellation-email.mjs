#!/usr/bin/env node
import {randomBytes} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {readFileSync,readdirSync,realpathSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createInterface} from 'node:readline/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import Stripe from 'stripe';
import {billingAPI} from '../worker/billing.js';
import {verifyPendingCancellationNotices} from '../worker/billing-cancellation-notices.js';
import {approvedDraft,makeDispatch,resendTransport} from '../qa/dispatch-cancellation-notice.mjs';

const ACCOUNT='acct_1UgcxcJJqY1gvwew',PROFILE='physiosidekick-qa',VERSION='2026-11-18.endive';
const check=(ok,code)=>{if(!ok)throw Error(code);};
const id=x=>typeof x==='string'?x:x?.id;
const isId=(x,p)=>typeof x==='string'&&x.startsWith(p)&&/^[A-Za-z0-9_]+$/.test(x);
const childEnv=()=>Object.fromEntries(Object.entries(process.env).filter(([name])=>!['STRIPE_API_KEY','STRIPE_PROJECT_NAME','STRIPE_CONTEXT','STRIPE_DEVICE_NAME','PSK_NOTICE_RESEND_KEY','PSK_NOTICE_QA_TO'].includes(name)));
const note=x=>console.log(x);
const eventPath='/api/billing/webhook';
function stripeCall(method,path,params={},key){
 const args=['--project-name',PROFILE,method,path,'--stripe-version',VERSION];
 if(method!=='get')args.push('--confirm');
 if(key)args.push('--idempotency',key);
 for(const [k,v] of Object.entries(params))args.push('-d',k+'='+v);
 const result=spawnSync('stripe',args,{timeout:25000,encoding:'utf8',env:childEnv(),stdio:['ignore','pipe','pipe']});
 let data;try{data=JSON.parse(result.stdout??'');}catch{}
 check(result.status===0&&data&&!data.error,'STRIPE_CLI_REQUEST_FAILED');
 return data;
}
function dbAdapter(sql){
 return {prepare:q=>({bind:(...args)=>({
  first:async()=>sql.prepare(q).get(...args),all:async()=>({results:sql.prepare(q).all(...args)})
 })})};
}
export function buildWebhookHandler(env,client,exactCustomer,exactSub,run){
 return async (raw,signature)=>{
  let event;try{event=JSON.parse(raw);}catch{return new Response(null,{status:400});}
  // Skip other account activity locally without storing or printing any details.
  const o=event?.data?.object;
  if(!exactCustomer()||!exactSub()||event.type!=='customer.subscription.updated'||
   event.livemode!==false||o?.metadata?.sidekick_qa_run!==run||id(o.customer)!==exactCustomer()||o.id!==exactSub()){
   return new Response(null,{status:204});
  }
  return billingAPI(new Request('http://127.0.0.1'+eventPath,{method:'POST',body:raw,headers:{'stripe-signature':signature??''}}),env,()=>client);
 };
}
async function startListener(server,signal){
 const addr=server.address();
 const listener=spawn('stripe',['--project-name',PROFILE,'listen','--events','customer.subscription.updated','--events-from','@self',
  '--forward-to','http://127.0.0.1:'+addr.port+eventPath],{env:childEnv(),stdio:['ignore','pipe','pipe']});
 try{
  const secret=await new Promise((resolve,reject)=>{
   let capture='';
   const timer=setTimeout(()=>finish(Error('STRIPE_LISTENER_READY_TIMEOUT')),30000);
   const finish=(error,secret)=>{
    clearTimeout(timer);signal.removeEventListener('abort',abort);
    listener.stdout.off('data',read);listener.stderr.off('data',read);
    listener.off('error',bad);listener.off('exit',bad);
    listener.stdout.resume();listener.stderr.resume();
    listener.on('error',()=>{});
    if(error)reject(error);else resolve(secret);
   };
   const bad=()=>finish(Error('STRIPE_LISTENER_NOT_AVAILABLE'));
   const abort=()=>finish(Error('INTERRUPTED'));
   const read=chunk=>{
    capture=(capture+String(chunk)).slice(-10000);
    const match=capture.replace(/\x1b\[[0-9;]*m/g,'').match(/webhook signing secret is\s+(whsec_[A-Za-z0-9_-]+)/i);
    if(match&&/Ready!/i.test(capture))finish(null,match[1]);
   };
   listener.stdout.on('data',read);listener.stderr.on('data',read);
   listener.once('error',bad);listener.once('exit',bad);
   if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});
  });
  return {secret,listener};
 }catch(e){listener.kill();throw e;}
}
async function main(){
 const mode=process.argv[2]??'--dry-run';
 check(process.argv.length<=3&&['--dry-run','--send'].includes(mode),'USE_DRY_RUN_OR_SEND');
 check(process.platform==='darwin'&&process.stdin.isTTY,'RUN_IN_MAC_TERMINAL');
 const send=mode==='--send';
 const to=process.env.PSK_NOTICE_QA_TO, key=process.env.PSK_NOTICE_RESEND_KEY;
 delete process.env.PSK_NOTICE_RESEND_KEY;delete process.env.PSK_NOTICE_QA_TO;
 const transport=send?resendTransport(key):null;
 if(send)approvedDraft(to,Math.floor(Date.now()/1000)+86400);
 const abort=new AbortController(),stop=()=>abort.abort();
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 const run=randomBytes(12).toString('hex');
 const get=(p,data)=>stripeCall('get',p,data),post=(p,data,k)=>stripeCall('post',p,data,'psk-cancel-email-'+run+'-'+k);
 const owns=x=>x?.livemode===false&&x.metadata?.sidekick_qa_run===run;
 const pending=new Set();
 let customer,sub,server,listener,sql,result,phase='sandbox account';
 const active=()=>check(!abort.signal.aborted,'INTERRUPTED');
 try{
  check(get('/v1/account').id===ACCOUNT&&get('/v1/balance').livemode===false,'WRONG_ACCOUNT_OR_NOT_SANDBOX');
  phase='sandbox prices';
  const prices=get('/v1/prices',{active:true,limit:100});
  check(prices.has_more===false&&Array.isArray(prices.data),'PRICE_LIST_INCOMPLETE');
  const price=(amount,interval)=>{
   const found=prices.data.filter(p=>p.livemode===false&&p.active===true&&p.tax_behavior==='inclusive'&&
    p.currency==='gbp'&&p.unit_amount===amount&&p.recurring?.interval===interval&&p.recurring.interval_count===1&&isId(p.id,'price_'));
   check(found.length===1,'EXACT_SANDBOX_PRICE_REQUIRED');return found[0].id;
  };
  const monthly=price(799,'month'),annual=price(7900,'year');
  active();phase='isolated signed webhook listener';
  sql=new DatabaseSync(':memory:');
  const migrations=new URL('../drizzle/',import.meta.url);
  for(const file of readdirSync(migrations).filter(x=>x.endsWith('.sql')&&!x.startsWith('0009')).sort()){
   sql.exec(readFileSync(new URL(file,migrations),'utf8'));
  }
  sql.exec(readFileSync(new URL('../qa/billing-cancellation-notice-schema.sql',import.meta.url),'utf8'));
  const env={DB:dbAdapter(sql),STRIPE_MODE:'test',STRIPE_ACCOUNT_ID:ACCOUNT,STRIPE_SECRET_KEY:'rk_test_local_cli_adapter',
   STRIPE_PLUS_MONTHLY_PRICE:monthly,STRIPE_PLUS_ANNUAL_PRICE:annual,STRIPE_PORTAL_CONFIGURATION:'bpc_not_used_local_only',
   PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',STRIPE_BILLING_NOTICE_QA:'true',STRIPE_BILLING_NOTICE_QA_RUN:run};
  const client={webhooks:Stripe.webhooks,accounts:{retrieve:async()=>get('/v1/account')},
   subscriptions:{list:async({customer:c})=>{
    check(c===customer?.id,'WRONG_FIXTURE_CUSTOMER');
    return get('/v1/subscriptions',{customer:c,status:'all',limit:20,'expand[0]':'data.latest_invoice'});
   }}};
  const incoming=buildWebhookHandler(env,client,()=>customer?.id,()=>sub?.id,run);
  server=createServer(async(req,res)=>{
   if(req.method!=='POST'||req.url!==eventPath){res.writeHead(404).end();return;}
   try{
    let size=0,parts=[];
    for await(const part of req){
     size+=part.length;
     if(size>1048576){res.writeHead(413).end();return;}
     parts.push(part);
    }
    const response=await incoming(Buffer.concat(parts).toString('utf8'),req.headers['stripe-signature']);
    res.writeHead(response.status).end();
   }catch{res.writeHead(500).end();}
  });
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  const started=await startListener(server,abort.signal);
  listener=started.listener;env.STRIPE_WEBHOOK_SECRET=started.secret;
  note('PASS: exact Stripe sandbox, prices and private signed webhook listener.');
  active();phase='create fictional subscriber';
  const metadata={'metadata[sidekick_qa_run]':run};
  pending.add('customer');
  const c=post('/v1/customers',{name:'Fictional Sidekick cancellation email QA',...metadata},'customer');
  check(owns(c)&&isId(c.id,'cus_')&&!c.email,'UNVERIFIED_FIXTURE_CUSTOMER');
  customer=c;pending.delete('customer');
  const pm=post('/v1/payment_methods/pm_card_visa/attach',{customer:c.id},'card');
  check(pm.livemode===false&&isId(pm.id,'pm_')&&id(pm.customer)===c.id&&pm.card?.last4==='4242','UNVERIFIED_TEST_PAYMENT_METHOD');
  pending.add('subscription');
  const s=post('/v1/subscriptions',{customer:c.id,default_payment_method:pm.id,'items[0][price]':monthly,
   payment_behavior:'error_if_incomplete',collection_method:'charge_automatically',...metadata},'subscription');
  check(owns(s)&&isId(s.id,'sub_')&&id(s.customer)===c.id,'UNVERIFIED_FIXTURE_SUBSCRIPTION');
  sub=s;pending.delete('subscription');
  const end=s.items?.data?.[0]?.current_period_end,invoice=id(s.latest_invoice);
  check(s.status==='active'&&s.cancel_at==null&&s.cancel_at_period_end===false&&s.items.data.length===1&&
   s.items.data[0].price?.id===monthly&&Number.isSafeInteger(end)&&end>Date.now()/1000&&isId(invoice,'in_'),'UNVERIFIED_PAID_TERM');
  const inv=get('/v1/invoices/'+invoice);
  check(inv.livemode===false&&inv.status==='paid'&&inv.currency==='gbp'&&inv.amount_paid===799&&
   id(inv.customer)===c.id&&id(inv.parent?.subscription_details?.subscription??inv.subscription)===s.id,'UNVERIFIED_PAID_INVOICE');
  sql.prepare('INSERT INTO memberships(owner_id,stripe_customer_id)VALUES(?,?)').run('billing-qa-'+run,c.id);
  const draft=send?approvedDraft(to,end):null;
  if(send){
   phase='approve exact test email';
   note('From: '+draft.from+'\nTo: '+draft.to[0]+'\nSubject: '+draft.subject+'\n\n'+draft.text+'\n');
   const rl=createInterface({input:process.stdin,output:process.stdout});
   rl.on('SIGINT',stop);
   try{
    check((await rl.question('Type SEND TEST to approve this exact email to your inbox: ',
     {signal:AbortSignal.any([abort.signal,AbortSignal.timeout(300000)])})).trim()==='SEND TEST','EMAIL_NOT_APPROVED');
   }finally{rl.close();}
  }
  active();phase='Stripe test cancellation and signed webhook';
  const canceled=post('/v1/subscriptions/'+s.id,{cancel_at_period_end:true},'cancel-at-period-end');
  check(owns(canceled)&&canceled.id===s.id&&id(canceled.customer)===c.id&&canceled.status==='active'&&canceled.cancel_at===end,'STRIPE_DID_NOT_SCHEDULE_CANCELLATION');
  const source=()=>sql.prepare("SELECT * FROM billing_cancel_notices WHERE fixture_run=? AND subscription_id=? AND status='pending'").all(run,s.id);
  for(let attempt=0;attempt<45&&!source().length;attempt++){
   active();check(listener.exitCode===null,'STRIPE_LISTENER_EXITED');await sleep(1000);
  }
  const findPending=()=>{const x=source();check(x.length===1&&x[0].scheduled_end===end,'EXACT_SIGNED_WEBHOOK_NOTICE_MISSING');return x[0];};
  findPending();
  note('PASS: real sandbox cancellation reached the local signed webhook and queued exactly one notice.');
  active();phase=send?'automatic Resend dispatch':'dry-run notice render';
  if(send){
   const dispatch=makeDispatch({run,to,end,send:transport,findPending,readCurrent:()=>get('/v1/subscriptions/'+s.id)});
   check((await dispatch(draft,s.id)).accepted,'RESEND_SEND_NOT_CONFIRMED');
   note('PASS: Resend accepted exactly one triggered test email. Check your Gmail Inbox for delivery.');
  }else{
   check((await verifyPendingCancellationNotices(env)).verified===1&&
    (await verifyPendingCancellationNotices(env)).verified===0,'NOTICE_DRY_RUN_NOT_CONFIRMED');
   note('PASS: queued notice rendered once. No email sent.');
  }
  result=send?'STRIPE-TO-CANCELLATION EMAIL SANDBOX PASSED (provider accepted; inbox verification pending).':
   'STRIPE-TO-CANCELLATION NOTICE DRY RUN PASSED (no email sent).';
 }catch(e){
  const reason=/^[A-Z0-9_]+$/.test(e?.message)?e.message:'UNEXPECTED_LOCAL_OR_PROVIDER_FAILURE';
  process.exitCode=1;note('STOP: '+phase+' ('+reason+').');
 }finally{
  listener?.kill();
  server?.closeAllConnections();server?.close();
  if(sub){
   try{
    const path='/v1/subscriptions/'+sub.id, current=get(path);
    check(owns(current)&&current.id===sub.id&&id(current.customer)===customer.id,'UNSAFE_CLEANUP');
    const gone=current.status==='canceled'?current:stripeCall('delete',path);
    check(owns(gone)&&gone.id===sub.id&&gone.status==='canceled','SUBSCRIPTION_CLEANUP_UNCONFIRMED');
   }catch{pending.add('subscription');}
  }
  if(customer){
   try{
    const path='/v1/customers/'+customer.id,current=get(path);
    check(owns(current)&&current.id===customer.id&&!current.email,'UNSAFE_CLEANUP');
    const gone=stripeCall('delete',path);
    check(gone.id===customer.id&&gone.deleted===true,'CUSTOMER_CLEANUP_UNCONFIRMED');
   }catch{pending.add('customer');}
  }
  sql?.close();
  process.off('SIGINT',stop);process.off('SIGTERM',stop);
  if(pending.size){
   process.exitCode=1;note('CLEANUP NEEDS REVIEW: sandbox run '+run+' ('+[...pending].join(', ')+').');
  }else if(result)note(result+' Fixture cleaned up. No real payments.');
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href){
 main().catch(e=>{process.exitCode=1;note('STOP: '+(/^[A-Z0-9_]+$/.test(e?.message)?e.message:'UNABLE_TO_START'));});
}
