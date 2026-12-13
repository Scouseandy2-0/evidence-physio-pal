// One owner-Mac D1 stage. No SQL, binding, upload, Worker mutation, delete,
// CLI, cached OAuth, retry or permission fallback. Imports are frozen helpers.
import {open,lstat,realpath,mkdir} from 'node:fs/promises';
import {constants as F} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {homedir} from 'node:os';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {digest,canonical,closed,requireProof as need,boundedFetch,parseBoundedJSON,privateFile} from './r6-operational-io.mjs';
import {validToken,workerIdentity,darkMetadata} from './r6-owner-dark-worker-compat.mjs';
import {HANDOVER,verifyRetainedHandover,proposeDatabaseCreate,captureDatabaseAck,confirmDatabaseReadback} from './r6-retained-worker-d1-contract.mjs';
export const SOURCE_SHA256=digest(await readFile(new URL(import.meta.url)));
export const END=Date.parse('2026-12-13T23:59:00.000Z');
export const CREATE_BODY=Object.freeze({name:HANDOVER.databaseName,primary_location_hint:'weur'});
const hash=x=>digest(canonical(x)),base='https://api.cloudflare.com/client/v4/accounts/'+HANDOVER.account;
const planHash=hash({account:HANDOVER.account,workerId:HANDOVER.workerId,body:CREATE_BODY,end:END,source:SOURCE_SHA256});
const code=e=>/^[A-Z0-9_]{1,80}$/.test(e?.safeCode??'')?e.safeCode:'LOCAL_OR_PROVIDER_HOLD';
const object=x=>x&&Object.getPrototypeOf(x)===Object.prototype;
function envelope(x,list=false){need(object(x)&&x.success===true&&Object.hasOwn(x,'result')&&Object.hasOwn(x,'errors')&&Object.hasOwn(x,'messages')&&[x.errors,x.messages].every(v=>v===null||Array.isArray(v)&&v.length===0)&&Object.keys(x).every(k=>['success','errors','messages','result',...(list?['result_info']:[])].includes(k)),'PROVIDER_ENVELOPE_HOLD');return x.result;}
function rows(x){const r=envelope(x,true),p=x.result_info;need(Array.isArray(r)&&r.length<=1&&object(p)&&p.page===1&&p.per_page===100&&p.count===r.length&&p.total_count===r.length&&(!Object.hasOwn(p,'total_pages')||(r.length?p.total_pages===1:[0,1].includes(p.total_pages))),'COMPLETE_SINGLE_PAGE_REQUIRED');return r;}
export function verifyWindow(w,now,recovery=false){closed(w,['account','startedAt','normalUntil','cleanupUntil','sourceSHA256','planHash']);need(w.account===HANDOVER.account&&w.sourceSHA256===SOURCE_SHA256&&w.planHash===planHash&&[w.startedAt,w.normalUntil,w.cleanupUntil,now].every(Number.isSafeInteger)&&w.normalUntil===w.startedAt+900000&&w.cleanupUntil===w.startedAt+1800000&&w.cleanupUntil<=Math.min(END,HANDOVER.reviewBy)&&now>=w.startedAt&&now<(recovery?w.cleanupUntil:w.normalUntil),'ORIGINAL_D1_WINDOW_REQUIRED');return Object.fromEntries(['account','startedAt','normalUntil','cleanupUntil'].map(k=>[k,w[k]]));}
export function newWindow(now){const w={account:HANDOVER.account,startedAt:now,normalUntil:now+900000,cleanupUntil:now+1800000,sourceSHA256:SOURCE_SHA256,planHash};verifyWindow(w,now);return w;}

