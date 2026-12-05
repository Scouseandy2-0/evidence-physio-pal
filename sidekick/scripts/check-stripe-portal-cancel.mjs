#!/usr/bin/env node
// Guarded Stripe portal UI check. No Checkout, Cloudflare, email, or portal settings writes.
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {realpathSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';

const ACCOUNT='acct_1UgcxcJJqY1gvwew', PROFILE='physiosidekick-qa', VERSION='2026-11-18.endive';
const id=x=>typeof x==='string'?x:x?.id;
const prefix=(x,p)=>typeof x==='string'&&x.startsWith(p)&&/^[A-Za-z0-9_]+$/.test(x);
const check=(cond,reason)=>{if(!cond)throw Error(reason);};
const safeMode=x=>x?.livemode===false;
export function exactPrice(list,amount,interval){
 const m=list.filter(x=>safeMode(x)&&x.active===true&&prefix(x.id,'price_')&&
   x.currency==='gbp'&&x.unit_amount===amount&&x.tax_behavior==='inclusive'&&
   x.recurring?.interval===interval&&x.recurring.interval_count===1);
 check(m.length===1,'EXACT_SANDBOX_PRICE_REQUIRED');return m[0].id;
}
export function cliArgs(method,path,params={},key){
 check(['get','post','delete'].includes(method)&&/^\/v1\/(?:[a-z0-9_]+\/)*[A-Za-z0-9_]+(?:\/[A-Za-z0-9_]+)*$/.test(path),'INVALID_REQUEST_SHAPE');
 const args=['--project-name',PROFILE,method,path,'--stripe-version',VERSION];
 if(method!=='get')args.push('--confirm');
 if(key){check(method==='post'&&/^psk-portal-cancel-[a-f0-9]{24}-[a-z0-9-]+$/.test(key),'INVALID_IDEMPOTENCY_KEY');args.push('--idempotency',key);}
 for(const [field,value] of Object.entries(params)){
  check(/^[a-z0-9_\[\]]+$/i.test(field)&&value!==null,'INVALID_REQUEST_SHAPE');args.push('-d',field+'='+String(value));
 }
 return args;
}
function cli(method,path,params,key){
 const env={...process.env,STRIPE_CLI_TELEMETRY_OPTOUT:'1'};
 delete env.STRIPE_API_KEY;delete env.STRIPE_PROJECT_NAME;delete env.STRIPE_CONTEXT;delete env.STRIPE_DEVICE_NAME;
 const r=spawnSync('stripe',cliArgs(method,path,params,key),{encoding:'utf8',stdio:['ignore','pipe','pipe'],env,
   timeout:25000,maxBuffer:3_000_000});
 let body;try{body=JSON.parse(r.stdout??'');}catch{}
 check(r.status===0&&body&&!body.error,'STRIPE_CLI_REQUEST_FAILED');
 return body;
}
const RETURN_URL='https://physiosidekick-preview.theconfidentphysio.workers.dev/#plans';
export function pickConfiguration(list){
 check(Array.isArray(list?.data)&&list.has_more===false,'PORTAL_CONFIGURATION_LIST_INCOMPLETE');
 const eligible=list.data.filter(x=>safeMode(x)&&prefix(x.id,'bpc_')&&x.active===true&&
   x.features?.subscription_cancel?.enabled===true&&x.features.subscription_cancel.mode==='at_period_end'&&
   x.features.subscription_cancel.proration_behavior==='none');
 const defaults=eligible.filter(x=>x.is_default===true);
 check(defaults.length===1||defaults.length===0&&eligible.length===1,'NO_UNAMBIGUOUS_PERIOD_END_SANDBOX_PORTAL');
 return (defaults[0]??eligible[0]).id;
}
export function verifiedUrl(session,customer,configuration){
 check(safeMode(session)&&session.object==='billing_portal.session'&&prefix(session.id,'bps_')&&
   id(session.customer)===customer&&id(session.configuration)===configuration&&session.return_url===RETURN_URL&&
   typeof session.url==='string'&&session.url.length<8192,'UNVERIFIED_PORTAL_SESSION');
 let u;try{u=new URL(session.url);}catch{throw Error('UNVERIFIED_PORTAL_URL');}
 check(u.origin==='https://billing.stripe.com'&&!u.username&&!u.password&&!u.hash&&
  (u.pathname==='/p/session'&&u.searchParams.getAll('secret').length===1&&u.searchParams.get('secret')||
   /^\/p\/session\/[A-Za-z0-9_-]+$/.test(u.pathname)),'UNVERIFIED_PORTAL_URL');
 return u.href;
}
export async function portalCheck({call=cli,note=()=>{},interact,isolated=false,run=randomBytes(12).toString('hex'),preflight=false}={}){
 check(/^[a-f0-9]{24}$/.test(run),'INVALID_RUN');
 let phase='sandbox account',customer,subscription,temporaryPortal,passed=false,reason=null;
 const pending=new Set();
 const get=(path,params)=>call('get',path,params);
 const post=(path,params,key)=>call('post',path,params,'psk-portal-cancel-'+run+'-'+key);
 const tag=x=>x?.metadata?.sidekick_portal_cancel_qa===run;
 const ownsCustomer=x=>safeMode(x)&&prefix(x.id,'cus_')&&tag(x)&&!x.email;
 const ownsSub=x=>safeMode(x)&&prefix(x.id,'sub_')&&tag(x)&&id(x.customer)===customer?.id;
 try{
  check((await get('/v1/account'))?.id===ACCOUNT&&safeMode(await get('/v1/balance')),'WRONG_ACCOUNT_OR_NOT_SANDBOX');
  phase='read-only sandbox catalog and portal check';
  const prices=await get('/v1/prices',{active:true,limit:100});
  check(Array.isArray(prices.data)&&prices.has_more===false,'PRICE_LIST_INCOMPLETE');
  const price=exactPrice(prices.data,799,'month');
  const configs=await get('/v1/billing_portal/configurations',{active:true,limit:100});
  let config;
  if(isolated){
   check(configs.has_more===false&&Array.isArray(configs.data)&&configs.data.length===1,'SANDBOX_PORTAL_BASELINE_CHANGED');
   const base=configs.data[0], cancellation=base.features?.subscription_cancel;
   check(safeMode(base)&&prefix(base.id,'bpc_')&&base.active===true&&base.is_default===true&&
    cancellation?.enabled===false&&cancellation.mode==='at_period_end'&&cancellation.proration_behavior==='none','SANDBOX_PORTAL_BASELINE_CHANGED');
   note('PASS: correct sandbox and price; the existing default portal remains untouched.');
  }else{
   config=pickConfiguration(configs);
   note('PASS: correct sandbox, £7.99 monthly price and existing period-end cancellation configuration.');
  }
  if(preflight)return {passed:true,phase,reason:null,cleanup:[]};
  check(typeof interact==='function','BROWSER_STEP_REQUIRED');
  const metadata={'metadata[sidekick_portal_cancel_qa]':run};
  if(isolated){
   phase='create isolated sandbox portal configuration';
   pending.add('portal configuration');
   const created=await post('/v1/billing_portal/configurations',{
    name:'Sidekick cancellation QA '+run,...metadata,
    'features[subscription_cancel][enabled]':true,
    'features[subscription_cancel][mode]':'at_period_end',
    'features[subscription_cancel][proration_behavior]':'none',
    'features[subscription_cancel][cancellation_reason][enabled]':false,
    // Stripe requires at least two options if this object is sent, even when disabled.
    'features[subscription_cancel][cancellation_reason][options][0]':'too_expensive',
    'features[subscription_cancel][cancellation_reason][options][1]':'missing_features',
    'features[subscription_cancel][cancellation_reason][options][2]':'other',
    'login_page[enabled]':false,
   },'configuration');
   check(safeMode(created)&&created.is_default===false&&prefix(created.id,'bpc_')&&tag(created),'QA_PORTAL_NOT_SCOPED');
   temporaryPortal=created.id;
   pending.delete('portal configuration');
   check(pickConfiguration({data:[created],has_more:false})===temporaryPortal&&
    created.features.subscription_cancel.cancellation_reason?.enabled===false,'QA_PORTAL_NOT_READY');
   config=temporaryPortal;
   note('PASS: isolated test portal has period-end cancellation enabled.');
  }
  phase='disposable sandbox subscriber';
  pending.add('customer');
  const c=await post('/v1/customers',{name:'Fictional Sidekick Portal QA',...metadata},'customer');
  check(ownsCustomer(c),'CUSTOMER_NOT_SCOPED');customer=c;pending.delete('customer');
  const pm=await post('/v1/payment_methods/pm_card_visa/attach',{customer:c.id},'test-method');
  check(safeMode(pm)&&prefix(pm.id,'pm_')&&id(pm.customer)===c.id&&pm.card?.last4==='4242','PAYMENT_METHOD_NOT_SCOPED');
  pending.add('subscription');
  const sub=await post('/v1/subscriptions',{customer:c.id,default_payment_method:pm.id,'items[0][price]':price,
    collection_method:'charge_automatically',payment_behavior:'error_if_incomplete',...metadata},'subscription');
  check(ownsSub(sub),'SUBSCRIPTION_NOT_SCOPED');subscription=sub;pending.delete('subscription');
  const periodEnd=sub.items?.data?.[0]?.current_period_end,invoiceId=id(sub.latest_invoice);
  check(sub.status==='active'&&sub.cancel_at_period_end===false&&sub.cancel_at==null&&sub.items?.data?.length===1&&
   sub.items.data[0].price?.id===price&&Number.isSafeInteger(periodEnd)&&periodEnd>Date.now()/1000&&prefix(invoiceId,'in_'),'FIXTURE_NOT_ACTIVE');
  const invoice=await get('/v1/invoices/'+invoiceId);
  check(safeMode(invoice)&&invoice.status==='paid'&&invoice.amount_paid===799&&invoice.currency==='gbp'&&
   id(invoice.customer)===c.id&&id(invoice.parent?.subscription_details?.subscription??invoice.subscription)===sub.id,'FIXTURE_INVOICE_MISMATCH');
  phase='Stripe portal cancellation';
  const session=await post('/v1/billing_portal/sessions',{customer:c.id,configuration:config,return_url:RETURN_URL,locale:'en-GB'},'portal');
  await interact(verifiedUrl(session,c.id,config));
  const read=await get('/v1/subscriptions/'+sub.id);
  // Stripe Portal may set cancel_at to the paid term end without setting cancel_at_period_end.
  check(ownsSub(read)&&read.id===sub.id&&read.status==='active'&&
   read.cancel_at===periodEnd&&read.items?.data?.length===1&&read.items.data[0].current_period_end===periodEnd&&
   read.items.data[0].price?.id===price&&id(read.latest_invoice)===invoiceId,'PORTAL_STOP_RENEWAL_NOT_CONFIRMED');
  note('PASS: customer portal stopped renewal; Stripe confirmed the subscription stays active through the existing term.');
  note('PASS: no new invoice or immediate cancellation.');
  passed=true;
 }catch(e){reason=/^[A-Z_]+$/.test(e?.message)?e.message:'UNEXPECTED_PROVIDER_OR_RUNTIME_ERROR';}
 finally{
  if(subscription){
   try{
    const read=await get('/v1/subscriptions/'+subscription.id);
    check(ownsSub(read)&&read.id===subscription.id,'CLEANUP_NOT_SCOPED');
    if(read.status!=='canceled'){
     const canceled=await call('delete','/v1/subscriptions/'+read.id);
     check(ownsSub(canceled)&&canceled.id===read.id&&canceled.status==='canceled','CLEANUP_SUBSCRIPTION');
    }
   }catch{pending.add('subscription');}
  }
  if(customer){
   try{
    const read=await get('/v1/customers/'+customer.id);
    check(ownsCustomer(read)&&read.id===customer.id,'CLEANUP_NOT_SCOPED');
    const removed=await call('delete','/v1/customers/'+read.id);
    check(removed.deleted===true&&removed.id===read.id,'CLEANUP_CUSTOMER');
   }catch{pending.add('customer');}
  }
  if(temporaryPortal){
   try{
    const path='/v1/billing_portal/configurations/'+temporaryPortal;
    const owned=x=>safeMode(x)&&x.id===temporaryPortal&&x.is_default===false&&tag(x);
    const read=await get(path);
    check(owned(read),'CLEANUP_PORTAL_NOT_SCOPED');
    const archived=read.active===false?read:await post(path,{active:false},'archive-configuration');
    check(owned(archived)&&archived.active===false,'CLEANUP_PORTAL_UNCONFIRMED');
    note('PASS: isolated sandbox portal configuration deactivated.');
   }catch{pending.add('portal configuration');}
  }
 }
 return {passed:passed&&pending.size===0,phase,reason:reason??(pending.size?'CLEANUP_NOT_CONFIRMED':null),
  cleanup:[...pending],run:pending.size?run:null};
}
async function main(){
 const mode=process.argv[2]??'--preflight';
 check((process.argv.length<=3||process.argv.length===4&&process.argv[3]==='--isolated')&&['--preflight','--run'].includes(mode),'USE_PREFLIGHT_OR_RUN');
 if(mode==='--run')check(process.platform==='darwin'&&process.stdin.isTTY,'RUN_IN_MAC_TERMINAL');
 const interruption=new AbortController(),stop=()=>interruption.abort();
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 try{
  const r=await portalCheck({preflight:mode==='--preflight',isolated:process.argv[3]==='--isolated',note:console.log,interact:async(url)=>{
   check(!interruption.signal.aborted,'BROWSER_STEP_ABORTED');
   check(spawnSync('/usr/bin/open',[url],{stdio:'ignore',timeout:15000}).status===0,'COULD_NOT_OPEN_PORTAL');
   const rl=createInterface({input:process.stdin,output:process.stdout});
   rl.on('SIGINT',stop);
   try{
    console.log('In the sandbox portal, choose Cancel subscription and confirm it ends at the next billing date.');
    console.log('Do not enter email, card details or any other information.');
    const answer=await rl.question('After the portal confirms cancellation, type cancelled (or exit to stop): ',
      {signal:AbortSignal.any([interruption.signal,AbortSignal.timeout(300000)])});
    check(answer.trim().toLowerCase()==='cancelled','BROWSER_STEP_NOT_CONFIRMED');
   }finally{rl.close();}
  }});
  if(r.passed)console.log(mode==='--preflight'?'STRIPE PORTAL PREFLIGHT PASSED. No changes.':
   'STRIPE PORTAL SELF-SERVICE CANCELLATION PASSED. Fixture cleaned up. No real payments or email.');
  else{
   process.exitCode=1;console.log('STOP: '+r.phase+' ('+r.reason+').');
   if(r.cleanup.length)console.log('CLEANUP NEEDS REVIEW: sandbox run '+r.run+' ('+r.cleanup.join(', ')+').');
  }
 }finally{process.off('SIGINT',stop);process.off('SIGTERM',stop);}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href){
 main().catch(e=>{process.exitCode=1;console.error('STOP: '+(/^[A-Z_]+$/.test(e?.message)?e.message:'UNABLE_TO_START_ONLY_SANDBOX'));});
}
