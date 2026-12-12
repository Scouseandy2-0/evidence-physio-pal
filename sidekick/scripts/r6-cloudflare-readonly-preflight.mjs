// Owner-run, separately approved read-only Mac preflight. No login or installation.
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs';import {join,resolve} from 'node:path';import {homedir,tmpdir} from 'node:os';import {spawnSync} from 'node:child_process';import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';
const version='8e5e9152-beda-46c1-8514-1da1b4c9df39',db='c8e0f027-6af8-420a-891d-5a6bd80b1fbd',worker='physiosidekick-preview',account='671951196d158c64338d275cbf853653';
const fail=code=>{throw Error(code);};
// Diagnose only what the local CLI reports; never infer a policy cause from 403.
export function classifyPreflightFailure(result){
 const diagnostic=String(result.stderr||'')+' '+String(result.error?.code||'');
 if(/network.policy|blocked by.*policy|policy.*blocked/i.test(diagnostic))return 'PLATFORM_POLICY_RESTRICTION_REPORTED';
 if(/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|EHOSTUNREACH|certificate|TLS|fetch failed|network error/i.test(diagnostic))return 'NETWORK_OR_TLS_FAILURE_REPORTED';
 if(result.error?.code==='ETIMEDOUT'||result.signal)return 'READ_TIMEOUT_OR_TERMINATION_CAUSE_UNCONFIRMED';
 if(result.error?.code==='ENOENT')return 'LOCAL_RUNTIME_UNAVAILABLE';
 if(/\b401\b|not authenticated|token.expired|invalid.*token|no.credentials.non.interactive|token.expired.non.interactive/i.test(diagnostic))return 'EXISTING_AUTHENTICATION_UNAVAILABLE';
 if(/\b403\b|permission|not authorised|not authorized|access denied/i.test(diagnostic))return 'AUTHORISATION_OR_ACCESS_DENIED_CAUSE_UNCONFIRMED';
 return 'READ_FAILURE_UNCLASSIFIED';
}
export function verifyWranglerPin(packageRoot){
 if(JSON.parse(readFileSync(join(packageRoot,'package.json'),'utf8')).version!=='4.169.1')fail('WRANGLER_VERSION_MISMATCH');
 const text=readFileSync(join(packageRoot,'wrangler-dist','cli.js'),'utf8'),start=text.indexOf('async function loginOrRefreshIfRequired(props) {'),end=text.indexOf('\n\tasync function logout(profile)',start);
 if(start<0||end<=start||createHash('sha256').update(text.slice(start,end)).digest('hex')!=='85bef58053f84f81fed33e51b94335521671a14142be7fa18e0351a89cc725c6')fail('WRANGLER_AUTH_GUARD_FINGERPRINT_MISMATCH');
 return join(packageRoot,'bin','wrangler.js');
}
export function readOnlyR6Preflight(run){
 const raw=run(['deployments','status','--name',worker,'--json']);const status=raw.result||raw;
 if(!Array.isArray(status.versions)||status.versions.length!==1||status.versions[0].version_id!==version||status.versions[0].percentage!==100)fail('CURRENT_DEPLOYMENT_DIFFERS_STOP');
 const detail=run(['versions','view',version,'--name',worker,'--json']);const bindings=(detail.result||detail).resources?.bindings;if(!Array.isArray(bindings))fail('VERSION_BINDING_FORMAT_UNRECOGNISED_STOP');
 const DB=bindings.filter(x=>x.name==='DB');if(DB.length!==1||DB[0].type!=='d1'||(DB[0].id||DB[0].database_id)!==db)fail('DATABASE_BINDING_DIFFERS_STOP');
 if(!bindings.some(x=>x.name==='ASSETS'&&x.type==='assets'))fail('ASSET_BINDING_MISSING_STOP');
 for(const name of ['PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY'])if(bindings.find(x=>x.name===name)?.text!=='false')fail('BILLING_FLAGS_UNEXPECTED_STOP');
 const sql="SELECT name AS migration_name FROM d1_migrations ORDER BY id; SELECT type AS object_type,name AS object_name,tbl_name AS table_name,sql AS ddl_text FROM sqlite_master WHERE tbl_name IN ('memberships','billing_events') AND sql IS NOT NULL ORDER BY type,name;";
 const response=run(['d1','execute',db,'--remote','--json','--command',sql]);const chunks=Array.isArray(response)?response:response.result;
 if(!Array.isArray(chunks)||chunks.some(x=>x.success===false||!Array.isArray(x.results)))fail('SCHEMA_READ_FORMAT_UNRECOGNISED_STOP');
 const rows=chunks.flatMap(x=>x.results),migrations=rows.filter(x=>typeof x.migration_name==='string').map(x=>x.migration_name);
 if(!migrations.length||migrations.includes('0009_password_rehash.sql'))fail('MIGRATION_INVENTORY_REVIEW_REQUIRED_STOP');
 const schema=rows.filter(x=>typeof x.ddl_text==='string').map(x=>({type:x.object_type,name:x.object_name,table:x.table_name,sqlSHA256:createHash('sha256').update(x.ddl_text).digest('hex')}));
 if(!schema.some(x=>x.name==='memberships')||!schema.some(x=>x.name==='billing_events'))fail('BILLING_PREDECESSOR_MISSING_STOP');
 return {kind:'owner-mac-read-only-r6-preflight',servingVersion:version,percentage:100,databaseMatches:true,assetsBindingPresent:true,billingFlagsFalse:true,migrationNames:migrations,billingSchemaObjects:schema,credentialsIncluded:false,changes:0,remoteMutations:0,localCredentialRefreshPossible:true,localCLILogWritesPossible:true,loginStarted:false,remaining:'Schema hashes/order, bindings and account Free capacity still need review before any separate hosted-resource or deployment approval.'};
}
function ownerMain(){
 if(process.argv[2]!=='--approved-read-only')fail('SEPARATE_READ_ONLY_PREFLIGHT_APPROVAL_REQUIRED');
 const root=join(homedir(),'.npm','_npx');let cli;
 let caches=[];try{caches=readdirSync(root).sort();}catch{}
 for(const dir of caches){const packageRoot=join(root,dir,'node_modules','wrangler');let cachedVersion;try{cachedVersion=JSON.parse(readFileSync(join(packageRoot,'package.json'),'utf8')).version;}catch{continue;}if(cachedVersion==='4.169.1'){cli=verifyWranglerPin(packageRoot);break;}}
 if(!cli)fail('PINNED_CACHED_WRANGLER_UNAVAILABLE_STOP_NO_INSTALL');
 const cwd=mkdtempSync(join(tmpdir(),'psk-readonly-preflight-'));
 try{
  const run=args=>{const r=spawnSync(process.execPath,[cli,...args],{cwd,env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false',NO_COLOR:'1',CLOUDFLARE_ACCOUNT_ID:account},encoding:'utf8',timeout:60000,maxBuffer:4*1024*1024});if(r.status!==0)fail(classifyPreflightFailure(r)+'_STOP_NO_RETRY');try{return JSON.parse(r.stdout);}catch{fail('CLI_JSON_UNRECOGNISED_STOP_NO_RETRY');}};
  console.log(JSON.stringify(readOnlyR6Preflight(run),null,2));
 }finally{rmSync(cwd,{recursive:true,force:true});}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{ownerMain();}catch(error){console.error('STOP: '+error.message+'. No deployment or database change requested. Official CLI may have refreshed cached credentials or written local logs. Do not start another login or share credentials.');process.exitCode=1;}}
