// One exact read-only diagnostic. Never imports/executes the creation executor.
// No raw response, provider strings, names, IDs, headers or credentials emitted.
import {open,lstat,realpath,mkdir,readFile} from 'node:fs/promises';
import {constants as F} from 'node:fs';import {join,resolve,dirname} from 'node:path';
import {homedir} from 'node:os';import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const stop=code=>{throw Object.assign(new Error(code),{safeCode:code});};
const need=(x,code)=>{if(!x)stop(code);};
const hash=x=>createHash('sha256').update(x).digest('hex');
export const SOURCE_SHA256=hash(await readFile(new URL(import.meta.url)));
export const TARGET=Object.freeze({account:'09bd718f25630e02eba101377080432a',url:'https://api.cloudflare.com/client/v4/accounts/09bd718f25630e02eba101377080432a/workers/workers?page=1&per_page=100',cutoff:Date.parse('2026-12-13T23:59:00.000Z')});
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const type=x=>x===null?'null':Array.isArray(x)?'array':['object','string','number','boolean','undefined'].includes(typeof x)?typeof x:'other';
const arrayKind=x=>Array.isArray(x)?(x.length?'nonempty_array':'empty_array'):type(x);
const numericKind=x=>Number.isSafeInteger(x)?(x===0?'zero':x===1?'one':x===100?'hundred':x>0?'other_positive_integer':'negative_integer'):type(x)==='number'?'invalid_number':type(x);
export function envelopeShape(value){
 const root=object(value),has=k=>root&&Object.hasOwn(value,k),get=k=>has(k)?value[k]:undefined;
 const checks={rootObject:root,successTrue:get('success')===true,errorsEmpty:Array.isArray(get('errors'))&&get('errors').length===0,messagesEmpty:Array.isArray(get('messages'))&&get('messages').length===0,resultPresent:has('result'),knownTopLevelOnly:root&&Object.keys(value).every(k=>['success','errors','messages','result','result_info'].includes(k))};
 const s={rootType:type(value),checks,successType:type(get('success')),errorsShape:arrayKind(get('errors')),messagesShape:arrayKind(get('messages')),resultShape:arrayKind(get('result')),paginationType:type(get('result_info')),pagination:{}};
 const info=get('result_info');for(const key of ['page','per_page','count','total_count','total_pages'])s.pagination[key]=numericKind(object(info)&&Object.hasOwn(info,key)?info[key]:undefined);
 s.matchesOriginalEnvelopePredicate=Object.values(checks).every(Boolean);
 // This intentionally does not accept the response or infer account emptiness.
 return s;
}
export function credentialSyntax(token){need(typeof token==='string'&&/^[A-Za-z0-9._~-]{20,1024}$/.test(token),'CREDENTIAL_SYNTAX_HOLD');}
async function bounded(promise,ms,cancel){need(ms>0,'DIAGNOSTIC_WINDOW_EXPIRED');let timer;try{return await Promise.race([promise,new Promise((_r,reject)=>{timer=setTimeout(()=>{cancel();reject(Object.assign(new Error('DIAGNOSTIC_TIMEOUT'),{safeCode:'DIAGNOSTIC_TIMEOUT'}));},ms);})]);}finally{clearTimeout(timer);}}
export async function diagnoseInventory({token,session,fetcher=fetch,now=Date.now,monotonic=()=>performance.now()}){
 const receipt={kind:'owner-only-r6-inventory-envelope-shape',account:TARGET.account,outcome:'hold',stage:'local_guard',providerReadAttempts:0,providerMutationAttempts:0,credentialsIncluded:false,rawResponseIncluded:false,creationAuthorised:false};
 const started=now(),mono=monotonic();let abort;
 const guard=()=>{const elapsed=monotonic()-mono;need(Number.isSafeInteger(session.expiresAt)&&session.sourceSHA256===SOURCE_SHA256&&session.account===TARGET.account&&elapsed>=0&&now()>=started+elapsed-1000&&started+elapsed<session.expiresAt&&now()<session.expiresAt&&session.expiresAt<=TARGET.cutoff,'DIAGNOSTIC_WINDOW_EXPIRED');return Math.min(15000,session.expiresAt-now());};
 try{
  credentialSyntax(token);guard();await session.claim();guard();
  receipt.stage='inventory_get';abort=new AbortController();const ms=guard(),deadline=now()+ms;
  receipt.providerReadAttempts=1;
  const response=await bounded(fetcher(TARGET.url,{method:'GET',headers:{authorization:'Bearer '+token},redirect:'error',signal:abort.signal}),ms,()=>abort.abort());
  need(Number.isInteger(response.status)&&response.status>=100&&response.status<=599,'HTTP_STATUS_INVALID');receipt.httpStatus=response.status;
  const reader=response.body?.getReader();need(reader,'RESPONSE_BODY_MISSING');let size=0;const chunks=[];
  try{for(;;){const next=await bounded(reader.read(),Math.min(guard(),deadline-now()),()=>{abort.abort();void reader.cancel().catch(()=>{});});if(next.done)break;size+=next.value.length;need(size<=262144,'RESPONSE_SIZE_HOLD');chunks.push(next.value);}}catch(e){void reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
  guard();need(now()<deadline,'DIAGNOSTIC_TIMEOUT');let value;
  try{value=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks)));}catch{stop('RESPONSE_JSON_HOLD');}
  guard();need(now()<deadline,'DIAGNOSTIC_TIMEOUT');receipt.shape=envelopeShape(value);
  return {...receipt,outcome:'diagnostic_shape_only',stage:'complete',httpSuccessful:response.status>=200&&response.status<300,accountEmptyVerified:false};
 }catch(e){return {...receipt,outcome:'hold',reason:/^[A-Z0-9_]{1,80}$/.test(e.safeCode??'')?e.safeCode:'NETWORK_OR_LOCAL_HOLD',noRetry:true};}
 finally{abort?.abort();}
}
async function safeDirectory(path){try{const s=await lstat(path);need(s.isDirectory()&&await realpath(path)===path,'PRIVATE_PATH_HOLD');}catch(e){if(e.code!=='ENOENT')throw e;need(dirname(path)!==path,'PRIVATE_PATH_HOLD');await safeDirectory(dirname(path));await mkdir(path,{mode:0o700});}}
async function writeOnce(path,value){const f=await open(path,F.O_WRONLY|F.O_CREAT|F.O_EXCL|F.O_NOFOLLOW,0o600);try{await f.writeFile(JSON.stringify(value)+'\n');await f.sync();}finally{await f.close();}}
export async function privateSession(folder,{prepare=false,now=Date.now}={}){
 need(resolve(folder)===folder,'PRIVATE_PATH_HOLD');if(prepare)await safeDirectory(folder);
 const s=await lstat(folder);need(await realpath(folder)===folder&&s.isDirectory()&&s.uid===process.getuid()&&(s.mode&0o777)===0o700,'PRIVATE_PATH_HOLD');
 const path=join(folder,'approval.json');
 try{await lstat(path);}catch(e){if(e.code!=='ENOENT'||!prepare)throw e;const openedAt=now();need(openedAt<TARGET.cutoff,'DIAGNOSTIC_WINDOW_EXPIRED');await writeOnce(path,{account:TARGET.account,sourceSHA256:SOURCE_SHA256,openedAt,expiresAt:Math.min(openedAt+300000,TARGET.cutoff)});}
 const f=await open(path,F.O_RDONLY|F.O_NOFOLLOW);let value;
 try{const st=await f.stat();need(st.isFile()&&st.uid===process.getuid()&&st.nlink===1&&(st.mode&0o777)===0o600&&st.size<=1024,'PRIVATE_STATE_HOLD');value=JSON.parse(await f.readFile('utf8'));}finally{await f.close();}
 need(object(value)&&Object.keys(value).sort().join(',')==='account,expiresAt,openedAt,sourceSHA256'&&value.account===TARGET.account&&value.sourceSHA256===SOURCE_SHA256&&Number.isSafeInteger(value.openedAt)&&value.expiresAt===Math.min(value.openedAt+300000,TARGET.cutoff)&&now()>=value.openedAt-1000&&now()<value.expiresAt,'PRIVATE_STATE_OR_EXPIRY_HOLD');
 try{await lstat(join(folder,'read-attempted.json'));stop('DIAGNOSTIC_ALREADY_ATTEMPTED_NO_RETRY');}catch(e){if(e.code!=='ENOENT')throw e;}
 return {...value,claim:async()=>{need(now()<value.expiresAt,'DIAGNOSTIC_WINDOW_EXPIRED');await writeOnce(join(folder,'read-attempted.json'),{account:TARGET.account,sourceSHA256:SOURCE_SHA256,attemptedAt:now(),method:'GET',purpose:'inventory_envelope_shape_only'});const d=await open(folder,F.O_RDONLY|F.O_DIRECTORY|F.O_NOFOLLOW);try{const fresh=await lstat(folder);need(fresh.ino===s.ino&&fresh.dev===s.dev,'PRIVATE_PATH_HOLD');await d.sync();}finally{await d.close();}}};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 let token;
 try{
  need(process.argv.length===3&&['--prepare-diagnostic','--approved-diagnostic'].includes(process.argv[2]),'EXACT_MODE_REQUIRED');need(/^v(?:22|24)\./.test(process.version),'REVIEWED_NODE_REQUIRED');
  const folder=join(homedir(),'PhysioSidekick-R6-Private','inventory-envelope-shape-20261213');
  const session=await privateSession(folder,{prepare:process.argv[2]==='--prepare-diagnostic'});
  if(process.argv[2]==='--prepare-diagnostic')console.log(JSON.stringify({outcome:'local_diagnostic_preflight_only',expiresAt:session.expiresAt,expiresAtUTC:new Date(session.expiresAt).toISOString(),credentialsRequested:false,networkRequests:0,originalCreationWindowExtended:false}));
  else{
   need(!process.stdin.isTTY,'HIDDEN_LAUNCHER_PIPE_REQUIRED');const parts=[];let size=0;for await(const part of process.stdin){size+=part.length;need(size<=1025,'CREDENTIAL_SYNTAX_HOLD');parts.push(part);}
   token=Buffer.concat(parts).toString('utf8');need(token.endsWith('\n'),'HIDDEN_LAUNCHER_PIPE_REQUIRED');token=token.slice(0,-1);
   const receipt=await diagnoseInventory({token,session});console.log(JSON.stringify(receipt));if(receipt.outcome==='hold')process.exitCode=2;
  }
 }catch(e){console.log(JSON.stringify({kind:'owner-only-r6-inventory-envelope-shape',outcome:'hold',stage:'local_guard',reason:/^[A-Z0-9_]{1,80}$/.test(e.safeCode??'')?e.safeCode:'PRIVATE_STATE_HOLD',providerReadAttempts:0,providerMutationAttempts:0,credentialsIncluded:false}));process.exitCode=1;}
 finally{token=undefined;}
}
