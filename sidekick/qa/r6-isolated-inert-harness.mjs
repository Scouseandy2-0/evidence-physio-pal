// Fictional provider and edge, actual pinned application + in-memory SQLite.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';import {readFile} from 'node:fs/promises';import {join} from 'node:path';import {pathToFileURL} from 'node:url';
import {CLASSES,hash} from '../scripts/r6-isolated-contract.mjs';
export async function inertHarness({scope,folder,approval,options={}}){
 const sql=options.database??new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');if(!options.database)sql.exec(await readFile(join(folder,'seed.sql'),'utf8'));
 const secrets=JSON.parse(await readFile(join(folder,'secrets.json'))),record=JSON.parse(await readFile(join(folder,'release.json')));
 const modules={};for(const phase of ['candidate','rollback'])modules[phase]=(await import(pathToFileURL(join(folder,phase,'worker.mjs')).href)).default;
 const statement=(query,args=[])=>({bind:(...next)=>statement(query,next),first:async()=>sql.prepare(query).get(...args)??null,all:async()=>({results:sql.prepare(query).all(...args)}),run:async()=>({meta:{changes:sql.prepare(query).run(...args).changes}})});
 const env={...secrets,CAREER_PREFERENCE_SYNC:'true',OPENALEX_PILOT:'true',CROSSREF_DOI_STATUS:'true',PLUS_BILLING_ENABLED:'true',PLUS_MERCHANT_READY:'true',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},DB:{prepare:statement,batch:async items=>{sql.exec('BEGIN');try{const rows=[];for(const i of items)rows.push(await i.all());sql.exec('COMMIT');return rows;}catch(e){sql.exec('ROLLBACK');throw e;}}},ASSETS:{fetch:async req=>{let p=new URL(req.url).pathname.slice(1)||'index.html';if(!p.includes('.'))p+='.html';if(!record.backing['/'+p])return new Response(null,{status:404});const bytes=await readFile(join(folder,'assets',p));return new Response(req.method==='HEAD'?null:bytes,{headers:{'content-length':String(bytes.length)}});}}};
 const state={worker:true,database:true,route:false,versions:{},active:null,requests:[],httpCalls:0};
 const ok=result=>({status:200,json:{success:true,errors:[],messages:[],result}});
 const transport=Object.assign(async packet=>{
  const root='/accounts/'+scope.account,wp=root+'/workers/workers/'+scope.workerId,sp=root+'/workers/scripts/'+scope.worker;
  const expected={read_account:['GET',root],read_worker:['GET',wp],read_database:['GET',root+'/d1/database/'+scope.database.id],read_route:['GET',sp+'/subdomain'],read_traffic:['GET',sp+'/deployments'],upload_floor:['POST',wp+'/versions'],upload_candidate:['POST',wp+'/versions'],deploy_candidate:['POST',sp+'/deployments'],deploy_floor:['POST',sp+'/deployments'],return_candidate:['POST',sp+'/deployments'],open_route:['POST',sp+'/subdomain'],close_route:['POST',sp+'/subdomain']}[packet.op];
  if(packet.op==='read_version'){assert.equal(packet.method,'GET');assert.ok(packet.path===wp+'/versions/33333333-3333-4333-8333-333333333333?include=modules'||packet.path===wp+'/versions/44444444-4444-4444-8444-444444444444?include=modules');}else assert.deepEqual([packet.method,packet.path],expected);
  if(packet.op==='close_route'||packet.op==='open_route')assert.deepEqual(packet.body,{enabled:packet.op==='open_route',previews_enabled:false});
  if(['deploy_candidate','deploy_floor','return_candidate'].includes(packet.op))assert.deepEqual(packet.body,{strategy:'percentage',versions:[{version_id:packet.op==='deploy_floor'?'33333333-3333-4333-8333-333333333333':'44444444-4444-4444-8444-444444444444',percentage:100}]});
  state.requests.push({op:packet.op,method:packet.method,path:packet.path});
  if(options.onPacket)await options.onPacket(packet,state);
  if(options.failAt===packet.op)throw Object.assign(new Error('fictional-secret-canary'),{safeCode:'FICTIONAL_TRANSPORT_INTERRUPTED'});
  let r;
  if(packet.op==='read_account')r=ok({id:scope.account});
  else if(packet.op==='read_worker')r=state.worker?ok({id:scope.workerId,name:scope.worker,tags:[scope.operation],created_on:new Date(scope.start+1).toISOString()}):{status:404,json:{success:false,errors:[],messages:[],result:null}};
  else if(packet.op==='read_database')r=state.database?ok({uuid:scope.database.id,name:scope.database.name,created_at:scope.database.created_at}):{status:404,json:{success:false,errors:[],messages:[],result:null}};
  else if(packet.op==='read_route')r=ok({enabled:state.route,previews_enabled:false});
  else if(packet.op.startsWith('upload_')){const id=packet.op==='upload_floor'?'33333333-3333-4333-8333-333333333333':'44444444-4444-4444-8444-444444444444';state.versions[id]={...structuredClone(packet.body),id,startup_time_ms:5};r=ok({id});}
  else if(packet.op==='read_version'){const id=packet.path.split('/').pop().split('?')[0];r=ok(structuredClone(state.versions[id]));}
  else if(['deploy_candidate','deploy_floor','return_candidate'].includes(packet.op)){state.active=packet.body.versions[0].version_id;r=ok({});}
  else if(packet.op==='read_traffic')r=ok({deployments:[{versions:[{version_id:state.active,percentage:100}]}]});
  else if(packet.op==='open_route'||packet.op==='close_route'){state.route=packet.body.enabled;r=ok({});}
  else throw Object.assign(new Error('CLOSED_TRANSPORT_UNEXPECTED'),{safeCode:'CLOSED_TRANSPORT_UNEXPECTED'});
  if(options.mutate)r=options.mutate(packet,r,state)??r;return r;
 },{kind:'inert-r6-transport'});
 const fetcher=async(url,init)=>{
  state.httpCalls++;if(options.httpOverride)return options.httpOverride(url,init);if(new URL(url).origin!==scope.host||!state.route||!state.active)return new Response(null,{status:404});
  const phase=state.active==='33333333-3333-4333-8333-333333333333'?'rollback':'candidate';
  try{return await modules[phase].fetch(new Request(url,init),env,{});}catch(e){state.localError={name:e.name,frames:e.stack?.split('\n').slice(1,3)};throw e;}
 };
 const coverage=async()=>({account:scope.account,scopeHash:hash(scope),observedAt:Date.now(),windowApprovalHash:scope.approvalHash,classes:Object.fromEntries(CLASSES.map(name=>{
  if(['legacyEnvironments','externalActors'].includes(name))return [name,{kind:'inception-exclusion',statementHash:approval.inceptionStatementHash,approvalHash:scope.approvalHash,reason:'dedicated-new-account-no-imports-or-other-operators'}];
  const rows=name==='modernWorkers'&&state.worker?[{id:scope.workerId,revision:'fictional-worker-created',bindings:[]}]:name==='databases'&&state.database?[{id:scope.database.id,revision:scope.database.created_at,bindings:[]}]:[];
  return [name,{kind:'enumerated',pages:[{page:1,pages:1,total:rows.length,revision:'fictional-complete-snapshot',rows}]}];
 }))});
 const snapshot=async()=>({accounts:sql.prepare('SELECT id FROM accounts ORDER BY id').all(),optionalTables:sql.prepare("SELECT name FROM sqlite_master WHERE name IN ('account_career_preferences','account_library_preferences','account_learning_preferences') ORDER BY name").all(),workspaces:sql.prepare('SELECT owner_id,data,revision,updated_at FROM workspaces ORDER BY owner_id').all()});
 return {state,transport,fetcher,coverage,snapshot,env,modules,close:()=>{if(!options.database)sql.close();}};
}
