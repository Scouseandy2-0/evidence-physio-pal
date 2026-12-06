// Exact preview Worker, loopback Workerd, fictional accounts only.
// No Cloudflare deployment, live service calls, or external credentials.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomBytes,randomUUID,pbkdf2Sync} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {createLearningPreferenceClient} from '../web/study.js';

const root=await mkdtemp(join(tmpdir(),'psk-pref-lifecycle-'));
const require=createRequire(import.meta.url);
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const endpoints={learning:'/api/learning-preferences',library:'/api/library-preference'};
const gate=randomBytes(24).toString('base64url');
const sessionSecret=randomBytes(32).toString('hex');
const databaseID=randomUUID(),checks=[];
const accounts=['owner','member'].map(role=>({
 id:'fictional-'+role,email:role+'@example.invalid',role,salt:randomBytes(16),
 password:randomBytes(24).toString('base64url')
}));
let worker,networkCalls=0,stage='verify build inputs';
const check=label=>{checks.push(label);console.log('PASS: '+label);};
try{
 assert.equal(process.argv.length,2);
 assert.ok(process.env.SIDEKICK_MINIFLARE);
 const {Miniflare,convertV4MiniflareOptions}=require(process.env.SIDEKICK_MINIFLARE);
 execFileSync(process.execPath,['scripts/verify-private-beta-candidate.mjs','--hosted-preflight'],{stdio:'pipe'});
 const script=await readFile('dist-preview/server/index.js','utf8');
 async function start({learning=false,library=false}={}){

  const config={host:'127.0.0.1',port:0,modules:true,script,compatibilityDate:'2026-11-30',
   d1Databases:{DB:databaseID},d1Persist:join(root,'db'),
   ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'111222',simple:{limit:20,period:60}}},
   serviceBindings:{ASSETS:()=>new Response('',{status:404})},
   outboundService:()=>{networkCalls++;return new Response('',{status:503});},
   bindings:{ACCOUNT_MODE:'multi',ACCOUNT_PASSWORD_UPGRADE:'false',PREVIEW_OWNER_ID:accounts[0].id,
    PREVIEW_PASSWORD:gate,PREVIEW_SESSION_SECRET:sessionSecret,LEARNING_PREFERENCE_SYNC:String(learning),
    LIBRARY_PREFERENCE_SYNC:String(library),PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'}};
  const options=convertV4MiniflareOptions?convertV4MiniflareOptions(config):config;
  if(worker)await worker.setOptions(options);
  else worker=new Miniflare(options);
  await worker.ready;
  return worker.getD1Database('DB');
 }
 // All requests go straight to local Workerd, not to the URL's actual host.
 function client(){
  const cookies=new Map();
  return async (path,init={})=>{
   assert.match(path,/^\/(?!\/)/);
   const h=new Headers(init.headers);
   if(cookies.size)h.set('cookie',[...cookies].map(([k,v])=>k+'='+v).join('; '));
   if(init.method&&init.method!=='GET')h.set('origin',origin);
   const r=await worker.dispatchFetch(origin+path,{...init,headers:h,redirect:'manual'});
   for(const line of r.headers.getSetCookie()){
    const [cookie]=line.split(';');const index=cookie.indexOf('=');
    if(index<1)continue;
    const [key,value]=[cookie.slice(0,index),cookie.slice(index+1)];
    if(value)cookies.set(key,value);else cookies.delete(key);
   }
   return r;
  };
 }
 const body=(data,method='PUT')=>({method,headers:{'content-type':'application/json'},body:JSON.stringify(data)});
 async function json(request,path,opts={},status=200){
  const r=await request(path,opts);assert.equal(r.status,status);
  assert.match(r.headers.get('cache-control')||'',/no-store/);
  return r.json();
 }
 async function login(person){
  const request=client();
  const admitted=await request('/__preview/login',{method:'POST',
    headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:gate,next:'/'})});
  assert.equal(admitted.status,303);await admitted.body?.cancel();
  const authenticated=await json(request,'/api/account/login',body({email:person.email,password:person.password},'POST'));
  assert.equal(authenticated.account.id,person.id);
  return request;
 }
 stage='fictional database and authenticated sessions';
 let db=await start();
 const schema=new DatabaseSync(':memory:');
 try{
  for(const f of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort())schema.exec(await readFile('drizzle/'+f,'utf8'));
  for(const {sql} of schema.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all())await db.prepare(sql).run();
 } finally{schema.close();}
 const now=Date.now(),stamp=new Date(now).toISOString();
 const workspace=validateWorkspace({...emptyWorkspace(),reflections:[{
  id:'fictional-note',date:'2026-12-05',minutes:10,title:'Fictional fixture',kind:'Reading',learning:'Test note',action:'Test action'
 }]});
 for(const a of accounts){
  await db.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?)')
   .bind(a.id,a.email,'Fictional QA',a.role,pbkdf2Sync(a.password,a.salt,100000,32,'sha256').toString('base64url'),a.salt.toString('base64url'),now,now).run();
 }
 await db.prepare('INSERT INTO workspaces(owner_id,data,revision,updated_at) VALUES(?,?,1,?)')
  .bind(accounts[0].id,JSON.stringify(workspace),stamp).run();
 const [first,second,other]=await Promise.all([login(accounts[0]),login(accounts[0]),login(accounts[1])]);
 const baseline=await json(first,'/api/workspace');
 assert.equal(baseline.account.learningPreferences,undefined);
 assert.ok(!(await json(first,'/api/account/export')).preferences);
 for(const path of Object.values(endpoints))await json(first,path,{},503);
 check('Normal flags-off account works before any optional schema exists.');

 stage='separate feature gates and account isolation';
 // A premature flag cannot write to a missing schema or block the workspace.
 db=await start({learning:true,library:true});
 for(const path of Object.values(endpoints))await json(first,path,{},503);
 assert.deepEqual((await json(first,'/api/workspace')).workspace,baseline.workspace);
 for(const key of ['learning','library']){
  const sql=await readFile('db/'+key+'-preferences-pilot.sql','utf8');
  await db.prepare(sql.replace(/^--.*$/gm,'').trim()).run();
 }
 db=await start({learning:true});
 assert.ok((await json(first,'/api/workspace')).account.learningPreferences);
 await json(first,endpoints.learning);
 await json(first,endpoints.library,{},503);
 db=await start({library:true});
 assert.equal((await json(first,'/api/workspace')).account.learningPreferences,undefined);
 await json(first,endpoints.learning,{},503);
 await json(first,endpoints.library);
 db=await start({learning:true,library:true});
 for(const path of Object.values(endpoints))await json(client(),path,{},401);
 const learning=createLearningPreferenceClient(accounts[0].id,first);
 const learningOtherTab=createLearningPreferenceClient(accounts[0].id,second);
 const firstLib=await json(first,endpoints.library), staleLib=await json(second,endpoints.library);
 await learning.load();await learningOtherTab.load();
 const value=await learning.save({goalMinutes:60,unitBookmarks:['finding-papers'],packBookmarks:['safety-netting-referral']});
 const inst=await json(first,endpoints.library,body({...firstLib,choice:'nhs'}));
 await assert.rejects(learningOtherTab.save({goalMinutes:30}),/changed|reload/i);
 await json(second,endpoints.library,body({...staleLib,choice:'athens'}),409);
 assert.deepEqual(await learningOtherTab.load(true),value);
 assert.deepEqual(await json(second,endpoints.library),inst);
 const another=await json(other,endpoints.learning), anotherLib=await json(other,endpoints.library);
 assert.equal(another.accountId,accounts[1].id);assert.equal(another.goalMinutes,0);
 assert.equal(anotherLib.accountId,accounts[1].id);assert.equal(anotherLib.choice,'');
 await json(other,endpoints.learning,body({...another,goalMinutes:30}));
 await json(other,endpoints.library,body({...anotherLib,choice:'athens'}));
 assert.deepEqual(await json(first,endpoints.learning),value);
 assert.deepEqual(await json(first,endpoints.library),inst);
 check('Independent flags; two same-account sessions resolve stale edits, and another member has separate choices.');

 stage='flag rollback and scoped private exports';
 const before=await json(first,'/api/account/export');
 assert.equal(before.preferences.learning.goalMinutes,60);
 assert.equal(before.preferences.libraryRoute,'nhs');
 db=await start();
 for(const path of Object.values(endpoints))await json(first,path,{},503);
 const whileOff=await json(first,'/api/account/export');
 assert.deepEqual(whileOff.preferences,before.preferences);
 assert.deepEqual(whileOff.workspace,baseline.workspace);
 assert.equal(whileOff.revision,baseline.revision);
 db=await start({learning:true,library:true});
 assert.deepEqual(await json(first,endpoints.learning),value);
 assert.deepEqual(await json(first,endpoints.library),inst);
 check('Flag rollback pauses access without erasing preferences, private exports, or learning records.');

 stage='logout and fictional account closure';
 await json(second,'/api/account/logout',body({},'POST'));
 for(const path of Object.values(endpoints))await json(second,path,{},401);
 assert.deepEqual(await json(first,endpoints.learning),value);
 const otherExport=await json(other,'/api/account/export');
 assert.equal(otherExport.preferences.learning.goalMinutes,30);
 assert.equal(otherExport.preferences.libraryRoute,'athens');
 const lastChoice=await json(other,endpoints.library);
 const cleared=await json(other,endpoints.library,body({...lastChoice,choice:''}));
 assert.equal(cleared.choice,'');
 assert.ok(Object.hasOwn((await json(other,'/api/account/export')).preferences,'libraryRoute'));
 assert.equal((await json(other,'/api/account/export')).preferences.libraryRoute,null);
 await json(other,'/api/account/delete',body({confirm:'DELETE',password:accounts[1].password},'POST'));
 for(const path of Object.values(endpoints))await json(other,path,{},401);
 for(const table of ['account_library_preferences','account_learning_preferences']){
  const row=await db.prepare('SELECT count(*) AS n FROM '+table+' WHERE account_id=?').bind(accounts[1].id).first();
  assert.equal(row?.n,0);
 }
 assert.deepEqual(await json(first,endpoints.library),inst);
 assert.deepEqual((await json(first,'/api/workspace')).workspace,baseline.workspace);
 assert.equal(networkCalls,0);
 check('Logout is session-specific; fictional member deletion removes both choices and leaves the owner intact.');
 console.log(JSON.stringify({scope:'local-fixtures-only',workerSHA:createHash('sha256').update(script).digest('hex'),checks,
  externalCalls:networkCalls,hosted:false,deploymentAllowed:false,additionalSpend:0}));
}catch{
 console.error('STOP: Local preference rehearsal failed at '+stage+'. No deployment or real records used.');
 process.exitCode=1;
}finally{
 await worker?.dispose();
 await rm(root,{recursive:true,force:true});
}
