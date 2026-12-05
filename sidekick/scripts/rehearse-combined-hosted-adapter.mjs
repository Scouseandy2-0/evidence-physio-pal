// Exercise the exact QA wrapper and client against local Workerd (no Internet).
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
const [input,mode]=process.argv.slice(2), work=resolve(input);
assert.ok(mode===undefined||mode==='--runtime-recheck');
const config=JSON.parse(await readFile(join(work,mode?'runtime-on.json':'on.json'),'utf8'));
const f=JSON.parse(await readFile(join(work,'fixture-receipt.json'),'utf8'));
const secret=JSON.parse(await readFile(join(work,'secrets.json'),'utf8'));
const require=createRequire(import.meta.url), {Miniflare,convertV4MiniflareOptions}=require(process.env.SIDEKICK_MINIFLARE||'miniflare');
let mf;
const liveFetch=globalThis.fetch;
try{
 const modules=await Promise.all(['worker.mjs','candidate.mjs'].map(async name=>({type:'ESModule',path:name,contents:await readFile(join(work,'modules',name),'utf8')})));
 const assets=new Map();
 for(const name of await readdir(join(work,'assets')))assets.set(name,await readFile(join(work,'assets',name)));
 const options={modules,compatibilityDate:config.compatibility_date,compatibilityFlags:config.compatibility_flags,
  d1Databases:{DB:'fictional-local-combined-check'},bindings:{...config.vars,...secret},
  ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'221189',simple:{limit:5,period:60}}},
  serviceBindings:{ASSETS:request=>{
   const path=new URL(request.url).pathname,n=path==='/'?'index.html':path.slice(1);
   return new Response(assets.get(n)||null,{status:assets.has(n)?200:404,headers:{'content-type':n.endsWith('.js')?'text/javascript':'text/html'}});
  }},
  outboundService:()=>{throw Error('No live upstream allowed');}
 };
 mf=new Miniflare(convertV4MiniflareOptions ? convertV4MiniflareOptions(options) : options);
 const db=await mf.getD1Database('DB'), sqlite=new DatabaseSync(':memory:');
 if(mode)sqlite.exec(await readFile(join(work,'schema-and-seed.sql'),'utf8'));
 if(!mode)for(const name of (await readdir('drizzle')).filter(n=>n.endsWith('.sql')&&!/^0009|^0012/.test(n)).sort())sqlite.exec(await readFile('drizzle/'+name,'utf8'));
 for(const row of sqlite.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all())await db.prepare(row.sql).run();
 sqlite.close();
 const sql=(await readFile(join(work,'seed.sql'),'utf8')).trim().split('\n');
 assert.equal(sql.length,2);
 await db.batch(sql.map(statement=>db.prepare(statement)));
 globalThis.fetch=(url,opts)=>{
  assert.equal(new URL(url).origin,f.origin);
  return mf.dispatchFetch(url,opts);
 };
 process.argv.splice(2,Infinity,work,'--local-rehearsal');
 await import('./check-combined-research-hosted-qa.mjs');
 if(!process.exitCode)console.log('Local QA wrapper and hosted verifier rehearsal passed (not a hosted run).');
}finally{globalThis.fetch=liveFetch;await mf?.dispose();}