// Immutable small records use the reviewed O_EXCL/O_NOFOLLOW/fsync pattern.
// A fresh directory and execution file may each be created once only. Neither
// old Worker journal is opened. No automatic reset, repair, resume or cleanup.
export async function d1Store(folder,{prepare=false,now=Date.now}={}){
 need(resolve(folder)===folder,'PRIVATE_PATH_REQUIRED');
 const parent=dirname(folder);
 if(prepare){const p=await lstat(parent);need(p.isDirectory()&&await realpath(parent)===parent&&p.uid===process.getuid()&&(p.mode&0o777)===0o700,'EXISTING_PRIVATE_PARENT_REQUIRED');await mkdir(folder,{mode:0o700});}
 const s=await lstat(folder);need(s.isDirectory()&&await realpath(folder)===folder&&s.uid===process.getuid()&&(s.mode&0o777)===0o700,'PRIVATE_DIRECTORY_REQUIRED');
 const dir=await open(folder,F.O_RDONLY|F.O_DIRECTORY|F.O_NOFOLLOW);
 const check=async()=>{const d=await lstat(folder);need(d.ino===s.ino&&d.dev===s.dev&&d.isDirectory()&&(d.mode&0o777)===0o700&&d.uid===process.getuid(),'PRIVATE_DIRECTORY_CHANGED');};
 const names=['window','execution','intent','ack','verified','readback-attempt','reconciled'];
 const store={
  async write(name,value){need(names.includes(name),'CLOSED_RECORD_REQUIRED');await check();const bytes=Buffer.from(JSON.stringify(value)+'\n');need(bytes.length<=8192,'PRIVATE_RECORD_CAP');const f=await open(join(folder,name+'.json'),F.O_WRONLY|F.O_CREAT|F.O_EXCL|F.O_NOFOLLOW,0o600);try{const n=await f.write(bytes);need(n.bytesWritten===bytes.length,'PRIVATE_RECORD_TORN');await f.sync();await check();await dir.sync();}finally{await f.close();}},
  async read(name){need(names.includes(name),'CLOSED_RECORD_REQUIRED');await check();const bytes=await privateFile(join(folder,name+'.json'),{maxBytes:8192});need(bytes.at(-1)===10,'PRIVATE_RECORD_TORN');return parseBoundedJSON(bytes,8192);},
  async close(){await dir.close();}
 };
 try{if(prepare){await store.write('window',newWindow(now()));const pd=await open(parent,F.O_RDONLY|F.O_DIRECTORY|F.O_NOFOLLOW);try{await pd.sync();}finally{await pd.close();}}return store;}catch(e){await store.close();throw e;}
}

