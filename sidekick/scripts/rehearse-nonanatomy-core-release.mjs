// Actual pinned release modules, fictional SQLite, no network or anatomy build.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {prepareCareerPilot,sha} from './prepare-career-sync-hosted.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
const [packageArg,sealedArg]=process.argv.slice(2);assert.equal(process.argv.length,4);assert.equal(process.version,'v24.22.3');
const pkg=resolve(packageArg),sealed=resolve(sealedArg),record=JSON.parse(await readFile(join(pkg,'release.json')));
const root=await mkdtemp(join(tmpdir(),'sidekick-core-')),fixture=join(root,'fixture');
await prepareCareerPilot({sealed,output:fixture,worker:'physiosidekick-career-qa-1111111111111111',dbId:'11111111-1111-4111-8111-111111111111'});
const client=JSON.parse(await readFile(join(fixture,'client.json'))),secrets=JSON.parse(await readFile(join(fixture,'secrets.json')));
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');sqlite.exec(await readFile(join(fixture,'seed.sql'),'utf8'));
const statement=(sql,args=[])=>({
 bind:(...args)=>statement(sql,args),
 first:async()=>sqlite.prepare(sql).get(...args)??null,
 all:async()=>({results:sqlite.prepare(sql).all(...args)}),
 run:async()=>({meta:{changes:sqlite.prepare(sql).run(...args).changes}})
});
const env={...secrets,ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
 // Deliberately hostile optional flag: release entry must still force it off.
 CAREER_PREFERENCE_SYNC:'true',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
 DB:{prepare:statement,batch:async items=>{sqlite.exec('BEGIN');try{const rows=[];for(const s of items)rows.push(await s.all());sqlite.exec('COMMIT');return rows;}catch(e){sqlite.exec('ROLLBACK');throw e;}}},
 ASSETS:{fetch:async req=>{const p=new URL(req.url).pathname.replace(/^\//,'')||'index.html';assert.match(p,/^[a-zA-Z0-9_.-]+$/);try{return new Response(await readFile(join(pkg,'full-assets',p)));}catch{return new Response(null,{status:404});}}}};
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev',jars=client.accounts.map(()=>new Map());
let application,priorWorkspace,preferenceBaseline;const checks=[];const oldFetch=globalThis.fetch;globalThis.fetch=()=>{throw Error('External requests forbidden in local release rehearsal');};
const send=async(index,path,method='GET',data,extra={})=>{
 const headers={origin,'sec-fetch-site':'same-origin',cookie:[...jars[index]].map(([k,v])=>k+'='+v).join(';'),...extra};let body;
 if(data){headers['content-type']=typeof data==='string'?'application/x-www-form-urlencoded':'application/json';body=typeof data==='string'?data:JSON.stringify(data);}
 const r=await application.fetch(new Request(origin+path,{method,headers,body}),env,{});
 for(const cookie of r.headers.getSetCookie()){const pair=cookie.split(';')[0],at=pair.indexOf('=');jars[index].set(pair.slice(0,at),pair.slice(at+1));}return r;
};
try{
 for(const role of ['candidate','rollback']){
  for(const [file,spec]of Object.entries(record.variants[role].modules))assert.equal(sha(await readFile(join(pkg,role,file))),spec.sha256);
  application=(await import(pathToFileURL(join(pkg,role,'index.mjs')))).default;
  if(role==='candidate')for(const [index,a]of client.accounts.entries()){
   assert.equal((await send(index,'/__preview/login','POST',new URLSearchParams({password:client.gate,next:'/'}).toString())).status,303);
   assert.equal((await send(index,'/__preview/account/login','POST',new URLSearchParams({email:a.email,password:a.password,next:'/'}).toString())).status,303);
  }
  for(const file of ['/app.js','/career-pathways.js']){
   const r=await send(0,file);assert.equal(r.status,200);assert.equal(sha(Buffer.from(await r.arrayBuffer())),record.variants[role].overlays[file].sha256);
   const anonymous=await application.fetch(new Request(origin+file),env,{});assert.equal(anonymous.status,401);
  }
  assert.equal((await send(1,'/api/career-preference')).status,503);
  assert.equal((await send(1,'/api/career-preference','PUT',{accountId:client.accounts[1].id,choice:'student',revision:0})).status,503);
  assert.equal((await (await send(1,'/api/workspace')).json()).account.careerPreferences,undefined);
  if(role==='candidate'){
   sqlite.exec('DROP TABLE account_career_preferences');
   const absent=await send(1,'/api/account/export');assert.equal(absent.status,200);assert.equal((await absent.json()).preferences,undefined);
   sqlite.exec(await readFile('db/career-preferences-pilot.sql','utf8'));
   sqlite.prepare('INSERT INTO account_career_preferences VALUES(?,?,?)').run(client.accounts[1].id,'advanced',2);
   sqlite.prepare('INSERT INTO memberships(owner_id,paid_until,trial_started_at,trial_ends_at) VALUES(?,?,?,0)').run(client.accounts[1].id,Date.now()+86400000,Date.now());
   const large=validateWorkspace({...emptyWorkspace(),saved:Array.from({length:11},(_,i)=>({id:'MED:'+(9876501+i),pmid:String(9876501+i),title:'Fictional retained source '+i}))});
   const before=await (await send(1,'/api/workspace')).json();assert.equal(before.membership.kind,'paid');
   const put=async(w,revision)=>send(1,'/api/workspace','PUT',{accountId:client.accounts[1].id,workspace:w,revision,doiWorkspaceVersion:1,learningSourceVersion:1});
   assert.equal((await put(large,before.revision)).status,200);
   sqlite.prepare('UPDATE memberships SET paid_until=? WHERE owner_id=?').run(Date.now()-1,client.accounts[1].id);
   const free=await (await send(1,'/api/workspace')).json();assert.equal(free.membership.kind,'free');assert.deepEqual(free.workspace,large);
   const edited=structuredClone(large);edited.saved[0].notes='Fictional retained edit after downgrade';assert.equal((await put(edited,free.revision)).status,200);
   priorWorkspace=await (await send(1,'/api/workspace')).json();const extra=structuredClone(edited);extra.saved.push({...extra.saved[0],id:'MED:9876599',pmid:'9876599'});
   assert.equal((await put(extra,priorWorkspace.revision)).status,402);assert.deepEqual(await (await send(1,'/api/workspace')).json(),priorWorkspace);
   const exported=await (await send(1,'/api/account/export')).json();assert.deepEqual(exported.workspace,edited);assert.equal(exported.preferences.careerPathway,'advanced');
   assert.equal((await (await send(0,'/api/account/export')).json()).preferences,undefined);
   preferenceBaseline=sqlite.prepare('SELECT * FROM account_career_preferences').all();
   checks.push('exact modules and protected changed assets; unchanged normal gate/account authentication','forced-off sync despite supplied true flag; export works without additive table','actual paid-to-Free downgrade retains and exports 11 papers; edits allowed, extra creation refused; account export isolation');
  }else{
   assert.deepEqual(await (await send(1,'/api/workspace')).json(),priorWorkspace);assert.deepEqual(sqlite.prepare('SELECT * FROM account_career_preferences').all(),preferenceBaseline);
   const exported=await (await send(1,'/api/account/export')).json();assert.deepEqual(exported.workspace,priorWorkspace.workspace);assert.equal(exported.preferences.careerPathway,'advanced');
   assert.equal((await send(1,'/api/account/delete','POST',{confirm:'DELETE',password:client.accounts[1].password})).status,200);
   assert.equal(sqlite.prepare('SELECT count(*) n FROM account_career_preferences').get().n,0);assert.equal(sqlite.prepare('SELECT count(*) n FROM workspaces').get().n,0);
   assert.equal((await (await send(0,'/api/account/export')).json()).account.id,'preview-owner');
   checks.push('same-SQLite compatible floor retains downgraded workspace and optional preference export; actual account deletion cascades only member data');
  }
 }
 const receipt={kind:'nonanatomy-core-exact-module-rehearsal',checks,
  releaseManifestSHA256:sha(await readFile(join(pkg,'release.json'))),lockfileSHA256:record.lockfileSHA256,
  exactModules:Object.fromEntries(Object.entries(record.variants).map(([role,v])=>[role,v.modules])),
  networkRequests:0,fictionalSQLite:true,hostedVerified:false,physicalDeviceEvidence:false,localVerified:true};
 await writeFile(join(pkg,'local-runtime.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify(receipt));
}finally{globalThis.fetch=oldFetch;sqlite.close();await rm(root,{recursive:true,force:true});}
