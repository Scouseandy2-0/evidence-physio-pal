// Exact integrated code in ephemeral workerd/D1. No remote deployment or sends.
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json'));
const {Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const directory=await mkdtemp(join(tmpdir(),'sidekick-operator-integrated-'));let runtime;
try{
 const statements=[];
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!x.startsWith('0009')).sort()){
  const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))statements.push(m[1]);
 }
 for(const s of (await readFile('qa/schema/operator-grants.sql','utf8')).replace(/--[^\n]*/g,'').split(';').map(s=>s.trim()).filter(Boolean))statements.push(s);
 const source=`import {checkOperatorGrants} from './qa/check-operator-grants.js';
 export default {async scheduled(event,env){for(const sql of ${JSON.stringify(statements)})await env.DB.prepare(sql).run();
 const report=await checkOperatorGrants(env.DB);await env.DB.prepare('CREATE TABLE qa_operator_report(report TEXT)').run();await env.DB.prepare('INSERT INTO qa_operator_report VALUES(?)').bind(JSON.stringify(report)).run();},
 async fetch(request,env){const row=await env.DB.prepare('SELECT report FROM qa_operator_report').first();return Response.json(JSON.parse(row.report));}};`;
 await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto','node:assert/strict'],outfile:join(directory,'operator.mjs')});
 const options={rootPath:directory,modules:true,scriptPath:join(directory,'operator.mjs'),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:randomUUID()},outboundService:()=>{throw Error('Provider access forbidden');}};
 runtime=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 await (await runtime.getWorker()).scheduled();
 const response=await runtime.dispatchFetch('https://fixture.invalid/report');assert.equal(response.status,200);
 const report=await response.json();assert.equal(report.passed,true);assert.equal(report.checks,8);
 console.log(JSON.stringify({...report,scope:'Bundled integrated issuer, actual app redemption and durable revocation in local workerd/D1 only. Fictional fixtures and no delivery. No hosted CPU or main acceptance.'}));
}finally{await runtime?.dispose();await rm(directory,{recursive:true,force:true});}
