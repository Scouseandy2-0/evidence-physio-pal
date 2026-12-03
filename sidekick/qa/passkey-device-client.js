import {startRegistration,startAuthentication,browserSupportsWebAuthn} from '@simplewebauthn/browser';
const status=document.querySelector('#status');let busy=false,finished=false;
async function call(path,data){
 const response=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
 let result;try{result=await response.json();}catch{throw Error('The test could not complete. Keep this page open and try again.');}
 if(!response.ok)throw Error(result.error||'The test could not complete.');return result;
}
async function run(action){if(busy)return;busy=true;status.textContent='Working…';for(const button of document.querySelectorAll('button'))button.disabled=true;
 try{await action();}catch(error){status.textContent=['NotAllowedError','AbortError'].includes(error.name)?'Prompt cancelled or timed out. You can try again.':error.message;}
 finally{busy=false;for(const button of document.querySelectorAll('button'))button.disabled=finished;}}
const api=(action,data)=>call('/api/account/passkeys/'+action,data);
document.querySelector('#add').addEventListener('click',()=>run(async()=>{
 await call('/__qa/device-enrollment',{});
 const options=await api('register/options',{}),response=await startRegistration({optionsJSON:options.options});
 await api('register/finish',{ceremony:options.ceremony,response});status.textContent='Test passkey added. Now verify sign-in with your device.';
}));
for(const [id,purpose] of [['signin','login'],['reauth','reauth']])document.querySelector('#'+id).addEventListener('click',()=>run(async()=>{
 const options=await api('auth/options',{purpose}),response=await startAuthentication({optionsJSON:options.options});
 await api('auth/finish',{purpose,ceremony:options.ceremony,response});status.textContent=purpose==='login'?'Passkey sign-in succeeded. Use Verify again to check reauthentication.':'Reauthentication succeeded. You can finish this device check.';
}));
document.querySelector('#finish').addEventListener('click',()=>run(async()=>{
 if(!document.querySelector('#confirmed').checked)throw Error('Confirm that you completed the device prompts yourself first.');
 const report=await call('/__qa/device-complete',{realDeviceConfirmed:true});finished=report.passed;status.textContent=report.passed?'Device check recorded. Test access and the server copy of the test key have been removed. You can remove the QA passkey from your password manager.':'The device check did not pass.';
}));
if(!browserSupportsWebAuthn()){status.textContent='Open this same test in a current browser on your iPhone or Mac.';for(const button of document.querySelectorAll('button'))button.disabled=true;}
