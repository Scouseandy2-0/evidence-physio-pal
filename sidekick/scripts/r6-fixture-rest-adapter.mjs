// OFFLINE-REVIEW CANDIDATE. No top-level execution, process env, OAuth, CLI or retries.
// The owner entrypoint is held: individual CPU, capacity/plan attestation and
// complete namespace/dependency discovery still require a reviewed live route.
import {readFile,open,mkdir,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {prepareR6Fixture,verifyR6Package,r6Pin,r6Modules,sha} from './prepare-r6-hosted-fixture.mjs';
import {checkR6Hosted} from './check-r6-hosted.mjs';
import {R6FixtureOperationPolicy} from './r6-fixture-operation-policy.mjs';
export const ACCOUNT='671951196d158c64338d275cbf853653';
const forbidden=new Set(['c8e0f027-6af8-420a-891d-5a6bd80b1fbd','4ba4483b-fd98-4b1b-84d6-269021c1d895']);
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const ID=/^[a-f0-9]{32}$/;
const fail=code=>{throw Object.assign(new Error(code),{safeCode:code});};
const need=(ok,code)=>{if(!ok)fail(code);};
const immutableSQL=Object.freeze({
 snapshot:"SELECT id FROM accounts ORDER BY id; SELECT name FROM sqlite_master WHERE name IN ('account_career_preferences','account_library_preferences','account_learning_preferences') ORDER BY name; SELECT owner_id,data,revision,updated_at FROM workspaces ORDER BY owner_id;",
 seedCheck:"SELECT id FROM accounts ORDER BY id; SELECT name FROM d1_migrations ORDER BY id; SELECT name FROM sqlite_master WHERE name IN ('account_career_preferences','account_library_preferences','account_learning_preferences') ORDER BY name;"
});
export const safeFailure=e=>({classification:/^[A-Z0-9_]{1,80}$/.test(e?.safeCode??'')?e.safeCode:'UNEXPECTED_RESULT_STOP_NO_RETRY'});

// Append-only, fsync before sending any mutation. No request bodies or response
// strings: journal events use a closed schema with non-secret identifiers only.
export class RecoveryJournal{
 #file;#sequence=0;#previous='0'.repeat(64);#writer;#closed=false;
 static async create(folder,identity){
  await mkdir(folder,{mode:0o700});const j=new RecoveryJournal();j.#file=join(folder,'recovery.jsonl');j.#writer=await open(j.#file,'wx',0o600);
  await j.append({event:'identity',...identity});return j;
 }
 static async read(file){
  const s=await stat(file);need(s.isFile()&&(s.mode&0o077)===0&&s.size<=262144,'JOURNAL_PERMISSIONS_OR_SIZE');
  const bytes=await readFile(file,'utf8');need(bytes.endsWith('\n'),'JOURNAL_PARTIAL_WRITE_HOLD');
  const rows=[];let previous='0'.repeat(64);
  for(const line of bytes.trimEnd().split('\n')){const row=JSON.parse(line),{hash,...entry}=row;need(entry.sequence===rows.length&&entry.previous===previous&&hash===sha(JSON.stringify(entry)),'JOURNAL_INTEGRITY_HOLD');validateEvent(entry.data);rows.push(entry.data);previous=hash;}
  need(rows[0]?.event==='identity'&&rows[0].account===ACCOUNT&&rows[0].release===r6Pin,'JOURNAL_IDENTITY_HOLD');return rows;
 }
 async append(data){
  need(!this.#closed&&this.#sequence<512,'JOURNAL_CLOSED_OR_LIMIT');validateEvent(data);
  const row={sequence:this.#sequence,previous:this.#previous,data},hash=sha(JSON.stringify(row));
  await this.#writer.write(JSON.stringify({...row,hash})+'\n');await this.#writer.sync();this.#sequence++;this.#previous=hash;
 }
 async close(){if(!this.#closed){this.#closed=true;await this.#writer.close();}}
}
function validateEvent(e){
 const allowed={identity:['event','account','operation','worker','databaseName','cutoff','release'],intent:['event','operation'],ack:['event','operation','id'],inventory:['event','workerDigest','databaseDigest'],failure:['event','classification'],closed:['event']};
 need(e&&Object.hasOwn(allowed,e.event)&&Object.keys(e).length===allowed[e.event].length&&Object.keys(e).every(k=>allowed[e.event].includes(k)),'JOURNAL_FIELD_REFUSED');
 for(const [k,v]of Object.entries(e)){
  if(k==='event')continue;
  if(k==='cutoff'){need(Number.isSafeInteger(v),'JOURNAL_VALUE_REFUSED');continue;}
  const pattern=k==='account'||k==='workerDigest'||k==='databaseDigest'||k==='release'?/^[a-f0-9]{32,64}$/:k==='worker'?/^physiosidekick-r6-qa-[a-f0-9]{16}$/:k==='databaseName'?/^physiosidekick-r6-db-[a-f0-9]{16}$/:k==='id'?/^[a-f0-9-]{32,36}$/:/^[A-Za-z0-9_:-]{1,80}$/;
  need(typeof v==='string'&&pattern.test(v),'JOURNAL_VALUE_REFUSED');
 }
}

// Fixed provider origin; credentials in request headers only; never follow a
// redirect, echo provider errors, persist bodies or retry a failed request.
// This is a real REST transport, deliberately not invoked by the held launcher.
export function makeRESTTransport({workerToken,d1Token,inventoryToken,scope,fetcher=fetch,timeoutMs=20000,maxBytes=12000000}){
 need([workerToken,d1Token,inventoryToken].every(x=>typeof x==='string'&&x.length>=20),'MISSING_EXPLICIT_CREDENTIAL');
 const tokens={worker:workerToken,d1:d1Token,inventory:inventoryToken};
 need(scope&&/^physiosidekick-r6-qa-[a-f0-9]{16}$/.test(scope.worker)&&scope.databaseName==='physiosidekick-r6-db-'+scope.worker.slice(-16)&&/^psk-r6-[a-f0-9]{32}$/.test(scope.operation)&&/^[a-f0-9]{64}$/.test(scope.seedSQLSHA256),'TRANSPORT_SCOPE_REQUIRED');
 scope=Object.freeze(structuredClone(scope));let ownedWorkerId=null,ownedDatabaseId=null;const attempted=new Set();
 const transport=async ({product,path,method='GET',body,uploadToken,operation})=>{
  need(Object.hasOwn(tokens,product),'PRODUCT_REFUSED');
  need(path===`/accounts/${ACCOUNT}`||path.startsWith(`/accounts/${ACCOUNT}/`)||path==='/graphql','ACCOUNT_OR_ENDPOINT_REFUSED');
  need(!path.includes('..')&&!/[\s\\#]/.test(path),'PATH_REFUSED');
  const p=path.slice(('/accounts/'+ACCOUNT).length),base=p.split('?')[0];
  need(!path.includes('%'),'PATH_REFUSED');
  if(method==='GET'){
   const ok=product==='inventory'&&p===''||product==='worker'&&(/^\/workers\/workers(?:\?page=\d+&per_page=100)?$/.test(p)||/^\/workers\/workers\/[a-f0-9]{32}(?:\/versions(?:\?page=\d+&per_page=100|\/[a-f0-9-]{36}(?:\?include=modules)?))?$/.test(p))||product==='d1'&&(p.startsWith('/d1/database?page=')||ownedDatabaseId&&p==='/d1/database/'+ownedDatabaseId)||product==='worker'&&['/deployments','/subdomain'].some(end=>p==='/workers/scripts/'+scope.worker+end);
   need(ok&&(!p.includes('include=modules')||p.startsWith('/workers/workers/'+ownedWorkerId+'/')),'TRANSPORT_READ_REFUSED');
  }else{
   need(typeof operation==='string'&&!attempted.has(operation),'TRANSPORT_MUTATION_RETRY_REFUSED');
   let ok=false;
   if(product==='worker'){
    ok=method==='POST'&&p==='/workers/workers'&&operation==='create_worker'&&body?.name===scope.worker&&JSON.stringify(body.tags)===JSON.stringify([scope.operation])||ownedWorkerId&&(method==='POST'&&p==='/workers/workers/'+ownedWorkerId+'/versions'||method==='DELETE'&&p==='/workers/workers/'+ownedWorkerId)||ownedWorkerId&&method==='POST'&&p==='/workers/scripts/'+scope.worker+'/assets-upload-session'||ownedWorkerId&&method==='POST'&&p==='/workers/assets/upload?base64=true'&&typeof uploadToken==='string'||ownedWorkerId&&method==='POST'&&['/deployments','/subdomain'].some(end=>p==='/workers/scripts/'+scope.worker+end);
   }else if(product==='d1'){
    ok=method==='POST'&&p==='/d1/database'&&operation==='create_database'&&body?.name===scope.databaseName||ownedDatabaseId&&(method==='DELETE'&&p==='/d1/database/'+ownedDatabaseId||method==='POST'&&p==='/d1/database/'+ownedDatabaseId+'/query'&&typeof body?.sql==='string'&&[scope.seedSQLSHA256,sha(immutableSQL.seedCheck),sha(immutableSQL.snapshot)].includes(sha(body.sql)));
   }
   need(ok&&(!uploadToken||p==='/workers/assets/upload?base64=true'),'TRANSPORT_MUTATION_SCOPE_REFUSED');attempted.add(operation);
  }
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const r=await fetcher('https://api.cloudflare.com/client/v4'+path,{method,redirect:'error',signal:controller.signal,headers:{authorization:'Bearer '+(uploadToken??tokens[product]),...(body instanceof FormData?{}:body===undefined?{}:{'content-type':'application/json'})},body:body===undefined?undefined:body instanceof FormData?body:JSON.stringify(body)});
   need(r.status>=200&&r.status<300,r.status===401||r.status===403?'PROVIDER_CREDENTIAL_REJECTED':r.status===429?'PROVIDER_QUOTA_STOP_NO_RETRY':'PROVIDER_HTTP_STOP_NO_RETRY');
   const reader=r.body?.getReader();need(reader,'PROVIDER_BODY_MISSING');let n=0;const chunks=[];
   for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>maxBytes){await reader.cancel();fail('PROVIDER_OUTPUT_LIMIT');}chunks.push(value);}
   let json;try{json=JSON.parse(Buffer.concat(chunks).toString());}catch{fail('PROVIDER_JSON_INVALID');}
   if(json?.success===true&&method==='POST'&&p==='/workers/workers'){need(ID.test(json.result?.id??'')&&json.result.name===scope.worker&&json.result.tags?.includes(scope.operation),'TRANSPORT_WORKER_ACK_INVALID');ownedWorkerId=json.result.id;}
   if(json?.success===true&&method==='POST'&&p==='/d1/database'){need(UUID.test(json.result?.uuid??'')&&!forbidden.has(json.result.uuid)&&json.result.name===scope.databaseName,'TRANSPORT_DATABASE_ACK_INVALID');ownedDatabaseId=json.result.uuid;}
   return json;
  }catch(e){if(e.safeCode)throw e;fail(controller.signal.aborted?'PROVIDER_TIMEOUT_NO_RETRY':'PROVIDER_NETWORK_STOP_NO_RETRY');}
  finally{clearTimeout(timer);}
 };
 Object.defineProperty(transport,'offline',{value:false,writable:false,configurable:false});return transport;
}

export class R6FixtureRESTAdapter{
 #transport;#now;#approval;#journal;#folder;#fixture;#record;#policy;#state;#mutations=new Set();#failed=false;#versions={};#existingDBs=[];#baselineWorkers=[];#cleaning=false;
 constructor({transport,now=Date.now,approval,journal,state,folder,fixture,record}){
  need(typeof transport==='function','TRANSPORT_REQUIRED');this.#transport=transport;this.#now=now;this.#approval=structuredClone(approval);this.#journal=journal;this.#state=structuredClone(state);this.#folder=folder;this.#fixture=fixture;this.#record=record;
  need(state.account===ACCOUNT&&/^physiosidekick-r6-qa-[a-f0-9]{16}$/.test(state.worker)&&state.databaseName==='physiosidekick-r6-db-'+state.worker.slice(-16),'TARGET_REFUSED');
  need(Number.isSafeInteger(state.cutoff)&&state.cutoff>now()&&state.cutoff<=now()+3600000,'AUTHORIZATION_EXPIRED');
  need(state.release===r6Pin&&fixture.releasePin===r6Pin,'RELEASE_REFUSED');
 }
 get identity(){return structuredClone(this.#state);}
 async #api(product,path,method='GET',body,operation,uploadToken){
  need(this.#cleaning?this.#approval.emergencyCleanup===true:this.#approval.inventory===true&&!this.#failed&&this.#now()<this.#state.cutoff,'READ_NOT_AUTHORIZED');
  if(method!=='GET'){
   need(operation&&!this.#mutations.has(operation),'MUTATION_RETRY_REFUSED');
   const cleanup=operation.startsWith('cleanup_');
   need(cleanup?this.#approval.emergencyCleanup===true:!this.#failed&&this.#approval.resources===true&&this.#now()<this.#state.cutoff,'OPERATION_NOT_AUTHORIZED');
   this.#mutations.add(operation);await this.#journal.append({event:'intent',operation});
  }
  const r=await this.#transport({product,path:'/accounts/'+ACCOUNT+path,method,body,uploadToken,operation});
  need(r&&r.success===true&&(r.errors==null||Array.isArray(r.errors)&&r.errors.length===0)&&Object.hasOwn(r,'result'),'PROVIDER_ENVELOPE_INVALID');return r;
 }
 async #list(product,path){
  const out=[];let expected=null;
  for(let page=1;page<=10;page++){
   const r=await this.#api(product,path+'?page='+page+'&per_page=100'),info=r.result_info;
   need(Array.isArray(r.result)&&info&&info.page===page&&Number.isSafeInteger(info.total_pages)&&info.total_pages>=1&&info.total_pages<=10&&Number.isSafeInteger(info.total_count),'INCOMPLETE_INVENTORY_HOLD');
   expected??=info.total_count;need(info.total_count===expected,'INVENTORY_CHANGED_HOLD');out.push(...r.result);
   if(page===info.total_pages){need(out.length===expected,'INCOMPLETE_INVENTORY_HOLD');return out;}
  }fail('INVENTORY_LIMIT_HOLD');
 }
 #workerPath(){need(ID.test(this.#state.workerId??''),'WORKER_NOT_OWNED');return '/workers/workers/'+this.#state.workerId;}
 #dbPath(){need(UUID.test(this.#state.databaseId??'')&&!forbidden.has(this.#state.databaseId)&&!this.#existingDBs.includes(this.#state.databaseId),'DATABASE_NOT_OWNED');return '/d1/database/'+this.#state.databaseId;}
 async #ownedWorker(){
  const w=(await this.#api('worker',this.#workerPath())).result;
  need(w.id===this.#state.workerId&&w.name===this.#state.worker&&Array.isArray(w.tags)&&w.tags.includes(this.#state.operation),'WORKER_OWNERSHIP_HOLD');return w;
 }
 async #ownedDatabase(){const d=(await this.#api('d1',this.#dbPath())).result;need(d.uuid===this.#state.databaseId&&d.name===this.#state.databaseName&&d.created_at===this.#state.databaseCreatedAt,'DATABASE_OWNERSHIP_HOLD');return d;}
 async inventory(){
  const a=(await this.#api('inventory','')).result;need(a.id===ACCOUNT&&a.name==='Project Sherlock','ACCOUNT_MISMATCH');
  const workers=await this.#list('worker','/workers/workers'),dbs=await this.#list('d1','/d1/database');
  need(workers.every(w=>ID.test(w.id)&&typeof w.name==='string')&&new Set(workers.map(w=>w.id)).size===workers.length,'WORKER_INVENTORY_INVALID');
  need(dbs.every(d=>UUID.test(d.uuid)&&typeof d.name==='string'&&Number.isFinite(d.file_size)&&d.file_size>=0)&&new Set(dbs.map(d=>d.uuid)).size===dbs.length,'DATABASE_INVENTORY_INVALID');
  need(!workers.some(w=>w.name===this.#state.worker)&&!dbs.some(d=>d.name===this.#state.databaseName),'RESOURCE_COLLISION');
  need(workers.length<100&&dbs.length<10&&dbs.reduce((n,d)=>n+d.file_size,0)<4_900_000_000,'RESOURCE_CAPACITY_REFUSED');
  this.#existingDBs=dbs.map(d=>d.uuid);this.#baselineWorkers=workers;
  const namespace=String(parseInt(this.#state.worker.slice(-8),16));need(namespace!=='76030191','MAIN_LIMITER_NAMESPACE_REFUSED');
  let versionCount=0;for(const w of workers){const versions=await this.#list('worker','/workers/workers/'+w.id+'/versions');for(const version of versions){need(++versionCount<=200&&UUID.test(version.id),'NAMESPACE_INVENTORY_LIMIT_HOLD');const v=(await this.#api('worker','/workers/workers/'+w.id+'/versions/'+version.id)).result;need(Array.isArray(v.bindings),'NAMESPACE_RESPONSE_INVALID');need(!v.bindings.some(b=>b.type==='ratelimit'&&String(b.namespace_id)===namespace),'LIMITER_NAMESPACE_COLLISION');}}
  await this.#journal.append({event:'inventory',workerDigest:sha(JSON.stringify(workers.map(w=>[w.id,w.name]).sort())),databaseDigest:sha(JSON.stringify(dbs.map(d=>[d.uuid,d.name]).sort()))});
  // Resource inventory proves slots/storage, NOT daily quota, subscription tier,
  // namespace provenance or individual CPU. Never promote a supplied boolean.
  this.#policy=new R6FixtureOperationPolicy({releaseSHA256:r6Pin,worker:this.#state.worker,databaseName:this.#state.databaseName,cutoff:this.#state.cutoff,capacityVerified:true,inventoryComplete:true,existingWorkerNames:workers.map(w=>w.name),existingDatabaseIds:this.#existingDBs,seedSQLSHA256:this.#fixture.seedSQLSHA256,wrapperSHA256:this.#fixture.wrapperHashes,moduleSetSHA256:this.#fixture.moduleSetSHA256},this.#approval,this.#now());
  return {workers:workers.length,databases:dbs.length,storageBytes:dbs.reduce((n,d)=>n+d.file_size,0),dailyQuotaVerified:false,subscriptionVerified:false,namespaceVerified:false};
 }
 async #query(sql,operation){
  await this.#ownedDatabase();const result=(await this.#api('d1',this.#dbPath()+'/query','POST',{sql},operation)).result;
  need(Array.isArray(result)&&result.length&&result.every(r=>r.success===true&&Array.isArray(r.results)),'D1_QUERY_RESULT_INVALID');return result.map(x=>x.results);
 }
 // This operation is intentionally public only for offline integration. Owner
 // live entry cannot reach it until the outstanding readiness gates close.
 async exercise({checker=checkR6Hosted,offlinePermitUnverifiedCapacity=false}={}){
  try{
   const capacity=await this.inventory();
   need(offlinePermitUnverifiedCapacity===true&&this.#transport.offline===true,'CAPACITY_AND_MEASUREMENT_ROUTE_NOT_RELEASED');
   need(this.#approval.schema===true,'SCHEMA_NOT_APPROVED');
   need(this.#approval.resources===true,'RESOURCES_NOT_APPROVED');
   const w=(await this.#api('worker','/workers/workers','POST',{name:this.#state.worker,tags:[this.#state.operation],subdomain:{enabled:false,previews_enabled:false},observability:{enabled:false},logpush:false,tail_consumers:[]},'create_worker')).result;
   need(ID.test(w.id)&&!this.#baselineWorkers.some(x=>x.id===w.id)&&w.name===this.#state.worker&&w.tags?.includes(this.#state.operation),'WORKER_CREATE_ACK_INVALID');
   this.#state.workerId=w.id;await this.#journal.append({event:'ack',operation:'create_worker',id:w.id});await this.#ownedWorker();
   this.#policy.authorize('create_database',{name:this.#state.databaseName},this.#now());
   const d=(await this.#api('d1','/d1/database','POST',{name:this.#state.databaseName,primary_location_hint:'weur'},'create_database')).result;
   need(UUID.test(d.uuid)&&!forbidden.has(d.uuid)&&!this.#existingDBs.includes(d.uuid)&&d.name===this.#state.databaseName&&Number.isFinite(Date.parse(d.created_at)),'DATABASE_CREATE_ACK_INVALID');
   this.#state.databaseId=d.uuid;this.#state.databaseCreatedAt=d.created_at;
   await this.#journal.append({event:'ack',operation:'create_database',id:d.uuid});await this.#ownedDatabase();
   this.#policy.observeCreatedDatabase(d);this.#policy.observeDatabaseMetadata(d);
   const seed=await readFile(join(this.#folder,'seed.sql'),'utf8');need(sha(seed)===this.#fixture.seedSQLSHA256,'SEED_HASH_REFUSED');
   this.#policy.authorize('seed_database',{databaseId:d.uuid,sqlSHA256:sha(seed)},this.#now());await this.#query(seed,'seed_database');
   const seeded=await this.#query(immutableSQL.seedCheck,'verify_seed');need(seeded.length===3,'SEED_SHAPE_INVALID');
   const expected=JSON.parse(await readFile(new URL('../qa/candidates/billing-operational-migration-plan-2026-12-12.json',import.meta.url))).baseline.map(x=>({name:x.name}));
   need(JSON.stringify(seeded[1])===JSON.stringify(expected),'SEED_MIGRATION_MISMATCH');
   this.#policy.observeSeedReady({databaseId:d.uuid,fictionalAccountIds:seeded[0].map(x=>x.id),migrationCount:seeded[1].length,optionalTables:seeded[2]});
   await this.#upload('rollback');await this.#traffic('rollback',null);await this.#upload('candidate');await this.#traffic('candidate','deploy_candidate');
   this.#policy.authorize('serve_fixture',{worker:this.#state.worker},this.#now());await this.#ownedWorker();
   await this.#api('worker','/workers/scripts/'+this.#state.worker+'/subdomain','POST',{enabled:true,previews_enabled:false},'serve_fixture');
   const route=(await this.#api('worker','/workers/scripts/'+this.#state.worker+'/subdomain')).result;need(route.enabled===true&&route.previews_enabled===false,'ROUTE_MISMATCH');
   const snapshot=async()=>{const rows=await this.#query(immutableSQL.snapshot,'snapshot_'+this.#mutations.size);need(rows.length===3,'SNAPSHOT_INVALID');return {accounts:rows[0],optionalTables:rows[1],workspaces:rows[2]};};
   const journey=await checker(this.#folder,{snapshot,switchToFloor:()=>this.#traffic('rollback','deploy_floor'),switchToCandidate:()=>this.#traffic('candidate','return_candidate')});
   need(journey.completed===true&&journey.backingPaths===68&&journey.overlays===41,'HTTP_ACCEPTANCE_INCOMPLETE');
   return {outcome:'offline_sequence_complete',journey,capacity,startupMs:this.#state.startupMs,individualHostedCPUVerified:false,hostedAcceptance:false};
  }catch(e){this.#failed=true;this.#policy?.stopAfterFailure();await this.#journal.append({event:'failure',...safeFailure(e)});return {outcome:'stop',...safeFailure(e),hostedAcceptance:false};}
 }
 async #upload(role){
  await this.#ownedWorker();await this.#ownedDatabase();
  this.#policy.authorize(role==='rollback'?'upload_floor':'upload_candidate',{worker:this.#state.worker,databaseId:this.#state.databaseId,wrapperSHA256:this.#fixture.wrapperHashes[role],moduleSetSHA256:this.#fixture.moduleSetSHA256[role],backingFiles:68,protectedOverlays:41},this.#now());
  await verifyR6Package(this.#state.sealed);
  const manifest=JSON.parse(await readFile(join(this.#state.sealed,'manifest-plan.json'))).requestBody;
  const byHash=new Map();for(const [p,spec]of Object.entries(manifest.manifest)){const bytes=await readFile(join(this.#folder,'assets',p)),expected=this.#record.backing[p];need(bytes.length===spec.size&&sha(bytes)===expected.sha256,'ASSET_HASH_REFUSED');byHash.set(spec.hash,{p,bytes});}
  const session=(await this.#api('worker','/workers/scripts/'+this.#state.worker+'/assets-upload-session','POST',manifest,'assets_'+role)).result;
  need(typeof session.jwt==='string'&&session.jwt.length>=20&&Array.isArray(session.buckets)&&session.buckets.length<=68,'ASSET_SESSION_INVALID');
  const hashes=session.buckets.flat();need(new Set(hashes).size===hashes.length&&hashes.every(h=>byHash.has(h))&&session.buckets.every(b=>Array.isArray(b)&&b.length),'ASSET_BUCKET_INVALID');
  let completion=session.buckets.length?null:session.jwt;
  for(const [i,bucket]of session.buckets.entries()){
   const form=new FormData();for(const hash of bucket){const {bytes,p}=byHash.get(hash),ext=p.split('.').pop(),mime={js:'application/javascript',json:'application/json',html:'text/html',css:'text/css',svg:'image/svg+xml',md:'text/markdown',txt:'text/plain',xml:'application/xml',ico:'image/x-icon',png:'image/png',glb:'model/gltf-binary',tsv:'text/tab-separated-values',webmanifest:'application/manifest+json'}[ext];need(mime,'ASSET_MIME_UNREVIEWED');form.append(hash,new Blob([bytes.toString('base64')],{type:mime}),hash);}
   const result=(await this.#api('worker','/workers/assets/upload?base64=true','POST',form,'asset_bucket_'+role+'_'+i,session.jwt)).result;
   if(result.jwt!==undefined){need(i===session.buckets.length-1&&typeof result.jwt==='string'&&result.jwt.length>=20,'ASSET_COMPLETION_INVALID');completion=result.jwt;}
  }need(completion,'ASSET_COMPLETION_MISSING');
  const modules=[];let compressed=0;
  for(const file of ['worker.mjs',...r6Modules]){const bytes=await readFile(join(this.#folder,role,file));need(sha(bytes)===(file==='worker.mjs'?this.#fixture.wrapperHashes[role]:this.#record.variants[role].modules[file].sha256),'MODULE_HASH_REFUSED');compressed+=gzipSync(bytes,{level:9}).length;modules.push({name:file,content_type:'application/javascript+module',content_base64:bytes.toString('base64')});}
  need(compressed+4096<3145728,'COMPRESSED_INTERNAL_GUARD');
  const secrets=JSON.parse(await readFile(join(this.#folder,'secrets.json')));
  const bindings=[{type:'assets',name:'ASSETS'},{type:'d1',name:'DB',database_id:this.#state.databaseId},{type:'ratelimit',name:'PREVIEW_LOGIN_LIMITER',namespace_id:String(parseInt(this.#state.worker.slice(-8),16)),simple:{limit:5,period:60}},...['QA_RUN_TOKEN','PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET'].map(name=>({type:'secret_text',name,text:secrets[name]}))];
  const metadata={main_module:'worker.mjs',modules,bindings,assets:{jwt:completion,config:{run_worker_first:true}},compatibility_date:'2026-11-30',compatibility_flags:[],observability:{enabled:false}};
  const uploaded=(await this.#api('worker',this.#workerPath()+'/versions','POST',metadata,'upload_'+role)).result;
  need(UUID.test(uploaded.id)&&!Object.values(this.#versions).includes(uploaded.id),'VERSION_CREATE_ACK_INVALID');
  this.#versions[role]=uploaded.id;await this.#journal.append({event:'ack',operation:'upload_'+role,id:uploaded.id});
  const v=(await this.#api('worker',this.#workerPath()+'/versions/'+uploaded.id+'?include=modules')).result;
  need(v.id===uploaded.id&&v.main_module==='worker.mjs'&&v.compatibility_date==='2026-11-30'&&JSON.stringify(v.compatibility_flags??[])==='[]'&&v.observability?.enabled===false&&v.assets?.config?.run_worker_first===true&&!(v.tail_consumers?.length)&&!v.placement?.mode,'VERSION_METADATA_MISMATCH');
  need(Array.isArray(v.bindings)&&v.bindings.length===6,'VERSION_BINDINGS_MISMATCH');
  for(const b of bindings){const got=v.bindings.find(x=>x.name===b.name);need(got&&got.type===b.type,'VERSION_BINDINGS_MISMATCH');if(b.type==='d1')need(got.database_id===b.database_id,'VERSION_DATABASE_MISMATCH');if(b.type==='ratelimit')need(got.namespace_id===b.namespace_id&&JSON.stringify(got.simple)===JSON.stringify(b.simple),'VERSION_LIMITER_MISMATCH');}
  need(v.modules?.length===4&&new Set(v.modules.map(m=>m.name)).size===4,'VERSION_MODULES_MISMATCH');
  for(const m of modules){const got=v.modules.find(x=>x.name===m.name);need(got&&typeof got.content_base64==='string'&&sha(Buffer.from(got.content_base64,'base64'))===sha(Buffer.from(m.content_base64,'base64')),'VERSION_MODULES_MISMATCH');}
  need(Number.isFinite(v.startup_time_ms)&&v.startup_time_ms>=0&&v.startup_time_ms<=1000,'HOSTED_STARTUP_MISSING_OR_LIMIT');
  (this.#state.startupMs??={})[role]=v.startup_time_ms;
  this.#policy.observeVersion({id:v.id,worker:this.#state.worker,role,moduleSetSHA256:this.#fixture.moduleSetSHA256[role],wrapperSHA256:this.#fixture.wrapperHashes[role],databaseId:this.#state.databaseId});
 }
 async #traffic(role,operation){
  await this.#ownedWorker();const versionId=this.#versions[role];need(UUID.test(versionId??''),'VERSION_NOT_OWNED');
  if(operation)this.#policy.authorize(operation,{worker:this.#state.worker,versionId},this.#now());
  await this.#api('worker','/workers/scripts/'+this.#state.worker+'/deployments','POST',{strategy:'percentage',versions:[{version_id:versionId,percentage:100}]},operation??'initial_floor');
  const d=(await this.#api('worker','/workers/scripts/'+this.#state.worker+'/deployments')).result;
  const row=d.deployments?.[0];need(row&&row.versions?.length===1&&row.versions[0].version_id===versionId&&row.versions[0].percentage===100,'TRAFFIC_MISMATCH');this.#policy.observeActiveVersion(versionId);
 }
 async cleanup(){
  this.#cleaning=true;
  // Never infer ownership from the chosen name. Missing create acknowledgement
  // deliberately requires owner/provider evidence; no second create/delete.
  try{
   need(this.#approval.emergencyCleanup===true,'EMERGENCY_CLEANUP_NOT_APPROVED');
   if(this.#mutations.has('create_worker')&&!this.#state.workerId)fail('WORKER_CREATE_ACK_LOST_OWNER_HOLD');
   if(this.#state.workerId){
    const workers=await this.#list('worker','/workers/workers');const matches=workers.filter(w=>w.id===this.#state.workerId||w.name===this.#state.worker);
    if(matches.length){need(matches.length===1&&matches[0].id===this.#state.workerId,'WORKER_IDENTITY_CHANGED_HOLD');await this.#ownedWorker();
     if(!this.#mutations.has('cleanup_delete_worker')){
      await this.#api('worker','/workers/scripts/'+this.#state.worker+'/subdomain','POST',{enabled:false,previews_enabled:false},'cleanup_disable');
      await this.#api('worker',this.#workerPath(),'DELETE',undefined,'cleanup_delete_worker');
     }
    }
    const after=await this.#list('worker','/workers/workers');need(!after.some(w=>w.id===this.#state.workerId||w.name===this.#state.worker),'WORKER_DELETE_UNCONFIRMED_HOLD');
   }
   if(this.#mutations.has('create_database')&&!this.#state.databaseId)fail('DATABASE_CREATE_ACK_LOST_OWNER_HOLD');
   if(this.#state.databaseId){
    const dbs=await this.#list('d1','/d1/database');const matches=dbs.filter(d=>d.uuid===this.#state.databaseId||d.name===this.#state.databaseName);
    if(matches.length){need(matches.length===1&&matches[0].uuid===this.#state.databaseId,'DATABASE_IDENTITY_CHANGED_HOLD');await this.#ownedDatabase();
     const before=await this.#dependencyDigest();const after=await this.#dependencyDigest();need(before===after,'DEPENDENCY_INVENTORY_CHANGED_HOLD');
     need(!this.#mutations.has('cleanup_delete_database'),'DATABASE_DELETE_UNCONFIRMED_HOLD');await this.#api('d1',this.#dbPath(),'DELETE',undefined,'cleanup_delete_database');
    }
    need(!(await this.#list('d1','/d1/database')).some(d=>d.uuid===this.#state.databaseId||d.name===this.#state.databaseName),'DATABASE_DELETE_UNCONFIRMED_HOLD');
   }
   if(!this.#state.closed){await this.#journal.append({event:'closed'});this.#state.closed=true;}return {outcome:'cleanup_verified',workerAbsent:true,databaseAbsent:true};
  }catch(e){return {outcome:'recovery_hold',...safeFailure(e),instruction:'Do not rerun creation or delete by name. Retain the non-secret journal; owner must reconcile exact provider IDs and creation/deletion evidence before separately authorised recovery.'};}finally{this.#cleaning=false;}
 }
 async #dependencyDigest(){
  const workers=await this.#list('worker','/workers/workers'),signature=[];let count=0;
  need(workers.length<=100,'DEPENDENCY_INVENTORY_LIMIT_HOLD');
  for(const w of workers){need(ID.test(w.id),'DEPENDENCY_RESPONSE_INVALID');const versions=await this.#list('worker','/workers/workers/'+w.id+'/versions');
   for(const version of versions){need(++count<=200&&UUID.test(version.id),'DEPENDENCY_INVENTORY_LIMIT_HOLD');const v=(await this.#api('worker','/workers/workers/'+w.id+'/versions/'+version.id)).result;
    need(Array.isArray(v.bindings),'DEPENDENCY_RESPONSE_INVALID');need(!v.bindings.some(b=>b.type==='d1'&&(b.database_id??b.id)===this.#state.databaseId),'REMAINING_DATABASE_DEPENDENCY_HOLD');signature.push([w.id,version.id,sha(JSON.stringify(v.bindings))]);
   }
  }return sha(JSON.stringify(signature.sort()));
 }
}

export async function prepareAdapter({sealed,root,transport,approval,now=Date.now}){
 const record=await verifyR6Package(sealed),suffix=randomBytes(8).toString('hex'),worker='physiosidekick-r6-qa-'+suffix;
 const state={account:ACCOUNT,operation:'psk-r6-'+randomBytes(16).toString('hex'),worker,databaseName:'physiosidekick-r6-db-'+suffix,cutoff:now()+3600000,release:r6Pin,sealed};
 const {sealed:ignored,...identity}=state;const journal=await RecoveryJournal.create(root,identity);
 try{const folder=join(root,'private-fixture'),fixture=await prepareR6Fixture({sealed,output:folder,worker,dbId:'11111111-1111-4111-8111-111111111111',cutoff:state.cutoff});return {adapter:new R6FixtureRESTAdapter({transport,approval,now,journal,state,folder,fixture,record}),journal,folder};}
 catch(e){await journal.append({event:'failure',...safeFailure(e)});await journal.close();throw e;}
}

export function recoveryDecision(events){
 const ack=operation=>events.find(e=>e.event==='ack'&&e.operation===operation)?.id;
 const intended=operation=>events.some(e=>e.event==='intent'&&e.operation===operation);
 if(events.some(e=>e.event==='closed'))return {action:'already_closed_no_mutations'};
 if(intended('create_worker')&&!ack('create_worker')||intended('create_database')&&!ack('create_database'))return {action:'owner_hold_lost_create_ack_no_delete_no_recreate'};
 if(intended('cleanup_delete_worker')||intended('cleanup_delete_database'))return {action:'readback_only_no_repeated_delete'};
 return {action:'owner_reconcile_ids_before_separate_cleanup_approval',workerId:ack('create_worker')??null,databaseId:ack('create_database')??null};
}
