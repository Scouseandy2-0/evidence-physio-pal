import {authenticator} from './passkey-app-fixture.js';
import {plan,origin} from './passkey-app-plan.js';
const status=document.querySelector('#status'),output=document.querySelector('#result');
let device,codes;
async function call(stage,body){
 const [path,expected,method='POST']=plan[stage];status.textContent='Checking '+stage;
 const r=await fetch(path+'?qaStage='+stage,{method,credentials:'same-origin',headers:{'x-psk-qa-stage':stage,
   ...(method==='POST'?{'content-type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(body||{})}:{})});
 if(r.status!==expected)throw Error('Unexpected HTTP '+r.status+' at '+stage);
 return await r.json();
}
const check=(value,label)=>{if(!value)throw Error(label);};
const sign=async prefix=>{
 const opts=await call(prefix+'-options',{});
 await call(prefix+'-finish',{ceremony:opts.ceremony,response:await device.assertion(opts.options.challenge)});
};
(async()=>{
 let clientPassed=true,failure=null;
 try{
  const seed=document.querySelector('#fictional-grant');codes=JSON.parse(seed.textContent);seed.remove();
  check((await call('signed-out-account')).account===null,'Fixture unexpectedly signed in');
  await call('assist-one-code',{email:codes.email,firstCode:codes.firstCode});
  await call('assist-wrong-account',{...codes,email:'different-fixture@example.invalid'});
  check((await call('assist-redeem',codes)).enrollmentOnly,'Missing enrollment-only result');
  check((await call('restricted-account')).account===null,'Unverified session accessed account');
  await call('assist-replay',codes);codes=null;
  const opts=await call('register-options',{});
  device=await authenticator({origin,rpID:new URL(origin).hostname,handle:opts.options.user.id});
  await call('register-finish',{ceremony:opts.ceremony,response:await device.registration(opts.options.challenge)});
  await sign('login');
  check((await call('verified-account')).account,'Verified fixture missing');
  check((await call('recovery-code',{})).shownOnce,'Recovery setup failed');
  await call('activate',{recoveryAcknowledged:true});
  check((await call('activation-invalidates')).account===null,'Previous session remains open');
  await sign('resume-login');
  check((await call('final-account')).account,'Activated fixture could not sign back in');
 }catch(e){clientPassed=false;failure=e.message;}
 finally{device=null;codes=null;}
 const response=await fetch('/__qa/passkey-app-report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientPassed,failure})});
 const report=await response.json();output.textContent=JSON.stringify(report,null,2);
 status.textContent=report.passed?'Assisted enrollment passed':'Assisted enrollment did not pass';
})().catch(()=>{status.textContent='Assisted enrollment could not finish. Review the server receipt.';});
