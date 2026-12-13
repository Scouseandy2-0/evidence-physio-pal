// Bounded local/HTTP primitives. No top-level network or credential access.
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {open,lstat,mkdir,readdir,unlink,rmdir} from 'node:fs/promises';
import {resolve,join,relative,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp} from 'node:fs/promises';
export const digest=x=>createHash('sha256').update(x).digest('hex');
export const stop=code=>{throw Object.assign(new Error(code),{safeCode:code});};
export const requireProof=(yes,code)=>{if(!yes)stop(code);};
export const canonical=x=>JSON.stringify(x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,JSON.parse(canonical(x[k]))])):Array.isArray(x)?x.map(v=>JSON.parse(canonical(v))):x);
export function closed(x,keys){requireProof(x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join('|')===[...keys].sort().join('|'),'CLOSED_SCHEMA_REQUIRED');}
export async function bounded(promise,ms,onTimeout=()=>{}){
 requireProof(Number.isFinite(ms)&&ms>0&&ms<=120000,'DEADLINE_EXPIRED');let timer;
 try{return await Promise.race([promise,new Promise((_r,reject)=>{timer=setTimeout(()=>{onTimeout();reject(Object.assign(new Error('IO_DEADLINE'),{safeCode:'IO_DEADLINE'}));},ms);})]);}finally{clearTimeout(timer);}
}
export async function consumeResponse(response,{maxBytes=1048576,deadline=Date.now()+15000,types}={}){
 const ms=()=>Math.min(120000,deadline-Date.now());
 if(types)requireProof(types.some(t=>(response.headers.get('content-type')??'').toLowerCase().startsWith(t)),'RESPONSE_TYPE_REQUIRED');
 const declared=response.headers.get('content-length');if(declared!==null)requireProof(/^\d+$/.test(declared)&&Number(declared)<=maxBytes,'RESPONSE_BODY_CAP');
 const reader=response.body?.getReader();if(!reader)return Buffer.alloc(0);const chunks=[];let size=0;
 try{for(;;){const {done,value}=await bounded(reader.read(),ms(),()=>{void reader.cancel().catch(()=>{});});if(done)break;size+=value.length;requireProof(size<=maxBytes,'RESPONSE_BODY_CAP');chunks.push(value);}requireProof(ms()>0,'IO_DEADLINE');return Buffer.concat(chunks);}
 catch(e){void reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
}
export async function boundedFetch(fetcher,url,init,{maxBytes=1048576,ms=15000,types}={}){
 const deadline=Date.now()+ms,controller=new AbortController();const headers=new Headers(init.headers);
 try{
  const response=await bounded(fetcher(url,{...init,headers,signal:controller.signal,redirect:'manual'}),ms,()=>controller.abort());
  const bytes=await consumeResponse(response,{maxBytes,deadline,types});
  requireProof(Date.now()<deadline,'IO_DEADLINE');
  return {response:new Response(['HEAD'].includes(init.method)||[204,205,304].includes(response.status)?null:bytes,{status:response.status,statusText:response.statusText,headers:response.headers}),bytes};
 }catch(e){controller.abort();if(e.safeCode)throw e;stop('BOUNDED_HTTP_FAILURE');}
}
export function parseBoundedJSON(bytes,maxBytes=1048576){requireProof(bytes.length<=maxBytes,'RESPONSE_BODY_CAP');try{return JSON.parse(bytes.toString());}catch{stop('JSON_INVALID');}}
export async function privateFile(path,{maxBytes=12000000}={}){
 const before=await lstat(path);requireProof(before.isFile()&&!before.isSymbolicLink()&&before.uid===process.getuid()&&(before.mode&0o077)===0&&before.nlink===1&&before.size<=maxBytes,'PRIVATE_FILE_REQUIRED');
 const handle=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);try{const actual=await handle.stat();requireProof(actual.ino===before.ino&&actual.dev===before.dev&&actual.size===before.size,'FILE_CHANGED');const bytes=await handle.readFile();const after=await handle.stat();requireProof(actual.size===after.size&&actual.mtimeMs===after.mtimeMs&&bytes.length===actual.size,'FILE_CHANGED');return bytes;}finally{await handle.close();}
}
export async function verifySourceGraph(root,graph){
 closed(graph,['schemaVersion','files']);requireProof(graph.schemaVersion===1&&graph.files&&Object.keys(graph.files).length<=100,'GRAPH_INVALID');
 const base=resolve(root);
 for(const [path,expected]of Object.entries(graph.files)){
  requireProof(!path.startsWith('/')&&!path.split('/').some(s=>s==='..'||s==='.'||!s)&&/^[a-f0-9]{64}$/.test(expected),'GRAPH_PATH_REQUIRED');
  let parent=dirname(join(base,path));while(parent!==base){const s=await lstat(parent);requireProof(s.isDirectory()&&!s.isSymbolicLink(),'GRAPH_LINK_REFUSED');parent=dirname(parent);}
  const s=await lstat(join(base,path));requireProof(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1,'GRAPH_LINK_REFUSED');
  const h=await open(join(base,path),constants.O_RDONLY|constants.O_NOFOLLOW);try{const a=await h.stat(),bytes=await h.readFile(),b=await h.stat();requireProof(a.ino===b.ino&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&digest(bytes)===expected,'GRAPH_DIGEST_MISMATCH');}finally{await h.close();}
 }
 return digest(canonical(graph));
}
export async function snapshotSourceGraph(root,graph){
 await verifySourceGraph(root,graph);const copy=await mkdtemp(join(tmpdir(),'psk-r6-source-'));
 try{for(const path of Object.keys(graph.files)){const dest=join(copy,path);await mkdir(dirname(dest),{recursive:true,mode:0o700});const h=await open(dest,'wx',0o600);try{const input=await open(join(root,path),constants.O_RDONLY|constants.O_NOFOLLOW);try{const bytes=await input.readFile();requireProof(digest(bytes)===graph.files[path],'GRAPH_DIGEST_MISMATCH');await h.writeFile(bytes);await h.sync();}finally{await input.close();}}finally{await h.close();}}await verifySourceGraph(copy,graph);return copy;}catch(e){await disposePrivateTree(copy);throw e;}
}
// Do not follow links on disposal; a replaced tree is a hold, not a broad rm.
export async function disposePrivateTree(root){
 const dir=await lstat(root);requireProof(dir.isDirectory()&&!dir.isSymbolicLink()&&dir.uid===process.getuid()&&(dir.mode&0o077)===0,'PRIVATE_DIRECTORY_REQUIRED');
 for(const name of await readdir(root)){const p=join(root,name),s=await lstat(p);requireProof(!s.isSymbolicLink()&&s.uid===process.getuid(),'PRIVATE_TREE_CHANGED');if(s.isDirectory())await disposePrivateTree(p);else{requireProof(s.isFile()&&s.nlink===1,'PRIVATE_TREE_CHANGED');await unlink(p);}}
 await rmdir(root);
}
