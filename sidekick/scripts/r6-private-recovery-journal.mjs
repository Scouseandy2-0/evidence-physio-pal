// Local-only candidate for an owner Mac. Never sends or retries provider work.
// An existing lock needs owner reconciliation; do not unlink it to resume.
// Assumes a trustworthy owner OS and a directory not writable by another actor.
import {constants as C} from 'node:fs';
import {open,realpath,lstat,unlink} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {createHash} from 'node:crypto';
import {reviewIsolatedHistory,cleanupOperations} from './r6-isolated-contract.mjs';
import {reviewR6Recovery} from './r6-offline-recovery-contract.mjs';
const reject=code=>{throw Object.assign(new Error(code),{safeCode:code});};
const sha=x=>createHash('sha256').update(x).digest('hex');
const privateFile=s=>s.isFile()&&s.uid===process.getuid()&&(s.mode&0o777)===0o600&&s.nlink===1;
const validRead=out=>['FRESH_READBACK_AND_APPROVAL_REQUIRED','LOST_CREATE_ACK_NO_ADOPT_OR_RECREATE','LOST_DELETE_ACK_NO_REPEAT'].includes(out.reason);

export async function withR6PrivateJournal({folder,scope,now,mode},callback){
 if(typeof folder!=='string'||!isAbsolute(folder)||!['create','reopen'].includes(mode)||typeof now!=='function'
    ||typeof callback!=='function'||!C.O_NOFOLLOW||typeof process.getuid!=='function')reject('LOCAL_JOURNAL_SCOPE_HOLD');
 scope=structuredClone(scope);
 const MAX=scope.schemaVersion===3?131072:65536;
 const isolated=[2,3].includes(scope.schemaVersion);
 const acceptable=events=>{if(isolated){try{reviewIsolatedHistory({scope,events,now:now()});return true;}catch{return false;}}return validRead(reviewR6Recovery({scope,events,now:now()}));};
 const ds=await lstat(folder);
 if(await realpath(folder)!==folder||!ds.isDirectory()||ds.uid!==process.getuid()||(ds.mode&0o777)!==0o700)
  reject('LOCAL_JOURNAL_DIRECTORY_HOLD');
 const directory=await open(folder,C.O_RDONLY|C.O_DIRECTORY|C.O_NOFOLLOW);
 let lock,file;
 const lockPath=join(folder,'recovery-v2.lock'),path=join(folder,'recovery-v2.jsonl');
 let active=false,busy=false,broken=false;
 try{
  lock=await open(lockPath,C.O_WRONLY|C.O_CREAT|C.O_EXCL|C.O_NOFOLLOW,0o600);
  const same=await lstat(folder);
  if(same.ino!==ds.ino||same.dev!==ds.dev)reject('LOCAL_JOURNAL_DIRECTORY_CHANGED');
  file=await open(path,C.O_RDWR|C.O_APPEND|C.O_NOFOLLOW|(mode==='create'?C.O_CREAT|C.O_EXCL:0),0o600);
  const stat=await file.stat();
  if(!privateFile(stat)||stat.size>MAX)reject('LOCAL_JOURNAL_FILE_HOLD');
  let events=[];
  if(mode==='reopen'){
   const bytes=Buffer.alloc(MAX+1),{bytesRead}=await file.read(bytes,0,bytes.length,0);
   if(bytesRead!==stat.size||bytesRead===0||bytes[bytesRead-1]!==10)reject('LOCAL_JOURNAL_TORN_HOLD');
   try{events=new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,bytesRead)).slice(0,-1).split('\n').map(line=>JSON.parse(line));}
   catch{reject('LOCAL_JOURNAL_JSON_HOLD');}
   const stable=await file.stat();if(stable.size!==stat.size||stable.mtimeMs!==stat.mtimeMs)reject('LOCAL_JOURNAL_FILE_CHANGED');
   if(!acceptable(events))reject('LOCAL_JOURNAL_TRANSITION_HOLD');
  }
  const add=async(operation,stage,identity,time)=>{
   const seq=events.length,previous=events.at(-1)?.digest??'0'.repeat(64);
   const row={seq,previous,time,operation,stage,identity};
   const next=[...events,{...row,digest:sha(JSON.stringify(row))}];
   if(!acceptable(next))reject('LOCAL_JOURNAL_TRANSITION_HOLD');
   const current=await file.stat(),named=await lstat(path),dirNow=await lstat(folder);
   if(!privateFile(current)||current.ino!==named.ino||current.dev!==named.dev||dirNow.ino!==ds.ino||dirNow.dev!==ds.dev)reject('LOCAL_JOURNAL_FILE_CHANGED');
   const data=Buffer.from(JSON.stringify(next.at(-1))+'\n');
   if((await file.stat()).size+data.length>MAX)reject('LOCAL_JOURNAL_FILE_HOLD');
   const written=await file.write(data);
   if(written.bytesWritten!==data.length)reject('LOCAL_JOURNAL_TORN_HOLD');
   await file.sync();events=next;
  };
  if(mode==='create'){
   await add('bind_scope','ack',sha(JSON.stringify(scope)),isolated?scope.start:scope.openedAt);
   await directory.sync();
  }
  active=true;
  return await callback(Object.freeze({
   snapshot:()=>structuredClone(events),
   append:async(operation,stage,identity)=>{
    if(!active||busy||broken||mode==='reopen'&&!(isolated?cleanupOperations.includes(operation):['delete_worker','delete_database'].includes(operation)))reject('LOCAL_JOURNAL_APPEND_HOLD');
    busy=true;try{await add(operation,stage,structuredClone(identity),now());}
    catch(e){broken=true;throw e;}finally{busy=false;}
   }
  }));
 }catch(e){if(active)broken=true;throw e;}finally{
  active=false;
  // Keep a lock on any unexpected interruption or when a caller did not
  // await an append. It merits owner reconciliation before reopening.
  try{
   try{await file?.close();}catch(e){broken=true;throw e;}
  }finally{
   try{if(lock){await lock.close();if(!broken&&!busy){await unlink(lockPath);await directory.sync();}}}
   finally{await directory.close();}
  }
 }
}
