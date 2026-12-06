#!/usr/bin/env node
import Stripe from 'stripe';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createInterface} from 'node:readline/promises';
import {setTimeout as sleep} from 'node:timers/promises';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
const ACCOUNT='acct_1UgcxcJJqY1gvwew', CF_ACCOUNT='671951196d158c64338d275cbf853653';
const API_VERSION='2026-11-18.endive', WRANGLER='wrangler@4.170.0';
const EVENT_TYPES=['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created',
 'customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused','customer.subscription.resumed',
 'invoice.paid','invoice.payment_failed','charge.dispute.created','charge.refunded','radar.early_fraud_warning.created'];
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const PERSONAL_DBS=new Set(['c8e0f027-6af8-420a-891d-5a6bd80b1fbd','4ba4483b-fd98-4b1b-84d6-269021c1d895']);
const keyPattern=/^rk_test_[A-Za-z0-9]{10,}$/;
const hex=n=>randomBytes(n).toString('hex');
const check=(p,msg)=>{if(!p)throw new Error(msg);};
const id=x=>typeof x==='string'?x:x?.id;
const prefix=(value,marker)=>typeof value==='string'&&value.startsWith(marker)&&/^[A-Za-z0-9_]+$/.test(value);
const note=s=>process.stdout.write(s+'\n');
function stopStatus(e){
 const count=Number(e?.statusCode);
 // Do not emit arbitrary upstream messages, which can contain a key or a session URL.
 return Number.isInteger(count)?' (provider HTTP '+count+')':'';
}

export function fixtureNames(run) {
 check(typeof run==='string'&&/^[a-f0-9]{24}$/.test(run),'Invalid run ID.');
 const worker='physiosidekick-billing-qa-'+run.slice(0,12);
 return {worker,db:worker+'-db',origin:'https://'+worker+'.theconfidentphysio.workers.dev'};
}
export function validatedPrice(list,amount,interval){
 const matches=list.filter(p=>p.active===true&&p.livemode===false&&p.currency==='gbp'&&p.unit_amount===amount&&
  p.recurring?.interval===interval&&p.recurring?.interval_count===1&&p.tax_behavior==='inclusive'&&prefix(p.id,'price_'));
 check(matches.length===1,'Need exactly one matching active test '+interval+' price.');
 return matches[0].id;
}
export function correctSandbox(account,balance){return account?.id===ACCOUNT&&balance?.livemode===false;}
export function selectFixturePortal(list){
 const usable=list.filter(p=>p.active===true&&p.livemode===false&&prefix(p.id,'bpc_')&&
  p.features?.invoice_history?.enabled===true&&p.features?.payment_method_update?.enabled===true);
 const owned=usable.find(p=>/^[a-f0-9]{24}$/.test(p.metadata?.sidekick_qa_run??''));
 return owned??usable.find(p=>p.is_default===true)??null;
}
export function checkoutFailure(result,label='Checkout'){
 const phase=new Set(['membership_storage','account','price','customer','subscription_lookup','checkout','portal']);
 const allowedTypes=new Set(['StripePermissionError','StripeAuthenticationError','StripeInvalidRequestError','StripeIdempotencyError',
  'StripeConnectionError','StripeAPIError','StripeRateLimitError','StripeCardError','internal']);
 const allowedParams=new Set(['integration_identifier','expires_at','billing_mode','subscription_data',
  'subscription_data[billing_mode]','subscription_data[billing_mode][type]','line_items','customer','configuration','price']);
 const allowedCodes=new Set(['parameter_unknown','parameter_missing','resource_missing','parameter_invalid_integer',
  'api_key_expired','account_invalid','idempotency_key_in_use','payment_method_unactivated','checkout_session_expired']);
 const diag=result.data?.diagnostic??{};
 const fields=[];
 if(phase.has(diag.phase))fields.push(diag.phase);
 if(allowedTypes.has(diag.type))fields.push(diag.type);
 if(Number.isInteger(diag.httpStatus)&&diag.httpStatus>=400&&diag.httpStatus<=599)fields.push('Stripe HTTP '+diag.httpStatus);
 if(allowedCodes.has(diag.code))fields.push(diag.code);
 if(allowedParams.has(diag.param))fields.push(diag.param);
 return 'Hosted '+label+' HTTP '+result.status+(fields.length?' ('+fields.join(', ')+')':
  result.status===200?' (URL was not a recognised Stripe test Checkout)':' (no provider diagnosis)');
}

