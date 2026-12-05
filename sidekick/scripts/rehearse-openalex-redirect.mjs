import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Miniflare}=require(process.env.SIDEKICK_MINIFLARE||'miniflare');
const mode={modules:true,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat']};
const mf=new Miniflare({workers:[
 {...mode,name:'test',outboundService:'fixture',script:`export default { async fetch(request) {
   const url=new URL(request.url);
   try {
     const r=await fetch('https://api.openalex.org'+url.pathname,{
       credentials:'omit',redirect:url.searchParams.get('mode'),
       headers:{authorization:'Bearer fixture-no-real-key'}
     });
     return Response.json({status:r.status});
   } catch(e) { return Response.json({failure:e.name}); }
 }}`},
 {...mode,name:'fixture',script:`export default { async fetch(request) {
   const u=new URL(request.url);
   if(u.hostname!=='api.openalex.org'||request.headers.get('authorization')!=='Bearer fixture-no-real-key')
     return new Response('Unexpected destination or credential',{status:418});
   if(u.pathname==='/redirect') return new Response(null,{status:302,headers:{location:'https://untrusted.invalid/opaque'}});
   return new Response('OK');
 }}`}
]});
try {
 const run=async(path,mode)=>(await mf.dispatchFetch('http://local.invalid'+path+'?mode='+mode)).json();
 assert.deepEqual(await run('/test','error'),{failure:'TypeError'});
 assert.deepEqual(await run('/test','manual'),{status:200});
 assert.deepEqual(await run('/redirect','manual'),{status:302});
 console.log('3/3 local Workerd checks: original option throws, manual succeeds and stops at redirect.');
} finally { await mf.dispose(); }
