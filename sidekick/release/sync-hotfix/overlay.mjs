// Only an exact known, already-authorized static sync.js response can change.
export function syncHotfix(incumbent,policy){
 const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
 const old='7cbc93b32b53aeb1d1c04b5662e1d0e57e4bcbee7e93ab405aa1f98c319f2f4d';
 const next='f03d22b051bbbd11ec0cf16bf24bec3bb96ea38486802eebdc267da6dbdc0164';
 if(policy?.before!==old||policy?.after!==next||typeof policy?.module!=='string')throw Error('SYNC_HOTFIX_POLICY_INVALID');
 const targetBytes=new TextEncoder().encode(policy.module);
 const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 let selfCheck;
 return async (request,env,ctx)=>{
  const response=await incumbent(request,env,ctx);
  const url=new URL(request.url);
  if(url.origin!==origin||url.pathname!=='/sync.js'||request.method!=='GET'||request.headers.has('range')||
   response.status!==200||!response.body||!(/^(?:application|text)\/(?:javascript|ecmascript)(?:;|$)/i.test(response.headers.get('content-type')||''))||
   !/(?:^|,)\s*no-store\s*(?:,|$)/i.test(response.headers.get('cache-control')||'')||
   response.headers.has('content-encoding')||response.headers.has('content-range'))return response;
  try{
   const limit=65536,declared=response.headers.get('content-length');
   if(targetBytes.length>limit||declared&&(!/^\d+$/.test(declared)||Number(declared)>limit))return response;
   const reader=response.clone().body.getReader(),parts=[];let size=0;
   try{
    while(true){
     const result=await reader.read();
     if(result.done)break;
     size+=result.value.length;
     if(size>limit){void reader.cancel().catch(()=>{});return response;}
     parts.push(result.value);
    }
   }finally{reader.releaseLock();}
   const received=new Uint8Array(size);let offset=0;
   for(const part of parts){received.set(part,offset);offset+=part.length;}
   if(await hex(received)!==old)return response;
   selfCheck??=hex(targetBytes).then(hash=>hash===next);
   if(!await selfCheck)return response;
   const headers=new Headers(response.headers);
   for(const key of ['content-length','content-digest','etag','last-modified','accept-ranges','digest'])headers.delete(key);
   headers.set('x-physiosidekick-sync','conflict-base-2026-12-05');
   return new Response(targetBytes,{status:response.status,statusText:response.statusText,headers});
  }catch{return response;}
 };
}
