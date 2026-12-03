// Disposable local QA only; never reads provider credentials or an existing database.
import {createRequire} from 'node:module';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
const app=process.cwd();const {build}=createRequire(join(app,'package.json'))('esbuild');
const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const {Miniflare,convertV4MiniflareOptions}=qa('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-security-'));
let runtime;
try {
 const entry=join(directory,'worker.mjs');
 await build({entryPoints:['qa/security-entry.js'],outfile:entry,bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto']});
 const options={rootPath:directory,modules:true,scriptPath:entry,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},
  ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'839125011',simple:{limit:5,period:60}}},bindings:{QA_SECRET:randomBytes(32).toString('base64url'),PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort())for(const chunk of (await readFile(join('drizzle',file),'utf8')).split('--> statement-breakpoint')){const sql=chunk.replace(/--[^\n]*/g,'').trim();if(sql)await db.prepare(sql).run();}
 // Dispatch actual native scheduled event once; read the same recorder as hosted.
 await (await runtime.getWorker()).scheduled({cron:'* * * * *'});
 const row=await db.prepare("SELECT report FROM security_qa_result WHERE id='security-qa-r1'").first();
 const report=JSON.parse(row.report);if(!report.passed)throw Error(JSON.stringify(report));
 await (await runtime.getWorker()).scheduled({cron:'* * * * *'});
 const records=(await db.prepare('SELECT count(*) AS count FROM security_qa_result').first()).count;
 if(records!==1)throw Error('Single-run guard failed');
 report.checkedAt=new Date().toISOString();report.runtimeKind='Local workerd/Miniflare, not hosted Cloudflare';report.runtimeVersion=qa('workerd/package.json').version;
 await writeFile('docs/security-runtime-local-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));
} finally {await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
