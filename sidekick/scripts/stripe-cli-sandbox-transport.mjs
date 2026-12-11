// Official CLI OAuth transport for the separately approved isolated sandbox.
// Never reads credential files, exports tokens, creates keys or selects live.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import Stripe from 'stripe';
const account='acct_1UgcxcJJqY1gvwew',profile='physiosidekick-qa',version='2026-11-18.endive';
const verified=new WeakSet();
export const stripeCliEnvironment=()=>Object.fromEntries(Object.entries({...process.env,STRIPE_NO_AUTO_UPDATE:'1'}).filter(([k])=>!/(?:STRIPE|PSK).*(?:KEY|SECRET|TOKEN)/i.test(k)));
export function assertClockTransport(stripe,key){
 if(key!==undefined&&key!==null){assert.match(key,/^rk_test_[A-Za-z0-9]+$/,'Restricted test credential required');return 'restricted-test-key';}
 assert.ok(verified.has(stripe),'Verified sandbox-only CLI OAuth transport required');return 'sandbox-only-cli-oauth';
}
export const isSandboxCliTransport=stripe=>verified.has(stripe);
export function cliJSON(args,{spawnCLI=spawn}={}){
 return new Promise((resolve,reject)=>{
  const child=spawnCLI('stripe',args,{env:stripeCliEnvironment(),stdio:['ignore','pipe','pipe']});
  let stdout='',length=0,timedOut=false,httpStatus,stderrLine='';
  const timer=setTimeout(()=>{timedOut=true;child.kill('SIGKILL');},35000);
  child.stdout.on('data',chunk=>{length+=chunk.length;if(length>2*1024*1024)child.kill('SIGKILL');else stdout+=chunk.toString();});
  // Retain only the HTTP status from official CLI headers, never request
  // headers, credential storage or provider body text in an error receipt.
  child.stderr.on('data',chunk=>{
   const lines=(stderrLine+chunk.toString()).split('\n');stderrLine=lines.pop().slice(-1024);
   for(const line of lines){const status=line.match(/^< HTTP (\d{3})\b/);if(status)httpStatus=Number(status[1]);}
  });
  child.once('error',()=>{clearTimeout(timer);reject(Error('Stripe CLI unavailable'));});
  child.once('exit',code=>{
   clearTimeout(timer);let data;try{data=JSON.parse(stdout);}catch{}
   if(code!==0||!data||data.error||httpStatus>=400){const error=data?.error??{};reject(Object.assign(Error('Stripe CLI observation unavailable'),{name:'StripeCLIError',code:error.code,statusCode:httpStatus,timedOut}));return;}
   resolve(data);
  });
 });
}
function flatten(value,prefix='',result=[]){
 if(value===undefined)return result;
 if(value!==null&&typeof value==='object'){
  for(const [key,item]of Object.entries(value)){
   assert.match(key,/^[a-zA-Z0-9_]+$/);flatten(item,prefix?prefix+'['+key+']':key,result);
  }
 }else{assert.ok(['string','number','boolean'].includes(typeof value));result.push('-d',prefix+'='+value);}
 return result;
}
export function sandboxCliArgs(method,path,params={},options={}){
 assert.ok(['get','post','delete'].includes(method));
 assert.match(path,/^\/v1\/(?:account|balance|prices(?:\/price_[A-Za-z0-9_]+)?|test_helpers\/test_clocks(?:\/clock_[A-Za-z0-9_]+(?:\/advance)?)?|customers(?:\/cus_[A-Za-z0-9_]+)?|payment_methods(?:\/pm_[A-Za-z0-9_]+(?:\/(?:attach|detach))?)?|subscriptions(?:\/sub_[A-Za-z0-9_]+)?|invoices(?:\/in_[A-Za-z0-9_]+\/pay)?)$/);
 const args=[method,path,'--project-name',profile,'--stripe-context',account,'--stripe-version',version,'--color','off','--show-headers'];
 if(method!=='get')args.push('--confirm');
 if(options.idempotencyKey){
  assert.match(options.idempotencyKey,/^psk-clock-[a-f0-9]{24}-[a-z0-9-]+$/);
  // The pinned CLI prints a stdout warning for GET/DELETE idempotency keys,
  // corrupting otherwise valid JSON. Stripe does not use such keys for DELETE.
  if(method==='post')args.push('--idempotency',options.idempotencyKey);
 }
 args.push(...flatten(params));return args;
}
export async function createSandboxCliTransport({execute=cliJSON}={}){
 const identity=await execute(['whoami','--project-name',profile,'--format','json']);
 assert.equal(identity.authorized,true);assert.equal(identity.account_id,account);assert.equal(identity.mode,'test');
 assert.deepEqual(identity.authorized_accounts.map(x=>({id:x.id,modes:x.modes})),[{id:account,modes:['test']}],
  'Only the exact sandbox in test mode may be authorised');
 const call=(method,path,params,options)=>execute(sandboxCliArgs(method,path,params,options));
 const read=path=>(params={})=>call('get',path,params);
 const one=(prefix,id)=>{assert.match(id,/^[a-z]+_[A-Za-z0-9_]+$/);assert.ok(id.startsWith(prefix+'_'));return id;};
 const stripe={webhooks:Stripe.webhooks,
  accounts:{retrieve:read('/v1/account')},balance:{retrieve:read('/v1/balance')},
  prices:{retrieve:id=>call('get','/v1/prices/'+one('price',id))},
  testHelpers:{testClocks:{
   create:(p,o)=>call('post','/v1/test_helpers/test_clocks',p,o),
   retrieve:id=>call('get','/v1/test_helpers/test_clocks/'+one('clock',id)),
   advance:(id,p,o)=>call('post','/v1/test_helpers/test_clocks/'+one('clock',id)+'/advance',p,o),
   del:id=>call('delete','/v1/test_helpers/test_clocks/'+one('clock',id))}},
  customers:{create:(p,o)=>call('post','/v1/customers',p,o),retrieve:id=>call('get','/v1/customers/'+one('cus',id))},
  paymentMethods:{create:(p,o)=>call('post','/v1/payment_methods',p,o),
   attach:(id,p,o)=>call('post','/v1/payment_methods/'+one('pm',id)+'/attach',p,o),
   detach:(id,p={},o)=>call('post','/v1/payment_methods/'+one('pm',id)+'/detach',p,o),
   retrieve:id=>call('get','/v1/payment_methods/'+one('pm',id))},
  subscriptions:{create:(p,o)=>call('post','/v1/subscriptions',p,o),list:read('/v1/subscriptions'),
   retrieve:(id,p={})=>call('get','/v1/subscriptions/'+one('sub',id),p),
   update:(id,p,o)=>call('post','/v1/subscriptions/'+one('sub',id),p,o),
   cancel:(id,p,o)=>call('delete','/v1/subscriptions/'+one('sub',id),p,o)},
  invoices:{list:read('/v1/invoices'),pay:(id,p,o)=>call('post','/v1/invoices/'+one('in',id)+'/pay',p,o)}
 };
 assert.equal((await stripe.accounts.retrieve()).id,account);
 assert.equal((await stripe.balance.retrieve()).livemode,false);
 verified.add(stripe);return stripe;
}
