// Separately approved compatibility candidate; original bootstrap remains frozen.
// Narrow owner-only bootstrap. No application/checker imports, OAuth, CLI,
// account/target overrides, uploads, deployments, bindings or retry mechanism.
import {open,lstat,realpath,mkdir,unlink,readFile} from 'node:fs/promises';
import {constants as F} from 'node:fs';import {join,resolve,dirname} from 'node:path';
import {homedir} from 'node:os';import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const fail=code=>{throw Object.assign(new Error(code),{safeCode:code});};
const need=(x,code)=>{if(!x)fail(code);};
const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
export const DARK_SOURCE_SHA256=hash(await readFile(new URL(import.meta.url),'utf8'));
const plain=x=>x&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>need(plain(x)&&Object.keys(x).sort().join(',')===[...keys].sort().join(','),'CLOSED_STATE_REQUIRED');
const ID=/^[a-f0-9]{32}$/;
export const DARK_PLAN=Object.freeze({account:'09bd718f25630e02eba101377080432a',accountName:'PhysioSidekick R6 Disposable QA',worker:'physiosidekick-r6-qa-1a81541c7dbce790',tag:'psk-r6-dcc9140c363b371dd6a19697ed32a993',suffix:'physiosidekick-r6-disposable-qa.workers.dev',notAfterUTC:Date.parse('2026-12-13T23:59:00.000Z'),normalMs:900000,cleanupMs:1800000,attempt:'envelope-compat-20261213',predecessorSHA256:'4460e33df47c6acf8614f88426d1833361a85d6a0a1672d8a08e092c5aee7223'});
export const CREATE_BODY=Object.freeze({name:DARK_PLAN.worker,tags:Object.freeze([DARK_PLAN.tag]),subdomain:Object.freeze({enabled:false,previews_enabled:false}),observability:Object.freeze({enabled:false}),logpush:false,tail_consumers:Object.freeze([])});
const PLAN_HASH=hash({plan:DARK_PLAN,body:CREATE_BODY});
export function assertExactPlan(p){need(plain(p)&&p.account!=='671951196d158c64338d275cbf853653'&&hash(p)===hash(DARK_PLAN),'EXACT_ISOLATED_PLAN_REQUIRED');}
export function validToken(token){need(typeof token==='string'&&/^[A-Za-z0-9._~-]{20,1024}$/.test(token),'CREDENTIAL_SYNTAX_HOLD');}
function timestamp(s){need(typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?Z$/.test(s),'TIMESTAMP_INVALID');const n=Date.parse(s);need(Number.isFinite(n)&&new Date(n).toISOString().slice(0,19)===s.slice(0,19),'TIMESTAMP_INVALID');return n;}
function sameTimestamp(a,b){timestamp(a);timestamp(b);const key=s=>s.slice(0,19)+'.'+s.slice(19,-1).replace(/^\./,'').padEnd(9,'0');return key(a)===key(b);}
export function workerIdentity(w,window,original){
 need(plain(w)&&ID.test(w.id)&&w.name===DARK_PLAN.worker&&Array.isArray(w.tags)&&w.tags.length===1&&w.tags[0]===DARK_PLAN.tag,'WORKER_IDENTITY_HOLD');
 const at=timestamp(w.created_on);need(at>=window.openedAt-1000&&at<=window.now+1000,'WORKER_TIME_HOLD');
 if(original)need(w.id===original.id&&sameTimestamp(w.created_on,original.created_on),'ORIGINAL_IDENTITY_MISMATCH');
 return {id:w.id,name:w.name,tag:DARK_PLAN.tag,created_on:w.created_on};
}
export function darkMetadata(w,{allowExposure=false}={}){
 need(Object.keys(w).every(k=>['id','name','tags','created_on','updated_on','deployed_on','subdomain','observability','logpush','tail_consumers','references','previews_base_config'].includes(k)),'UNKNOWN_WORKER_METADATA_HOLD');
 need(plain(w.subdomain)&&typeof w.subdomain.enabled==='boolean'&&typeof w.subdomain.previews_enabled==='boolean','EXPOSURE_METADATA_MISSING');
 if(!allowExposure)need(!w.subdomain.enabled&&!w.subdomain.previews_enabled,'UNEXPECTED_PUBLIC_EXPOSURE');
 need(w.logpush===false&&plain(w.observability)&&w.observability.enabled===false&&Array.isArray(w.tail_consumers)&&w.tail_consumers.length===0,'OBSERVABILITY_OR_TAIL_HOLD');
 for(const cfg of [w.observability,w.previews_base_config?.observability].filter(Boolean)){
  need(cfg.enabled!==true,'OBSERVABILITY_OR_TAIL_HOLD');for(const k of ['logs','traces','issues'])if(cfg[k])need(cfg[k].enabled!==true&&(!cfg[k].destinations||Array.isArray(cfg[k].destinations)&&cfg[k].destinations.length===0),'OBSERVABILITY_OR_TAIL_HOLD');
 }
 need(w.deployed_on==null,'DEPLOYMENT_PRESENT_HOLD');
 need(plain(w.references),'REFERENCES_UNVERIFIED');
 for(const values of Object.values(w.references))need(Array.isArray(values)&&values.length===0,'REFERENCES_PRESENT_OR_UNKNOWN');
 if(w.previews_base_config){const p=w.previews_base_config;need(!p.env||plain(p.env)&&Object.keys(p.env).length===0,'PREVIEW_BINDINGS_PRESENT');need(p.logpush!==true&&(!p.tail_consumers||Array.isArray(p.tail_consumers)&&p.tail_consumers.length===0),'PREVIEW_INTEGRATION_PRESENT');}
}
const noNotifications=x=>x===null||Array.isArray(x)&&x.length===0;
function canonicalEnvelope(j,{list=false}={}){
 need(plain(j)&&j.success===true&&Object.hasOwn(j,'errors')&&noNotifications(j.errors)&&Object.hasOwn(j,'messages')&&noNotifications(j.messages)&&Object.hasOwn(j,'result'),'PROVIDER_ENVELOPE_HOLD');
 need(Object.keys(j).every(k=>['success','errors','messages','result',...(list?['result_info']:[])].includes(k)),'PROVIDER_ENVELOPE_HOLD');return j.result;
}
function deleteAcknowledgement(j){need(plain(j)&&j.success===true&&Object.hasOwn(j,'errors')&&noNotifications(j.errors)&&Object.hasOwn(j,'messages')&&noNotifications(j.messages)&&Object.keys(j).every(k=>['success','errors','messages','result'].includes(k))&&(!Object.hasOwn(j,'result')||j.result===null),'DELETE_ACK_HOLD');}
function onePage(j){const rows=canonicalEnvelope(j,{list:true}),i=j.result_info;need(Array.isArray(rows)&&plain(i)&&i.page===1&&i.per_page===100&&Number.isSafeInteger(i.total_count)&&i.total_count===rows.length&&i.count===rows.length&&rows.length<=1,'INVENTORY_INCOMPLETE_HOLD');if(Object.hasOwn(i,'total_pages'))need(rows.length?i.total_pages===1:[0,1].includes(i.total_pages),'INVENTORY_INCOMPLETE_HOLD');return rows;}
const recordKeys={opened:['planHash','sourceSHA256','openedAt','normalUntil','cleanupUntil'],baseline:['count'],create_intent:['bodyHash'],create_ack:['id','name','tag','created_on'],owned:['id','name','tag','created_on'],dark_verified:['id'],delete_intent:['id'],deleted:['id']};
export function inspectJournal(events){
 need(Array.isArray(events)&&events.length>0&&events.length<=8,'JOURNAL_INVALID');let previous='0'.repeat(64),last=0;const state={};
 for(const [index,e]of events.entries()){
  exact(e,['sequence','previous','at','kind','data','hash']);need(e.sequence===index&&e.previous===previous&&Number.isSafeInteger(e.at)&&e.at>=last&&recordKeys[e.kind],'JOURNAL_INVALID');exact(e.data,recordKeys[e.kind]);const {hash:pin,...row}=e;need(hash(row)===pin&&!state[e.kind],'JOURNAL_INTEGRITY_HOLD');
  if(index===0){need(e.kind==='opened'&&e.data.planHash===PLAN_HASH&&e.data.sourceSHA256===DARK_SOURCE_SHA256&&e.data.openedAt===e.at&&e.data.normalUntil===e.at+DARK_PLAN.normalMs&&e.data.cleanupUntil===e.at+DARK_PLAN.cleanupMs&&e.data.cleanupUntil<=DARK_PLAN.notAfterUTC,'ORIGINAL_APPROVAL_WINDOW_HOLD');}
  else{
   need(e.kind!=='opened'&&e.at<=state.opened.cleanupUntil,'JOURNAL_WINDOW_HOLD');
   if(['baseline','create_intent','create_ack','owned','dark_verified'].includes(e.kind))need(e.at<state.opened.normalUntil||['owned','dark_verified'].includes(e.kind),'JOURNAL_WINDOW_HOLD');
   if(e.kind==='baseline')need(e.data.count===0&&!state.create_intent,'BASELINE_NOT_EMPTY');
   if(e.kind==='create_intent')need(state.baseline&&e.data.bodyHash===hash(CREATE_BODY),'CREATE_NOT_PERMITTED');
   if(e.kind==='create_ack')need(state.create_intent&&ID.test(e.data.id)&&e.data.name===DARK_PLAN.worker&&e.data.tag===DARK_PLAN.tag&&timestamp(e.data.created_on)>=state.opened.openedAt-1000&&timestamp(e.data.created_on)<=e.at+1000,'CREATE_ACK_INVALID');
   if(e.kind==='owned')need(state.create_ack&&e.data.id===state.create_ack.id&&e.data.name===state.create_ack.name&&e.data.tag===state.create_ack.tag&&sameTimestamp(e.data.created_on,state.create_ack.created_on),'OWNERSHIP_NOT_GRANTED');
   if(e.kind==='dark_verified')need(state.owned&&e.data.id===state.owned.id,'DARK_IDENTITY_HOLD');
   if(e.kind==='delete_intent')need(state.owned&&e.data.id===state.owned.id,'CLEANUP_OWNERSHIP_REQUIRED');
   if(e.kind==='deleted')need(state.delete_intent&&e.data.id===state.delete_intent.id,'DELETE_ACK_HOLD');
  }
  state[e.kind]=structuredClone(e.data);previous=pin;last=e.at;
 }
 return state;
}

