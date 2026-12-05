import test from 'node:test';
import assert from 'node:assert/strict';
import {rehearse,cliArgs,exactPrice} from '../scripts/check-stripe-sandbox-cancel-refunds.mjs';
const RUN='a'.repeat(24),START=1796467420;
const stripeId='acct_1UgcxcJJqY1gvwew',year=31536000;
const P=(interval,unit_amount,id)=>({id,unit_amount,active:true,livemode:false,currency:'gbp',tax_behavior:'inclusive',recurring:{interval,interval_count:1}});
const prices=[P('month',799,'price_month'),P('year',7900,'price_year')];
const list=data=>({data,has_more:false});
function fake({live=false,wrong=false,foreignCharge=false,retryNew=false,unsafeCleanup=false}={}){
 const calls=[],customers=new Map(),subs=new Map(),pays=new Map(),refunds=new Map(),byKey=new Map();
 let clock,count=0,invCount=0;
 function invoice(sub,billing_reason){
  const i=++invCount,amount=sub.items.data[0].price.unit_amount;
  const invoice={id:'in_'+i,customer:sub.customer,parent:{subscription_details:{subscription:sub.id}},
   billing_reason,status:'paid',currency:'gbp',amount_paid:amount,livemode:false};
  const pi={id:'pi_'+i,customer:sub.customer,status:'succeeded',currency:'gbp',amount_received:amount,latest_charge:'ch_'+i,livemode:false};
  const charge={id:'ch_'+i,customer:sub.customer,payment_intent:pi.id,currency:'gbp',amount,amount_refunded:0,refunded:false,livemode:false};
  pays.set(invoice.id,{invoice,pi,charge});sub.latest_invoice=invoice.id;
 }
 function call(method,path,params={},key){
  calls.push({method,path,params,key});const paramsTag=params['metadata[sidekick_refund_qa]'];
  const [a,b,c]=path.slice(4).split('/');
  if(a==='account')return {id:wrong?'acct_wrong':stripeId};
  if(a==='balance')return {livemode:live};
  if(a==='prices')return list(prices);
  if(a==='test_helpers'){
   const clockId=path.split('/')[4];
   if(method==='post'&&!clockId){clock={id:'clock_one',name:params.name,livemode:false,status:'ready',frozen_time:params.frozen_time};return {...clock};}
   assert.equal(clock.id,clockId);
   if(method==='post'){
    clock.frozen_time=params.frozen_time;
    for(const sub of subs.values())if(customers.get(sub.customer)?.test_clock===clock.id&&sub.items.data[0].current_period_end<clock.frozen_time){
     if(sub.cancel_at_period_end)sub.status='canceled';
     else{sub.items.data[0].current_period_end+=year;invoice(sub,'subscription_cycle');}
    }
   }
   if(method==='delete')return {id:clock.id,deleted:true};
   return {...clock};
  }
  if(a==='customers'){
   if(method==='post') {const x={id:'cus_'+ ++count,metadata:{sidekick_refund_qa:paramsTag},livemode:false,test_clock:params.test_clock};customers.set(x.id,x);return {...x};}
   if(!b)return list([...customers.values()].filter(x=>x.test_clock===params.test_clock));
   if(method==='delete'){customers.delete(b);return {id:b,deleted:true};}
   const found=customers.get(b);return {...found,...(unsafeCleanup?{metadata:{}}:{})};
  }
  if(a==='payment_methods')return {id:'pm_fixture',customer:params.customer,type:'card',card:{last4:'4242'},livemode:false};
  if(a==='subscriptions'){
   if(!b){
    const p=prices.find(x=>x.id===params['items[0][price]']);
    const s={id:'sub_'+(++count),customer:params.customer,metadata:{sidekick_refund_qa:paramsTag},livemode:false,status:'active',
      items:{data:[{price:p,current_period_end:START+(p.unit_amount===7900?year:2592000)}]}};
    invoice(s,'subscription_create');subs.set(s.id,s);return structuredClone(s);
   }
   const s=subs.get(b);
   if(method==='delete')s.status='canceled';
   if(method==='post'){s.cancel_at_period_end=true;s.cancel_at=s.items.data[0].current_period_end;}
   return structuredClone(s);
  }
  if(a==='invoices')return pays.get(b).invoice;
  if(a==='invoice_payments'){
   const {invoice,pi}=pays.get(params.invoice);
   return list([{status:'paid',livemode:false,invoice:invoice.id,currency:'gbp',amount_paid:invoice.amount_paid,payment:{type:'payment_intent',payment_intent:pi.id}}]);
  }
  const payment=[...pays.values()].find(x=>x.pi.id===b||x.charge.id===b||x.charge.id===params.charge);
  if(a==='payment_intents')return payment.pi;
  if(a==='charges')return {...payment.charge,...(foreignCharge?{customer:'cus_not_owned'}:{})};
  if(a==='refunds'&&method==='get')return list((refunds.get(params.charge)||[]));
  if(a==='refunds'&&method==='post'){
   if(byKey.has(key)&&!retryNew)return byKey.get(key);
   const x={id:'re_'+byKey.size+(retryNew&&byKey.has(key)?'x':''),status:'succeeded',object:'refund',currency:'gbp',payment_intent:payment.pi.id,
      amount:params.amount,charge:params.charge,metadata:{sidekick_refund_qa:paramsTag}};
   byKey.set(key,x);refunds.set(params.charge,[...(refunds.get(params.charge)||[]),x]);
   payment.charge.amount_refunded+=params.amount;payment.charge.refunded=true;
   return x;
  }
  throw Error('UNEXPECTED_MOCK_ROUTE');
 }
 return {call,calls,refunds,customers};
}
const run=(f,opts={})=>rehearse({call:f.call,run:RUN,now:()=>START*1000,pause:async()=>{},...opts});
test('exact no-Checkout provider skeleton: first charge, renewal, a single refund each, end-of-period and cleanup',async()=>{
 const f=fake();assert.deepEqual(await run(f),{ok:true,phase:'end-of-period cancellation readback',reason:null,cleanup:[],run:null});
 const refunds=f.calls.filter(x=>x.path==='/v1/refunds'&&x.method==='post');assert.equal(refunds.length,4);
 assert.deepEqual(refunds.map(x=>x.params.amount),[799,799,7900,7900]);
 assert.equal(refunds[0].key,refunds[1].key);assert.equal(refunds[2].key,refunds[3].key);
 assert.notEqual(refunds[0].params.charge,refunds[2].params.charge);assert.equal(f.customers.size,0);
 assert.ok(!f.calls.some(x=>x.path.includes('/checkout')));
});
for(const [name,options,failure] of [['live',{live:true},'WRONG_ACCOUNT_OR_NOT_SANDBOX'],
 ['wrong account',{wrong:true},'WRONG_ACCOUNT_OR_NOT_SANDBOX'],['foreign charge',{foreignCharge:true},'CHARGE_NOT_EXACT_UNREFUNDED_FIXTURE'],
 ['different duplicate refund',{retryNew:true},'REFUND_RETRY_CREATED_DIFFERENT_RESULT']]){
 test('fails closed on '+name,async()=>{
  const f=fake(options),r=await run(f);assert.equal(r.ok,false);assert.equal(r.reason,failure);
  if(options.live||options.wrong)assert.ok(f.calls.every(x=>x.method==='get'));
  if(options.foreignCharge)assert.equal(f.refunds.size,0);
 });
}
test('preflight read-only; exact unique catalog and named CLI profile required',async()=>{
 const f=fake(),r=await run(f,{preflight:true});assert.equal(r.ok,true);assert.equal(f.calls.length,3);
 assert.ok(f.calls.every(x=>x.method==='get'));
 assert.throws(()=>exactPrice([prices[0],prices[0]],799,'month'),/EXACT_SANDBOX_PRICE/);
 assert.throws(()=>exactPrice([{...prices[0],livemode:true}],799,'month'),/EXACT_SANDBOX_PRICE/);
 const args=cliArgs('post','/v1/refunds',{charge:'ch_fixture'},'psk-cancel-refund-'+RUN+'-x');
 assert.ok(args.includes('physiosidekick-qa')&&args.includes('--idempotency')&&args.includes('--confirm'));
 assert.ok(!args.includes('--live'));
});
test('unsafe cleanup refuses to delete an untagged customer and checks the clock is empty',async()=>{
 const f=fake({unsafeCleanup:true}),r=await run(f);
 assert.equal(r.ok,false);assert.ok(r.cleanup.includes('customer'));assert.ok(r.cleanup.includes('renewal clock'));
 assert.ok(!f.calls.some(x=>x.method==='delete'&&(x.path.startsWith('/v1/customers/')||x.path.includes('test_clocks'))));
 assert.equal(r.run,RUN);
});
