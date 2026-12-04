// New closure transaction only; ephemeral seeded authority, no device/provider.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json'));
const {Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const origin='https://passkey-app-fixture.invalid',directory=await mkdtemp(join(tmpdir(),'sidekick-close-'));
const token=()=>randomBytes(32).toString('base64url'),digest=s=>createHash('sha256').update(s).digest('base64url');
let runtime;const checks=[];
try{
 const client=await build({entryPoints:['web/passkey-client.js'],bundle:true,format:'iife',platform:'browser',write:false,minify:true,target:'es2022'});
 await build({stdin:{contents:"import {passkeyRouter} from './worker/passkeys.js'; export default {fetch:passkeyRouter};",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto'],define:{PHYSIOSIDEKICK_PASSKEY_CLIENT:JSON.stringify(client.outputFiles[0].text)},outfile:join(directory,'close.mjs')});
 const options={rootPath:directory,modules:true,scriptPath:join(directory,'close.mjs'),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'445566',simple:{limit:50,period:60}}},outboundService:()=>{throw Error('No providers in closure rehearsal');},bindings:{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PASSKEY_INTEGRATION:'disposable-v1',PASSKEY_ORIGIN:origin,PASSKEY_RP_ID:new URL(origin).hostname}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!x.startsWith('0009')).sort()){
  const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 }
 async function seed(id,role='member'){
  const raw=token(),hash=digest(raw),now=Date.now();
  await db.batch([
   db.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,100000,?,?)').bind(id,id+'@example.invalid',id,role,'fixture','fixture',now,now),
   db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(id,'{"fictional":true}',17,'baseline'),
   db.prepare('INSERT INTO passkey_accounts(account_id,user_handle,mode,created_at) VALUES(?,?,?,?)').bind(id,'handle-'+id,'passkey',now),
   db.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)').bind(hash,id,now,now+3600000,now),
   db.prepare('INSERT INTO passkey_credentials(id,account_id,public_key,counter,device_type,backed_up,transports,created_at,last_used_at) VALUES(?,?,?,0,?,1,?,?,?)').bind('key-'+id,id,'synthetic-state-only','multiDevice','[]',now,now),
   db.prepare('INSERT INTO passkey_sessions(token_hash,account_id,epoch,level,authenticated_at,credential_id) VALUES(?,?,0,?,?,?)').bind(hash,id,'passkey',now,'key-'+id)
  ]);return raw;
 }
 const post=(raw,confirm='DELETE')=>runtime.dispatchFetch(origin+'/api/account/passkeys/close',{method:'POST',headers:{origin,'cf-connecting-ip':'192.0.2.23','content-type':'application/json',cookie:'__Host-psk_account='+raw},body:JSON.stringify({confirm})});
 const user=await seed('member'),owner=await seed('owner','owner');
 assert.match(await (await runtime.dispatchFetch(origin+'/__preview/passkeys')).text(),/id="close-account"/);assert.ok((await (await runtime.dispatchFetch(origin+'/__preview/passkeys.js')).text()).length>1000);checks.push('Candidate closure form and self-hosted client are packaged');
 assert.equal((await post(user,'delete')).status,400);assert.equal((await db.prepare('SELECT count(*) n FROM accounts').first()).n,2);checks.push('Explicit uppercase confirmation is required before mutation');
 assert.equal((await post(owner)).status,409);assert.equal((await db.prepare('SELECT count(*) n FROM workspaces WHERE owner_id=?').bind('owner').first()).n,1);checks.push('D1 last-owner trigger preserves owner and workspace');
 const response=await post(user);assert.equal(response.status,200);assert.equal((await response.json()).deleted,true);checks.push('Real workerd/D1 batch returns closure success');
 for(const table of ['accounts','workspaces','account_sessions','passkey_accounts','passkey_credentials','passkey_sessions']){
  const column=table==='accounts'?'id':table==='workspaces'?'owner_id':'account_id';assert.equal((await db.prepare('SELECT count(*) n FROM '+table+' WHERE '+column+'=?').bind('member').first()).n,0);
 }assert.equal((await post(user)).status,403);checks.push('Account, workspace and passkey authority are cleared; replay has no session');
 const fault=await seed('fault');await db.prepare("CREATE TRIGGER fail_cleanup BEFORE DELETE ON workspaces WHEN OLD.owner_id='fault' BEGIN SELECT RAISE(ABORT,'fictional-storage-fault'); END;").run();
 assert.equal((await post(fault)).status,503);for(const table of ['accounts','passkey_credentials','passkey_sessions']){const column=table==='accounts'?'id':'account_id';assert.equal((await db.prepare('SELECT count(*) n FROM '+table+' WHERE '+column+'=?').bind('fault').first()).n,1);}checks.push('Cleanup fault rolls back deletion and passkey triggers in actual D1 emulation');
 console.log(JSON.stringify({passed:true,checks:checks.length,details:checks,scope:'Local workerd/D1 closure candidate only; authority seeded in ephemeral fixtures. No hosted/device/billing acceptance.'}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
