// Deployment-only intent. Never parsed from an HTTP request or written by a customer.
// Legacy artifacts don't import this requirement unless compiled in successor mode.
export const activationCandidate=typeof PHYSIOSIDEKICK_ACTIVATION_CANDIDATE!=='undefined'&&PHYSIOSIDEKICK_ACTIVATION_CANDIDATE===true;
const fieldNames=['account','annual','mode','origin','revision','sales','trial','v'];
function exactHttpsOrigin(value){
 if(typeof value!=='string'||value.length>253)return false;
 try{const url=new URL(value);return url.protocol==='https:'&&url.origin===value;}catch{return false;}
}
export function deploymentBillingGate(env,origin){
 const off=()=>({valid:false,revision:null,sales:false,annual:false,trial:false});
 const raw=env?.BILLING_ACTIVATION_MANIFEST_V1;
 if(typeof raw!=='string'||raw.length>1024||!exactHttpsOrigin(origin))return off();
 let m;try{m=JSON.parse(raw);}catch{return off();}
 if(!m||Array.isArray(m)||typeof m!=='object'||Object.keys(m).sort().join(',')!==fieldNames.join(',')||
    m.v!==1||typeof m.revision!=='string'||!/^billing-[a-z0-9-]{8,64}$/.test(m.revision)||
    m.revision!==env.BILLING_APPROVED_REVISION||m.origin!==origin||m.origin!==env.STRIPE_BILLING_ORIGIN||
    !['test','live'].includes(m.mode)||m.mode!==env.STRIPE_MODE||typeof m.account!=='string'||!/^acct_[A-Za-z0-9]+$/.test(m.account)||
    m.account!==env.STRIPE_ACCOUNT_ID||typeof m.sales!=='boolean'||typeof m.annual!=='boolean'||(!m.sales&&m.annual)||typeof m.trial!=='boolean')return off();
 // Require canonical bytes so duplicate JSON keys and ambiguous extra syntax cannot be accepted.
 if(raw!==JSON.stringify(Object.fromEntries(fieldNames.map(k=>[k,m[k]]))))return off();
 return {valid:true,revision:m.revision,sales:m.sales,annual:m.annual,trial:m.trial};
}
