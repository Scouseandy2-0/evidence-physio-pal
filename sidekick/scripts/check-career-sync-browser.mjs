// Local Chromium, actual preference handler and SQLite. Fictional authentication
// and workspace responses; never contacts or changes the protected preview.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {workspaceAPI} from '../worker/api.js';
import {emptyWorkspace} from '../web/workspace-data.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.SIDEKICK_PLAYWRIGHT);
const provider=require(process.env.SIDEKICK_CHROMIUM_PROVIDER),output=resolve(process.argv[2]);
await mkdir(output,{recursive:true,mode:0o700});
const db=new DatabaseSync(':memory:');
db.exec("PRAGMA foreign_keys=ON;CREATE TABLE accounts(id TEXT PRIMARY KEY,disabled_at INTEGER);INSERT INTO accounts VALUES('a',NULL),('b',NULL);");
db.exec(readFileSync('db/career-preferences-pilot.sql','utf8'));
const DB={prepare:sql=>({bind:(...args)=>({first:async()=>db.prepare(sql).get(...args)??null})})};
let puts=0,origin;const errors=[],external=[],checks=[];
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,origin),account=req.headers['x-fictional-qa-account'];
  if(url.pathname.startsWith('/api/')){
   if(!['a','b'].includes(account)){res.writeHead(401);res.end('{}');return;}
   let response;
   if(url.pathname==='/api/account')response=Response.json({mode:'multi',preview:true,account:{id:account}});
   else if(url.pathname==='/api/workspace'&&req.method==='GET')response=Response.json({account:{id:account,careerPreferences:true},membership:{kind:'free'},workspace:emptyWorkspace(),revision:0,updatedAt:null});
   else if(url.pathname==='/api/career-preference'){
    const chunks=[];for await(const c of req)chunks.push(c);if(req.method==='PUT')puts++;
    const headers=new Headers(req.headers);headers.set('oai-authenticated-user-id',account);headers.set('oai-authenticated-user-email','fictional@example.invalid');
    response=await workspaceAPI(new Request(url,{method:req.method,headers,...(chunks.length?{body:Buffer.concat(chunks)}:{})}),{DB,ACCOUNT_MODE:'multi',CAREER_PREFERENCE_SYNC:'true'});
   }else response=new Response('{}',{status:405});
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
  }
  const name=url.pathname==='/'?'index.html':url.pathname.slice(1);if(!/^[a-zA-Z0-9_.-]+$/.test(name))throw Error();
  const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
  res.writeHead(200,{'content-type':types[name.split('.').at(-1)]||'text/plain'});res.end(await readFile('web/'+name));
 }catch{res.writeHead(500);res.end('Local fixture failed');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await provider.executablePath(),args:provider.args.filter(x=>!['--disable-web-security','--ignore-certificate-errors'].includes(x))});
