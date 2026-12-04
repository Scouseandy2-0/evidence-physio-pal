// Exact main installer package, synthetic local D1/HTTP only; no provider access.
import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdtemp,readFile,readdir,copyFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {randomUUID} from 'node:crypto';import {createSession} from '../preview/auth.js';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json')),{Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-main-schema-'));let runtime;
try{
 await copyFile('qa/deploy/owner-main-migration.mjs',join(directory,'installer.mjs'));const secret='F'.repeat(43),origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
 const options={rootPath:directory,modules:true,scriptPath:join(directory,'installer.mjs'),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'445566',simple:{limit:100,period:60}}},outboundService:()=>{throw Error('Provider access forbidden');},bindings:{ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_SESSION_SECRET:secret,PREVIEW_PASSWORD:'F'.repeat(43)}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);const db=await runtime.getD1Database('DB');
 const files=(await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&/^000[0-8]/.test(x)).sort();
 await db.prepare('CREATE TABLE d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)').run();
 for(const file of files){const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();await db.prepare('INSERT INTO d1_migrations(name) VALUES(?)').bind(file).run();}
 await db.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES('preview-owner','fiction@example.invalid','Fiction','owner','unchanged','unchanged',100000,'fictional-hash',1,1)").run();
 await db.prepare("INSERT INTO workspaces VALUES('preview-owner','fictional-record',1,'unchanged')").run();
 const before=await db.prepare('SELECT * FROM accounts').first(),workspace=await db.prepare('SELECT * FROM workspaces').first();
 const headers={'cf-connecting-ip':'192.0.2.66',cookie:'__Host-psk_preview='+await createSession(secret)};
 assert.equal((await runtime.dispatchFetch(origin+'/__preview/account/login',{headers})).status,200);
 await (await runtime.getWorker()).scheduled();assert.equal((await db.prepare('SELECT count(*) n FROM d1_migrations').first()).n,11);assert.equal((await db.prepare('SELECT count(*) n FROM owner_auth_migration_journal').first()).n,2);
 assert.deepEqual(await db.prepare('SELECT * FROM accounts').first(),before);assert.deepEqual(await db.prepare('SELECT * FROM workspaces').first(),workspace);
 assert.equal((await db.prepare('SELECT count(*) n FROM passkey_accounts').first()).n,0);
 await (await runtime.getWorker()).scheduled();assert.equal((await db.prepare('SELECT count(*) n FROM d1_migrations').first()).n,11);
 assert.equal((await runtime.dispatchFetch(origin+'/__preview/account/login',{headers})).status,200);assert.equal((await runtime.dispatchFetch('https://example.invalid/')).status,503);
 console.log(JSON.stringify({passed:true,checks:5,details:['Accepted guard page retained before and after install','Only 0010/0011 and both journals committed','Original account and workspace unchanged; no enrollment created','Repeated invocation is a no-op','Wrong origin refused'],localOnly:true,mainDeployed:false}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
