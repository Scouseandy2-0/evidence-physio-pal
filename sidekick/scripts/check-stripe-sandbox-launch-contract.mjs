// Read-only supplementary contract. Does not open Checkout or inspect customer data.
import {plusPrices} from '../web/plans.js';

const expectedAccount='acct_1UgcxcJJqY1gvwew';
const isPrice=value=>typeof value==='string'&&/^price_[A-Za-z0-9_]+$/.test(value);
const isPortal=value=>typeof value==='string'&&/^bpc_[A-Za-z0-9_]+$/.test(value);

export async function checkStripeSandboxLaunchContract({stripe,env,approved,appCancellationCopy}){
  const checks=[];
  const check=(name,ok)=>{ checks.push({name,ok:!!ok}); };
  const result=()=>({ok:checks.every(x=>x.ok),scope:'sandbox-configuration-only',checks});
  check('test-mode key and pinned sandbox account',
    env?.STRIPE_MODE==='test'&&/^(rk|sk)_test_[A-Za-z0-9_]+$/.test(env?.STRIPE_SECRET_KEY||'')&&
    env.STRIPE_ACCOUNT_ID===expectedAccount&&approved?.accountId===expectedAccount);
  check('selected catalogue and portal match the independently approved IDs',
    isPrice(approved?.monthlyPriceId)&&isPrice(approved?.annualPriceId)&&isPortal(approved?.portalId)&&
    approved.monthlyPriceId!==approved.annualPriceId&&env?.STRIPE_PLUS_MONTHLY_PRICE===approved.monthlyPriceId&&
    env?.STRIPE_PLUS_ANNUAL_PRICE===approved.annualPriceId&&env?.STRIPE_PORTAL_CONFIGURATION===approved.portalId);
  if(!result().ok)return result();
  try {
    const [account,balance]=await Promise.all([stripe.accounts.retrieve(),stripe.balance.retrieve()]);
    check('authenticated account and balance prove the exact sandbox',account?.id===expectedAccount&&balance?.livemode===false);
  } catch {check('authenticated account and balance prove the exact sandbox',false);}
  if(!result().ok)return result();
  const read=async (name,fn,predicate)=>{
    try {check(name,predicate(await fn()));}
    catch {check(name,false);}
  };
  for(const [interval,id] of [['monthly',approved.monthlyPriceId],['annual',approved.annualPriceId]]){
    await read(interval+' approved price is active, test-only, GBP, inclusive and recurring',
      ()=>stripe.prices.retrieve(id),
      p=>p?.object==='price'&&p.id===id&&p.active===true&&p.livemode===false&&p.currency==='gbp'&&p.unit_amount===plusPrices[interval].amount&&
        p.tax_behavior==='inclusive'&&p.recurring?.interval===plusPrices[interval].period&&p.recurring.interval_count===1);
  }
  await read('selected sandbox portal supports end-of-period cancellation without proration',
    ()=>stripe.billingPortal.configurations.retrieve(approved.portalId),p=>{
      const cancellation=p?.features?.subscription_cancel;
      return p?.object==='billing_portal.configuration'&&p.id===approved.portalId&&p.active===true&&p.livemode===false&&
        cancellation?.enabled===true&&cancellation.mode==='at_period_end'&&cancellation.proration_behavior==='none'&&
        p.features.invoice_history?.enabled===true&&p.features.payment_method_update?.enabled===true&&p.features.subscription_update?.enabled===false;
    });
  check('reviewed cancellation copy promises stop-renewal and access through the paid period',
    typeof appCancellationCopy==='string'&&
    appCancellationCopy.replace(/\s+/g,' ').includes('You will be able to stop future renewal through Manage subscription. Access normally continues to the end of the paid period.'));
  return result();
}
