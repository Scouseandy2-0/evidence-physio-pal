// Execute the exact transport and its self-hosted browser fixture client against
// isolated local workerd/D1. No hosted resources, credentials or outbound calls.
import {createRequire} from 'node:module';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {origin,revision as fullRevision} from '../qa/passkey-app-plan.js';
const recoveryOnly=process.argv.includes('--resume'),assisted=process.argv.includes('--assist'),revision=assisted?'passkey-assisted-http-r1':recoveryOnly?'passkey-recovery-resume-r1':fullRevision;
const qa=createRequire(resolve('qa/passkey-runtime/node_modules/package.json'));
const {Miniflare,convertV4MiniflareOptions}=qa('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-passkey-app-'));let runtime;
try{
  const entry=join(directory,'worker.mjs');await writeFile(entry,await readFile(assisted?'qa/deploy/passkey-assistance-qa.mjs':recoveryOnly?'qa/deploy/passkey-resume-qa.mjs':'qa/deploy/passkey-app-qa.mjs'));
  const options={rootPath:directory,modules:true,scriptPath:entry,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},
    ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'112233',simple:{limit:1000,period:60}}},
    outboundService:()=>{throw Error('Passkey QA cannot contact external services');},
    bindings:{QA_SECRET:randomBytes(32).toString('base64url'),PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:randomBytes(32).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url')}};
  runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);const db=await runtime.getD1Database('DB');
  for(const name of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!/^00(09|10|11|12)/.test(x)).sort()){
    const source=(await readFile('drizzle/'+name,'utf8')).replace(/--[^\n]*/g,'').trim();
    for(const match of source.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(match[1]).run();
  }
  const worker=await runtime.getWorker();const scheduled=await worker.scheduled({cron:'* * * * *'});assert.equal(scheduled.outcome,'ok','Scheduled fixture setup must complete');
  const row=await db.prepare('SELECT operator_code,account_id FROM passkey_app_qa_runs WHERE id=?').bind(revision).first();
  assert.ok(row?.operator_code);
  const jar=new Map();
  async function fetchLocal(path,options={}){
    const url=new URL(path,origin).href;
    const response=await runtime.dispatchFetch(url,{...options,headers:{origin,'cf-connecting-ip':'192.0.2.1',cookie:[...jar].map(x=>x.join('=')).join('; '),...options.headers}});
    for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1));}
    return response;
  }
  const start=await fetchLocal('/__qa/passkey-app-control',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:row.operator_code})});assert.equal(start.status,200);
  assert.equal((await fetchLocal('/__qa/passkey-app-control',{method:'POST',body:new URLSearchParams({code:row.operator_code})})).status,403);
  const page=await start.text();assert.ok(page.includes(row.account_id+'@example.invalid'));
  const client=(await build({define:{PHYSIOSIDEKICK_RECOVERY_RESUME_QA:recoveryOnly?'true':'false',PHYSIOSIDEKICK_ASSISTED_QA:assisted?'true':'false'},entryPoints:[assisted?'qa/passkey-assistance-client.js':recoveryOnly?'qa/passkey-resume-client.js':'qa/passkey-app-client.js'],bundle:true,platform:'browser',format:'iife',write:false,target:'es2022'})).outputFiles[0].text;
  const fixtureGrant=assisted?page.match(/<pre hidden id="fictional-grant">([^<]+)<\/pre>/)?.[1]:null;
  if(assisted)assert.ok(fixtureGrant,'Private fictional seed present');
  const nodes=new Map();const document={querySelector(selector){if(!nodes.has(selector))nodes.set(selector,{textContent:selector==='#fixture-email'?row.account_id+'@example.invalid':selector==='#fictional-grant'?fixtureGrant:'',remove(){this.textContent='';}});return nodes.get(selector);}};
  let finish;const finished=new Promise(resolve=>{finish=resolve;});
  const fetchClient=async(path,options)=>{const response=await fetchLocal(path,options);if(path==='/__qa/passkey-app-report')finish(await response.clone().json());return response;};
  // Local limiter is explicitly 1000/minute for functional concurrency. Hosted
  // uses the unchanged five/minute binding and real timed pauses. Do not infer
  // hosted capacity or timing from this accelerated local fixture client.
  new Function('document','fetch','setTimeout',client)(document,fetchClient,callback=>setTimeout(callback,0));
  let timeout;const report=await Promise.race([finished,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Local app QA timeout: '+nodes.get('#status')?.textContent)),45000);})]).finally(()=>clearTimeout(timeout));
  assert.equal(report.passed,true,JSON.stringify(report));
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM passkey_app_qa_runs WHERE operator_code IS NOT NULL OR browser_hash IS NOT NULL').first()).n,0);
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM account_sessions WHERE account_id=? AND revoked_at IS NULL').bind(row.account_id).first()).n,0);
  assert.equal((await fetchLocal('/api/account')).status,404,'Operator session cannot be reused after report');
  await worker.scheduled({cron:'* * * * *'});assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM passkey_app_qa_runs').first()).n,1);
  report.checkedAt=new Date().toISOString();report.runtime='Local workerd/D1 using exact hosted transport and bundled fixture client; not hosted CPU or real-device acceptance';
  await writeFile(assisted?'docs/passkey-assistance-transport-local-2026-12-03.json':recoveryOnly?'docs/passkey-resume-local-2026-12-03.json':'docs/passkey-app-local-2026-12-03.json',JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({passed:report.passed,serverStages:report.serverStages,concurrentHttp:report.concurrentHttp,existingQaRecordsUnchanged:report.existingQaAccountsSessionsAndWorkspacesUnchanged}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
