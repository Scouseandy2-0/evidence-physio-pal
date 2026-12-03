// Build the real app and self-hosted UI; exercise gated HTTP with a fresh local
// workerd/D1 instance. No remote resource or real account is used.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';
import {createSession} from '../preview/auth.js';
import {authenticator} from '../qa/passkey-app-fixture.js';
import {issueFictionalMigrationGrant} from '../qa/passkey-assistance-issuer.js';

const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json'));
const {Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-passkey-assistance-'));
const origin='https://passkey-app-fixture.invalid',rpID=new URL(origin).hostname;
const key=()=>randomBytes(32).toString('base64url');
const seedAccount=async(db,id,role)=>db.prepare(`INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,
 password_iterations,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)`).bind(id,id+'@example.invalid','Fictional '+id,role,'fixture','fixture',100000,Date.now(),Date.now()).run();
let runtime;
try {
 const entry=join(directory,'worker.mjs'),previewSecret=key();
 const clientBuild=await build({entryPoints:['web/passkey-client.js'],bundle:true,platform:'browser',format:'iife',target:'es2022',write:false,minify:true});
 await build({entryPoints:['preview/entry.js'],bundle:true,platform:'browser',format:'esm',target:'es2022',
   define:{PHYSIOSIDEKICK_PASSKEY_CLIENT:JSON.stringify(clientBuild.outputFiles[0].text)},external:['node:crypto'],outfile:entry});
 const options={rootPath:directory,modules:true,scriptPath:entry,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},
   ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'445566',simple:{limit:50,period:60}}},
   outboundService:()=>{throw Error('No external access in local rehearsal');},
   bindings:{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
    PREVIEW_PASSWORD:key(),PREVIEW_SESSION_SECRET:previewSecret,PASSKEY_ASSISTED_ENROLLMENT:'qa-v1',
    PASSKEY_INTEGRATION:'disposable-v1',PASSKEY_ORIGIN:origin,PASSKEY_RP_ID:rpID}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!x.startsWith('0009')).sort()){
  const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');
  for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 }
 await seedAccount(db,'owner','owner');await seedAccount(db,'member','member');
 const gate=await createSession(previewSecret),snapshot=async()=>({
  accounts:(await db.prepare('SELECT * FROM accounts ORDER BY id').all()).results,
  workspaces:(await db.prepare('SELECT * FROM workspaces ORDER BY owner_id').all()).results
 });
 for(const id of ['owner','member']) await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(id,'{"fixture":true}',8,'fixture').run();
 const baseline=await snapshot();
 function browser(gated=true){
  const jar=new Map(gated?[['__Host-psk_preview',gate]]:[]);
  return async(path,body)=>{
   const response=await runtime.dispatchFetch(origin+(path.startsWith('/')?path:'/api/account/passkeys/'+path),{
    method:body===undefined?'GET':'POST',headers:{origin,'cf-connecting-ip':'192.0.2.18',cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),
      ...(body===undefined?{}:{'content-type':'application/json'})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})
   });
   for(const c of response.headers.getSetCookie()){const [k,v]=c.split(';')[0].split('=');jar.set(k,v);}
   return {status:response.status,data:response.headers.get('content-type')?.includes('json')?await response.json():await response.text()};
  };
 }
 const page=await browser()('/__preview/passkeys');
 assert.equal(page.status,200);assert.match(page.data,/id="assist"/);
 assert.match((await browser()('/__preview/passkeys.js')).data,/setup/i);
 const receipt={checks:0,roles:[]};
 for(const role of ['owner','member']){
  const codes=await issueFictionalMigrationGrant(db,{accountId:role,email:role+'@example.invalid',realm:origin});
  assert.equal((await browser(false)('assist',codes)).status,401);
  assert.equal((await browser()('assist',{email:codes.email,firstCode:codes.firstCode})).status,403);
  const left=browser(),right=browser();
  const results=await Promise.all([left('assist',codes),right('assist',codes)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,403]);receipt.checks+=3;
  const client=results[0].status===200?left:right;
  assert.equal((await client('/api/account')).data.account,null);receipt.checks++;
  const reg=await client('register/options',{});
  const device=await authenticator({origin,rpID,handle:reg.data.options.user.id});
  assert.equal((await client('register/finish',{ceremony:reg.data.ceremony,response:await device.registration(reg.data.options.challenge)})).status,201);
  const sign=async()=>{
   const options=await client('auth/options',{});
   assert.equal((await client('auth/finish',{ceremony:options.data.ceremony,response:await device.assertion(options.data.options.challenge)})).status,200);
  };
  await sign();assert.equal((await client('/api/account')).data.account.id,role);
  assert.equal((await client('recovery-code',{})).status,200);
  assert.equal((await client('activate',{recoveryAcknowledged:true})).status,200);
  await sign();assert.equal((await client('/api/account')).data.account.id,role);
  assert.equal((await browser()('assist',codes)).status,403);
  receipt.checks+=6;receipt.roles.push(role);
 }
 assert.deepEqual(await snapshot(),baseline);
 assert.equal((await db.prepare('SELECT count(*) n FROM passkey_migration_grants').first()).n,0);
 receipt.checks+=3; // UI bundle + unchanged account/workspace snapshot + consumed grants.
 console.log(JSON.stringify({passed:true,...receipt,scope:'Local workerd/D1; fictional accounts; no hosted CPU or delivery acceptance'}));
} finally {
 await runtime?.dispose();await rm(directory,{recursive:true,force:true});
}
