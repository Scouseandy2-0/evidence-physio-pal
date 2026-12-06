// A brief route rollout can return an edge-level 404. Never accept 404 as
// evidence of access control, retry authenticated requests or retry a 200.
export async function expectAnonymousGate(request,{wait,delays=[1500,3000,4500,6000,7500]}){
 for(let attempt=0;;attempt++){
  const response=await request();
  const layer=response.headers.get('x-psk-qa-404');
  const {status}=response;
  await response.body?.cancel();
  if(status===401)return {retries:attempt};
  if(status===404&&!layer&&attempt<delays.length){await wait(delays[attempt]);continue;}
  const detail=status===404?' · '+(layer==='adapter'?'QA route not in wrapper allowlist':
    layer==='candidate'?'protected candidate returned not found':'unmarked 404 after '+attempt+' retries'):'';
  throw Object.assign(new Error('Anonymous QA gate did not match'),{qaCode:'HTTP '+status+' (expected 401)'+detail});
 }
}