// The predecessor must be the exact, unmodified one-row pre-create hold.
// Read only: never erase, migrate, truncate or renew its original journal.
export async function verifyPrecreatePredecessor(folder,{now=Date.now}={}){
 need(resolve(folder)===folder,'PREDECESSOR_PATH_HOLD');
 const dir=await lstat(folder);need(dir.isDirectory()&&await realpath(folder)===folder&&dir.uid===process.getuid()&&(dir.mode&0o777)===0o700,'PREDECESSOR_PRIVATE_HOLD');
 try{await lstat(join(folder,'operation.lock'));fail('PREDECESSOR_BUSY_HOLD');}catch(e){if(e.code!=='ENOENT')throw e;}
 const f=await open(join(folder,'operation.jsonl'),F.O_RDONLY|F.O_NOFOLLOW);
 try{const s=await f.stat();need(s.isFile()&&s.uid===process.getuid()&&s.nlink===1&&(s.mode&0o777)===0o600&&s.size<=4096,'PREDECESSOR_PRIVATE_HOLD');const bytes=Buffer.alloc(4097),{bytesRead}=await f.read(bytes,0,bytes.length,0),after=await f.stat();need(bytesRead===s.size&&after.size===s.size&&after.mtimeMs===s.mtimeMs,'PREDECESSOR_CHANGED_HOLD');const raw=new TextDecoder('utf8',{fatal:true}).decode(bytes.subarray(0,bytesRead));need(hash(raw)===DARK_PLAN.predecessorSHA256,'PREDECESSOR_NOT_EXACT_PRECREATE_HOLD');need(now()>=1797179286135,'PREDECESSOR_CREATION_WINDOW_NOT_EXPIRED');return {fingerprint:DARK_PLAN.predecessorSHA256,oldMutationIntentAbsent:true,originalJournalModified:false};}finally{await f.close();}
}

