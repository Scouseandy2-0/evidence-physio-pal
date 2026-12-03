import {authenticator} from './passkey-app-fixture.js';
import {plan,fixtureEmergencyCode,origin} from './passkey-app-plan.js';
const status=document.querySelector('#status'),output=document.querySelector('#result');let device,recoveryInput;
const outcomes=[];
async function call(stage,body){const [path,expected,method='POST']=plan[stage];status.textContent='Testing recovery: '+stage;
 const response=await fetch(path+'?qaStage='+stage,{method,credentials:'same-origin',headers:{'x-psk-qa-stage':stage,...(method==='POST'?{'content-type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(body||{})}:{})});
 let data;try{data=await response.json();}catch{data={};}outcomes.push({stage,status:response.status});
 if(response.status!==expected)throw Error('Unexpected response at '+stage+': '+response.status);return data;}
const check=(condition,label)=>{if(!condition)throw Error(label);};
async function register(prefix){const opts=await call(prefix+'-options',{});device=await authenticator({origin,rpID:new URL(origin).hostname,handle:opts.options.user.id});await call(prefix+'-finish',{ceremony:opts.ceremony,response:await device.registration(opts.options.challenge)});}
async function sign(prefix,purpose='login'){const opts=await call(prefix+'-options',{purpose});await call(prefix+'-finish',{purpose,ceremony:opts.ceremony,response:await device.assertion(opts.options.challenge,purpose==='reauth'?{handle:null}:{})});}
(async()=>{let clientPassed=true,failure=null;try{
 check((await call('initial-account')).account,'Initial fixture unavailable');await call('bootstrap',{emergencyCode:fixtureEmergencyCode});
 await register('register');await sign('login');await sign('reauth','reauth');const code=(await call('recovery-code',{})).recoveryCode;await call('activate',{recoveryAcknowledged:true});
 recoveryInput={email:document.querySelector('#fixture-email').textContent,code,requestId:crypto.randomUUID()};
 await call('recover',recoveryInput);check((await call('lost-response-account')).account===null,'Response-loss grant leaked account access');
 await call('resume',recoveryInput);check((await call('resume-restricted')).account===null,'Resumed grant leaked account access');
 await call('recover-replay',{...recoveryInput,requestId:crypto.randomUUID()});await register('replacement');await sign('replacement-login');
 await call('resume-after-login',recoveryInput);check((await call('final-account')).account,'Replacement sign-in unavailable');
 }catch(error){clientPassed=false;failure=error.message;}
 const response=await fetch('/__qa/passkey-app-report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientPassed,failure,outcomes})});const report=await response.json();
 output.textContent=JSON.stringify(report,null,2);status.textContent=report.passed?'Hosted recovery resumption checks passed':'Hosted recovery resumption checks did not pass';device=null;recoveryInput=null;
})().catch(()=>{status.textContent='Recovery resumption checks could not finish. Review the server receipt.';});
