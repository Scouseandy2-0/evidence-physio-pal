// Exercise the exact guard-only transport Worker with local D1 and fictional
// rows. Existing device/export/Stripe/anatomy acceptance is not repeated.
import {createRequire} from 'node:module';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {randomUUID,randomBytes,pbkdf2Sync} from 'node:crypto';
import assert from 'node:assert/strict';
import {createSession as createPreviewToken} from '../preview/auth.js';
import {emptyWorkspace} from '../web/workspace-data.js';
import {publicationSubject as publicationSubjectHash} from '../worker/publication-budget.js';
const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const {Miniflare,convertV4MiniflareOptions}=qa('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-guard-runtime-'));
const checks=[];const check=(value,label)=>{assert.ok(value,label);checks.push(label);};
let runtime;
try{
 const entry=join(directory,'guard.mjs');
 await writeFile(entry,await readFile('qa/deploy/preview-guard-candidate.mjs'));
 const env={PREVIEW_PASSWORD:randomBytes(24).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url'),ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'};
 const options={rootPath:directory,modules:true,scriptPath:entry,compatibilityDate:'2026-11-30',d1Databases:{DB:randomUUID()},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'739125013',simple:{limit:5,period:60}}},bindings:env,serviceBindings:{ASSETS:()=>new Response('existing static asset')},outboundService:()=>{throw Error('Guard release checks must not contact a provider');}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>/^000[0-8].*\.sql$/.test(x)).sort())for(const chunk of (await readFile(join('drizzle',file),'utf8')).split('--> statement-breakpoint')){const sql=chunk.replace(/--[^\n]*/g,'').trim();if(sql)await db.prepare(sql).run();}
 const password='Fictional guard-only release password',salt=randomBytes(16),hash=pbkdf2Sync(password,salt,100000,32,'sha256').toString('base64url'),now=Date.now();
 await db.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at,recovery_code_hash) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('preview-owner','guard-fixture@example.invalid','Fictional owner','owner',hash,salt.toString('base64url'),100000,now,now,'fictional-recovery-hash').run();
 const workspace=JSON.stringify(emptyWorkspace());await db.prepare('INSERT INTO workspaces(owner_id,data,revision,updated_at) VALUES(?,?,?,?)').bind('preview-owner',workspace,8,'fictional timestamp').run();
 const gate='__Host-psk_preview='+await createPreviewToken(env.PREVIEW_SESSION_SECRET);
 const origin='https://guard-fixture.invalid';let accountCookie='';
 const request=(path,{method='GET',body,cookie=gate+(accountCookie?'; '+accountCookie:''),originHeader=origin,ip='192.0.2.77'}={})=>runtime.dispatchFetch(origin+path,{method,redirect:'manual',headers:{cookie,origin:originHeader,'cf-connecting-ip':ip,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 let response=await request('/api/account/login',{method:'POST',body:{email:'guard-fixture@example.invalid',password}});check(response.status===200,'Packaged guard Worker signs in an existing legacy fixture');
 accountCookie=response.headers.get('set-cookie').split(';')[0];await response.text();
 const account=await db.prepare('SELECT password_hash,password_salt,password_iterations,recovery_code_hash FROM accounts WHERE id=?').bind('preview-owner').first();
 check(account.password_hash===hash&&account.password_salt===salt.toString('base64url')&&account.password_iterations===100000&&account.recovery_code_hash==='fictional-recovery-hash','Sign-in leaves credential and recovery storage unchanged');
 response=await request('/api/workspace');const loaded=await response.json();check(response.status===200&&loaded.revision===8&&JSON.stringify(loaded.workspace)===workspace,'Existing workspace and revision remain readable');
 response=await request('/help.js');check((await response.text()).includes("appRelease = '2026-12-03-account-quota-guards'"),'Coupled help asset identifies the guard-only release');
 response=await request('/research.js');check((await response.text()).includes('PUBLICATION_LIMIT_UNAVAILABLE'),'Coupled research client cannot bypass an unavailable quota guard');
 response=await request('/support.html');check((await response.text()).includes('It does not close your PhysioSidekick account'),'Coupled support copy distinguishes clearing learning records from account closure');
 response=await request('/icon.svg',{cookie:''});check(response.status===200&&await response.text()==='existing static asset'&&response.headers.get('x-physiosidekick-release')==='2026-12-03-account-quota-guards','Existing public asset binding is retained with the release header');
 const subject=await publicationSubjectHash('preview-owner');await db.prepare('INSERT INTO publication_budgets VALUES(?,?,?,?,?,?)').bind(subject,now,30,now,30,now).run();
 response=await request('/api/research',{method:'POST',body:{term:'fictional learning question',filters:{},cursor:'*'}});check(response.status===429,'Exhausted research allowance is blocked before any provider request');await response.text();
 response=await request('/api/account/login',{method:'POST',body:{email:'guard-fixture@example.invalid',password},originHeader:'https://other.invalid'});check(response.status===403,'Cross-origin account login stays rejected');await response.text();
 response=await request('/__preview/logout');check(response.status===200,'Logout GET remains a confirmation page');await response.text();
 response=await request('/api/workspace');check(response.status===200,'Logout GET does not revoke an existing account session');await response.text();
 response=await request('/__preview/logout',{method:'POST',originHeader:'https://other.invalid'});check(response.status===403,'Cross-origin logout stays rejected');await response.text();
 response=await request('/__preview/logout',{method:'POST'});check(response.status===303,'Same-origin logout clears gate and account access');await response.text();
 response=await request('/api/workspace');check(response.status===401,'Server-revoked account session cannot read a workspace');await response.text();
 const attempts=await Promise.all(Array.from({length:8},(_,i)=>request('/api/account/login',{method:'POST',ip:'192.0.2.'+(100+i),body:{email:'unknown-fixture@example.invalid',password:'Fictional incorrect password'}})));
 check(attempts.filter(x=>x.status===401).length===5&&attempts.filter(x=>x.status===429).length===3,'Eight racing legacy login attempts share the exact five-attempt budget');await Promise.all(attempts.map(x=>x.text()));
 const columns=(await db.prepare('PRAGMA table_info(accounts)').all()).results;check(!columns.some(x=>x.name==='password_rehash_only'),'Guard release needs only migrations through 0008');
 const preserved=await db.prepare('SELECT data,revision FROM workspaces WHERE owner_id=?').bind('preview-owner').first();check(preserved.data===workspace&&preserved.revision===8,'Login and logout checks leave saved work unchanged');
 for(const file of ['preview-guard-candidate.mjs','preview-guard-maintenance.mjs','preview-guard-rollback.mjs'])check(!(await readFile('qa/deploy/'+file,'utf8')).includes('scrypt-v1$'),file+' excludes the unaccepted password-strength change');
 const report={passed:true,release:'2026-12-03-account-quota-guards',checks,runtimeKind:'Local workerd/D1 with exact packaged guard Worker; no hosted capacity claim',passwordAlgorithmChanged:false,providerRequests:0};
 await writeFile('docs/guard-release-local-2026-12-03.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({passed:true,checks:checks.length}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
