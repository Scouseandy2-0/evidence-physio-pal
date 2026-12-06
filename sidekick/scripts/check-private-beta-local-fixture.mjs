// Exercise the actual prepared adapter and Worker, using fictional SQLite.
// Never listens on a network interface or uses a hosted sign-in session.
import assert from 'node:assert/strict';
import {createHash,randomBytes,pbkdf2Sync} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {prepareLocalFixture} from './prepare-private-beta-local-fixture.mjs';
import {requiredAssets} from './check-private-beta-qa-receipt.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';

const scratch=await mkdtemp(join(tmpdir(),'sidekick-fixture-'));
const dir=join(scratch,'package'),sha256=b=>createHash('sha256').update(b).digest('hex');
const database=new DatabaseSync(':memory:');
let phase='pinned files',externalCalls=0;
const originalFetch=globalThis.fetch;
globalThis.fetch=async()=>{externalCalls++;throw Error('Network requests are disabled in this fixture.');};
try{
 assert.equal(process.argv.length,2);
 const manifest=await prepareLocalFixture(dir);
 assert.equal(manifest.localOnly,true);assert.equal(manifest.deploymentAllowed,false);
 assert.equal(manifest.hostedVerified,false);
 assert.deepEqual((await readdir(dir)).sort(),['adapter.mjs','assets','candidate.mjs','manifest.json']);
 assert.equal(sha256(await readFile(join(dir,'candidate.mjs'))),manifest.candidateSHA);
 assert.equal(sha256(await readFile(join(dir,'adapter.mjs'))),manifest.adapterSHA);
 assert.ok(!Object.keys(manifest.assets).some(n=>/\.glb$|^anatomy-viewer\.js$/.test(n)));
 await assert.rejects(prepareLocalFixture(dir),{code:'EEXIST'});
 const {default:adapter}=await import(pathToFileURL(join(dir,'adapter.mjs')));
 const account='fixture-owner',member='fixture-member';
 const access=randomBytes(20).toString('hex');
 const mime={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',
  png:'image/png',txt:'text/plain',webmanifest:'application/manifest+json'};
 const stage=new Map();
 const ASSETS={async fetch(request){
  const path=new URL(request.url).pathname.replace(/^\/$/,'/index.html');
  const name=path.slice(1), expected=manifest.assets[name];
  if(!expected)return new Response(null,{status:404});
  const bytes=await readFile(join(dir,'assets',name));
  assert.equal(sha256(bytes),expected.sha256);
  stage.set(name,(stage.get(name)||0)+1);
  return new Response(request.method==='HEAD'?null:bytes,{headers:{'content-type':mime[name.split('.').at(-1)]}});
 }};
 const db={prepare(sql){return{bind(...args){return{
  async first(){return database.prepare(sql).get(...args)??null;},
  async all(){return{results:database.prepare(sql).all(...args)};},
  async run(){const result=database.prepare(sql).run(...args);return{meta:{changes:Number(result.changes)}};}
 };}};}};
 const env={LOCAL_FIXTURE_ONLY:'true',PREVIEW_PASSWORD:access,PREVIEW_SESSION_SECRET:randomBytes(32).toString('hex'),
  PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},ASSETS,DB:db};
 const request=(path,init={},bindings=env)=>adapter.fetch(new Request(manifest.origin+path,init),bindings,{});
 const expect404=async (path,opts={},bindings=env)=>{
  const r=await request(path,opts,bindings);
  assert.equal(r.status,404);assert.match(r.headers.get('cache-control'),/no-store/);
 };
 phase='restricted fixture routes';
 await expect404('/app.js',{}, {...env,LOCAL_FIXTURE_ONLY:'false'});
 assert.equal((await adapter.fetch(new Request('https://other.example.invalid/app.js'),env,{})).status,404);
 for(const path of ['/api/billing/checkout','/api/research','/api/paper','/api/library-preference',
  '/api/learning-preferences','/api/learning/unit/anatomy-evidence','/skeleton.glb','/anatomy-viewer.js',
  '/app.js?unexpected=1','/__preview/account/register','/api/account/admin/invites'])await expect404(path);
 await expect404('/app.js',{method:'PUT'});
 assert.equal(stage.size,0,'Fixture must not fetch assets for blocked routes.');
 for(const name of requiredAssets){
  const denied=await request('/'+name);
  assert.equal(denied.status,401);
  assert.match(denied.headers.get('cache-control'),/no-store/);
 }
 assert.equal(stage.size,0,'Anonymous app requests must not reach asset storage.');

 phase='private local fixture sign-in';
 for(const file of (await readdir('drizzle')).filter(name=>name.endsWith('.sql')).sort())database.exec(await readFile('drizzle/'+file,'utf8'));
 const now=Date.now(),stamp=new Date(now).toISOString();
 const w=validateWorkspace({...emptyWorkspace(),reflections:[{
  id:'fixture-note',date:'2026-12-06',minutes:9,title:'Fictional note',kind:'Reading',learning:'Fictional',action:'Check a source'
 }]});
 database.prepare('INSERT INTO workspaces(owner_id,data,revision,updated_at) VALUES(?,?,1,?)').run(account,JSON.stringify(w),stamp);
 const clients=[];
 for(const [id,role] of [[account,'owner'],[member,'member']]){
  const email=id+'@example.invalid',pwd=randomBytes(18).toString('hex'),salt=randomBytes(16);
  database.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?)')
    .run(id,email,'Fictional QA',role,pbkdf2Sync(pwd,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),now,now);
  const admitted=await request('/__preview/login',{method:'POST',headers:{origin:manifest.origin,'content-type':'application/x-www-form-urlencoded'},
   body:new URLSearchParams({password:access,next:'/'})});
  assert.equal(admitted.status,303);
  const gate=admitted.headers.get('set-cookie').split(';')[0];
  const signed=await request('/api/account/login',{method:'POST',headers:{cookie:gate,origin:manifest.origin,'content-type':'application/json'},
   body:JSON.stringify({email,password:pwd})});
  assert.equal(signed.status,200);
  assert.equal((await signed.json()).account.id,id);
  const cookie=gate+'; '+signed.headers.get('set-cookie').split(';')[0];
  clients.push({cookie});
 }
 const current=await request('/api/workspace',{headers:clients[0]});
 assert.equal(current.status,200);
 assert.deepEqual((await current.json()).workspace,w);
 const isolated=await request('/api/workspace',{headers:clients[1]});
 assert.equal(isolated.status,200);
 assert.deepEqual((await isolated.json()).workspace,emptyWorkspace());
 const paperUnit=await request('/api/learning/unit/finding-papers',{headers:clients[1]});
 assert.equal(paperUnit.status,200);
 assert.equal((await paperUnit.json()).item.id,'finding-papers');
 phase='exact fixture asset readback';
 for(const name of requiredAssets){
  const asset=await request('/'+name,{headers:clients[0]});
  assert.equal(asset.status,200);
  assert.match(asset.headers.get('cache-control'),/no-store/);
  assert.equal(sha256(Buffer.from(await asset.arrayBuffer())),manifest.assets[name].sha256);
 }
 assert.equal((await request('/',{headers:clients[0]})).status,200);
 assert.equal(externalCalls,0);
 console.log(JSON.stringify({localOnly:true,hostedVerified:false,deploymentAllowed:false,candidateSHA:manifest.candidateSHA,
  packagedAssets:Object.keys(manifest.assets).length,protectedAssetChecks:requiredAssets.length,
  isolatedFictionalAccounts:true,externalCalls}));
}catch{
 console.error('STOP: Local fixture verification failed at '+phase+'. No host contacted.');
 process.exitCode=1;
}finally{globalThis.fetch=originalFetch;database.close();await rm(scratch,{recursive:true,force:true});}
