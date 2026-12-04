import {authenticator} from './passkey-app-fixture.js';
import {plan,origin,fixtureEmergencyCode} from './owner-hosted-plan.js';
let device,recovery;const outcomes=[],status=document.querySelector('#status'),output=document.querySelector('#result');
async function call(stage,data){const [path,expected,method='POST']=plan[stage];status.textContent='Checking '+stage;const response=await fetch(path+'?ownerStage='+stage,{method,credentials:'same-origin',headers:{'x-psk-qa-stage':stage,...(method==='POST'?{'content-type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(data||{})}:{})});let body;try{body=await response.json();}catch{}outcomes.push({stage,status:response.status});if(response.status!==expected)throw Error('Unexpected status at '+stage+': '+response.status);return body;}
async function sign(prefix){const options=await call(prefix+'-options',{});await call(prefix+'-finish',{ceremony:options.ceremony,response:await device.assertion(options.options.challenge)});}
(async()=>{let passed=false;
 try{
  if(!(await call('initial-account')).account)throw Error('Initial owner session unavailable');
  await call('legacy-recovery');await call('bootstrap',{emergencyCode:fixtureEmergencyCode});if((await call('restricted-account')).account!==null)throw Error('Enrollment exposed account');
  const options=await call('register-options',{});device=await authenticator({origin,rpID:new URL(origin).hostname,handle:options.options.user.id});await call('register-finish',{ceremony:options.ceremony,response:await device.registration(options.options.challenge)});
  await sign('login');await call('legacy-still-available');await call('activate-without-recovery',{recoveryAcknowledged:true});recovery=(await call('recovery-code',{})).recoveryCode;if(!recovery)throw Error('Recovery unavailable');
  await call('activate',{recoveryAcknowledged:true});await call('activation-invalidates');await sign('login2');if(!(await call('account')).account)throw Error('Passkey session unavailable');await call('export');await call('legacy-refused',{});const workspace=await call('workspace');if(workspace.revision!==7)throw Error('Workspace changed');await call('invitations-paused',{});passed=true;
 }catch{status.textContent='Owner bridge check failed. Review the sanitized server receipt.';}
 const response=await fetch('/__qa/passkey-app-report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({clientPassed:passed,outcomes})});const report=await response.json();output.textContent=JSON.stringify(report,null,2);status.textContent=report.passed?'Owner transition bridge checks passed':'Owner transition bridge checks failed';device=null;recovery=null;
})().catch(()=>{device=null;recovery=null;status.textContent='Owner bridge receipt unavailable. Operator review required.';});
