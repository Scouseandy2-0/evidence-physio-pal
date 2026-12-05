#!/usr/bin/env node
// Local verification for a reviewed D1 export. Never connects to a provider.
import { DatabaseSync, constants as sqlite } from 'node:sqlite';
import { readSync, openSync, closeSync, fstatSync, realpathSync, constants as fs } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const limit=64*1024*1024;
const identifier=/^[a-zA-Z_][a-zA-Z0-9_]{0,119}$/;
const migrationName=/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,159}$/;
const digestPattern=/^[a-f0-9]{64}$/;
const required=(condition,message)=>{if(!condition)throw new Error(message);};
const sha256=value=>createHash('sha256').update(value).digest('hex');
const decimal=value=>/^(0|[1-9]\d*)$/.test(value)&&Number.isSafeInteger(Number(value));
const usage='Usage: npm run verify:backup -- --file <export.sql> [--expect-table <name>] [--expect-migration <name>] [--expect-owner <workspace-id>] [--expect-revision <number>] [--expect-row-count <table>=<count>] [--expect-sha256 <digest>] [--expect-workspace-sha256 <digest>]';

export function parseBackupOptions(args){
 const flags=new Set(['--file','--expect-table','--expect-migration','--expect-owner','--expect-revision',
  '--expect-row-count','--expect-sha256','--expect-workspace-sha256']);
 const repeat=new Set(['--expect-table','--expect-migration','--expect-row-count']);
 const options=new Map();
 for(let i=0;i<args.length;i+=2){
  const name=args[i],v=args[i+1];
  required(flags.has(name)&&typeof v==='string'&&v.trim()&&!v.startsWith('--')&&!/[\x00-\x1f\x7f]/.test(v), 'Unknown option or missing value.');
  required(repeat.has(name)||!options.has(name),'A single-value option was repeated.');
  options.set(name,[...(options.get(name)||[]),v]);
 }
 const values=name=>options.get(name)||[],value=name=>values(name)[0];
 const file=value('--file'),tables=values('--expect-table'),migrations=values('--expect-migration'),
  owner=value('--expect-owner'),revision=value('--expect-revision'),digest=value('--expect-sha256'),
  workspaceDigest=value('--expect-workspace-sha256');
 required(file,'A local export file is required.');
 required(tables.every(x=>identifier.test(x))&&migrations.every(x=>migrationName.test(x)),'Invalid table or migration expectation.');
 required(owner===undefined||owner.length<=128&&owner===owner.trim(),'Invalid workspace owner expectation.');
 required(revision===undefined||decimal(revision),'Revision expectation must be a non-negative integer.');
 required([digest,workspaceDigest].every(x=>x===undefined||digestPattern.test(x)),'Expected SHA-256 must be 64 lowercase hexadecimal characters.');
 const rowCounts=new Map();
 for(const entry of values('--expect-row-count')){
  const parts=entry.split('=');
  required(parts.length===2&&identifier.test(parts[0])&&decimal(parts[1])&&!rowCounts.has(parts[0]),'Invalid or duplicate row-count expectation.');
  rowCounts.set(parts[0],Number(parts[1]));
 }
 return {file,tables,migrations,owner,revision:revision===undefined?undefined:Number(revision),digest,workspaceDigest,rowCounts};
}

