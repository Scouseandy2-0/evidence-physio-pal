// Candidate-only test-mode settlement. No Stripe mutations or live activation.
import Stripe from 'stripe';
import {billingConfigured} from './membership.js';

const terminalSubscription=new Set(['canceled','incomplete_expired']);
const settledInvoice=new Set(['paid','void']);
const terminalPayment=new Set(['succeeded','canceled']);
const timeOK=v=>v==null||(Number.isSafeInteger(v)&&v>=0);
const idOf=v=>typeof v==='string'?v:v?.id;
export function billingClosureSandboxEnabled(env,origin){
 return env.ACCOUNT_MODE==='multi'&&env.PHYSIOSIDEKICK_QA_ONLY==='disposable-billing-closure-v1'&&
  env.BILLING_CLOSURE_ORIGIN===origin&&/^https:\/\/physiosidekick-closure-qa-[a-f0-9]{12}\.theconfidentphysio\.workers\.dev$/.test(origin)&&
  env.STRIPE_MODE==='test'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&billingConfigured(env);
}
const makeClient=env=>new Stripe(env.STRIPE_SECRET_KEY,{
 apiVersion:'2026-11-18.endive',httpClient:Stripe.createFetchHttpClient(),timeout:4000,maxNetworkRetries:0
});
const complete=(page,customer,allowed)=>page?.has_more===false&&Array.isArray(page.data)&&page.data.length<=100&&
 page.data.every(row=>row?.livemode===false&&idOf(row.customer)===customer&&allowed(row));

export async function verifySettledSandboxBilling(env,origin,row,now,clientFactory=makeClient){
 if(!billingClosureSandboxEnabled(env,origin)||!row||typeof row.stripe_customer_id!=='string'||
    !/^cus_[A-Za-z0-9]+$/.test(row.stripe_customer_id)||row.risk_hold!==0||Number(row.paid_until)>now||
    ![row.paid_until,row.checkout_until,row.checked_at].every(timeOK)||Number(row.checkout_until)>now||(row.checkout_session_id&&!/^cs_test_[A-Za-z0-9]+$/.test(row.checkout_session_id)))return false;
 try{
  const stripe=clientFactory(env),customer=row.stripe_customer_id;
  if((await stripe.accounts.retrieve()).id!==env.STRIPE_ACCOUNT_ID)return false;
  const identity=await stripe.customers.retrieve(customer);
  if(identity?.id!==customer||identity.deleted||identity.livemode!==false)return false;
  const [subscriptions,checkouts,invoices,payments,charges,remembered]=await Promise.all([
   stripe.subscriptions.list({customer,status:'all',limit:100}),
   stripe.checkout.sessions.list({customer,status:'open',limit:100}),
   stripe.invoices.list({customer,limit:100}),
   stripe.paymentIntents.list({customer,limit:100}),
   stripe.charges.list({customer,limit:100,expand:['data.refunds']}),
   row.checkout_session_id?stripe.checkout.sessions.retrieve(row.checkout_session_id):null
  ]);
  return complete(subscriptions,customer,s=>terminalSubscription.has(s.status))&&
   complete(checkouts,customer,()=>false)&&
   complete(invoices,customer,i=>settledInvoice.has(i.status))&&
   complete(payments,customer,p=>terminalPayment.has(p.status))&&
   complete(charges,customer,c=>c.disputed===false&&((c.captured===true&&c.status==='succeeded')||(c.captured===false&&c.status==='failed'))&&
      c.refunds?.has_more===false&&Array.isArray(c.refunds.data)&&
      c.refunds.data.every(refund=>refund.livemode===false&&idOf(refund.charge)===c.id&&['succeeded','canceled','failed'].includes(refund.status)))&&
   (!row.checkout_session_id||(remembered?.id===row.checkout_session_id&&remembered.livemode===false&&
      idOf(remembered.customer)===customer&&['expired','complete'].includes(remembered.status)));
 }catch{return false;}
}
