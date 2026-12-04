// Self-hosted only. No analytics, code persistence, URL tokens or auto prompts.
import {startRegistration,startAuthentication,browserSupportsWebAuthn} from '@simplewebauthn/browser';
const $=id=>document.getElementById(id),status=$('status'),recovery=$('recovery-code');
let busy=false,closed=false,state={},supported=browserSupportsWebAuthn();
const say=text=>{status.textContent=text;};
async function api(action,data){
 const response=await fetch('/__qa/setup/'+action,{method:data===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers:data===undefined?{}:{'content-type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
 let result;try{result=await response.json();}catch{throw Error('Setup could not be confirmed. Ask your operator to check before retrying.');}
 if(!response.ok){if(response.status===410)closed=true;throw Error(result.error||'Ask your operator to check this attempt.');}return result;
}
function buttons(){
 for(const button of document.querySelectorAll('button'))button.disabled=busy||closed||!supported;
 if(busy||closed||!supported)return;
 $('verify').disabled=!state.deliveryReady;
 $('enroll').disabled=state.level!=='enroll';
 $('recovery').disabled=state.level!=='passkey'||state.mode!=='legacy';
 $('activate').disabled=state.level!=='passkey'||state.mode!=='legacy'||!recovery.value||!$('saved').checked;
 $('finish').disabled=state.level!=='passkey'||state.mode!=='passkey';
 $('cancel').disabled=!state.level;
 $('show-recovery').disabled=!recovery.value;
}
async function refresh(){state=await api('state');}
async function run(action){
 if(busy||closed)return;busy=true;buttons();say('Working…');
 try{await action();}catch(error){say(error.name==='NotAllowedError'?'Device prompt cancelled or timed out. You can try again.':error.message);}
 finally{busy=false;buttons();}
}
$('setup-form').addEventListener('submit',event=>{
 event.preventDefault();
 const values={firstCode:$('first-code').value.trim(),secondCode:$('second-code').value.trim()};
 $('first-code').value='';$('second-code').value='';
 run(async()=>{await api('assist',values);await refresh();say('Codes verified. Press Add test passkey within five minutes.');});
});
$('enroll').addEventListener('click',()=>run(async()=>{
 const options=await api('register/options',{}),response=await startRegistration({optionsJSON:options.options});
 await api('register/finish',{ceremony:options.ceremony,response});await refresh();say('Test passkey added. Press Verify passkey sign-in.');
}));
$('signin').addEventListener('click',()=>run(async()=>{
 const options=await api('auth/options',{}),response=await startAuthentication({optionsJSON:options.options});
 await api('auth/finish',{ceremony:options.ceremony,response});await refresh();say(state.mode==='passkey'?'QA passkey access verified. Press Finish and clean up QA setup.':'Sign-in verified. Generate and save your QA recovery code.');
}));
$('recovery').addEventListener('click',()=>run(async()=>{
 recovery.value='';recovery.type='password';$('saved').checked=false;
 const result=await api('recovery-code',{});recovery.value=result.recoveryCode;say('Save the QA recovery code privately, then tick the acknowledgement.');
}));
$('show-recovery').addEventListener('click',()=>{recovery.type=recovery.type==='password'?'text':'password';$('show-recovery').textContent=recovery.type==='text'?'Hide QA recovery code':'Show QA recovery code';});
$('saved').addEventListener('change',buttons);
$('activate').addEventListener('click',()=>run(async()=>{
 if(!$('saved').checked||!recovery.value)throw Error('Save the QA recovery code and tick the acknowledgement first.');
 await api('activate',{recoveryAcknowledged:true});recovery.value='';await refresh();say('QA access enabled. Verify passkey sign-in again before finishing.');
}));
for(const [id,action] of [['finish','complete'],['cancel','cancel']])$(id).addEventListener('click',()=>run(async()=>{
 await api(action,{confirmed:true});closed=true;recovery.value='';$('first-code').value='';$('second-code').value='';
 say(action==='complete'?'Setup completed and this fictional test’s server access cleared. Tell your operator “done”, without codes or screenshots.':'QA setup cancelled and server access cleared. Ask the operator to arrange any fresh attempt.');
}));
$('refresh').addEventListener('click',()=>run(async()=>{await refresh();say(state.level?'Progress checked. Continue with the enabled setup steps.':state.deliveryReady?'Ready for your separately delivered setup codes.':'Setup is not open yet. Wait for your operator to confirm both deliveries.');}));
window.addEventListener('pagehide',()=>{recovery.value='';$('first-code').value='';$('second-code').value='';$('saved').checked=false;});
if(!supported){say('Open this page in a browser that supports passkeys.');buttons();}
else run(async()=>{await refresh();say(state.level?'Progress restored. Continue with the enabled setup steps.':state.deliveryReady?'Ready for your separately delivered setup codes.':'Setup is not open yet. Wait for your operator to confirm both deliveries.');});
