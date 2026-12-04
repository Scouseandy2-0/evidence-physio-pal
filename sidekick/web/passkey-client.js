// Bundled locally with a pinned library. No CDN, analytics or automatic prompt.
import {startRegistration,startAuthentication,browserSupportsWebAuthn} from '@simplewebauthn/browser';
const status=document.querySelector('#status'),recovery=document.querySelector('#recovery-code');
async function api(action,data){
  const response=await fetch('/api/account/passkeys'+(action?'/'+action:''),{method:data===undefined?'GET':'POST',credentials:'same-origin',headers:data===undefined?{}:{'content-type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
  let result;try{result=await response.json();}catch{throw Error('The service could not complete this request. Start a fresh attempt.');}
  if(!response.ok)throw Error(result.error||'Start a fresh attempt.');return result;
}
async function list(){
  const result=await api(''),container=document.querySelector('#credentials');container.replaceChildren();
  document.querySelector('#mode').textContent=result.mode==='passkey'?'Passkey-only access is enabled.':'Normal sign-in remains available.';
  const recoveryStatus=document.querySelector('#recovery-status');if(recoveryStatus)recoveryStatus.textContent=result.recoveryReady?'A recovery code is configured. Keep your saved copy; generating another replaces it.':'No passkey recovery code is configured. Sign in with your passkey, then generate and save one.';
  document.querySelector('#generate-recovery').textContent=result.recoveryReady?'Replace recovery code':'Generate recovery code';
  document.querySelector('#bootstrap').hidden=result.credentials.length>0||['enroll','recover'].includes(result.level);
  for(const credential of result.credentials){
    const row=document.createElement('li'),text=document.createElement('span'),button=document.createElement('button');
    text.textContent=`${credential.device_type==='multiDevice'?'Synced':'Device'} passkey, added ${new Date(credential.created_at).toLocaleDateString()}. `;
    button.textContent='Remove passkey';button.type='button';button.disabled=result.credentials.length<2;
    button.addEventListener('click',()=>run(async()=>{await api('remove',{credentialId:credential.id});status.textContent='Passkey removed. Sign in again.';container.replaceChildren();}));
    row.append(text,button);container.append(row);
  }
}
let busy=false,closed=false;
async function run(action){
  if(busy||closed)return;busy=true;status.textContent='Working…';
  const disabledBefore=new WeakMap();for(const element of document.querySelectorAll('button')){disabledBefore.set(element,element.disabled);element.disabled=true;}
  try{await action();}catch(error){status.textContent=error.name==='NotAllowedError'?'Passkey prompt cancelled or timed out. You can try again.':error.message;}
  finally{busy=false;for(const element of document.querySelectorAll('button'))if(closed||disabledBefore.has(element))element.disabled=closed||disabledBefore.get(element);}
}
document.querySelector('#signin').addEventListener('click',()=>run(async()=>{
  const options=await api('auth/options',{}),response=await startAuthentication({optionsJSON:options.options});
  await api('auth/finish',{ceremony:options.ceremony,response});try{sessionStorage.removeItem('psk-recovery-request');}catch{}status.textContent='Passkey sign-in verified. You can open your workspace.';await list();
}));
document.querySelector('#reauth').addEventListener('click',()=>run(async()=>{
  const options=await api('auth/options',{purpose:'reauth'}),response=await startAuthentication({optionsJSON:options.options});
  await api('auth/finish',{purpose:'reauth',ceremony:options.ceremony,response});status.textContent='Identity verified for five minutes.';await list();
}));
document.querySelector('#bootstrap').addEventListener('submit',event=>{event.preventDefault();const form=event.currentTarget;run(async()=>{
  const emergencyCode=form.elements.emergencyCode.value.trim();form.elements.emergencyCode.value='';await api('bootstrap',{emergencyCode});status.textContent='Ready to add your first passkey. This enrollment session lasts five minutes.';
});});
document.querySelector('#enroll').addEventListener('click',()=>run(async()=>{
  const options=await api('register/options',{}),response=await startRegistration({optionsJSON:options.options});
  await api('register/finish',{ceremony:options.ceremony,response});status.textContent='Passkey added. Use Sign in with passkey to verify it.';await list();
}));
document.querySelector('#generate-recovery').addEventListener('click',()=>run(async()=>{
  const result=await api('recovery-code',{});recovery.value=result.recoveryCode;document.querySelector('#saved').checked=false;
  status.textContent='Save this code in your password manager. It replaces any previous passkey recovery code and is shown only once.';
}));
document.querySelector('#activate').addEventListener('click',()=>run(async()=>{
  if(!document.querySelector('#saved').checked)throw Error('Save the recovery code and tick the acknowledgement first.');
  await api('activate',{recoveryAcknowledged:true});recovery.value='';status.textContent='Passkey-only access enabled. Sign in again with your passkey.';
}));
let recoveryRequestId;
document.querySelector('#recover').addEventListener('submit',event=>{event.preventDefault();const form=event.currentTarget;run(async()=>{
  if(!recoveryRequestId){try{recoveryRequestId=sessionStorage.getItem('psk-recovery-request');}catch{}recoveryRequestId||=crypto.randomUUID();try{sessionStorage.setItem('psk-recovery-request',recoveryRequestId);}catch{}}
  const data={email:form.elements.email.value,code:form.elements.code.value.trim(),requestId:recoveryRequestId};
  await api('recover',data);form.elements.code.value='';status.textContent='Recovery code consumed and previous passkeys revoked. Add a new passkey now; this enrollment session lasts five minutes. Keep this page open until sign-in succeeds.';
});});
document.querySelector('#invite')?.addEventListener('submit',event=>{event.preventDefault();const form=event.currentTarget;run(async()=>{
  const data=Object.fromEntries(new FormData(form));form.elements.code.value='';
  const options=await api('invite/options',data),response=await startRegistration({optionsJSON:options.options});
  await api('invite/finish',{ceremony:options.ceremony,response});status.textContent='Invited account created. Sign in with your passkey, then save a recovery code.';
});});
document.querySelector('#refresh').addEventListener('click',()=>run(async()=>{await list();status.textContent='Account status refreshed.';}));
if(!browserSupportsWebAuthn()){
  for(const button of document.querySelectorAll('button'))button.disabled=true;
  status.textContent='This browser does not support passkeys. Open this page in a current browser.';
}
window.addEventListener('pagehide',()=>{recovery.value='';});

document.querySelector('#assist')?.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.currentTarget;
  run(async()=>{
    const values={email:form.elements.email.value.trim(),firstCode:form.elements.firstCode.value.trim(),secondCode:form.elements.secondCode.value.trim()};
    form.elements.firstCode.value='';form.elements.secondCode.value='';
    await api('assist',values);
    status.textContent='Setup verified. Press Add a passkey within five minutes.';
  });
});

// Only the candidate passkey surface exposes this action; legacy password
// deletion remains blocked and the dedicated recipient wrapper cannot route it.
document.querySelector('#close-account')?.addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;
  run(async()=>{
    if(form.elements.confirm.value!=='DELETE')throw Error('Type DELETE to confirm permanent closure.');
    await api('close',{confirm:'DELETE'});closed=true;recovery.value='';
    for(const input of document.querySelectorAll('input')){input.value='';if(input.type==='checkbox')input.checked=false;}
    document.querySelector('#credentials').replaceChildren();
    status.textContent='This account and its workspace were closed. Its passkeys, recovery access and sessions were removed.';
  });
});

// Status only: never automatically prompt for a passkey or generate recovery.
list().catch(()=>{status.textContent='Sign in to view your account security status.';});
