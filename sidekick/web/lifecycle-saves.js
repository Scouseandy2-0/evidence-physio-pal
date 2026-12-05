// These are best-effort attempts. WorkspaceSync retains pending recovery data
// until a verified acknowledgement; browser suspension never implies success.
export function registerPendingSaveLifecycle({document,window,getSync}) {
  let inFlight;
  const flush=()=>{
    const sync=getSync();
    if(!sync?.account||!sync.pending||sync.invalidPending||sync.status==='conflict'||sync.refreshing||sync.combining||sync.replacing||sync.cacheReadBlocked||inFlight?.sync===sync)return;
    const attempt={sync};inFlight=attempt;
    const done=()=>{if(inFlight===attempt)inFlight=null;};
    try{Promise.resolve(sync.flush()).then(done,done);}catch{done();}

  };
  const visibility=()=>{
    if(document.visibilityState==='hidden'||(document.visibilityState==='visible'&&getSync()?.status==='offline'&&window.navigator?.onLine!==false))flush();
  };
  document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',flush);window.addEventListener('online',flush);
  return ()=>{document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',flush);window.removeEventListener('online',flush);};
}
