import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import worker from '../qa/signin-entry.js';
test('private scheduled QA records only a safe result and executes once per revision',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync(`drizzle/${file}`,'utf8'));
 const DB={prepare(sql){const bound=args=>({first:async()=>sqlite.prepare(sql).get(...args)||null,run:async()=>sqlite.prepare(sql).run(...args),all:async()=>({results:sqlite.prepare(sql).all(...args)})});return{...bound([]),bind:(...args)=>bound(args)};}};
 const env={DB,PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',ACCOUNT_MODE:'multi',QA_SECRET:'q'.repeat(43),PREVIEW_PASSWORD:'fictional-preview-password-only',PREVIEW_SESSION_SECRET:'fictional-preview-secret-at-least-32-chars',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})}};
 const originalLog=console.log;console.log=()=>{};
 try{
  await worker.scheduled({},env,{});
  const first=sqlite.prepare('SELECT report FROM signin_qa_scheduled_result').get();
  const report=JSON.parse(first.report);
  assert.equal(report.passed,true);assert.equal(report.checks.length,18);
  assert.ok(!first.report.includes('@')&&!first.report.includes(env.QA_SECRET));
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM accounts').get().n,1);
  await worker.scheduled({},env,{});
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM accounts').get().n,1);
  assert.equal(sqlite.prepare('SELECT report FROM signin_qa_scheduled_result').get().report,first.report);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM workspaces').get().n,0);
 }finally{console.log=originalLog;sqlite.close();}
});
