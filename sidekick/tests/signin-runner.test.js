import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';

test('a resumed runner never creates a second resource pair and safely reports hosted HTML',async()=>{
 const folder=await mkdtemp(join(tmpdir(),'signin-runner-'));
 try{
  const receipt=join(folder,'receipt'),modules=join(folder,'node_modules'),wrangler=join(modules,'wrangler');
  await mkdir(join(wrangler,'bin'),{recursive:true});await mkdir(receipt);
  await writeFile(join(wrangler,'package.json'),JSON.stringify({name:'wrangler',version:'0.0.0-test',type:'module'}));
  const name='physiosidekick-signin-qa-012345abcdef',account='a'.repeat(32),root=process.cwd();
  const config={name,main:resolve(root,'qa/signin-entry.js'),account_id:account,workers_dev:true,preview_urls:false,vars:{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'},d1_databases:[{binding:'DB',database_name:`${name}-db`,database_id:'11111111-2222-4333-8444-555555555555',migrations_dir:resolve(root,'drizzle')}]};
  const secrets={QA_SECRET:'a'.repeat(43),PREVIEW_PASSWORD:'b'.repeat(43),PREVIEW_SESSION_SECRET:'c'.repeat(43)};
  await writeFile(join(receipt,'signin-qa.config.json'),JSON.stringify(config));
  await writeFile(join(receipt,'signin-qa.secrets.json'),JSON.stringify(secrets));
  const calls=join(folder,'calls.jsonl');
  await writeFile(join(wrangler,'bin/wrangler.js'),`import {appendFileSync} from 'node:fs';
const args=process.argv.slice(2);appendFileSync(${JSON.stringify(calls)},JSON.stringify(args)+'\\n');
if(args[0]==='whoami')console.log(JSON.stringify({loggedIn:true,accounts:[{id:${JSON.stringify(account)}}]}));
else if(args[0]==='d1'&&args[1]==='migrations'){}
else if(args[0]==='deploy')console.log('https://${name}.example.workers.dev');
else process.exit(8);`);
  const preload=join(folder,'fetch.mjs');
  await writeFile(preload,`globalThis.fetch=async url=>String(url).endsWith('/__qa/status')?Response.json({ready:true,qaOnly:true,revision:'signin-qa-r3'}):new Response('<!DOCTYPE html><span class="cf-error-code">1102</span>PRIVATE-MUST-NOT-ECHO',{status:500,headers:{'content-type':'text/html'}});`);
  const result=spawnSync(process.execPath,['--import',preload,'scripts/deploy-signin-qa.mjs',receipt],{cwd:root,encoding:'utf8',env:{...process.env,PHYSIOSIDEKICK_QA_MODULES:modules,PHYSIOSIDEKICK_SOURCE_REF:'b'.repeat(40)}});
  assert.equal(result.status,1);
  assert.match(result.stdout,/Reusing the validated disposable/);
  assert.match(result.stderr,/Disposable sign-in self-test:.*HTML.*HTTP 500.*1102/);
  assert.doesNotMatch(result.stderr,/PRIVATE-MUST-NOT-ECHO|<!DOCTYPE/);
  for(const value of Object.values(secrets))assert.ok(!result.stdout.includes(value)&&!result.stderr.includes(value));
  const commands=(await readFile(calls,'utf8')).trim().split('\n').map(x=>JSON.parse(x)[0]);
  assert.deepEqual(commands,['whoami','d1','deploy']);
  assert.deepEqual(JSON.parse(await readFile(join(receipt,'signin-qa.secrets.json'),'utf8')),secrets);
 }finally{await rm(folder,{recursive:true,force:true});}
});
