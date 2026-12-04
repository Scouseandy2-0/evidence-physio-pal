import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,readdir,rm,copyFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json')),{Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-owner-schema-'));let runtime;
try{
 await copyFile('qa/deploy/owner-migration-rehearsal.mjs',join(directory,'schema.mjs'));
 const options={rootPath:directory,modules:true,scriptPath:join(directory,'schema.mjs'),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},outboundService:()=>{throw Error('Provider access forbidden');},bindings:{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',QA_SECRET:'F'.repeat(43)}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);const db=await runtime.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!/^0009/.test(x)).sort()){
  const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 }
 await (await runtime.getWorker()).scheduled();
 const row=await db.prepare('SELECT report FROM owner_schema_rehearsal_receipts').first(),report=JSON.parse(row.report);assert.equal(report.passed,true);assert.equal(report.checks,10);
 await (await runtime.getWorker()).scheduled();assert.equal((await db.prepare('SELECT count(*) n FROM owner_schema_rehearsal_receipts').first()).n,1);
 assert.equal((await runtime.dispatchFetch('https://example.invalid/')).status,503);
 console.log(JSON.stringify({...report,receiptReplaySafe:true,local:true}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
