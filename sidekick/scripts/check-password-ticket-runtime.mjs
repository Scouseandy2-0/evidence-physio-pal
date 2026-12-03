// Disposable local workerd HTTP password/capacity checks. No provider credentials.
import {createRequire} from 'node:module';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const {Miniflare,convertV4MiniflareOptions}=qa('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-password-'));
let runtime;
try {
 const entry=join(directory,'worker.mjs');
 await build({entryPoints:['qa/password-ticket-entry.js'],outfile:entry,bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto']});
 const bindings={QA_SECRET:randomBytes(32).toString('base64url'),PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:randomBytes(24).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url'),QA_HTTP_ORIGIN:'https://physiosidekick-signin-qa-012345abcdef.theconfidentphysio.workers.dev'};
 const options={rootPath:directory,modules:true,scriptPath:entry,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'839125011',simple:{limit:5,period:60}}},bindings};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort())for(const chunk of (await readFile(join('drizzle',file),'utf8')).split('--> statement-breakpoint')){const sql=chunk.replace(/--[^\n]*/g,'').trim();if(sql)await db.prepare(sql).run();}
 const started=performance.now();
 const worker=await runtime.getWorker();await worker.scheduled({cron:'* * * * *'});
 const issued=await db.prepare("SELECT operator_code FROM password_qa_http_tickets WHERE kind='runner'").first();
 assert.ok(issued.operator_code);
 const origin=bindings.QA_HTTP_ORIGIN;
 const denied=await runtime.dispatchFetch(origin+'/__qa/password',{method:'POST'});assert.equal(denied.status,404);
 const submit=()=>runtime.dispatchFetch(origin+'/__qa/password-control',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:issued.operator_code})});
 const page=await submit();assert.equal(page.status,200);
 assert.equal((await submit()).status,403,'Runner code must not be reusable');
 const body=await page.text(),match=body.match(/const tickets=(\[.*\]),reportCode=("[A-Za-z0-9_-]+");/);
 assert.ok(match,'Native page supplies only scoped child execution codes');
 const tickets=JSON.parse(match[1]),reportCode=JSON.parse(match[2]);
 assert.equal((await db.prepare("SELECT operator_code FROM password_qa_http_tickets WHERE kind='runner'").first()).operator_code,null);
 const call=item=>runtime.dispatchFetch(origin+'/__qa/password',{method:'POST',headers:{authorization:'Bearer '+item.code}});
 for(const item of tickets.slice(0,5))await (await call(item)).text();
 await Promise.all(tickets.slice(5,13).map(async item=>(await call(item)).text()));
 await (await call(tickets[13])).text();
 assert.equal((await call(tickets[0])).status,404,'Child code must not be reusable');
 const reportResponse=await runtime.dispatchFetch(origin+'/__qa/password-report',{method:'POST',headers:{authorization:'Bearer '+reportCode}});
 const report=await reportResponse.json();assert.equal(report.passed,true,JSON.stringify(report));
 assert.equal((await runtime.dispatchFetch(origin+'/__qa/password-report',{method:'POST',headers:{authorization:'Bearer '+reportCode}})).status,404);
 assert.ok(!JSON.stringify(report).includes(issued.operator_code)&&!JSON.stringify(report).includes('@'));
 await worker.scheduled({cron:'* * * * *'});
 assert.equal((await db.prepare("SELECT count(*) AS n FROM password_qa_result").first()).n,1);
 assert.equal((await db.prepare("SELECT count(*) AS n FROM password_qa_http_tickets WHERE operator_code IS NOT NULL").first()).n,0);
 report.checkedAt=new Date().toISOString();report.runtimeKind='Local workerd HTTP dispatch with real D1, not hosted Cloudflare';report.runtimeVersion=qa('workerd/package.json').version;report.localWallTimeMs=Math.round(performance.now()-started);
 await writeFile(process.argv[2]||'docs/password-ticket-runtime-local-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({passed:true,checks:report.checks.length,concurrentHttp:report.concurrentHttp,localWallTimeMs:report.localWallTimeMs}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
