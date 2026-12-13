// Separately approved owner-Mac reads only. Importing this module performs no I/O.
import {readFileSync,readdirSync,mkdtempSync,rmSync,realpathSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {homedir,tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';

const PIN=Object.freeze({versionId:'8e5e9152-beda-46c1-8514-1da1b4c9df39',databaseId:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd',workerName:'physiosidekick-preview',accountId:'671951196d158c64338d275cbf853653'});
const SQL="SELECT name AS migration_name FROM d1_migrations ORDER BY id; SELECT type AS object_type,name AS object_name,tbl_name AS table_name,sql AS ddl_text FROM sqlite_master WHERE tbl_name IN ('memberships','billing_events') AND sql IS NOT NULL ORDER BY type,name;";
const STAGES=['deployment_status','version_view','d1_schema'];
const SIGNALS=['SIGTERM','SIGKILL','SIGINT','SIGHUP','SIGABRT','SIGSEGV','SIGPIPE'];
const SPAWN=['ETIMEDOUT','ENOBUFS','ENOENT','EACCES','EPERM','EAGAIN','EMFILE','ENOMEM'];
const own=(v,k)=>v!==null&&typeof v==='object'&&Object.hasOwn(v,k);
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const hash=v=>createHash('sha256').update(v).digest('hex');
const bounded=(s,max)=>typeof s==='string'&&Buffer.byteLength(s,'utf8')<=max;
const json=s=>{try{return JSON.parse(s);}catch{return undefined;}};
const safeStatus=s=>Number.isInteger(s)&&s>=0&&s<=255?s:null;
const http=s=>Number.isInteger(s)&&s>=400&&s<=599?s:null;
function stop(stage,classification,r={},causeUnconfirmed=true){
 return {schemaVersion:1,outcome:'stop',stage,classification,exitStatus:safeStatus(r.status),signal:SIGNALS.includes(r.signal)?r.signal:null,spawnCode:r.error?(SPAWN.includes(r.error.code)?r.error.code:'OTHER'):null,httpStatus:null,providerCodes:[],timeout:classification==='READ_TIMEOUT',outputLimit:classification==='OUTPUT_LIMIT',causeUnconfirmed};
}
class GuardError extends Error{}
const guard=()=>{throw new GuardError('LOCAL_GUARD_STOP');};

function authText(value){
 if(!bounded(value,512)||/[\r\n]/.test(value))return null;
 const text=value.startsWith('Error: ')?value.slice(7):value;
 if(text.startsWith('Not logged in. Your auth token has expired and could not be refreshed because the Cloudflare auth server could not be reached.'))return 'CONNECTION_FAILURE_REPORTED';
 if(text.startsWith('Not logged in. Could not authenticate because no credentials were found and the environment is non-interactive.')||text.startsWith('Not logged in. Your auth token has expired and could not be refreshed, and the environment is non-interactive.'))return 'AUTHENTICATION_REPORTED';
 return null;
}
const transportFamilies={
 DNS_FAILURE_REPORTED:['ENOTFOUND','EAI_AGAIN'],
 CONNECTION_FAILURE_REPORTED:['ECONNREFUSED','ECONNRESET','EHOSTUNREACH','ENETUNREACH'],
 TLS_FAILURE_REPORTED:['UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','SELF_SIGNED_CERT_IN_CHAIN','DEPTH_ZERO_SELF_SIGNED_CERT','CERT_HAS_EXPIRED','ERR_TLS_CERT_ALTNAME_INVALID'],
 UPSTREAM_TIMEOUT_REPORTED:['UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','UND_ERR_BODY_TIMEOUT','ETIMEDOUT']
};
function evidence(value,stage){
 if(!obj(value))return null;
 if(value.name==='TypeError'&&own(value,'cause')){
  const classes=new Set();let c=value;
  for(let depth=0;depth<3&&own(c,'cause')&&obj(c.cause);depth++){
   c=c.cause;
   for(const [family,codes]of Object.entries(transportFamilies))if(own(c,'code')&&codes.includes(c.code))classes.add(family);
  }
  if(classes.size)return {classification:classes.size===1?[...classes][0]:'CONFLICTING_DIAGNOSTICS',status:null,codes:[]};
 }
 let codes=[],status=null,textClass=null;
 if(value.success===false&&own(value,'errors')&&Array.isArray(value.errors)&&value.errors.length<=32&&value.errors.every(obj)){
  status=own(value,'status')?http(value.status):null;
  codes=value.errors.filter(x=>own(x,'code')&&[9106,10000].includes(x.code)).map(x=>x.code);
 }else if(stage==='d1_schema'&&own(value,'error')&&obj(value.error)&&own(value.error,'text')&&bounded(value.error.text,65536)){
  const e=value.error;
  if(e.name==='APIError'&&own(e,'code')&&Number.isInteger(e.code)){
   if([9106,10000].includes(e.code))codes=[e.code];
   status=own(e,'status')?http(e.status):null;
  }else if(Object.keys(e).length===1)textClass=authText(e.text);
  else return null;
 }else return null;
 return {classification:status===403?'ACCESS_DENIED_REPORTED':status===401||codes.length?'AUTHENTICATION_REPORTED':textClass||'PROVIDER_READ_ERROR',status,codes};
}
// trustedBoundary is exclusively an injected surrounding-executor observation.
// The owner adapter never supplies it; it is never read from child output or flags.
export function classifyPreflightFailure(result,stage='deployment_status',trustedBoundary=null){
 const r=result||{},receipt=stop(stage,'UNCLASSIFIED_READ_FAILURE',r);
 if(r.error){
  const code=receipt.spawnCode;
  return {...receipt,classification:code==='ETIMEDOUT'?'READ_TIMEOUT':code==='ENOBUFS'?'OUTPUT_LIMIT':code==='ENOENT'?'LOCAL_RUNTIME_UNAVAILABLE':['EACCES','EPERM'].includes(code)?'LOCAL_SPAWN_DENIED':'LOCAL_SPAWN_FAILURE',timeout:code==='ETIMEDOUT',outputLimit:code==='ENOBUFS',causeUnconfirmed:!['ETIMEDOUT','ENOBUFS'].includes(code)};
 }
 if(r.signal)return {...receipt,classification:'PROCESS_TERMINATED'};
 if(receipt.exitStatus===null)return receipt;
 if(trustedBoundary==='EXPLICIT_EXECUTION_POLICY_DENIAL')return {...receipt,classification:'PLATFORM_POLICY_RESTRICTION_REPORTED'};
 const facts=[];
 for(const stream of [r.stdout,r.stderr])if(bounded(stream,65536)){const fact=evidence(json(stream.trim()),stage);if(fact)facts.push(fact);}
 const statuses=[...new Set(facts.map(x=>x.status).filter(x=>x!==null))];
 const classes=[...new Set(facts.map(x=>x.classification).filter(x=>x!=='PROVIDER_READ_ERROR'))];
 if(statuses.length>1||classes.length>1||classes.includes('CONFLICTING_DIAGNOSTICS'))return {...receipt,classification:'CONFLICTING_DIAGNOSTICS'};
 if(facts.length)return {...receipt,classification:classes[0]||'PROVIDER_READ_ERROR',httpStatus:statuses[0]??null,providerCodes:[...new Set(facts.flatMap(x=>x.codes))].sort((a,b)=>a-b)};
 const textClass=bounded(r.stderr,65536)?authText(r.stderr.trim()):null;
 return {...receipt,classification:textClass||receipt.classification};
}
function unwrap(value,nativeKey){
 if(obj(value)&&own(value,'result')){
  // Only the previously reviewed result wrapper; reject dual native payloads.
  if(own(value,nativeKey)||own(value,'error')||value.success===false)return undefined;
  return value.result;
 }
 return value;
}
function validate(value,stage,pins){
 const v=unwrap(value,stage==='deployment_status'?'versions':stage==='version_view'?'resources':'results');
 if(obj(v)&&v.success===false)return 'UNEXPECTED_RESPONSE';
 if(stage==='deployment_status'){
  if(!obj(v)||own(v,'error')||!Array.isArray(v.versions)||!v.versions.length||v.versions.length>100||!v.versions.every(x=>obj(x)&&typeof x.version_id==='string'&&typeof x.percentage==='number'&&Number.isFinite(x.percentage)))return 'UNEXPECTED_RESPONSE';
  if(v.versions.length!==1||v.versions[0].percentage!==100)return 'TRAFFIC_MISMATCH';
  if(v.versions[0].version_id!==pins.versionId)return 'DEPLOYED_VERSION_MISMATCH';
 }else if(stage==='version_view'){
  if(!obj(v)||own(v,'error')||typeof v.id!=='string'||!obj(v.resources)||!Array.isArray(v.resources.bindings)||v.resources.bindings.length>256||!v.resources.bindings.every(obj))return 'UNEXPECTED_RESPONSE';
  if(v.id!==pins.versionId)return 'VERSION_DETAIL_MISMATCH';
  const bindings=v.resources.bindings,DB=bindings.filter(x=>x.name==='DB');
  if(DB.length!==1||DB[0].type!=='d1'||(DB[0].id??DB[0].database_id)!==pins.databaseId||(own(DB[0],'id')&&own(DB[0],'database_id')&&DB[0].id!==DB[0].database_id))return 'DATABASE_BINDING_MISMATCH';
  const assets=bindings.filter(x=>x.name==='ASSETS');if(assets.length!==1||assets[0].type!=='assets')return 'REQUIRED_BINDING_MISSING';
  for(const name of ['PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY']){const flags=bindings.filter(x=>x.name===name);if(flags.length!==1||flags[0].type!=='plain_text'||flags[0].text!=='false')return 'BILLING_FLAGS_UNEXPECTED';}
 }else{
  if(!Array.isArray(v)||v.length!==2||!v.every(x=>obj(x)&&x.success===true&&Array.isArray(x.results)&&x.results.length<=512))return 'UNEXPECTED_RESPONSE';
  const migrations=v[0].results.map(x=>obj(x)?x.migration_name:null);
  if(!migrations.length||migrations.some(x=>typeof x!=='string'||!/^[0-9]{4}_[A-Za-z0-9_-]{1,120}\.sql$/.test(x)||x==='0009_password_rehash.sql')||new Set(migrations).size!==migrations.length)return 'MIGRATION_METADATA_INVALID';
  const rows=v[1].results;
  if(!rows.every(x=>obj(x)&&['table','index','trigger','view'].includes(x.object_type)&&typeof x.object_name==='string'&&/^[A-Za-z0-9_]{1,128}$/.test(x.object_name)&&['memberships','billing_events'].includes(x.table_name)&&bounded(x.ddl_text,65536)&&x.ddl_text.length>0))return 'UNEXPECTED_RESPONSE';
  for(const table of ['memberships','billing_events'])if(rows.filter(x=>x.object_type==='table'&&x.object_name===table&&x.table_name===table).length!==1)return 'BILLING_PREDECESSOR_MISSING';
 }
 return null;
}
function commands(p){return [
 ['deployments','status','--name',p.workerName,'--json'],
 ['versions','view',p.versionId,'--name',p.workerName,'--json'],
 ['d1','execute',p.databaseId,'--remote','--json','--command',SQL]
];}
// Pure runner boundary. Fictional pins/observations are injectable only by imports;
// ownerMain always uses module-private immutable production pins and no boundary.
export function inspectR6Preflight(run,{pins=PIN,trustedBoundary=null}={}){
 let stage='local_guard';const values=[];
 try{
  const argv=commands(pins);
  for(let i=0;i<STAGES.length;i++){
   stage=STAGES[i];const r=run([...argv[i]],stage);
   if(!obj(r))return {receipt:stop(stage,'LOCAL_INTERNAL_FAILURE'),report:null};
   if(r.error||r.signal||safeStatus(r.status)!==0)return {receipt:classifyPreflightFailure(r,stage,trustedBoundary),report:null};
   if(!bounded(r.stdout,4*1024*1024))return {receipt:stop(stage,'UNEXPECTED_RESPONSE',r,false),report:null};
   const v=json(r.stdout);if(v===undefined)return {receipt:stop(stage,'MALFORMED_SUCCESS_JSON',r,false),report:null};
   const failure=validate(v,stage,pins);if(failure)return {receipt:stop(stage,failure,r,false),report:null};
   values.push(v);
  }
  const chunks=unwrap(values[2],'results');
  return {receipt:null,report:{kind:'owner-mac-read-only-r6-preflight',servingVersion:pins.versionId,percentage:100,databaseMatches:true,assetsBindingPresent:true,billingFlagsFalse:true,migrationNames:chunks[0].results.map(x=>x.migration_name),billingSchemaObjects:chunks[1].results.map(x=>({type:x.object_type,name:x.object_name,table:x.table_name,sqlSHA256:hash(x.ddl_text)})),credentialsIncluded:false,changes:0,remoteMutations:0,localCredentialRefreshPossible:true,localCLILogWritesPossible:true,loginStarted:false,remaining:'Structural snapshot only. Exact schema order/hashes, remaining bindings, hosted CPU/security, R6 floor and separate approvals remain required.'}};
 }catch{return {receipt:stop(stage,'LOCAL_INTERNAL_FAILURE'),report:null};}
}
export function readOnlyR6Preflight(run){
 const outcome=inspectR6Preflight(run);
 if(outcome.receipt){const error=new Error('PREFLIGHT_STOP');error.receipt=outcome.receipt;throw error;}
 return outcome.report;
}
export function validateIdentity(input){
 if(input.status!==0||input.signal||input.error||!bounded(input.stdout,65536))return 'STOP_IDENTITY_RESPONSE';
 const v=json(input.stdout);
 if(!obj(v)||v.loggedIn!==true||!Array.isArray(v.accounts)||v.accounts.length>256||!v.accounts.every(x=>obj(x)&&typeof x.id==='string'))return 'STOP_IDENTITY_RESPONSE';
 if(v.authType!==input.expectedMode)return 'STOP_CREDENTIAL_MODE';
 const matches=v.accounts.filter(x=>x.id===input.expectedAccountId);
 return matches.length===1?'PASS_EXPECTED_ACCOUNT':matches.length?'STOP_ACCOUNT_AMBIGUOUS':'STOP_ACCOUNT_MISMATCH';
}
export function verifyWranglerPin(packageRoot){
 if(JSON.parse(readFileSync(join(packageRoot,'package.json'),'utf8')).version!=='4.169.1')throw new GuardError('WRANGLER_VERSION_MISMATCH');
 const text=readFileSync(join(packageRoot,'wrangler-dist','cli.js'),'utf8'),start=text.indexOf('async function loginOrRefreshIfRequired(props) {'),end=text.indexOf('\n\tasync function logout(profile)',start);
 if(start<0||end<=start||hash(text.slice(start,end))!=='85bef58053f84f81fed33e51b94335521671a14142be7fa18e0351a89cc725c6')throw new GuardError('WRANGLER_AUTH_GUARD_FINGERPRINT_MISMATCH');
 // Also bind the reviewed credential-selector/account paths, outside the auth fn.
 if(hash(text)!=='02d03426bd6d29cd940d16b609974857e1727eaf801233751f6a2a5d096aa8c1')throw new GuardError('WRANGLER_SOURCE_MISMATCH');
 if(hash(readFileSync(join(packageRoot,'package.json')))!=='a73d379f587c640bf00d1b9c8e9df6423acc51d9d85212364727e1b0581a6721')throw new GuardError('WRANGLER_PACKAGE_METADATA_MISMATCH');
 const bin=join(packageRoot,'bin','wrangler.js');
 if(hash(readFileSync(bin))!=='d35986bcb0dc16bf6b9515fd2ba0d431b5705c80730702b764f0286a3b825414')throw new GuardError('WRANGLER_ENTRYPOINT_MISMATCH');
 return bin;
}
// Check startup dependency versions/resolution without loading any external code.
// This is not byte-level attestation of the installed Node/npm dependency tree.
export function verifyWranglerDependencies(packageRoot,resolveModule=createRequire(join(packageRoot,'package.json')).resolve){
 const cache=realpathSync(join(packageRoot,'..'))+'/';
 for(const [name,version]of Object.entries({cloudflare:'5.2.0',undici:'7.30.2',esbuild:'0.28.2',miniflare:'5.20261127.1-beta',workerd:'1.20261127.1'})){
  let entry=realpathSync(resolveModule(name));if(!entry.startsWith(cache))guard();
  let dir=entry.slice(0,entry.lastIndexOf('/')),matched=false;
  for(let depth=0;depth<8&&dir.startsWith(cache);depth++){
   try{const p=JSON.parse(readFileSync(join(dir,'package.json'),'utf8'));if(p.name===name){if(p.version!==version)guard();matched=true;break;}}catch(error){if(error instanceof GuardError)throw error;}
   dir=dir.slice(0,dir.lastIndexOf('/'));
  }
  if(!matched)guard();
 }
 return true;
}
export function verifyCachedWrangler(){
 const root=join(homedir(),'.npm','_npx');let caches=[];try{caches=readdirSync(root).sort();}catch{guard();}
 for(const dir of caches){const p=join(root,dir,'node_modules','wrangler');let v;try{v=JSON.parse(readFileSync(join(p,'package.json'),'utf8')).version;}catch{continue;}if(v==='4.169.1'){const cli=verifyWranglerPin(p);verifyWranglerDependencies(p);return cli;}}
 guard();
}
export function childEnvironment(env,mode,stage){
 if(!['oauth','product-tokens'].includes(mode))guard();
 // Refuse selectors/legacy aliases/endpoint or runtime injection, without values.
 for(const key of Object.keys(env))if((/^(CLOUDFLARE_|CF_|WRANGLER_|NODE_|DYLD_|LD_)/.test(key)&&key!=='WRANGLER_SEND_METRICS')||['NODE_OPTIONS','NODE_PATH','NODE_TLS_REJECT_UNAUTHORIZED','NODE_EXTRA_CA_CERTS','SSL_CERT_FILE','SSL_CERT_DIR','OPENSSL_CONF','OPENSSL_MODULES','BASH_ENV','ENV'].includes(key))guard();
 const workerToken=env.PSK_R6_WORKER_READ_TOKEN,d1Token=env.PSK_R6_D1_READ_TOKEN;
 if(mode==='oauth'&&(workerToken!==undefined||d1Token!==undefined))guard();
 if(mode==='product-tokens'&&(!bounded(workerToken,8192)||!workerToken.trim()||!bounded(d1Token,8192)||!d1Token.trim()||workerToken===d1Token||/[\r\n\0]/.test(workerToken+d1Token)))guard();
 const child={};for(const k of ['HOME','PATH','TMPDIR','USERPROFILE','SystemRoot','LANG','LC_ALL','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','NO_PROXY','http_proxy','https_proxy','all_proxy','no_proxy'])if(typeof env[k]==='string')child[k]=env[k];
 Object.assign(child,{CI:'true',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1',CLOUDFLARE_ACCOUNT_ID:PIN.accountId,WRANGLER_LOG:'log',WRANGLER_WRITE_LOGS:'false',WRANGLER_LOG_SANITIZE:'true'});
 if(mode==='product-tokens')child.CLOUDFLARE_API_TOKEN=stage==='d1_schema'?d1Token:workerToken;
 else child.CLOUDFLARE_AUTH_PROFILE='default';
 return child;
}
// Injectable guard/runner/cleanup for offline tests. Production uses only defaults.
export function ownerOperation({argv=process.argv.slice(2),env=process.env,locate=verifyCachedWrangler,makeTemp=()=>mkdtempSync(join(tmpdir(),'psk-readonly-preflight-')),cleanup=p=>rmSync(p,{recursive:true,force:true}),invoke=(cli,args,options)=>spawnSync(process.execPath,[cli,...args],options)}={}){
 let cwd,outcome;
 try{
  if(argv.length!==2||argv[0]!=='--approved-read-only'||argv[1]!=='--credential-mode=product-tokens')guard();
  const mode=argv[1].slice('--credential-mode='.length);
  childEnvironment(env,mode,'deployment_status');const cli=locate();cwd=makeTemp();
  outcome=inspectR6Preflight((args,stage)=>invoke(cli,args,{cwd,env:childEnvironment(env,mode,stage),encoding:'utf8',timeout:60000,maxBuffer:4*1024*1024,shell:false,stdio:['ignore','pipe','pipe']}));
 }catch(error){outcome={receipt:stop('local_guard',error instanceof GuardError?'LOCAL_GUARD_STOP':'LOCAL_INTERNAL_FAILURE',{},!(error instanceof GuardError)),report:null};}
 finally{if(cwd){try{cleanup(cwd);}catch{if(!outcome?.receipt)outcome={receipt:stop('local_guard','LOCAL_INTERNAL_FAILURE'),report:null};}}}
 return outcome;
}
export function renderOutcome(outcome){return JSON.stringify(outcome.receipt||outcome.report)+'\n';}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const result=ownerOperation();process.stdout.write(renderOutcome(result));if(result.receipt)process.exitCode=1;
}
