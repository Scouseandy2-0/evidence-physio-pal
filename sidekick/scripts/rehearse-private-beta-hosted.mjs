// Local-only: two generated wrapper versions, one fictional SQLite fixture and no network.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {checkAcceptanceAccess} from './check-private-beta-acceptance-access.mjs';
import {checkMainScopedHostedDelta} from './check-main-scoped-hosted-delta.mjs';
import {checkFullAssetBaseline} from './check-full-asset-baseline-hosted.mjs';
import {verify} from './check-private-beta-hosted.mjs';
const scopedAcceptance=process.argv[2]==='--scoped-acceptance';
const acceptance=scopedAcceptance||process.argv[2]==='--acceptance';
const full=process.argv[2]==='--full-baseline';
if(full)assert.equal(process.argv.length,4);
const delta=full||process.argv[2]==='--scoped-delta';
const dir=await mkdtemp(join(tmpdir(),'sidekick-hosted-rehearsal-')), pkg=join(dir,'pkg');
const db=new DatabaseSync(':memory:');
const network=globalThis.fetch;
globalThis.fetch=()=>{throw Error('No network in rehearsal');};
try{
 execFileSync(process.execPath,[delta||scopedAcceptance?'scripts/prepare-main-scoped-delta-hosted.mjs':'scripts/prepare-private-beta-hosted.mjs',pkg,'physiosidekick-research-qa-00aabbccdd112233','11111111-1111-1111-8111-111111111111',...(full?['--full-baseline',process.argv[3]]:acceptance?['--acceptance']:[])],{stdio:'pipe'});
 db.exec(await readFile(join(pkg,'seed.sql'),'utf8'));
 const secrets=JSON.parse(await readFile(join(pkg,'secrets.json'),'utf8'));
 for(const variant of (acceptance?['candidate']:['candidate','rollback'])){
  const module=await import(pathToFileURL(join(pkg,variant,'worker.mjs')));
  const env={...secrets,PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
   ASSETS:{fetch:async req=>{
    let n=new URL(req.url).pathname.slice(1)||'index.html';
    // Model Cloudflare's default HTML canonicalization for these footer pages.
    const docs=new Set(['support','terms','cancellation']);
    if(acceptance&&n.endsWith('.html')&&docs.has(n.slice(0,-5)))
      return new Response(null,{status:307,headers:{location:'/'+n.slice(0,-5)}});
    if((acceptance||full)&&new Set([...docs,'privacy','storage']).has(n))n+='.html';
    return new Response(await readFile(full?join(pkg,'full-assets',n):join(pkg,delta?'candidate':variant,'assets',n)),{headers:{'content-type':n.endsWith('.js')?'application/javascript':n.endsWith('.html')?'text/html':'text/plain'}});
   }},
   DB:{prepare(sql){return{bind(...args){return{
    first:async()=>db.prepare(sql).get(...args)??null,
    all:async()=>({results:db.prepare(sql).all(...args)}),
    run:async()=>({meta:{changes:db.prepare(sql).run(...args).changes}})
   };}};}}};
  assert.equal((await module.default.fetch(new Request('https://physiosidekick-preview.theconfidentphysio.workers.dev/app.js',
   {headers:{'x-sidekick-qa':secrets.QA_RUN_TOKEN}}),env,{})).status,404);
  const send=async req=>{
   const r=await module.default.fetch(req,env,{});
   if(full&&r.status!==404&&req.headers.has('x-sidekick-qa'))assert.equal(r.headers.get('x-sidekick-qa-phase'),variant);
   return r;
  };
  if(acceptance){
   await checkAcceptanceAccess(pkg,send);
   console.log('LOCAL ACCEPTANCE ACCESS PASSED: protected shell, fictional trial and closed billing.');
  }else if(delta){
   if(full)console.log(await checkFullAssetBaseline(pkg,send));
   console.log(await checkMainScopedHostedDelta(pkg,variant,send,{full}));
  }
   else console.log(await verify(pkg,variant,send));
 }
 console.log('LOCAL REHEARSAL ONLY: no Cloudflare or Stripe operation.');
}finally{globalThis.fetch=network;db.close();await rm(dir,{recursive:true,force:true});}