export function verifiedPortalUrl(result,customer){
 const body=result?.data;
 if(result?.status!==200||body?.sandboxVerified!==true||!prefix(customer,'cus_')||body.customer!==customer||
   typeof body.url!=='string'||body.url.length>8192)return null;
 let u;try{u=new URL(body.url);}catch{return null;}
 if(u.origin!=='https://billing.stripe.com'||u.username||u.password)return null;
 // Stripe documents both a session resource and an opaque URL. The trusted
 // server receipt above verifies mode/customer; do not infer them from the path.
 const queryForm=u.pathname==='/p/session'&&u.searchParams.getAll('secret').length===1&&Boolean(u.searchParams.get('secret'));
 const pathForm=/^\/p\/session\/[A-Za-z0-9_-]+$/.test(u.pathname);
 return queryForm||pathForm?u.href:null;
}
// The opaque hosted URL is not a sandbox identifier. Stripe's authenticated
// Checkout object must independently bind it to this test-only fixture.
function providerCheckoutUrl(text){
 if(typeof text!=='string'||text.length===0||text.length>8192)return null;
 let url;try{url=new URL(text);}catch{return null;}
 return url.origin==='https://checkout.stripe.com'&&!url.username&&!url.password&&url.pathname!=='/'?url.href:null;
}
export function providerOpenCheckout(list, candidate, customer, origin){
 const url=providerCheckoutUrl(candidate);
 if(!url||!prefix(customer,'cus_'))return null;
 const matches=list.filter(session=>session.livemode===false&&prefix(session.id,'cs_')&&
  !session.id.startsWith('cs_live_')&&id(session.customer)===customer&&session.mode==='subscription'&&
  session.status==='open'&&session.currency==='gbp'&&session.amount_total===7900&&
  session.success_url===origin+'/#plans'&&session.cancel_url===origin+'/#plans'&&
  providerCheckoutUrl(session.url)===url);
 return matches.length===1?{sessionId:matches[0].id,url}:null;
}
export function createWorkerConfig(run, dbId, deadline, monthly, annual, portal, portalOnly=false){
 const n=fixtureNames(run);
 check(UUID.test(dbId)&&!PERSONAL_DBS.has(dbId),'Invalid disposable database ID.');
 check(Number.isSafeInteger(deadline)&&deadline>0,'Invalid deadline.');
 check(prefix(monthly,'price_')&&prefix(annual,'price_')&&prefix(portal,'bpc_'),'Invalid Stripe sandbox catalog.');
 return {name:n.worker,account_id:CF_ACCOUNT,main:resolve(ROOT,'qa/stripe-hosted-entry.js'),
  compatibility_date:'2026-11-30',compatibility_flags:['nodejs_compat'],workers_dev:true,preview_urls:false,
  observability:{enabled:false},d1_databases:[{binding:'DB',database_name:n.db,database_id:dbId}],
  vars:{QA_MODE:'stripe-hosted-fixture-v1',QA_PORTAL_ONLY:String(portalOnly),QA_ORIGIN:n.origin,QA_RUN_ID:run,QA_DEADLINE_MS:String(deadline),
   ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'unused-fixture-admin',STRIPE_MODE:'test',STRIPE_ACCOUNT_ID:ACCOUNT,
   STRIPE_PLUS_MONTHLY_PRICE:monthly,STRIPE_PLUS_ANNUAL_PRICE:annual,STRIPE_PORTAL_CONFIGURATION:portal,
   PLUS_BILLING_ENABLED:'true',PLUS_MERCHANT_READY:'true'}};
}
async function hiddenKey(){
 const existing=process.env.PSK_HOSTED_STRIPE_KEY?.trim();
 if(existing){delete process.env.PSK_HOSTED_STRIPE_KEY;return existing;}
 check(process.stdin.isTTY,'Run this directly in Terminal to enter a sandbox key securely.');
 const r=createInterface({input:process.stdin,output:process.stdout,terminal:false});
 check(spawnSync('stty',['-echo'],{stdio:'inherit'}).status===0,'Secure Terminal input unavailable.');
 try{return (await r.question('Restricted Stripe sandbox key (hidden): ')).trim();}
 finally{spawnSync('stty',['echo'],{stdio:'inherit'});r.close();note('');}
}
async function question(message, interrupted){
 const r=createInterface({input:process.stdin,output:process.stdout,terminal:false});
 try{return (await r.question(message,{signal:AbortSignal.any([interrupted,AbortSignal.timeout(20*60*1000)])})).trim();}
 finally{r.close();}
}
function wrangler(config,args,phase){
 // Wrangler 4.170 emits d1 list --json through logger.log; error-only
 // logging discards the JSON while the command still exits successfully.
 const e={...process.env,CLOUDFLARE_ACCOUNT_ID:CF_ACCOUNT,CI:'true',NO_COLOR:'1',
  WRANGLER_SEND_METRICS:'false',WRANGLER_LOG:args.includes('--json')?'log':'error'};
 delete e.PSK_HOSTED_STRIPE_KEY;delete e.STRIPE_SECRET_KEY;delete e.STRIPE_API_KEY;
 const r=spawnSync('npm',['exec','--yes','--package',WRANGLER,'--','wrangler',...args,'--config',config],
  {cwd:ROOT,env:e,encoding:'utf8',maxBuffer:1024*1024,timeout:120000});
 check(r.status===0,'Cloudflare step failed: '+phase+'. Check Wrangler sign-in and permissions.');
 return r.stdout;
}
function stripeCliGet(resource,params=[]){
 const env={...process.env}; delete env.STRIPE_API_KEY; delete env.STRIPE_SECRET_KEY; delete env.PSK_HOSTED_STRIPE_KEY;
 const r=spawnSync('stripe',['get',resource,'--project-name','physiosidekick-qa',...params],
  {env,encoding:'utf8',maxBuffer:1024*1024,timeout:20000});
 check(r.status===0,'Stripe CLI sandbox profile unavailable. Sign in to the existing sandbox profile and retry.');
 try{return JSON.parse(r.stdout);}catch{throw Error('The Stripe CLI response was not recognised.');}
}
export function parseD1List(stdout){
 check(typeof stdout==='string'&&stdout.trim().length>0,
  'Wrangler returned no database listing. Check the named Cloudflare account in Wrangler.');
 let list;
 try{list=JSON.parse(stdout);}catch{throw Error('Wrangler did not return a JSON database listing. No resources were changed by this check.');}
 check(Array.isArray(list)&&list.every(x=>x&&typeof x.name==='string'&&UUID.test(x.uuid??'')),
  'Wrangler returned an unexpected database listing.');
 return list;
}
function d1List(config){
 return parseD1List(wrangler(config,['d1','list','--json'],'list databases'));
}
async function main(){
 const mode=process.argv[2]??'--help';
 if(mode==='--help'){note('Use --preflight (read only), --dry-run (local build only); --run (full disposable hosted sandbox) or --portal-only (no payment).');return;}
 check(['--preflight','--dry-run','--run','--portal-only'].includes(mode)&&process.argv.length===3,'Unknown option.');
 const portalOnly=mode==='--portal-only';
 const run=hex(12), name=fixtureNames(run);
 let phase='initial safety checks', stripe, endpoint, portal, sessionId, dbId, deploymentStarted=false, completed=false;
 let dbCreationTried=false, checkoutAttempted=false, portalCustomerId;
 const dir=await mkdtemp(join(tmpdir(),'sidekick-hosted-billing-'));
 const conf=join(dir,'wrangler.json'), secretFile=join(dir,'secrets.json'), schema=join(dir,'schema.sql');
 const localWrite=(path,data)=>writeFile(path,data,{mode:0o600});
 const cleanPoint={name:name.worker,account_id:CF_ACCOUNT,main:resolve(ROOT,'qa/stripe-hosted-entry.js'),
  compatibility_date:'2026-11-30',compatibility_flags:['nodejs_compat'],workers_dev:true,preview_urls:false};
 const cleanupErrors=[];
 const interruption=new AbortController();
 const interrupt=()=>interruption.abort();
 process.on('SIGINT',interrupt);
 process.on('SIGTERM',interrupt);
 const notInterrupted=()=>check(!interruption.signal.aborted,'Stopped; cleaning up isolated resources.');
 const cleanup=async(label,fn)=>{try{await fn();}catch{cleanupErrors.push(label);}};
 const fixtureCustomerId=()=>{
  const sql="SELECT stripe_customer_id FROM memberships WHERE owner_id = 'billing-qa-"+run+"'";
  const result=JSON.parse(wrangler(conf,['d1','execute','DB','--remote','--json','--command',sql],
    'read only the isolated fixture customer'));
  check(Array.isArray(result)&&Array.isArray(result[0]?.results)&&result[0].results.length<=1,
    'Fixture customer readback unavailable.');
  const value=result[0].results[0]?.stripe_customer_id;
  if(value==null)return null;
  check(prefix(value,'cus_'),'Unexpected fixture customer ID.');
  return value;
 };

 try {
  await localWrite(conf,JSON.stringify(cleanPoint));
  if(mode==='--dry-run'){
   const config=createWorkerConfig(run,'11111111-1111-4111-8111-111111111111',Date.now()+3600000,'price_dummyMonthly','price_dummyAnnual','bpc_dummy');
   await localWrite(conf,JSON.stringify(config));
   wrangler(conf,['deploy','--dry-run','--outdir',join(dir,'out')],'local bundle only');
   note('HOSTED QA BUILD VERIFIED: local dry run only; no Stripe or Cloudflare resources changed.');
   return;
  }
  if(mode==='--preflight'){
   phase='Stripe CLI account check';
   const account=stripeCliGet('/v1/account');
   check(account?.id===ACCOUNT,'This CLI profile is not the expected PhysioSidekick sandbox.');
   check(correctSandbox(account,stripeCliGet('/v1/balance')),'Stripe CLI did not confirm test mode.');
   const rows=stripeCliGet('/v1/prices',['-d','active=true','-d','limit=100']);
   check(!rows.has_more,'Too many prices to safely auto-select.');
   validatedPrice(rows.data,799,'month');validatedPrice(rows.data,7900,'year');
   note('PASS: exact Stripe sandbox and both test prices.');
   phase='Cloudflare account check';
   check(!d1List(conf).some(d=>d.name===name.db),'Disposable D1 name collision.');
   note('HOSTED STRIPE PREFLIGHT PASSED: correct sandbox, catalog and Cloudflare access. No resources changed.');
   return;
  }
  const key=await hiddenKey();notInterrupted();
  check(keyPattern.test(key),'Refusing anything except a restricted Stripe test key.');
  stripe=new Stripe(key,{apiVersion:API_VERSION,maxNetworkRetries:1,timeout:10000});
  phase='Stripe account check';
  const account=await stripe.accounts.retrieve();
  check(account.id===ACCOUNT,'This key is not for the existing PhysioSidekick sandbox.');
  check(correctSandbox(account,await stripe.balance.retrieve()),'Stripe did not verify sandbox mode.');
  phase='Stripe catalog check';
  const results=await stripe.prices.list({active:true,limit:100});
  check(!results.has_more,'Too many prices to safely auto-select the sandbox catalog.');
  const monthly=validatedPrice(results.data,799,'month'),annual=validatedPrice(results.data,7900,'year');
  note('PASS: exact Stripe sandbox; £7.99 monthly and £79 annual catalog.');
  phase='Cloudflare account check';
  const initialDb=d1List(conf);
  check(!initialDb.some(d=>d.name===name.db),'Disposable D1 name collision.');
  note('PASS: pinned Cloudflare account reachable; disposable DB name unused.');
  check(process.stdin.isTTY&&process.platform==='darwin','Use a Mac Terminal for the sandbox browser check.');
  const marker=hex(32),controller=hex(32);
  const appApi=async(path,method='GET',body,authenticated=true)=>{
   const headers={Origin:name.origin};
   if(authenticated)headers.Authorization='Bearer '+controller;
   const options={method,headers,signal:AbortSignal.timeout(15000),redirect:'error'};
   if(body!==undefined){headers['Content-Type']='application/json';options.body=JSON.stringify(body);}
   const r=await fetch(name.origin+path,options);
   let data;try{data=await r.json();}catch{data=null;}
   return {status:r.status,data};
  };
  const absent=await fetch(name.origin+'/',{signal:AbortSignal.timeout(10000),redirect:'error'});
  check(absent.status===404,'Disposable Worker URL is not unused; stopping.');
  notInterrupted();phase='sandbox portal read-only check';
  const portals=await stripe.billingPortal.configurations.list({active:true,limit:100});
  check(!portals.has_more,'Too many portal configurations to pick safely.');
  portal=selectFixturePortal(portals.data);
  check(portal,'No reusable sandbox portal with invoices and payment updates enabled. No resources created.');
  note('PASS: reusing an active sandbox portal; its configuration will not be changed.');
  if(!portalOnly){
   notInterrupted();phase='temporary sandbox webhook setup';
   endpoint=await stripe.webhookEndpoints.create({url:name.origin+'/api/billing/webhook',enabled_events:EVENT_TYPES,
     api_version:API_VERSION,description:'Disposable PhysioSidekick hosted billing QA',metadata:{sidekick_qa_run:run}},
     {idempotencyKey:'sidekick-hosted-endpoint-'+run});
   check(endpoint.livemode===false&&prefix(endpoint.id,'we_')&&endpoint.url===name.origin+'/api/billing/webhook'&&
     /^whsec_[A-Za-z0-9]+$/.test(endpoint.secret??''),'Could not confirm isolated sandbox webhook.');
  }
  notInterrupted();phase='disposable Cloudflare database creation';
  dbCreationTried=true;
  wrangler(conf,['d1','create',name.db],'create disposable database');
  const a=d1List(conf).filter(d=>d.name===name.db);
  check(a.length===1&&UUID.test(a[0].uuid??'')&&!PERSONAL_DBS.has(a[0].uuid),'Could not identify the new disposable DB.');
  dbId=a[0].uuid;
  await localWrite(conf,JSON.stringify(createWorkerConfig(run,dbId,Date.now()+3*3600000,monthly,annual,portal.id,portalOnly)));
  let sql=(await readFile(resolve(ROOT,'drizzle/0001_clean_lilith.sql'),'utf8'))+
    "\n"+(await readFile(resolve(ROOT,'drizzle/0003_accounts.sql'),'utf8'))+
    "\nCREATE TABLE billing_qa_guard (run_id TEXT PRIMARY KEY, marker TEXT NOT NULL);\n"+
    "INSERT INTO billing_qa_guard VALUES ('"+run+"','"+marker+"');\n"+
    // This isolated controller never signs in. Supply a fixture-only row with
    // unusable password fields for the real active-account write guard.
    "INSERT INTO accounts (id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) "+
      "VALUES ('billing-qa-"+run+"','billing-fixture@example.invalid','Billing fixture','member','disabled-fixture-login','unused',0,1,1);\n";
  if(portalOnly){
    phase='create one fictional sandbox customer (no subscription)';
    const customer=await stripe.customers.create({metadata:{sidekick_qa_run:run}},
      {idempotencyKey:'sidekick-portal-only-'+run});
    check(customer.livemode===false&&prefix(customer.id,'cus_')&&customer.metadata?.sidekick_qa_run===run,
      'Stripe did not confirm the fictional sandbox customer.');
    portalCustomerId=customer.id;
    sql+="INSERT INTO memberships (owner_id, stripe_customer_id) VALUES ('billing-qa-"+run+"', '"+portalCustomerId+"');\n";
  }
  await localWrite(schema,sql);
  wrangler(conf,['d1','execute','DB','--remote','--file',schema,'--yes'],'seed isolated billing tables');
  await rm(schema);
  notInterrupted();phase='disposable Worker deployment';
  await localWrite(secretFile,JSON.stringify({STRIPE_SECRET_KEY:key,STRIPE_WEBHOOK_SECRET:endpoint?.secret??('whsec_'+hex(32)),
    QA_CONTROLLER_TOKEN:controller,QA_DB_MARKER:marker}));
  deploymentStarted=true;
  try{wrangler(conf,['deploy','--secrets-file',secretFile],'deploy isolated test Worker');}
  finally{await rm(secretFile,{force:true});}
  notInterrupted();phase='hosted fixture guards';
  let before;for(let i=0;i<8;i++){try{before=await appApi('/api/membership');if(before.status===200)break;}catch{}await sleep(3000);}
  check(before?.status===200&&before.data?.kind==='free','Hosted fixture is not ready and Free.');
  check((await appApi('/api/billing/checkout','POST',{interval:'annual'},false)).status===404,'Unauthenticated Checkout did not refuse.');
  check((await appApi('/api/billing/webhook','POST',{},false)).status===404,'Unsigned webhook did not refuse.');
  check((await appApi('/api/billing/portal','POST',{},false)).status===404,'Unauthenticated portal did not refuse.');
  if(!portalOnly){
   phase='hosted annual Checkout';
   checkoutAttempted=true;
   const q=await appApi('/api/billing/checkout','POST',{interval:'annual'});
   check(q.status===200,checkoutFailure(q));
   check(providerCheckoutUrl(q.data?.url),'Hosted Checkout HTTP 200 did not contain a Stripe-hosted HTTPS link.');
   phase='sandbox Checkout provider match';
   const custId=fixtureCustomerId();
   check(custId,'A Checkout response arrived but the disposable customer was not recorded.');
   const customer=await stripe.customers.retrieve(custId);
   check(customer.livemode===false&&customer.metadata?.sidekick_qa_run===run,'Stripe customer does not match the sandbox fixture.');
   const sessions=await stripe.checkout.sessions.list({customer:custId,limit:20});
   check(!sessions.has_more,'Too many Checkout sessions for the disposable customer.');
   const matched=providerOpenCheckout(sessions.data,q.data?.url,custId,name.origin);
   check(matched,'Stripe did not confirm the exact returned link as this fixture’s open £79 test Checkout.');
   sessionId=matched.sessionId;
   const next=matched.url;
   const lines=await stripe.checkout.sessions.listLineItems(sessionId,{limit:5});
   check(!lines.has_more&&lines.data.length===1&&lines.data[0].price?.id===annual&&
     lines.data[0].quantity===1,'Stripe session did not match the annual sandbox price.');
   const reused=await appApi('/api/billing/checkout','POST',{interval:'annual'});
   check(reused.status===200&&providerCheckoutUrl(reused.data?.url)===next,'The same annual Checkout was not reused.');
   check((await appApi('/api/membership')).data?.kind==='free','The app granted access before payment.');
   note('PASS: hosted app created and reused the £79 annual sandbox Checkout.');
   phase='browser test checkout';
   note('In the browser, check it says TEST/SANDBOX, then use only the test card 4242 4242 4242 4242, future expiry, any 3-digit CVC, and fictional details.');
   check(spawnSync('open',[next],{stdio:'ignore'}).status===0,'Could not open test Checkout.');
   check(await question('After the browser returns to PhysioSidekick sandbox return, type returned: ',interruption.signal)==='returned','Checkout return not confirmed.');
   let paid;
   phase='real hosted webhook';
   for(let i=0;i<24;i++){notInterrupted();paid=await appApi('/api/membership');if(paid.data?.kind==='paid')break;await sleep(2500);}
   const finished=await stripe.checkout.sessions.retrieve(sessionId);
   check(finished.livemode===false&&finished.status==='complete'&&finished.payment_status==='paid'&&paid?.data?.kind==='paid',
     'A paid test Checkout and signed hosted webhook entitlement were not both confirmed.');
   note('PASS: paid sandbox Checkout returned to the hosted page and real hosted webhooks granted Paid.');
  }else{
    check((await appApi('/api/billing/checkout','POST',{interval:'annual'})).status===404,'Checkout is not blocked in portal-only mode.');
    note('PASS: portal-only fixture is isolated; no Checkout, payment, subscription or webhook was created.');
  }
  phase='customer portal test';
  const portalResult=await appApi('/api/billing/portal','POST',{});
  check(portalResult.status===200,checkoutFailure(portalResult,'Customer Portal'));
  const portalUrl=verifiedPortalUrl(portalResult,portalCustomerId??fixtureCustomerId());
  check(portalUrl,'The portal response did not match the verified sandbox customer and Stripe origin.');
  note('PASS: Stripe confirmed the sandbox portal session and return URL.');
  check(spawnSync('open',[portalUrl],{stdio:'ignore'}).status===0,'Could not open the test Customer Portal.');
  check(await question('Check the test portal opens (no card or changes needed), then use its link to return. Back on the sandbox page, type returned: ',interruption.signal)==='returned','Customer Portal return not confirmed.');
  note('PASS: test Customer Portal opened and returned to the hosted fixture.');
  completed=true;
 }catch(e){process.exitCode=1;note('STOP: '+phase+': '+(e instanceof Error&&!e.type?e.message:'provider request failed'+stopStatus(e)));}
 finally{
  if(endpoint?.livemode===false&&endpoint?.metadata?.sidekick_qa_run===run&&prefix(endpoint.id,'we_')){
   await cleanup('exact sandbox webhook',async()=>check((await stripe.webhookEndpoints.del(endpoint.id)).deleted===true,'Webhook cleanup not confirmed.'));
  }
  if(prefix(sessionId,'cs_')&&!sessionId.startsWith('cs_live_')){
   await cleanup('exact sandbox checkout/subscription/customer',async()=>{
    let s=await stripe.checkout.sessions.retrieve(sessionId);
    check(s.livemode===false&&s.id===sessionId&&s.success_url===name.origin+'/#plans','Checkout no longer matches this run.');
    if(s.status==='open')s=await stripe.checkout.sessions.expire(sessionId);
    if(prefix(id(s.subscription),'sub_')){
      const sub=await stripe.subscriptions.retrieve(id(s.subscription));
      check(sub.livemode===false&&id(sub.customer)===id(s.customer),'Subscription is not the sandbox checkout customer.');
      if(sub.status!=='canceled')check((await stripe.subscriptions.cancel(sub.id)).status==='canceled','Subscription cleanup not confirmed.');
    }
    if(prefix(id(s.customer),'cus_')){
      const customer=await stripe.customers.retrieve(id(s.customer));
      check(customer.livemode===false&&customer.metadata?.sidekick_qa_run===run,'Customer is not tagged for this exact fixture.');
      check((await stripe.customers.del(customer.id)).deleted===true,'Customer cleanup not confirmed.');
    }
   });
  }
  if(checkoutAttempted&&!sessionId&&dbId){
   await cleanup('tagged sandbox customer after Checkout failed',async()=>{
    const customerId=fixtureCustomerId();
    if(!customerId)return;
    const customer=await stripe.customers.retrieve(customerId);
    check(customer.livemode===false&&customer.metadata?.sidekick_qa_run===run,'Customer is not tagged for this exact sandbox fixture.');
    check((await stripe.customers.del(customer.id)).deleted===true,'Fixture customer cleanup not confirmed.');
   });
  }
  if(portalCustomerId)await cleanup('exact fictional sandbox portal customer',async()=>{
    const customer=await stripe.customers.retrieve(portalCustomerId);
    check(customer.livemode===false&&customer.metadata?.sidekick_qa_run===run,'Customer is not tagged for this exact sandbox fixture.');
    check((await stripe.customers.del(customer.id)).deleted===true,'Portal customer cleanup not confirmed.');
  });
  if(deploymentStarted)await cleanup('exact Cloudflare fixture Worker',async()=>{
    if(!/^physiosidekick-billing-qa-[a-f0-9]{12}$/.test(name.worker))throw Error('Invalid cleanup name.');
    wrangler(conf,['delete','--name',name.worker,'--force'],'remove disposable Worker');
    // The edge can briefly keep serving an old deployment after API deletion.
    for(let i=0;i<8;i++){
     try{const gone=await fetch(name.origin+'/',{signal:AbortSignal.timeout(7000),redirect:'error'});
       if(gone.status===404)return;
     }catch{}
     await sleep(2500);
    }
    throw new Error('Worker removal did not propagate within the check window.');
  });
  if(dbId)await cleanup('exact Cloudflare fixture database',async()=>{
    const current=d1List(conf).filter(d=>d.name===name.db);
    check(current.length===1&&current[0].uuid===dbId&&!PERSONAL_DBS.has(dbId),'Database changed before cleanup.');
    wrangler(conf,['d1','delete',name.db,'--skip-confirmation'],'remove disposable database');
    check(!d1List(conf).some(d=>d.name===name.db||d.uuid===dbId),'Database cleanup not confirmed.');
  });
  else if(dbCreationTried)cleanupErrors.push('verify whether the disposable database was created');
  await rm(dir,{recursive:true,force:true});
  process.off('SIGINT',interrupt);process.off('SIGTERM',interrupt);
  if(cleanupErrors.length){process.exitCode=1;note('CLEANUP NEEDS REVIEW (‘'+name.worker+'’): '+cleanupErrors.join('; ')+'. Do not share any credentials.');}
  else if(completed)note(portalOnly?'HOSTED STRIPE PORTAL PASSED: opened, returned and cleaned up. No payments made.':'HOSTED STRIPE SANDBOX PASSED: annual Checkout, signed webhook, portal and cleanup. No real payments.');
 }
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 main().catch(()=>{process.exitCode=1;note('STOP: unable to start isolated hosted Stripe QA.');});
