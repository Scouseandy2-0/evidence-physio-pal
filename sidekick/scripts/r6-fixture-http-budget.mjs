// Fixture-only helper. A caller still owns target/host authorization. Limits
// apply to decoded bytes, including error/redirect responses. No raw diagnostics.
import {performance} from 'node:perf_hooks';

export function makeR6HttpBudget(fetcher,{requestMs=15000,runMs=300000,maxRequests=300,
 maxResponse=6*1024*1024,maxTotal=96*1024*1024,maxRequest=2*1024*1024}={}){
 const deadline=performance.now()+runMs;
 let count=0,total=0,stopped=false,busy=false;
 const fail=(code)=>Object.assign(new Error(code),{safeCode:code});
 return async (url,init)=>{
  if(stopped||busy||++count>maxRequests||performance.now()>=deadline||Buffer.byteLength(init.body??'')>maxRequest){
   stopped=true;throw fail('FIXTURE_HTTP_BUDGET_HOLD');
  }
  busy=true;
  const cancel=new AbortController();let timer;
  const work=async()=>{
   const response=await fetcher(url,{...init,redirect:'manual',signal:cancel.signal});
   if(cancel.signal.aborted)throw fail('FIXTURE_HTTP_TIMEOUT_HOLD');
   const reader=response.body?.getReader(),chunks=[];
   let size=0;
   if(reader)for(;;){
    const {done,value}=await reader.read();
    if(cancel.signal.aborted)throw fail('FIXTURE_HTTP_TIMEOUT_HOLD');
    if(done)break;
    if(!(value instanceof Uint8Array))throw fail('FIXTURE_HTTP_BODY_HOLD');
    size+=value.byteLength;total+=value.byteLength;
    if(size>maxResponse||total>maxTotal)throw fail('FIXTURE_HTTP_SIZE_HOLD');
    chunks.push(Buffer.from(value));
   }
   const bytes=Buffer.concat(chunks,size);
   return {status:response.status,headers:response.headers,
    arrayBuffer:async()=>Uint8Array.from(bytes).buffer,
    json:async()=>{try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
      catch{stopped=true;throw fail('FIXTURE_HTTP_JSON_HOLD');}}
   };
  };
  try{
   return await Promise.race([work(),new Promise((_,reject)=>{
    timer=setTimeout(()=>{cancel.abort();reject(fail('FIXTURE_HTTP_TIMEOUT_HOLD'));},
     Math.max(1,Math.min(requestMs,deadline-performance.now())));
   })]);
  }catch(e){
   stopped=true;cancel.abort();
   throw fail(/^FIXTURE_HTTP_(?:TIMEOUT|SIZE|BODY)_HOLD$/.test(e?.safeCode??'')?e.safeCode:'FIXTURE_HTTP_RESPONSE_HOLD');
  }finally{clearTimeout(timer);busy=false;}
 };
}
