// Run from sidekick/ after npm run build and npm run build:preview. This is the
// development package, not the independently pinned hosted preview Worker.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {build} from 'esbuild';
import {usabilityFixture} from '../qa/usability-fixture.js';

const {default:worker}=await import('../dist-preview/server/index.js');
const origin='https://paired-preview-fixture.example.invalid';
const password='Fictional-local-account-password-77';
const owner='owner-fixture', member='member-fixture';
const fixtures=[owner,member];
const sql=new DatabaseSync(':memory:');
const checks=[];
const marked=(description)=>checks.push(description);
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
try{
 for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')&&Number(f.slice(0,4))<=8).sort())
  sql.exec(read('drizzle/'+file));
 const now=Date.now();
 for(const id of fixtures){
  const salt=randomBytes(16),hash=pbkdf2Sync(password,salt,100000,32,'sha256');
  sql.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,?,?,?,?,100000,?,?)')
   .run(id,id+'@example.invalid','Fictional '+id,id===owner?'owner':'member',hash.toString('base64url'),salt.toString('base64url'),now,now);
 }
 const fixture=usabilityFixture();
 fixture.saved[0].notes='Keep original account note';
 sql.prepare('INSERT INTO workspaces VALUES (?,?,?,?)').run(owner,JSON.stringify(fixture),7,new Date(now).toISOString());
 const key=i=>'privacy_11111111-1111-4444-8111-'+String(i).padStart(12,'0');
 const seed=sql.prepare('INSERT INTO privacy_requests (id,owner_id,contact_email,kind,status,received_at,updated_at) VALUES (?,?,?,?,?,?,?)');
 for(let i=1;i<=53;i++)seed.run(key(i),member,member+'@example.invalid','access',i===53?'closed':'received',now,now);
 const before=()=>sql.prepare('SELECT * FROM workspaces WHERE owner_id=?').get(owner);
 const initialWorkspace=before();
 const DB={prepare(statement){
  return {bind(...args){return {
   first:async()=>sql.prepare(statement).get(...args)??null,
   all:async()=>({results:sql.prepare(statement).all(...args)}),
   run:async()=>({success:true,meta:{changes:sql.prepare(statement).run(...args).changes}})
  };}};
 }};
 const env={
  ACCOUNT_MODE:'multi',ACCOUNT_PASSWORD_UPGRADE:'false',
  PREVIEW_OWNER_ID:owner,PREVIEW_PASSWORD:'fictional-gate-password-only',
  PREVIEW_SESSION_SECRET:'fictional-test-session-secret-32-characters',
  PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},DB,
  ASSETS:{async fetch(request){
   const path=new URL(request.url).pathname.replace(/^\/$/,'/index.html');
   assert.match(path,/^\/[a-z0-9][a-z0-9.-]*\.(?:html|js|css)$/i);
   return new Response(read('web'+path),{headers:{'content-type':path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'}});
  }}
 };
 const browser=id=>{
  const cookies=new Map();
  const call=async(path,method='GET',body=null,{form=false,html=false,bindings=env}={})=>{
   const headers={origin,accept:html?'text/html':'application/json',cookie:[...cookies].map(pair=>pair.join('=')).join('; ')};
   if(body)headers['content-type']=form?'application/x-www-form-urlencoded':'application/json';
   const response=await worker.fetch(new Request(origin+path,{method,headers,...(body?{body:form?new URLSearchParams(body):JSON.stringify(body)}:{})}),bindings,{});
   for(const value of response.headers.getSetCookie()){
    const pair=value.split(';')[0],at=pair.indexOf('=');cookies.set(pair.slice(0,at),pair.slice(at+1));
   }
   return response;
  };
  const gate=()=>call('/__preview/login','POST',{password:env.PREVIEW_PASSWORD,next:'/'},{form:true});
  const signIn=()=>call('/__preview/account/login','POST',{email:id+'@example.invalid',password,next:'/'},{form:true});
  return {call,gate,signIn};
 };
 const anonymous=browser(member), ownerBrowser=browser(owner), memberBrowser=browser(member);
 assert.equal((await anonymous.call('/app.js')).status,401);
 assert.equal((await ownerBrowser.gate()).status,303);
 assert.equal((await ownerBrowser.call('/backup.js')).status,401);
 assert.equal((await ownerBrowser.signIn()).status,303);
 assert.equal((await memberBrowser.gate()).status,303);
 assert.equal((await memberBrowser.signIn()).status,303);
 marked('packaged Worker requires both preview gate and individual account for private assets');

 const list=await ownerBrowser.call('/api/privacy-admin');
 assert.equal(list.status,200);
 const first=await list.json();
 assert.equal(first.totalOpen,52);
 assert.deepEqual(first.requests.map(r=>r.id),Array.from({length:50},(_,i)=>key(i+1)));
 const next=await ownerBrowser.call('/api/privacy-admin','POST',{action:'list',cursor:first.nextCursor});
 assert.equal(next.status,200);
 const last=await next.json();
 assert.equal(last.totalOpen,52);
 assert.deepEqual(last.requests.map(r=>r.id),[key(51),key(52)]);
 assert.equal(last.nextCursor,null);
 marked('packaged owner inbox pages all 52 open cases, excludes closed case and keeps deterministic order at tied timestamps');
 const denied=await memberBrowser.call('/api/privacy-admin');
 assert.equal(denied.status,404);
 assert.doesNotMatch(await denied.text(),/privacy_11111111|@example\.invalid|totalOpen/);
 marked('signed-in member cannot read owner inbox');

 // Fetch and bundle the modules through the same signed-in Worker used above,
 // instead of testing only imports from the source tree.
 const served=[];
 const bundle=async(contents)=>build({
  stdin:{contents,loader:'js'},
  bundle:true,write:false,format:'esm',platform:'browser',logLevel:'silent',
  plugins:[{name:'signed-in-worker-assets',setup(api){
   api.onResolve({filter:/\.js$/},args=>{
    const resolved=new URL(args.path,origin+(args.importer.startsWith('/')?args.importer:'/'));
    assert.equal(resolved.origin,origin);
    return {path:resolved.pathname,namespace:'signed-in'};
   });
   api.onLoad({filter:/\.js$/,namespace:'signed-in'},async args=>{
    const r=await ownerBrowser.call(args.path);
    assert.equal(r.status,200,args.path);
    assert.match(r.headers.get('cache-control'),/no-store/);
    served.push(args.path);
    return {contents:await r.text(),loader:'js'};
   });
  }}]
 });
 const execute=built=>import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].contents).toString('base64'));
 const modules=await execute(await bundle("export * from '/backup.js'; export * from '/workspace-search.js';"));
 assert.ok(served.includes('/backup.js')&&served.includes('/workspace-search.js'));
 const out=await ownerBrowser.call('/api/workspace');
 assert.equal(out.status,200);
 const {workspace,revision}=await out.json();
 assert.equal(revision,7);
 const results=modules.searchWorkspace(workspace,'https://pubmed.ncbi.nlm.nih.gov/199999991/',{type:'all'});
 assert.ok(results.results.some(x=>x.title==='Fictional knee reference'));
 assert.ok(results.results.some(x=>x.title==='FICTIONAL INCLUDED knee learning'));
 assert.ok(results.results.every(x=>!/shoulder|excluded/i.test(x.title)));
 marked('served Workspace Search code finds exact PMID and linked CPD in data from paired Worker');
 const backup=modules.workspaceBackup(workspace);
 assert.deepEqual(modules.parseWorkspaceBackup(backup),workspace);
 const keyDuplicated=backup.replace('"version": 7','"version": 5, "\\u0076ersion": 7');
 assert.notEqual(backup,keyDuplicated);
 assert.throws(()=>modules.parseWorkspaceBackup(keyDuplicated),/repeats a JSON field/);
 assert.deepEqual(before(),initialWorkspace);
 marked('served backup codec round-trips paired account data, rejects duplicate field and leaves records unchanged');

 // Separate default-closed check on that exact same package, not on routes
 // mocked by a frontend test. No real values, provider clients or sends.
 for(const endpoint of ['/api/billing/checkout','/api/billing/portal','/api/billing/webhook']){
  const disabled=await ownerBrowser.call(endpoint,'POST',{});
  assert.equal(disabled.status,503);
  assert.match(await disabled.text(),/Billing is disabled/);
 }
 const plan=(await (await ownerBrowser.call('/api/membership')).json());
 assert.equal(plan.billingEnabled,false);
 assert.equal(plan.billingManageable,false);
 marked('paired preview billing endpoints and readiness remain closed');
 const noInvite=await anonymous.call('/api/account/register','POST',{
  email:'fictional-no-invite@example.invalid',displayName:'No invite',password
 });
 assert.equal(noInvite.status,401);
 const visitor=browser(member);
 assert.equal((await visitor.gate()).status,303);
 const refused=await visitor.call('/api/account/register','POST',{
  email:'fictional-no-invite@example.invalid',displayName:'No invite',password
 });
 assert.equal(refused.status,400);
 assert.equal(refused.headers.get('set-cookie'),null);
 const recovery=await memberBrowser.call('/api/account/passkeys/assist','POST',{});
 assert.equal(recovery.status,404);
 assert.equal(recovery.headers.get('set-cookie'),null);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM accounts').get().n,2);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM account_invites').get().n,0);
 marked('paired preview does not enable public registration or assisted recovery');
 console.log(JSON.stringify({scope:'local paired development Worker + served assets; fictional, no deployed evidence',passed:checks.length,checks}));
}finally{sql.close();}
