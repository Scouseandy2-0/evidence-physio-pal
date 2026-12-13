// Independent in-memory provider fixture. No Cloudflare/network capability.
import {DatabaseSync} from 'node:sqlite';import {readFile} from 'node:fs/promises';import {join} from 'node:path';
import {inertHarness} from './r6-isolated-inert-harness.mjs';import {RETAINED as R} from '../scripts/r6-retained-anchors.mjs';
export async function operationalProvider({plan,folder,change=()=>{},initialSQL=''}){
 const db=new DatabaseSync(':memory:');if(initialSQL)db.exec(initialSQL);const h=await inertHarness({scope:plan.scope,folder:join(folder,'fixture'),approval:plan.approval,options:{database:db}});
 const state={calls:[],rows:[],route:false,logging:false,active:null,versions:{},assetSessions:0,assetUploads:0,sqlWrites:0,httpCalls:0};
 const env=result=>({success:true,errors:null,messages:null,result}),page=result=>({...env(result),result_info:{page:1,per_page:100,count:result.length,total_count:result.length}}),worker=()=>({id:R.workerId,name:R.worker,tags:[R.tag],created_on:R.workerCreatedOn,deployed_on:state.active?'2026-12-13T21:00:00Z':null,subdomain:{enabled:state.route,previews_enabled:false},observability:{enabled:state.logging},logpush:false,tail_consumers:[],references:{domains:[],workers:[],queues:[],durable_objects:[],dispatch_namespace_outbounds:[]}}),database=()=>({uuid:R.databaseId,name:R.databaseName,created_at:R.databaseCreatedAt});
 const assets=JSON.parse(await readFile(join(folder,'fixture','release.json'))),manifest=JSON.parse(await readFile(join(folder,'fixture','fixture-manifest.json')));
 const fields={scriptName:'$workers.scriptName',versionId:'$workers.scriptVersion.id',cpuTimeMs:'$workers.cpuTimeMs',outcome:'$workers.outcome',requestId:'$metadata.requestId',rayId:'$metadata.rayId'};
 const fetcher=Object.assign(async(url,init)=>{
  const u=new URL(url),p=u.pathname+u.search;let body=init.body instanceof FormData?init.body:init.body?JSON.parse(init.body):undefined;state.calls.push({method:init.method,path:p});const changed=await change({url,p,body,init,state,db,worker,database});if(changed)return changed;
  let result;
  if(p==='/client/v4/accounts/'+R.account+'/workers/workers/'+R.workerId&&init.method==='GET')result=env(worker());
  else if(p==='/client/v4/accounts/'+R.account+'/d1/database/'+R.databaseId)result=env(database());
  else if(p.endsWith('/workers/workers?page=1&per_page=100'))result=page([worker()]);
  else if(p.endsWith('/d1/database?page=1&per_page=100'))result=page([database()]);
  else if(p.endsWith('/versions?page=1&per_page=100'))result=page(Object.keys(state.versions).map(id=>({id})));
  else if(p.endsWith('/query')){
   const out=[];for(const q of body.batch){let rows=[];if(/^\s*(SELECT|PRAGMA)/i.test(q.sql))rows=db.prepare(q.sql).all(...q.params);else{state.sqlWrites++;if(q.params.length)db.prepare(q.sql).run(...q.params);else db.exec(q.sql);}out.push({success:true,results:rows});}result=env(out);
  }else if(p.endsWith('/assets-upload-session')){state.assetSessions++;const hashes=[...new Set(Object.values(body.manifest).map(x=>x.hash))];result=env({jwt:'FICTIONAL_OWNER_ASSET_SESSION_ONLY_123456',buckets:[hashes]});}
  else if(p.endsWith('/workers/assets/upload?base64=true')){state.assetUploads++;for(const [name,blob]of body){if(!/^[a-f0-9]{32}$/.test(name)||(await blob.text()).length===0)throw Error('FICTIONAL_ASSET_FORM_INVALID');}result=env({jwt:'FICTIONAL_OWNER_COMPLETION_ONLY_123456'});}
  else if(p.endsWith('/versions?deploy=false')){
   const n=Object.keys(state.versions).length,id=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333','44444444-4444-4444-8444-444444444444'][n];if(!id)throw Error('TOO_MANY_FICTIONAL_VERSIONS');state.versions[id]={...structuredClone(body),id,startup_time_ms:2};result=env({id});
  }else if(p.includes('/versions/')&&p.endsWith('?include=modules')){const id=u.pathname.split('/').at(-1);result=env(structuredClone(state.versions[id]));}
  else if(p.endsWith('/deployments')){if(init.method==='POST'){state.active=body.versions[0].version_id;result=env({});}else result=env({deployments:[{versions:[{version_id:state.active,percentage:100}]}]});}
  else if(init.method==='PATCH'&&p.endsWith('/workers/workers/'+R.workerId)){state.route=body.subdomain.enabled;state.logging=body.observability.enabled;result=env(worker());}
  else if(p.startsWith('/client/v4/analytics/sql/introspection'))result={datasets:[{name:'logs.workersLogs',kind:{logs:{sampling:'unsampled'}},columns:[{name:'timestamp',data_type:'DateTime'}],attributes:[...Object.values(fields).map(name=>({name,data_type:name.includes('cpuTime')?'Float64':'String'})),{name:'$workers.event.request.headers.x-sidekick-qa-token',data_type:'String'}]}]};
  else if(p==='/client/v4/analytics/sql'){
   const rays=Object.entries(body.params).filter(([k])=>k.startsWith('ray_')).map(([,v])=>v),rows=state.rows.filter(x=>rays.includes(x.rayId)&&[body.params.candidate,body.params.rollback].includes(x.versionId));result={data:body.query.includes(' AS redacted')?rows.map(()=>({redacted:true})):rows,rows:rows.length};
  }else throw Error('UNEXPECTED_INERT_ROUTE');
  return new Response(JSON.stringify(result),{status:200});
 },{kind:'inert-r6-transport'});
 const httpFetcher=async(url,init)=>{
  state.httpCalls++;const active=state.versions[state.active];if(!state.route||!active)return new Response(null,{status:404});let response;
  if(active.modules.length===1){const m=await import('data:text/javascript;base64,'+active.modules[0].content_base64);response=await m.default.fetch(new Request(url,init),{QA_RUN_TOKEN:active.bindings.find(b=>b.name==='QA_RUN_TOKEN').text});}
  else{h.state.route=state.route;h.state.active=active.modules.find(m=>m.name==='worker.mjs').content_base64===Buffer.from(await readFile(join(folder,'fixture','candidate','worker.mjs'))).toString('base64')?'44444444-4444-4444-8444-444444444444':'33333333-3333-4333-8333-333333333333';response=await h.fetcher(url,init);}
  const rayId=state.httpCalls.toString(16).padStart(16,'0')+'-LHR',headers=new Headers(response.headers);headers.set('cf-ray',rayId);
  state.rows.push({scriptName:R.worker,versionId:state.active,cpuTimeMs:1,outcome:'ok',requestId:'inert-request-'+state.httpCalls,rayId});return new Response(response.body,{status:response.status,headers});
 };
 return {fetcher,httpFetcher,state,db,close(){h.close();db.close();}};
}
