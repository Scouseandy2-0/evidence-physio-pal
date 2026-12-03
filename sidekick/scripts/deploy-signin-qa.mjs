// Run from a fresh pinned checkout on the Mac with its existing Wrangler login.
// Creates NEW disposable resources only. Never consumes wrangler.jsonc/.dev.vars.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,dirname,join} from 'node:path';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {randomBytes,randomInt} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {assertSigninTarget,loadSigninReceipt} from '../qa/signin-target.js';
import {readSigninResponse} from '../qa/signin-response.js';
const root=resolve('.');
const receiptDir=resolve(process.argv[2]||'');
assert.ok(process.argv[2]&&receiptDir!==root,'Supply a separate private receipt directory');
assert.match(process.env.PHYSIOSIDEKICK_SOURCE_REF||'',/^[a-f0-9]{40}$/);
const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES||'node_modules','package.json'));
const cli=join(dirname(qa.resolve('wrangler/package.json')),'bin/wrangler.js');
await mkdir(receiptDir,{recursive:true,mode:0o700});
const configPath=join(receiptDir,'signin-qa.config.json');
const secretPath=join(receiptDir,'signin-qa.secrets.json');
let name=`physiosidekick-signin-qa-${randomBytes(6).toString('hex')}`;
let secrets={QA_SECRET:randomBytes(32).toString('base64url'),PREVIEW_PASSWORD:randomBytes(32).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url')};
let config={name,main:resolve(root,'qa/signin-entry.js'),compatibility_date:'2026-11-30',compatibility_flags:['nodejs_compat'],workers_dev:true,preview_urls:false,
  vars:{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'},
  ratelimits:[{name:'PREVIEW_LOGIN_LIMITER',namespace_id:String(randomInt(100000000,999999999)),simple:{limit:5,period:60}}],
  observability:{enabled:false},d1_databases:[]};
let resume=false;
try{
  const saved=await loadSigninReceipt(receiptDir);
  if(saved){
    config=saved.config;name=config.name;secrets=saved.secrets;resume=true;
    config.main=resolve(root,'qa/signin-entry.js');
    config.compatibility_flags=['nodejs_compat'];
    config.d1_databases[0].migrations_dir=resolve(root,'drizzle');
    assertSigninTarget(config,name,root);
  }
}catch{throw new Error('Saved QA setup failed target validation; no provider changes made. Keep its private receipt for diagnosis.');}
const attemptDir=join(receiptDir,`attempt-${Date.now()}`);
await mkdir(attemptDir,{mode:0o700});
const writeConfig=()=>writeFile(configPath,JSON.stringify(config,null,2)+'\n',{mode:0o600});
let step=0;
function run(args,{account}={}){
  const result=spawnSync(process.execPath,[cli,...args],{cwd:receiptDir,encoding:'utf8',env:{...process.env,WRANGLER_SEND_METRICS:'false',...(account?{CLOUDFLARE_ACCOUNT_ID:account}:{})},maxBuffer:8*1024*1024});
  const output=(result.stdout||'')+(result.stderr||'');
  // Keep provider IDs/account information in the private Mac receipt only.
  const log=join(attemptDir,`step-${++step}.log`);
  return writeFile(log,output,{mode:0o600}).then(()=>{
    if(result.status!==0) throw new Error(`QA setup step ${step} failed. Inspect its private receipt; original preview was not targeted.`);
    return result.stdout||'';
  });
}
try{
  await writeFile(secretPath,JSON.stringify(secrets),{mode:0o600});
  await writeConfig();
  const identity=JSON.parse(await run(['whoami','--json','--config',configPath]));
  const accounts=identity.accounts||[];
  const selected=resume?config.account_id:process.env.PHYSIOSIDEKICK_QA_ACCOUNT_ID||process.env.CLOUDFLARE_ACCOUNT_ID||(accounts.length===1?accounts[0].id:'');
  assert.ok(accounts.some(a=>a.id===selected),'Choose an account returned by Wrangler using PHYSIOSIDEKICK_QA_ACCOUNT_ID; no resource was created.');
  config.account_id=selected;
  assertSigninTarget(config,name,root,{databaseRequired:resume});
  await writeConfig();
  if(!resume){
    console.log('Creating a separate sign-in QA Worker/database. Existing preview is excluded.');
    await run(['d1','create',`${name}-db`,'--config',configPath,'--binding','DB','--update-config','--jurisdiction','eu'],{account:selected});
    config=JSON.parse(await readFile(configPath,'utf8'));
    assert.equal(config.d1_databases?.length,1);
    config.d1_databases[0].migrations_dir=resolve(root,'drizzle');
    assertSigninTarget(config,name,root);
    await writeConfig();
    await run(['d1','migrations','apply','DB','--remote','--force','--config',configPath],{account:selected});
  }else {
    console.log('Reusing the validated disposable sign-in QA Worker/database. No new pair created.');
    await run(['d1','migrations','apply','DB','--remote','--force','--config',configPath],{account:selected});
  }
  assertSigninTarget(JSON.parse(await readFile(configPath,'utf8')),name,root);
  const deployed=await run(['deploy','--config',configPath,'--secrets-file',secretPath,'--autoconfig=false'],{account:selected});
  const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const url=deployed.match(new RegExp(`https://${escaped}\\.[a-z0-9-]+\\.workers\\.dev\\b`))?.[0];
  assert.ok(url,'Could not identify the exact newly deployed workers.dev origin; no QA request sent.');
  const parsed=new URL(url);
  assert.ok(parsed.hostname.startsWith(`${name}.`)&&parsed.hostname.endsWith('.workers.dev'));
  let ready=false,lastReadinessError;
  for(let attempt=0;attempt<6;attempt++){
    try{
      const health=await fetch(url+'/__qa/status',{headers:{authorization:`Bearer ${secrets.QA_SECRET}`},redirect:'error',signal:AbortSignal.timeout(15000)});
      const state=await readSigninResponse(health,'Disposable Worker readiness');
      assert.ok(health.status===200&&state.ready===true&&state.qaOnly===true&&state.revision==='signin-qa-r3','Disposable Worker revision is not ready yet.');
      ready=true;break;
    }catch(error){lastReadinessError=error;}
    if(attempt<5) await delay(2000);
  }
  if(!ready) throw lastReadinessError;
  const response=await fetch(url+'/__qa/run',{method:'POST',headers:{authorization:`Bearer ${secrets.QA_SECRET}`},redirect:'error',signal:AbortSignal.timeout(60000)});
  const report=await readSigninResponse(response,'Disposable sign-in self-test');
  await writeFile(join(attemptDir,'result.json'),JSON.stringify({source:process.env.PHYSIOSIDEKICK_SOURCE_REF,target:name,checkedAt:new Date().toISOString(),...report},null,2)+'\n',{mode:0o600});
  if(response.status!==200||report.passed!==true||!Array.isArray(report.checks)||report.checks.length!==18) throw new Error(`Disposable sign-in self-test did not pass (HTTP ${response.status}); inspect its private attempt receipt.`);
  if(!Array.isArray(report.runtime)||report.runtime.length!==2||report.runtime.some(p=>![100000,600000].includes(p.iterations)||typeof p.supported!=='boolean')) throw new Error('Disposable sign-in self-test returned an invalid runtime result.');
  console.log(`SIGN-IN HOSTED QA PASSED: ${report.checks.length}/${report.checks.length}. Original preview and owner records untouched.`);
  for(const p of report.runtime) console.log(`PBKDF2 ${p.iterations}: ${p.supported?(p.knownAnswerPassed?'known-answer passed':'FAILED'):'unsupported on hosted runtime'}`);
  console.log('Password hashing policy remains unchanged. Billing off; anatomy paused.');
  console.log(`Private receipt and protected disposable resource details: ${receiptDir}`);
}catch(error){console.error(error.message);console.error(`Private setup receipt: ${receiptDir}`);process.exitCode=1;}
