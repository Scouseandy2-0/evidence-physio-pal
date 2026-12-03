import {authenticator} from './passkey-app-fixture.js';
import {plan,fixtureEmergencyCode,origin} from './passkey-app-plan.js';
const status=document.querySelector('#status'),output=document.querySelector('#result');
let device,recoveryCode,completed=0;
const outcomes=[];
async function call(stage,data){
  const [path,expected,method='POST']=plan[stage];
  status.textContent=`Testing ${stage} (${++completed}/${Object.keys(plan).length})…`;
  const response=await fetch(path+'?qaStage='+stage,{method,credentials:'same-origin',headers:{'x-psk-qa-stage':stage,...(method==='POST'?{'content-type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(data||{})}:{})});
  let body;try{body=await response.json();}catch{body={};}
  outcomes.push({stage,status:response.status});
  if(!(Array.isArray(expected)?expected.includes(response.status):response.status===expected))throw Error(`Unexpected status at ${stage}: ${response.status}`);
  return body;
}
const check=(test,label)=>{if(!test)throw Error(label);};
async function sign(prefix,overrides={},purpose='login'){
  const opts=await call(prefix+'-options',{purpose});
  return call(prefix+'-finish',{purpose,ceremony:opts.ceremony,response:await device.assertion(opts.options.challenge,overrides)});
}
async function run(){
  check((await call('initial-account')).account,'Initial fictional session unavailable');
  await call('bootstrap',{emergencyCode:fixtureEmergencyCode});
  check((await call('restricted-account')).account===null,'Enrollment session granted account access');
  let opts=await call('register-options',{});
  device=await authenticator({origin,rpID:new URL(origin).hostname,handle:opts.options.user.id});
  await call('register-finish',{ceremony:opts.ceremony,response:await device.registration(opts.options.challenge)});
  opts=await call('login-options',{});let input={ceremony:opts.ceremony,response:await device.assertion(opts.options.challenge)};
  await call('login-finish',input);await call('replay',input);
  check((await call('account')).account,'Passkey session unavailable');
  await call('last-remove',{credentialId:device.id});
  recoveryCode=(await call('recovery-code',{})).recoveryCode;
  await call('activate',{recoveryAcknowledged:true});
  check((await call('activation-invalidates')).account===null,'Activation kept the old session');
  await sign('login2');await sign('wrong',{client:{origin:'https://hostile.invalid'}});
  await sign('reauth',{},'reauth');
  // Preserve the existing five/minute limiter. Issue eight valid challenges
  // across its windows, then exercise eight simultaneous verification routes.
  // Expected 429s are capacity control, never bypassed by changing bindings/IPs.
  const pause=async ms=>{status.textContent='Waiting for the existing sign-in limit window…';await new Promise(resolve=>setTimeout(resolve,ms));};
  await pause(61000);
  const options=[];
  for(let i=0;i<8;i++){if(i)await pause(13000);options.push(await call('burst-options-'+i,{}));}
  const assertions=await Promise.all(options.map(o=>device.assertion(o.options.challenge)));
  const burst=await Promise.allSettled(options.map((o,i)=>call('burst-'+i,{ceremony:o.ceremony,response:assertions[i]})));
  const failed=burst.find(x=>x.status==='rejected');if(failed)throw failed.reason;
  check(outcomes.filter(x=>/^burst-\d$/.test(x.stage)&&x.status===200).length>0,'Every valid request was unavailable');
  await pause(61000);
  await sign('after');
  await call('recover',{email:document.querySelector('#fixture-email').textContent,code:recoveryCode,requestId:crypto.randomUUID()});
  await call('recover-replay',{email:document.querySelector('#fixture-email').textContent,code:recoveryCode,requestId:crypto.randomUUID()});recoveryCode=null;
  check((await call('recovery-restricted')).account===null,'Recovery granted account access');
  opts=await call('replacement-options',{});
  device=await authenticator({origin,rpID:new URL(origin).hostname,handle:opts.options.user.id});
  await call('replacement-finish',{ceremony:opts.ceremony,response:await device.registration(opts.options.challenge)});
  await sign('replacement-login');check((await call('final-account')).account,'Replacement session unavailable');
}
(async()=>{
 let clientPassed=true,failure=null;try{await run();}catch(error){clientPassed=false;failure=error.message;}
 const response=await fetch('/__qa/passkey-app-report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientPassed,failure,outcomes})});
 const report=await response.json();output.textContent=JSON.stringify(report,null,2);status.textContent=report.passed?'Hosted passkey application checks passed':'Hosted passkey application checks did not pass';
 device=null;recoveryCode=null;
})().catch(()=>{status.textContent='Hosted passkey checks could not finish. Review the server-side receipt.';device=null;recoveryCode=null;});
