// Same-origin account UI only. No credential prompts, recovery generation or logs.
(()=>{
 function enhance(){
  const anchor=document.querySelector('#account-export');if(!anchor||document.querySelector('#account-passkeys'))return;
  const link=document.createElement('a');link.id='account-passkeys';link.className='button secondary';link.href='/owner-setup';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Passkeys & recovery';anchor.insertAdjacentElement('afterend',link);
  // Keep existing nodes/listeners intact; unavailable server actions stay blocked.
  for(const id of ['account-delete','invite-form']){const item=document.getElementById(id);if(!item)continue;item.hidden=true;let previous=item.previousElementSibling;for(let i=0;i<2&&previous;i++){if(!['H3','P'].includes(previous.tagName))break;previous.hidden=true;previous=previous.previousElementSibling;}}
  for(const id of ['invite-status','invite-list','account-list']){const item=document.getElementById(id);if(item)item.hidden=true;}
  const status=document.createElement('p');status.id='account-security-status';status.className='subtle';status.setAttribute('role','status');status.textContent='Checking passkey and recovery status…';anchor.parentElement.insertAdjacentElement('afterend',status);
  fetch('/api/account/security-status',{credentials:'same-origin',headers:{accept:'application/json'}}).then(async response=>{if(!response.ok)throw Error('Unavailable');const data=await response.json();status.textContent=`${data.passkeys>0?'Passkey available.':'No passkey added.'} ${data.recoveryReady?'Recovery code configured.':'Passkey recovery code not configured.'} ${data.passkeyOnly?'Passkey-only access enabled.':'Normal sign-in remains available.'}`;}).catch(()=>{status.textContent='Open Passkeys & recovery to check your account.';});
 }
 new MutationObserver(enhance).observe(document.documentElement,{childList:true,subtree:true});enhance();
})();
