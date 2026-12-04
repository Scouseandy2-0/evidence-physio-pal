// Affected navigation only; exact main-address package on isolated workerd/D1.
// Fictional credentials, no providers, no passkey enrollment and no main traffic.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdtemp,readFile,readdir,copyFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {randomUUID,randomBytes,pbkdf2Sync} from 'node:crypto';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json')),{Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-owner-entry-'));let runtime;
try{
 await copyFile('qa/deploy/owner-transition-main.mjs',join(directory,'owner.mjs'));const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev',password=randomBytes(24).toString('base64url'),previewPassword=randomBytes(24).toString('base64url'),salt=randomBytes(16),now=Date.now();
 const options={rootPath:directory,modules:true,scriptPath:join(directory,'owner.mjs'),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},outboundService:()=>{throw Error('Provider access forbidden');},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'445566',simple:{limit:100,period:60}}},bindings:{ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url'),PREVIEW_PASSWORD:previewPassword}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!/^0009|^0012/.test(x)).sort()){
  const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 }
 await db.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES('preview-owner','fiction@example.invalid','Fiction','owner',?,?,100000,'fictional-emergency-hash',?,?)").bind(pbkdf2Sync(password,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),now,now).run();
 await db.prepare("INSERT INTO workspaces VALUES('preview-owner','fictional-record',1,'unchanged')").run();const before=await db.prepare('SELECT * FROM accounts').first(),workspace=await db.prepare('SELECT * FROM workspaces').first();
 const jar=new Map(),checks=[];
 const call=async(path,body)=>{
  const response=await runtime.dispatchFetch(origin+path,{redirect:'manual',method:body===undefined?'GET':'POST',headers:{origin,accept:'text/html','cf-connecting-ip':'192.0.2.88',cookie:[...jar].map(x=>x.join('=')).join('; '),...(body===undefined?{}:{'content-type':'application/x-www-form-urlencoded'})},...(body===undefined?{}:{body:new URLSearchParams(body).toString()})});
  for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1));}
  return {status:response.status,location:response.headers.get('location'),text:await response.text()};
 };
 const gate=await call('/owner-setup');assert.equal(gate.status,302);assert.equal(gate.location,origin+'/__preview/login?next=%2Fowner-setup');checks.push('Anonymous setup stays protected and retains safe return path');
 assert.match((await call('/__preview/login?next=%2Fowner-setup')).text,/name="next" value="\/owner-setup"/);checks.push('Preview form preserves stable alias');
 const preview=await call('/__preview/login',{password:previewPassword,next:'/owner-setup'});assert.equal(preview.status,303);assert.equal(preview.location,'/owner-setup');checks.push('Preview sign-in returns to owner setup');
 const account=await call('/owner-setup');assert.equal(account.status,303);assert.equal(account.location,'/__preview/account/login?next=%2Fowner-setup');checks.push('Missing owner session requests existing normal account sign-in');
 assert.match((await call(account.location)).text,/name="next" value="\/owner-setup"/);checks.push('Account form preserves stable alias');
 const login=await call('/__preview/account/login',{email:'fiction@example.invalid',password,next:'/owner-setup'});assert.equal(login.status,303);assert.equal(login.location,'/owner-setup');checks.push('Existing guard account sign-in returns to setup');
 const ready=await call('/owner-setup?next=https://evil.example');assert.equal(ready.status,200);assert.match(ready.text,/Private owner transition/);assert.match(ready.text,/Verify enrollment access/);checks.push('Both sign-ins reach actual setup page with no open redirect');
 assert.match((await call('/__preview/login?next=%2F__preview%2Fpasskeys')).text,/name="next" value="\/"/);assert.deepEqual(await db.prepare('SELECT * FROM accounts').first(),before);assert.deepEqual(await db.prepare('SELECT * FROM workspaces').first(),workspace);assert.equal((await db.prepare('SELECT count(*) n FROM passkey_credentials').first()).n,0);checks.push('Original redirect ban and credentials/workspace preserved; no device enrollment');
 console.log(JSON.stringify({passed:true,checks:checks.length,details:checks,localOnly:true,cpuOrCapacityAcceptance:false}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