// Private fixed-run journal; no credentials or arbitrary provider strings.
async function safeDirectory(folder){try{const s=await lstat(folder);need(s.isDirectory()&&!s.isSymbolicLink()&&await realpath(folder)===folder,'DIRECTORY_LINK_HOLD');}catch(e){if(e.code!=='ENOENT')throw e;const parent=dirname(folder);need(parent!==folder,'PRIVATE_PATH_REQUIRED');await safeDirectory(parent);await mkdir(folder,{mode:0o700});}}
export async function withDarkJournal(folder,{prepare=false,now=Date.now}={},callback){
 need(resolve(folder)===folder,'PRIVATE_PATH_REQUIRED');
 if(prepare)await safeDirectory(folder);
 const s=await lstat(folder);need(await realpath(folder)===folder&&s.isDirectory()&&s.uid===process.getuid()&&(s.mode&0o777)===0o700,'PRIVATE_DIRECTORY_REQUIRED');
 const directory=await open(folder,F.O_RDONLY|F.O_DIRECTORY|F.O_NOFOLLOW);let lock,file,busy=false,broken=false;
 const lockPath=join(folder,'operation.lock'),path=join(folder,'operation.jsonl');
 try{
  lock=await open(lockPath,F.O_WRONLY|F.O_CREAT|F.O_EXCL|F.O_NOFOLLOW,0o600);
  try{file=await open(path,F.O_RDWR|F.O_APPEND|F.O_NOFOLLOW);}catch(e){if(e.code!=='ENOENT'||!prepare)throw e;file=await open(path,F.O_RDWR|F.O_APPEND|F.O_NOFOLLOW|F.O_CREAT|F.O_EXCL,0o600);}
  let stat=await file.stat();need(stat.isFile()&&stat.nlink===1&&stat.uid===process.getuid()&&(stat.mode&0o777)===0o600&&stat.size<=16384,'PRIVATE_JOURNAL_REQUIRED');
  const bytes=Buffer.alloc(16385),{bytesRead}=await file.read(bytes,0,bytes.length,0);need(bytesRead===stat.size,'JOURNAL_CHANGED');
  const stable=await file.stat();need(stable.size===stat.size&&stable.mtimeMs===stat.mtimeMs,'JOURNAL_CHANGED');
  let events=[];if(bytesRead){need(bytes[bytesRead-1]===10,'TORN_JOURNAL_HOLD');try{events=new TextDecoder('utf8',{fatal:true}).decode(bytes.subarray(0,bytesRead)).trimEnd().split('\n').map(x=>JSON.parse(x));}catch{fail('JOURNAL_JSON_HOLD');}inspectJournal(events);}
  const append=async(kind,data)=>{
   need(!busy&&!broken,'JOURNAL_BUSY');busy=true;
   try{const row={sequence:events.length,previous:events.at(-1)?.hash??'0'.repeat(64),at:kind==='opened'?data.openedAt:now(),kind,data:structuredClone(data)},next=[...events,{...row,hash:hash(row)}];inspectJournal(next);const encoded=Buffer.from(JSON.stringify(next.at(-1))+'\n');const current=await file.stat(),named=await lstat(path),dir=await lstat(folder);need(current.ino===named.ino&&current.dev===named.dev&&dir.ino===s.ino&&dir.dev===s.dev&&current.size+encoded.length<=16384,'JOURNAL_CHANGED');const written=await file.write(encoded);need(written.bytesWritten===encoded.length,'TORN_JOURNAL_HOLD');await file.sync();events=next;}catch(e){broken=true;throw e;}finally{busy=false;}
  };
  if(!events.length){need(prepare,'JOURNAL_MISSING');const at=now();await append('opened',{planHash:PLAN_HASH,sourceSHA256:DARK_SOURCE_SHA256,openedAt:at,normalUntil:at+DARK_PLAN.normalMs,cleanupUntil:at+DARK_PLAN.cleanupMs});await directory.sync();}
  return await callback({events:()=>structuredClone(events),append});
 }finally{
  try{await file?.close();}finally{if(lock){await lock.close();if(!broken&&!busy){await unlink(lockPath);await directory.sync();}}await directory.close();}
 }
}
async function limited(promise,ms,cancel){need(ms>0&&ms<=15000,'OPERATION_DEADLINE');let timer;try{return await Promise.race([promise,new Promise((_r,reject)=>{timer=setTimeout(()=>{cancel?.();reject(Object.assign(new Error('HTTP_TIMEOUT_HOLD'),{safeCode:'HTTP_TIMEOUT_HOLD'}));},ms);})]);}finally{clearTimeout(timer);}}

