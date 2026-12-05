// Edge assets only. The exact incumbent handler still answers first.
export function usabilityAssets(incumbent,{changes,extraCSS}) {
 const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
 const tag='2026-12-05-usability-c98606c';
 const types={'/app.js':/(?:java|ecma)script/i,'/styles.css':/^text\/css/i,'/portfolio-exports.js':/(?:java|ecma)script/i};
 const apply=(source,pairs)=>{
  let next=source;
  for(const [from,to] of pairs){
   const i=next.indexOf(from);
   if(i<0||i!==next.lastIndexOf(from))return source;
   next=next.slice(0,i)+to+next.slice(i+from.length);
  }
  return next;
 };
 return async function(request,env,ctx){
  const response=await incumbent(request,env,ctx);
  const url=new URL(request.url),path=url.pathname;
  if(url.origin!==origin||request.method!=='GET'||!Object.hasOwn(types,path)||
    response.status!==200||!response.body||!types[path].test(response.headers.get('content-type')||'')||
    !response.headers.get('cache-control')?.includes('no-store')||response.headers.has('content-encoding')) return response;
  const headers=new Headers(response.headers);
  for(const name of ['content-length','etag','last-modified','accept-ranges','content-range','content-digest','digest'])headers.delete(name);
  if(path==='/portfolio-exports.js'){
   // Process only the tail containing the exact renderer snippet. Stream the
   // dependency bytes unchanged; do not decode or rebuild the ~2 MB module.
   const n=16500, encoder=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
   let tail=new Uint8Array(0);
   const transport=new TransformStream({
    transform(bytes,controller) {
     if(tail.length+bytes.length<=n){const joined=new Uint8Array(tail.length+bytes.length);joined.set(tail);joined.set(bytes,tail.length);tail=joined;return;}
     if(bytes.length>=n){if(tail.length)controller.enqueue(tail);if(bytes.length>n)controller.enqueue(bytes.subarray(0,bytes.length-n));tail=bytes.slice(-n);return;}
     const drop=tail.length+bytes.length-n;controller.enqueue(tail.subarray(0,drop));
     const joined=new Uint8Array(n);joined.set(tail.subarray(drop));joined.set(bytes,n-bytes.length);tail=joined;
    },
    flush(controller){
     let i=0; while(i<tail.length&&(tail[i]&192)===128)i++;
     try {
      const previous=decoder.decode(tail.subarray(i));const patched=apply(previous,changes[path]);
      if(previous!==patched){if(i)controller.enqueue(tail.subarray(0,i));controller.enqueue(encoder.encode(patched));return;}
     }catch{}
     controller.enqueue(tail);
    }
   });
   return new Response(response.body.pipeThrough(transport),{status:200,statusText:response.statusText,headers});
  }
  // This branch is for two known static text assets only (never account data).
  if(Number(response.headers.get('content-length')||0)>600000)return response;
  const original=await response.text();
  const value=path==='/styles.css'
    ?original.includes('.portfolio-stats')&&!original.includes('#portfolio-selection:focus')?original+extraCSS:original
    :apply(original,changes[path]);
  if(value!==original)headers.set('x-physiosidekick-usability',tag);
  return new Response(value,{status:200,statusText:response.statusText,headers});
 };
}