export async function executeD1({mode,store,workerToken,d1Token,fetcher=fetch,now=Date.now,monotonic=()=>performance.now()}){
 const receipt={kind:'owner-only-retained-worker-d1',account:HANDOVER.account,workerId:HANDOVER.workerId,databaseName:HANDOVER.databaseName,outcome:'hold',stage:'local_guard',providerReadAttempts:0,providerMutationAttempts:0,credentialsIncluded:false,oauthChanged:false,schemaExecuted:false,bound:false,applicationUploaded:false,deployed:false,loggingActivated:false,oldWorkerWindowsRenewed:false};
 const wall=now(),mono=monotonic();let w;
 try{
  need(['create','readback'].includes(mode),'CLOSED_MODE_REQUIRED');validToken(workerToken);validToken(d1Token);w=await store.read('window');const recovery=mode==='readback',scope=verifyWindow(w,now(),recovery);
  Object.assign(receipt,{normalUntil:w.normalUntil,readbackUntil:w.cleanupUntil});
  const guard=()=>{verifyWindow(w,now(),recovery);const elapsed=monotonic()-mono;need(elapsed>=0&&wall+elapsed<(recovery?w.cleanupUntil:w.normalUntil)&&now()>=wall+elapsed-1000,'CLOCK_OR_DEADLINE_HOLD');return Math.min(15000,(recovery?w.cleanupUntil:w.normalUntil)-now());};
  // Exclusive durable admission before the first request; never consumed twice.
  if(mode==='create')await store.write('execution',{planHash,sourceSHA256:SOURCE_SHA256,at:now()});
  else{const execution=await store.read('execution'),intent=await store.read('intent'),ack=await store.read('ack');closed(execution,['planHash','sourceSHA256','at']);closed(intent,['planHash','bodyHash','at']);need(execution.planHash===planHash&&execution.sourceSHA256===SOURCE_SHA256&&intent.planHash===planHash&&intent.bodyHash===hash(CREATE_BODY)&&execution.at>=w.startedAt&&intent.at>=execution.at&&intent.at<w.normalUntil,'ORIGINAL_D1_INTENT_REQUIRED');confirmDatabaseReadback({ack,response:{success:true,errors:null,messages:null,result:ack},account:HANDOVER.account});need(Date.parse(ack.created_at)>=intent.at-1000&&Date.parse(ack.created_at)<w.normalUntil+1000,'ORIGINAL_D1_ACK_WINDOW_REQUIRED');await store.write('readback-attempt',{planHash,at:now()});}
  const request=async(op,id)=>{
   const options={worker:['GET','/workers/workers/'+HANDOVER.workerId,'worker'],versions:['GET','/workers/workers/'+HANDOVER.workerId+'/versions?page=1&per_page=100','worker'],list:['GET','/d1/database?page=1&per_page=100','d1'],create:['POST','/d1/database','d1'],identity:['GET','/d1/database/'+id,'d1']};
   const choice=options[op];need(choice,'CLOSED_OPERATION_REQUIRED');const [method,path,which]=choice;
   if(op==='identity'){const ack=await store.read('ack');need(id===ack.uuid&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id),'ORIGINAL_ACK_UUID_REQUIRED');}
   if(op==='create'){need(mode==='create','READ_ONLY_RECOVERY_REQUIRED');const intent=await store.read('intent');need(intent.planHash===planHash&&intent.bodyHash===hash(CREATE_BODY),'DURABLE_CREATE_INTENT_REQUIRED');}
   const ms=guard();if(method==='GET')receipt.providerReadAttempts++;else receipt.providerMutationAttempts++;
   const {response,bytes}=await boundedFetch(fetcher,base+path,{method,headers:{authorization:'Bearer '+(which==='worker'?workerToken:d1Token),...(method==='POST'?{'content-type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(CREATE_BODY)}:{})},{ms,maxBytes:262144});guard();
   need(response.status>=200&&response.status<300,response.status===401||response.status===403?'AUTHENTICATION_OR_PERMISSION_HOLD':response.status===429?'QUOTA_HOLD_NO_RETRY':'PROVIDER_HTTP_HOLD');return parseBoundedJSON(bytes,262144);
  };
  receipt.stage='retained_worker';const worker=envelope(await request('worker'));
  workerIdentity(worker,{openedAt:Date.parse(HANDOVER.created_on),now:now()},{id:HANDOVER.workerId,created_on:HANDOVER.created_on});darkMetadata(worker);
  const versions=rows(await request('versions'));
  if(!recovery)verifyRetainedHandover({account:HANDOVER.account,worker,versions,window:scope,now:now()});
  else{workerIdentity(worker,{openedAt:Date.parse(HANDOVER.created_on),now:now()},{id:HANDOVER.workerId,created_on:HANDOVER.created_on});need(versions.length===0,'RETAINED_WORKER_MISMATCH');darkMetadata(worker);}
  if(mode==='create'){
   receipt.stage='empty_inventory';proposeDatabaseCreate({account:HANDOVER.account,inventory:await request('list'),window:scope,now:now()});
   receipt.stage='create';const intent={planHash,bodyHash:hash(CREATE_BODY),at:now()};await store.write('intent',intent);guard();
   const response=await request('create');const ack=captureDatabaseAck({account:HANDOVER.account,response,window:scope,now:now(),existingDatabaseIds:[]});need(Date.parse(ack.created_at)>=intent.at-1000,'D1_CREATION_PREDATES_INTENT');await store.write('ack',ack);
  }
  receipt.stage='independent_identity';const ack=await store.read('ack');
  const proof=confirmDatabaseReadback({ack,response:await request('identity',ack.uuid),account:HANDOVER.account});
  receipt.stage='final_inventory';const inventory=rows(await request('list'));need(inventory.length===1,'EXACT_D1_INVENTORY_REQUIRED');confirmDatabaseReadback({ack,response:{success:true,errors:null,messages:null,result:inventory[0]},account:HANDOVER.account});guard();
  await store.write(mode==='create'?'verified':'reconciled',proof);
  return {...receipt,outcome:'unbound_database_identity_verified',stage:'complete',databaseId:proof.uuid,createdAt:proof.created_at,retainedWorkerDarkEmpty:true,identityIndependentlyVerified:true,retentionReviewByUTC:new Date(HANDOVER.reviewBy).toISOString(),cleanupAuthorised:false};
 }catch(e){return {...receipt,reason:code(e),recovery:'STOP. No retry, adoption or deletion. Preserve private records. A known durable ACK permits one separately approved readback within the original window; an unknown ACK requires manual review. Revoke the new D1 token when purpose ends, within 30 minutes of its creation.'};}
}

const isMain=process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url;
if(isMain){
 let store,workerToken,d1Token,liveStarted=false;
 try{
  need(/^v(?:22|24)\./.test(process.version)&&process.argv.length===3,'REVIEWED_NODE_AND_MODE_REQUIRED');
  const action=process.argv[2];need(['--check-package','--prepare-create','--prepare-readback','--approved-create','--approved-readback'].includes(action),'CLOSED_MODE_REQUIRED');
  if(action==='--check-package'){console.log(JSON.stringify({outcome:'local_package_only',credentialsRequested:false,networkRequests:0,privateOperationOpened:false,notAfterUTC:new Date(END).toISOString()}));}
  else{
   const mode=action.split('-').at(-1),prepare=action==='--prepare-create';
   store=await d1Store(join(homedir(),'PhysioSidekick-R6-Private','retained-d1-1a81541c7dbce790'),{prepare});
   const w=await store.read('window');verifyWindow(w,Date.now(),mode==='readback');
   if(action.startsWith('--prepare-')){
    if(mode==='readback'){const ack=await store.read('ack');confirmDatabaseReadback({ack,response:{success:true,errors:null,messages:null,result:ack},account:HANDOVER.account});}
    console.log(JSON.stringify({outcome:'local_d1_preflight_only',normalUntil:w.normalUntil,readbackUntil:w.cleanupUntil,credentialsRequested:false,networkRequests:0,oldWorkerWindowsRenewed:false}));
   }else{
    need(!process.stdin.isTTY,'HIDDEN_LAUNCHER_PIPE_REQUIRED');const chunks=[];let size=0;for await(const c of process.stdin){size+=c.length;need(size<=2050,'CREDENTIAL_INPUT_CAP');chunks.push(c);}
    const input=Buffer.concat(chunks).toString('utf8').split('\n');need(input.length===3&&input[2]==='','TWO_HIDDEN_CREDENTIALS_REQUIRED');[workerToken,d1Token]=input;
    liveStarted=true;const receipt=await executeD1({mode,store,workerToken,d1Token});console.log(JSON.stringify(receipt));if(receipt.outcome==='hold')process.exitCode=2;
   }
  }
 }catch(e){console.log(JSON.stringify({kind:'owner-only-retained-worker-d1',outcome:'hold',stage:'local_guard',reason:code(e),credentialsIncluded:false,networkRequests:liveStarted?null:0,note:'No credential-request fallback or retry. Preserve the private directory.'}));process.exitCode=1;}
 finally{workerToken=undefined;d1Token=undefined;await store?.close();}
}