export async function executeDarkWorker({mode,journal,token,plan=DARK_PLAN,fetcher=fetch,now=Date.now,monotonic=()=>performance.now()}){
 const receipt={kind:'owner-only-dark-worker-bootstrap',account:DARK_PLAN.account,worker:DARK_PLAN.worker,outcome:'hold',stage:'local_guard',credentialsIncluded:false,oauthChanged:false,providerMutationAttempts:0};let state;
 const monoStart=monotonic(),wallStart=now();
 const guard=cleanup=>{const events=journal.events();state=inspectJournal(events);const elapsed=monotonic()-monoStart,deadline=cleanup?state.opened.cleanupUntil:state.opened.normalUntil;need(elapsed>=0&&wallStart+elapsed<deadline&&now()<deadline&&now()>=wallStart+elapsed-1000&&now()>=events.at(-1).at-1000,'APPROVAL_EXPIRED_HOLD');return Math.min(15000,deadline-now());};
 const workerPath=id=>'/workers/workers/'+id;
 const request=async(op,id)=>{
  const cleanup=mode!=='create',ms=guard(cleanup),callDeadline=now()+ms,controller=new AbortController(),base='https://api.cloudflare.com/client/v4/accounts/'+DARK_PLAN.account;
  const choices={inventory:['GET','/workers/workers?page=1&per_page=100'],versions:['GET',workerPath(id)+'/versions?page=1&per_page=100'],identity:['GET',workerPath(id)],create:['POST','/workers/workers',CREATE_BODY],delete:['DELETE',workerPath(id)]};
  const [method,path,body]=choices[op]??[];need(method,'CLOSED_OPERATION_REQUIRED');
  if(id!==undefined)need(ID.test(id)&&id===inspectJournal(journal.events()).create_ack?.id,'EXACT_ACKNOWLEDGED_ID_REQUIRED');
  if(op==='create')need(mode==='create'&&state.create_intent&&!state.create_ack,'CREATE_NOT_PERMITTED');
  if(op==='delete')need(mode==='cleanup'&&state.owned&&state.delete_intent&&!state.deleted,'CLEANUP_NOT_PERMITTED');
  if(method!=='GET')receipt.providerMutationAttempts++;
  try{
   const r=await limited(fetcher(base+path,{method,headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,redirect:'error',signal:controller.signal}),ms,()=>controller.abort());
   if(r.status===404&&op==='identity'){controller.abort();return {absent:true};}
   need(r.status>=200&&r.status<300,r.status===401||r.status===403?'CREDENTIAL_OR_PERMISSION_REJECTED':r.status===429?'QUOTA_HOLD_NO_RETRY':'PROVIDER_HTTP_HOLD');
   const reader=r.body?.getReader();need(reader,'PROVIDER_BODY_MISSING');const chunks=[];let n=0;
   try{for(;;){const {done,value}=await limited(reader.read(),Math.min(guard(cleanup),callDeadline-now()),()=>{controller.abort();void reader.cancel().catch(()=>{});});if(done)break;n+=value.length;need(n<=262144,'PROVIDER_OUTPUT_LIMIT');chunks.push(value);}}catch(e){void reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
   need(now()<callDeadline,'HTTP_TIMEOUT_HOLD');guard(cleanup);let parsed;try{parsed=JSON.parse(Buffer.concat(chunks).toString());}catch{fail('PROVIDER_JSON_HOLD');}need(now()<callDeadline,'HTTP_TIMEOUT_HOLD');guard(cleanup);return parsed;
  }catch(e){controller.abort();if(e.safeCode)throw e;fail('PROVIDER_NETWORK_HOLD_NO_RETRY');}
 };
 const identity=async original=>{const j=await request('identity',original.id);if(j.absent)return {absent:true};return {worker:canonicalEnvelope(j),identity:workerIdentity(canonicalEnvelope(j),{openedAt:state.opened.openedAt,now:now()},original)};};
 const emptyVersions=async id=>{const versions=onePage(await request('versions',id));need(versions.length===0,'VERSIONS_OR_MODULES_PRESENT');};
 try{
  assertExactPlan(plan);validToken(token);need(['create','reconcile','cleanup'].includes(mode),'MODE_NOT_PERMITTED');guard(mode!=='create');
  receipt.normalUntil=state.opened.normalUntil;receipt.cleanupUntil=state.opened.cleanupUntil;
  if(mode==='create'){
   need(!state.create_intent,'CREATE_ALREADY_ATTEMPTED_NO_RETRY');receipt.stage='inventory';const rows=onePage(await request('inventory'));need(rows.length===0,'ACCOUNT_NOT_EMPTY_OR_COLLISION');
   if(!state.baseline)await journal.append('baseline',{count:0});
   receipt.stage='create';await journal.append('create_intent',{bodyHash:hash(CREATE_BODY)});guard(false);
   const j=await request('create');const made=workerIdentity(canonicalEnvelope(j),{openedAt:state.opened.openedAt,now:now()});await journal.append('create_ack',made);
  }
  state=inspectJournal(journal.events());need(state.create_ack,'LOST_CREATE_ACK_MANUAL_RECONCILIATION');
  receipt.stage='identity';const live=await identity(state.create_ack);
  if(live.absent){
   need(state.delete_intent,'UNEXPECTED_ABSENCE_HOLD');const rows=onePage(await request('inventory'));need(rows.length===0,'ABSENCE_UNVERIFIED');if(!state.deleted)await journal.append('deleted',{id:state.create_ack.id});return {...receipt,outcome:'owned_worker_absence_verified',workerId:state.create_ack.id,stage:'complete'};
  }
  if(!state.owned){await journal.append('owned',live.identity);state=inspectJournal(journal.events());}
  receipt.workerId=state.owned.id;receipt.createdOn=state.create_ack.created_on;
  const rows=onePage(await request('inventory'));need(rows.length===1&&rows[0].id===state.owned.id&&rows[0].name===DARK_PLAN.worker,'OWNED_ACCOUNT_INVENTORY_MISMATCH');
  receipt.stage='dark_empty_readback';await emptyVersions(state.owned.id);darkMetadata(live.worker,{allowExposure:mode==='cleanup'});
  if(mode==='cleanup'){
   need(!state.delete_intent,'DELETE_UNCERTAIN_READBACK_ONLY');receipt.stage='delete';await journal.append('delete_intent',{id:state.owned.id});guard(true);deleteAcknowledgement(await request('delete',state.owned.id));
   const gone=await request('identity',state.owned.id);need(gone.absent,'DELETION_NOT_CONFIRMED_NO_RETRY');need(onePage(await request('inventory')).length===0,'ABSENCE_UNVERIFIED');await journal.append('deleted',{id:state.owned.id});return {...receipt,outcome:'owned_worker_absence_verified',stage:'complete'};
  }
  if(state.delete_intent)return {...receipt,outcome:'hold',reason:'DELETE_UNCERTAIN_READBACK_ONLY'};
  if(!state.dark_verified)await journal.append('dark_verified',{id:state.owned.id});
  return {...receipt,outcome:'dark_empty_worker_verified',stage:'complete',emptyVersions:0,workerURL:false,previewURLs:false,observability:false,logpush:false,tails:0,applicationUploaded:false,deployed:false};
 }catch(e){return {...receipt,outcome:'hold',reason:/^[A-Z0-9_]{1,80}$/.test(e.safeCode??'')?e.safeCode:'LOCAL_OR_PROVIDER_HOLD',recovery:'Do not rerun create or delete. Keep private state; reconcile exact acknowledged IDs within the original cleanup window. Unknown ownership requires manual review. Revoke only this new token when its approved purpose ends.'};}
}

// Fixed owner entry; tests import without running it. No environment credential
// lookup happens during import. This file never invokes Wrangler or cached OAuth.
const isMain=process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url;
if(isMain){
 let token,liveStarted=false;
 try{
  const action=process.argv[2];need(process.argv.length===3&&['--check-predecessor','--prepare-create','--prepare-reconcile','--prepare-cleanup','--approved-create','--approved-reconcile','--approved-cleanup'].includes(action),'EXACT_MODE_REQUIRED');
  const mode=action.split('-').at(-1),prepare=action==='--prepare-create';
  if(mode==='create'||action==='--check-predecessor')await verifyPrecreatePredecessor(join(homedir(),'PhysioSidekick-R6-Private','dark-worker-1a81541c7dbce790'));
  if(action==='--check-predecessor'){console.log(JSON.stringify({outcome:'predecessor_precreate_hold_verified',fingerprint:DARK_PLAN.predecessorSHA256,credentialsRequested:false,networkRequests:0,newOperationOpened:false,originalJournalModified:false}));}else{
  need(/^v(?:22|24)\./.test(process.version),'REVIEWED_NODE_REQUIRED');
  const folder=join(homedir(),'PhysioSidekick-R6-Private','dark-worker-1a81541c7dbce790-envelope-compat');
  const result=await withDarkJournal(folder,{prepare},async journal=>{
   const s=inspectJournal(journal.events());need(Date.now()<(mode==='create'?s.opened.normalUntil:s.opened.cleanupUntil),'APPROVAL_EXPIRED_HOLD');
   if(action.startsWith('--prepare-')){if(mode==='create')need(!s.create_intent,'CREATE_ALREADY_ATTEMPTED_NO_RETRY');return {outcome:'local_preflight_only',normalUntil:s.opened.normalUntil,cleanupUntil:s.opened.cleanupUntil,credentialsRequested:false,networkRequests:0};}
   need(!process.stdin.isTTY,'HIDDEN_LAUNCHER_PIPE_REQUIRED');let size=0;const chunks=[];
   for await(const chunk of process.stdin){size+=chunk.length;need(size<=1025,'CREDENTIAL_SYNTAX_HOLD');chunks.push(chunk);}
   token=Buffer.concat(chunks).toString('utf8');need(token.endsWith('\n'),'HIDDEN_LAUNCHER_PIPE_REQUIRED');token=token.slice(0,-1);validToken(token);
   liveStarted=true;return await executeDarkWorker({mode,journal,token});
  });
  console.log(JSON.stringify(result));if(result.outcome==='hold')process.exitCode=2;
  }
 }catch(e){console.log(JSON.stringify({kind:'owner-only-dark-worker-bootstrap',outcome:'hold',stage:'local_guard',reason:/^[A-Z0-9_]{1,80}$/.test(e.safeCode??'')?e.safeCode:'PRIVATE_STATE_HOLD',credentialsIncluded:false,providerMutationAttempts:liveStarted?null:0,mutationStatus:liveStarted?'unknown_use_private_journal_and_readback':'no_provider_operation_started'}));process.exitCode=1;}
 finally{token=undefined;}
}
