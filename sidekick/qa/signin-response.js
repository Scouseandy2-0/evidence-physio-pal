// Never echo HTML, response bodies or credentials into terminal diagnostics.
export async function readSigninResponse(response,phase){
  const reader=response.body?.getReader();
  const parts=[];let size=0;
  try{
    if(reader) while(true){
      const {done,value}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>65536){await reader.cancel();throw new Error(`${phase}: response exceeded the 64 KB QA limit (HTTP ${response.status}).`);}
      parts.push(value);
    }
  }finally{reader?.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;
  for(const part of parts){bytes.set(part,offset);offset+=part.byteLength;}
  const body=new TextDecoder().decode(bytes);
  const html=/^\s*(?:<!doctype\s+html|<html)/i.test(body);
  const code=body.match(/\b(?:error(?:\s+code)?\s*[: ]\s*|cf-error-code[^>]*>\s*)(1\d{3})\b/i)?.[1];
  const contentType=response.headers.get('content-type')||'';
  const kind=html?'HTML':/json/i.test(contentType)?'invalid JSON':'non-JSON content';
  if(!/^application\/(?:[\w.-]+\+)?json\b/i.test(contentType)) throw new Error(`${phase}: received ${kind} instead of JSON (HTTP ${response.status}${code?`, provider error ${code}`:''}). No QA pass is claimed.`);
  let value;try{value=JSON.parse(body);}catch{throw new Error(`${phase}: received ${kind} instead of valid JSON (HTTP ${response.status}${code?`, provider error ${code}`:''}). No QA pass is claimed.`);}
  if(!value||typeof value!=='object'||Array.isArray(value)) throw new Error(`${phase}: invalid QA response shape (HTTP ${response.status}).`);
  return value;
}
