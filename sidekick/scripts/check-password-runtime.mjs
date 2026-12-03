// Disposable local workerd HTTP password/capacity checks. No provider credentials.
import {createRequire} from 'node:module';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {build} from 'esbuild';
import {runHostedPasswordQA} from '../qa/password-entry.js';
const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const {Miniflare,convertV4MiniflareOptions}=qa('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-password-'));
let runtime;
try {
 const entry=join(directory,'worker.mjs');
 await build({entryPoints:['qa/password-entry.js'],outfile:entry,bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto']});
 const bindings={QA_SECRET:randomBytes(32).toString('base64url'),PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:randomBytes(24).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url'),QA_HTTP_ORIGIN:'https://physiosidekick-signin-qa-012345abcdef.theconfidentphysio.workers.dev'};
 const options={rootPath:directory,modules:true,scriptPath:entry,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'839125011',simple:{limit:5,period:60}}},bindings};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort())for(const chunk of (await readFile(join('drizzle',file),'utf8')).split('--> statement-breakpoint')){const sql=chunk.replace(/--[^\n]*/g,'').trim();if(sql)await db.prepare(sql).run();}
 const started=performance.now();
 const report=await runHostedPasswordQA(bindings,(url,options)=>runtime.dispatchFetch(url,options));
 report.checkedAt=new Date().toISOString();report.runtimeKind='Local workerd HTTP dispatch with real D1, not hosted Cloudflare';report.runtimeVersion=qa('workerd/package.json').version;report.localWallTimeMs=Math.round(performance.now()-started);
 await writeFile(process.argv[2]||'docs/password-runtime-local-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({passed:true,checks:report.checks.length,concurrentHttp:report.concurrentHttp,localWallTimeMs:report.localWallTimeMs}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
