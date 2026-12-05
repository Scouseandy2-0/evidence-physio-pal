// Serve the real built app and Worker into a local DOM harness. No live services,
// real accounts, actual browser device, or independently pinned hosted artifact.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {build} from 'esbuild';
import {parseHTML} from 'linkedom';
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
 const before=()=>sql.prepare('SELECT * FROM workspaces ORDER BY owner_id').all();
 const initialWorkspace=before();
 let failPageRead=false;
 const DB={prepare(statement){
  if(failPageRead&&statement.includes('WITH next_requests AS'))throw new Error('Fictional storage interruption');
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
 const ownerBrowser=browser(owner),memberBrowser=browser(member);
 for(const client of [ownerBrowser,memberBrowser]){
  assert.equal((await client.gate()).status,303);
  assert.equal((await client.signIn()).status,303);
 }
 const nonOwnerResult=await memberBrowser.call('/api/privacy-admin');
 assert.equal(nonOwnerResult.status,404);
 assert.doesNotMatch(await nonOwnerResult.text(),/totalOpen|fixture-member|privacy_11111111/);

 // Bundle the assets returned by the signed-in Worker; no imports resolve
 // directly against currently edited JS source except through its asset binding.
 const bundled=await build({
  stdin:{contents:"import '/app.js';",loader:'js'},bundle:true,write:false,format:'esm',platform:'browser',logLevel:'silent',
  plugins:[{name:'served-inbox-ui',setup(api){
   api.onResolve({filter:/\.js$/},args=>{
    const url=new URL(args.path,origin+(args.importer.startsWith('/')?args.importer:'/'));
    assert.equal(url.origin,origin);
    if(['/anatomy-viewer.js','/portfolio-exports.js'].includes(url.pathname)){
     assert.equal(args.kind,'dynamic-import');
     return {path:url.pathname,external:true};
    }
    return {path:url.pathname,namespace:'signed-in'};
   });
   api.onLoad({filter:/\.js$/,namespace:'signed-in'},async args=>{
    const result=await ownerBrowser.call(args.path);
    assert.equal(result.status,200,args.path);
    assert.match(result.headers.get('cache-control'),/no-store/);
    return {contents:await result.text(),loader:'js'};
   });
  }}]
 });
 const script=Buffer.from(bundled.outputFiles[0].contents).toString('base64');
 const enter=async(client,suffix)=>{
  const shell=await client.call('/','GET',null,{html:true});
  assert.equal(shell.status,200);
  const {window,document}=parseHTML(await shell.text());
  const el=selector=>document.querySelector(selector), dialog=el('dialog');
  let focused=document.body;
  Object.defineProperty(document,'activeElement',{get:()=>focused});
  window.HTMLElement.prototype.focus=function(){focused=this;};
  window.scrollTo=()=>{};
  window.matchMedia=()=>({matches:false});
  dialog.showModal=()=>{dialog.open=true;};
  dialog.close=()=>{dialog.open=false;};
  const storage=new Map();
  const network=[];
  const globals={window,document,location:{hash:'#home',origin},localStorage:{
   getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)
  },requestAnimationFrame:fn=>setTimeout(fn,0),fetch:async(path,options={})=>{
   assert.match(path,/^\/api\//,'offline DOM allows only paired local APIs');
   const method=options.method??'GET',body=options.body?JSON.parse(options.body):null;
   network.push({path,method,body});
   return client.call(path,method,body);
  }};
  const savedGlobals=Object.fromEntries(Object.keys(globals).map(k=>[k,globalThis[k]]));
  const until=async(predicate,description)=>{
   for(let i=0;i<120;i++){
    const value=predicate();
    if(value)return value;
    await new Promise(resolve=>setTimeout(resolve,10));
   }
   assert.fail('Rendered app did not confirm '+description);
  };
  Object.assign(globalThis,globals);
  const restore=()=>{for(const [k,v] of Object.entries(savedGlobals)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}};
  try{
   await import('data:text/javascript;base64,'+script+'#'+suffix);
   await until(()=>/Account saved/i.test(el('#sync-status').textContent),'account data has loaded');
   el('#privacy-requests-button').click();
   await until(()=>el('#privacy-request-type')||el('#privacy-owner-inbox')||/privacy requests/i.test(el('#dialog-title')?.textContent??''),'privacy request dialogue has opened');
   return {window,document,el,until,network,restore};
  }catch(error){restore();throw error;}
 };
 const ownerUI=await enter(ownerBrowser,'owner');
 try{
  const {el,until,document,network}=ownerUI;
  (await until(()=>el('#privacy-owner-inbox'),'owner inbox entry point')).click();
  await until(()=>el('[data-owner-privacy-case="'+key(1)+'"]'),'first inbox page');
  const ids=()=>[...document.querySelectorAll('[data-owner-privacy-case]')].map(x=>x.dataset.ownerPrivacyCase);
  assert.deepEqual(ids(),Array.from({length:50},(_,i)=>key(i+1)));
  failPageRead=true;
  el('#load-more-privacy').click();
  await until(()=>/previously loaded cases are kept/i.test(el('#privacy-page-status')?.textContent??''),'bounded second-page storage error');
  assert.equal(ids().length,50);
  assert.equal(el('#load-more-privacy').hidden,false);
  failPageRead=false;
  el('#load-more-privacy').click();
  await until(()=>el('[data-owner-privacy-case="'+key(52)+'"]'),'recovered second inbox page');
  assert.deepEqual(ids(),Array.from({length:52},(_,i)=>key(i+1)));
  assert.equal(el('#load-more-privacy').hidden,true);
  const pages=network.filter(r=>r.body?.action==='list');
  assert.equal(pages.length,2);
  assert.deepEqual(pages[0],pages[1]);
  assert.equal(pages[1].path,'/api/privacy-admin');
  assert.equal(pages[1].body.cursor.id,key(50));
  marked('real owner inbox UI kept 50 cases on actual Worker storage error and loaded 52 after retry');
  el('[data-privacy-review="'+key(52)+'"]').click();
  await until(()=>/in review/i.test(el('[data-owner-privacy-case="'+key(52)+'"] h4')?.textContent??''),'owner review receipt');
  assert.match(el('#privacy-request-status').textContent,/no email was sent/i);
  const status=sql.prepare('SELECT status FROM privacy_requests WHERE id=?');
  assert.equal(status.get(key(52)).status,'reviewing');
  assert.equal(status.get(key(51)).status,'received');
  assert.equal(status.get(key(53)).status,'closed');
  marked('reviewing one fictional case updates exactly that row and confirms no email was sent');
 }finally{ownerUI.restore();}
 const memberUI=await enter(memberBrowser,'member');
 try{
  const {el,until,network}=memberUI;
  await until(()=>network.some(r=>r.path==='/api/privacy-requests'),'individual privacy requests retrieved');
  assert.equal(el('#privacy-owner-inbox'),null);
  assert.equal(memberUI.document.querySelectorAll('[data-owner-privacy-case]').length,0);
  assert.ok(network.every(r=>r.path!=='/api/privacy-admin'));
  assert.deepEqual(before(),initialWorkspace);
  marked('signed-in member has no owner inbox or owner rows, and fictional saved work remains unchanged');
 }finally{memberUI.restore();}
 console.log(JSON.stringify({scope:'compiled paired preview and served inbox UI in local DOM; fictional',passed:checks.length,checks}));
}finally{sql.close();}
