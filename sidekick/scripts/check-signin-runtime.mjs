// New sign-in checks only, using workerd + real local D1 and rate-limit bindings.
// Creates/removes its own temporary directory; never reads Wrangler credentials.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {build} from 'esbuild';
const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const {Miniflare,convertV4MiniflareOptions}=qa('miniflare');
const directory=await mkdtemp(join(tmpdir(),'physiosidekick-signin-'));
const secret=randomBytes(32).toString('base64url');
let runtime;
try{
  const entry=join(directory,'worker.mjs');
  await build({entryPoints:['qa/signin-entry.js'],outfile:entry,bundle:true,format:'esm',platform:'browser',external:['node:crypto'],target:'es2022'});
  const options={rootPath:directory,modules:true,scriptPath:entry,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},
    ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'839125011',simple:{limit:5,period:60}}},
    bindings:{QA_SECRET:secret,PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',PREVIEW_PASSWORD:randomBytes(24).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url'),ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'}};
  runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
  const db=await runtime.getD1Database('DB');
  for(const file of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort()){
    for(const statement of (await readFile(join('drizzle',file),'utf8')).split('--> statement-breakpoint')){
      const sql=statement.replace(/--[^\n]*/g,'').trim();
      if(sql) await db.prepare(sql).run();
    }
  }
  const denied=await runtime.dispatchFetch('https://local-qa.invalid/__qa/run',{method:'POST'});
  assert.equal(denied.status,404,'QA endpoint must require its separate secret');
  const health=await runtime.dispatchFetch('https://local-qa.invalid/__qa/status',{headers:{authorization:`Bearer ${secret}`}});
  assert.equal(health.status,200);
  assert.deepEqual(await health.json(),{ready:true,qaOnly:true,revision:'signin-qa-r3'});
  const response=await runtime.dispatchFetch('https://local-qa.invalid/__qa/run',{method:'POST',headers:{authorization:`Bearer ${secret}`}});
  const report=await response.json();
  assert.equal(response.status,200,JSON.stringify(report));
  assert.equal(report.passed,true);
  report.checkedAt=new Date().toISOString();
  report.runtimeKind='Local workerd/Miniflare, not hosted Cloudflare';
  report.runtimeVersion=qa('workerd/package.json').version;
  report.limits='Local runtime results do not establish hosted PBKDF2 limits, CPU budgets or global rate limiting. Existing preview and records never accessed.';
  await writeFile(process.argv[2]||'docs/signin-runtime-local-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({passed:true,checks:report.checks.length,workerd:report.runtimeVersion,passwordPolicyChanged:false,runtime:report.runtime}));
}finally{
  await runtime?.dispose();
  await rm(directory,{recursive:true,force:true});
}