const contexts=[];const make=async id=>{
 const c=await browser.newContext({viewport:{width:390,height:844},extraHTTPHeaders:{'x-fictional-qa-account':id}});contexts.push(c);
 await c.route('**/*',r=>{if(new URL(r.request().url()).origin===origin)return r.continue();external.push(r.request().url());return r.abort();});
 const p=await c.newPage();p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));return p;
};
const open=async p=>{await p.goto(origin+'/#home');await p.locator('#change-career-pathway').waitFor();};
const choose=async(p,choice)=>{
 await p.locator('#change-career-pathway').click();await p.locator('#career-pathway').selectOption(choice);
 await p.locator('#career-pathway-form button[type=submit]').click();
};
const mark=x=>{checks.push(x);console.log('PASS: '+x);};
try{
 const a=await make('a'),b=await make('a'),other=await make('b');
 await a.addInitScript(()=>localStorage.setItem('physiosidekick-career-pathway:account:v1:a','advanced'));
 await Promise.all([open(a),open(b),open(other)]);
 await a.locator('#change-career-pathway').click();await a.locator('#career-pathway:not([disabled])').waitFor();
 assert.equal(await a.locator('#career-pathway').inputValue(),'');assert.equal(puts,0);
 await a.locator('#career-pathway-cancel').click();
 await choose(a,'student');await a.getByText('Student priorities selected.',{exact:true}).waitFor();assert.equal(puts,1);
 await choose(b,'advanced');await b.locator('#career-account-status').getByText(/Changed elsewhere/).waitFor();assert.equal(puts,2);
 await b.locator('#reload-career-pathway').click();await b.locator('#career-pathway:not([disabled])').waitFor();assert.equal(await b.locator('#career-pathway').inputValue(),'student');
 await b.locator('#career-pathway').selectOption('');await b.locator('#career-pathway-form button[type=submit]').click();await b.getByText('General Overview restored.',{exact:true}).waitFor();
 assert.equal(db.prepare('SELECT revision FROM account_career_preferences WHERE account_id=?').get('a').revision,2);
 await choose(a,'professional');await a.locator('#career-account-status').getByText(/Changed elsewhere/).waitFor();
 assert.equal(db.prepare('SELECT choice FROM account_career_preferences WHERE account_id=?').get('a').choice,'');
 assert.equal(await other.locator('.career-cards').count(),0);assert.equal(db.prepare('SELECT count(*) n FROM account_career_preferences WHERE account_id=?').get('b').n,0);
 mark('real SQLite two-client conflict, clear tombstone, stale resurrection refusal and account isolation');
 await a.locator('#reload-career-pathway').click();await a.locator('#career-pathway:not([disabled])').waitFor();
 let dropped=false;
 await a.route('**/api/career-preference',async route=>{
  if(route.request().method()==='PUT'&&!dropped){dropped=true;await route.fetch();await route.abort('failed');return;}await route.continue();
 });
 await a.locator('#career-pathway').selectOption('advanced');const count=puts;
 await a.locator('#career-pathway-form button[type=submit]').click();await a.locator('#career-account-status').getByText(/nothing retries automatically/).waitFor();
 assert.equal(puts,count+1);assert.equal(await a.locator('#career-pathway').isDisabled(),true);
 await a.locator('#reload-career-pathway').click();await a.locator('#career-pathway:not([disabled])').waitFor();assert.equal(await a.locator('#career-pathway').inputValue(),'advanced');assert.equal(puts,count+1);
 await a.keyboard.press('Escape');await a.locator('#change-career-pathway').focus();await a.keyboard.press('Enter');await a.keyboard.press('Tab');assert.equal(await a.evaluate(()=>document.activeElement.id),'career-pathway');
 await a.evaluate(()=>document.documentElement.style.fontSize='200%');assert.equal(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await a.screenshot({path:join(output,'career-sync-large-text.png'),fullPage:true});
 await a.keyboard.press('Escape');assert.equal(await a.evaluate(()=>document.activeElement.id),'change-career-pathway');
 mark('lost committed acknowledgement reconciles by GET without replay; keyboard return and mobile 200% text');
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 await writeFile(join(output,'receipt.json'),JSON.stringify({kind:'local-career-sync-chromium-sqlite',checks,browser:browser.version(),externalRequests:0,workspaceWrites:0,preferencePUTAttempts:puts,authentication:'fictional loopback fixture',hosted:false,physicalDevice:false,activationAllowed:false,errors},null,2)+'\n');
}finally{
 // This headless provider uses one browser process for its contexts. Closing
 // individual contexts can terminate that process; close its owner once.
 try{await browser.close();}finally{await new Promise(r=>server.close(r));db.close();}
}
assert.equal(browser.isConnected(),false);assert.equal(server.listening,false);
const receipt=JSON.parse(await readFile(join(output,'receipt.json'),'utf8'));
receipt.cleanup={browserClosed:true,loopbackServerClosed:true,sqliteClosed:true};
await writeFile(join(output,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
console.log('LOCAL_FIXTURE_CLEANUP_VERIFIED');