// Allow the ordinary schema/data statements D1 exports use. Exclude database
// attachment, virtual modules, temp schemas and unknown SQLite operations.
const restoreActions=new Set([
 sqlite.SQLITE_CREATE_INDEX,sqlite.SQLITE_CREATE_TABLE,sqlite.SQLITE_CREATE_TRIGGER,sqlite.SQLITE_CREATE_VIEW,
 sqlite.SQLITE_INSERT,sqlite.SQLITE_UPDATE,sqlite.SQLITE_DELETE,sqlite.SQLITE_READ,sqlite.SQLITE_SELECT,
 sqlite.SQLITE_DROP_INDEX,sqlite.SQLITE_DROP_TABLE,sqlite.SQLITE_DROP_TRIGGER,sqlite.SQLITE_DROP_VIEW,
 sqlite.SQLITE_TRANSACTION,sqlite.SQLITE_SAVEPOINT,sqlite.SQLITE_ALTER_TABLE,sqlite.SQLITE_REINDEX,sqlite.SQLITE_RECURSIVE
]);
const inspectActions=new Set([sqlite.SQLITE_READ,sqlite.SQLITE_SELECT,sqlite.SQLITE_FUNCTION,sqlite.SQLITE_RECURSIVE]);
const unsafeFunctions=new Set(['load_extension','readfile','writefile','fts3_tokenizer']);
export function authorizeD1Restore(action,detail,arg,dbName){
 if(dbName&&dbName!=='main')return sqlite.SQLITE_DENY;
 if(action===sqlite.SQLITE_PRAGMA){
  if(detail==="quick_check"&&identifier.test(arg||""))return sqlite.SQLITE_OK;
  const normal=new Set(['foreign_keys','defer_foreign_keys']);
  return normal.has(String(detail).toLowerCase())&&/^(?:on|off|true|false|0|1)$/i.test(arg||'') ? sqlite.SQLITE_OK : sqlite.SQLITE_DENY;
 }
 if(action===sqlite.SQLITE_FUNCTION)
  return unsafeFunctions.has(String(arg||detail).toLowerCase()) ? sqlite.SQLITE_DENY : sqlite.SQLITE_OK;
 return restoreActions.has(action)?sqlite.SQLITE_OK:sqlite.SQLITE_DENY;
}
function readExport(file){
 let fd;
 try{
  fd=openSync(file,fs.O_RDONLY|fs.O_NONBLOCK);
  const info=fstatSync(fd);
  required(info.isFile()&&info.size>0&&info.size<=limit,'Use a non-empty local SQL export no larger than 64 MiB.');
  const data=Buffer.allocUnsafe(info.size+1);
  let total=0;
  while(total<data.length){
   const bytes=readSync(fd,data,total,data.length-total,null);
   if(bytes===0)break;
   total+=bytes;
  }
  required(total===info.size,'The local SQL export changed while being read.');
  return data.subarray(0,total);
 }catch{throw new Error('Could not read a stable, non-empty local SQL export within 64 MiB.');}
 finally{if(fd!==undefined)closeSync(fd);}
}
export function verifyD1Export(options){
 const raw=readExport(options.file),digest=sha256(raw);
 required(!options.digest||digest===options.digest,'The export SHA-256 did not match.');
 const db=new DatabaseSync(':memory:',{allowExtension:false});
 try{
  required(typeof db.setAuthorizer==='function','Node with SQLite authorizer support is required (use Node 24.10+).');
  try{
   db.setAuthorizer(authorizeD1Restore);
   db.exec(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  }catch{throw new Error('The export did not restore within the permitted in-memory SQL scope.');}
  db.setAuthorizer((action,detail,arg,dbName)=>
   (!dbName||dbName==='main')&&(inspectActions.has(action)||
    action===sqlite.SQLITE_PRAGMA&&detail==='integrity_check'&&arg==='1') ? sqlite.SQLITE_OK : sqlite.SQLITE_DENY);
  let restored;
  try{
   const integrity=db.prepare('PRAGMA integrity_check(1)').get();
   required(integrity?.integrity_check==='ok','SQLite integrity check did not pass.');
   const tables=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' ORDER BY name").all().map(r=>r.name);
   required(tables.length>0&&tables.every(x=>identifier.test(x)),'The export has no supported table schema.');
   const counts=Object.fromEntries(tables.map(table=>[table,db.prepare(`SELECT count(*) AS count FROM "${table}"`).get().count]));
   const migrationRows=tables.includes('d1_migrations')?db.prepare('SELECT name FROM d1_migrations').all():[];
   const workspaces=tables.includes('workspaces')?
    options.owner
      ? db.prepare('SELECT owner_id,data,revision FROM workspaces WHERE owner_id = ? LIMIT 2').all(options.owner)
      : db.prepare('SELECT owner_id,data,revision FROM workspaces ORDER BY owner_id LIMIT 2').all()
    : [];
   restored={tables,counts,migrationRows,workspaces};
  }catch{throw new Error('The restored schema or SQLite integrity check could not be verified.');}
  const {tables,counts,migrationRows,workspaces}=restored;
  required(options.tables.every(table=>tables.includes(table)),'An expected table is missing.');
  required(options.migrations.every(name=>migrationRows.some(row=>row.name===name)),'An expected migration is missing.');
  required([...options.rowCounts].every(([table,count])=>tables.includes(table)&&counts[table]===count),'An expected table row count did not match.');
  const workspaceExpected=options.owner!==undefined||options.revision!==undefined||options.workspaceDigest!==undefined;
  required(!workspaceExpected||workspaces.length===1,'Expected workspace is absent or ambiguous; specify its exact owner.');
  let workspace=null;
  if(workspaces.length===1){
   const row=workspaces[0];
   required(typeof row.data==='string'&&Number.isSafeInteger(row.revision)&&row.revision>=0,'The restored workspace data or revision is invalid.');
   workspace={ownerMatches:options.owner?row.owner_id===options.owner:undefined,revision:row.revision,dataSha256:sha256(row.data)};
   required(options.revision===undefined||row.revision===options.revision,'Workspace revision did not match.');
   required(options.workspaceDigest===undefined||workspace.dataSha256===options.workspaceDigest,'Workspace data SHA-256 did not match.');
  }
  // No file path, raw database error, identifiers or data in the receipt.
  return {bytes:raw.length,sha256:digest,restored:true,integrityChecked:true,tables,counts,workspace};
 }finally{db.close();}
}
function directInvocation(){try{return !!process.argv[1]&&import.meta.url===pathToFileURL(realpathSync(process.argv[1])).href;}catch{return false;}}
if(directInvocation()){
 let options;
 try{options=parseBackupOptions(process.argv.slice(2));}
 catch(error){console.error('Backup verification stopped: '+error.message+'\n'+usage);process.exitCode=2;}
 if(options)try{console.log(JSON.stringify(verifyD1Export(options),null,2));}
 catch(error){console.error('Backup verification stopped: '+error.message);process.exitCode=1;}
}
