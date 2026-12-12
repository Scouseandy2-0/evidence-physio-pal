// Feedback around ordinary same-tab information navigation. No interception of
// navigation, credential handling, background retries or changes to save guards.
export function installInformationNavigation(document,window) {
 let timer;
 const clear=()=>{window.clearTimeout(timer);document.getElementById('information-navigation-status')?.remove();};
 const click=event=>{
  const a=event.target.closest?.('a[href]');
  if(!a||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||a.download||a.target)return;
  const href=a.getAttribute('href');
  if(!href||href.startsWith('#'))return;
  let url;try{url=new URL(href,window.location.href);}catch{return;}
  if(url.origin!==window.location.origin||!/^\/(support|installation|privacy|storage|terms|cancellation)\.html$/.test(url.pathname))return;
  clear();const status=document.createElement('p');status.id='information-navigation-status';status.className='notice navigation-loading';status.setAttribute('role','status');status.textContent='Opening '+a.textContent.trim()+'…';document.querySelector('.topbar')?.after(status);
  timer=window.setTimeout(()=>{if(status.isConnected)status.textContent='This page is taking longer to open. Check your connection and try the link again. Your previous page is still open.';},8000);
 };
 document.addEventListener('click',click);window.addEventListener('pageshow',clear);
 return ()=>{clear();document.removeEventListener('click',click);window.removeEventListener('pageshow',clear);};
}
