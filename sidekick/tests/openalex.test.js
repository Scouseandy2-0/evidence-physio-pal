import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {openAlexQuery,openAlexResults,reserveOpenAlex} from '../worker/openalex.js';
import {researchAPI} from '../worker/research.js';

function fixture(t) {
 const sql=new DatabaseSync(':memory:');
 t.after(()=>sql.close());
 sql.exec(readFileSync('drizzle/0008_publication_budgets.sql','utf8'));
 const DB={prepare(query){return {bind(...args){return {async first(){return sql.prepare(query).get(...args)||null;},async run(){return sql.prepare(query).run(...args);}};}};}};
 return {DB,sql};
}
const record={id:'https://openalex.org/W123',title:'A fictional trial',doi:'https://doi.org/10.1234/work',ids:{pmid:'https://pubmed.ncbi.nlm.nih.gov/123/'},open_access:{is_oa:true},best_oa_location:{is_oa:true,landing_page_url:'https://repository.example/paper'}};

test('OpenAlex query only sends bounded public metadata searches to the pinned origin',()=>{
 let q=openAlexQuery('shoulder rehabilitation');
 assert.equal(q.url.origin,'https://api.openalex.org');assert.equal(q.url.searchParams.get('per_page'),'8');
 assert.equal(q.url.searchParams.get('search'),'shoulder rehabilitation');
 assert.doesNotMatch(q.url.href,/api_key|mailto|abstract_inverted_index/);
 assert.equal(openAlexQuery('PMID:123').url.searchParams.get('filter'),'pmid:123');
 assert.equal(openAlexQuery('DOI:10.1234/work').url.searchParams.get('filter'),'doi:10.1234/work');
 assert.throws(()=>openAlexQuery('10.1234/paper|10.1234/other'));
 assert.throws(()=>openAlexQuery('10.1234/paper,from_year:1900'));
 assert.throws(()=>openAlexQuery('https://external.example/'));
});

test('results are labelled metadata only, deduplicated and verified against exact identifiers',()=>{
 const alt={...record,id:'https://openalex.org/W124',doi:null,ids:{},title:'DOI-free',is_retracted:true,best_oa_location:{is_oa:true,pdf_url:'javascript:alert(1)'},abstract_inverted_index:{secret:[0]}};
 const p=openAlexResults({results:[record,{...record,id:'https://openalex.org/W125'},alt]});
 assert.equal(p.length,2);assert.equal(p[0].oaURL,'https://repository.example/paper');assert.equal(p[0].pmid,'123');
 assert.equal(p[1].pmid,'');assert.equal(p[1].oaURL,null);assert.equal(p[1].retracted,true);assert.doesNotMatch(JSON.stringify(p),/abstract_inverted_index|secret/);
 assert.equal(openAlexResults({results:[record,alt]},{kind:'DOI',value:'10.1234/WORK'}).length,1);
 assert.equal(openAlexResults({results:[record]},{kind:'PMID',value:'456'}).length,0);
 assert.equal(openAlexResults({results:[{...record,open_access:{is_oa:false}}]})[0].oaURL,null);
});

test('SQL reserves a global 4/min and 40/UTC day across module instances',async t=>{
 const {DB}=fixture(t);const {reserveOpenAlex:other}=await import('../worker/openalex.js?other');
 const minute=60000,start=2*86400000;
 const batch=()=>Array.from({length:11},(_,i)=>(i%2?reserveOpenAlex:other));
 for(let i=0;i<10;i++){const r=await Promise.all(batch().map(f=>f(DB,start+minute*i)));assert.equal(r.filter(Boolean).length,4);}
 assert.equal(await other(DB,start+minute*12),false);
 assert.equal(await other(DB,start+86400000-1),false);
 assert.equal(await other(DB,start+86400000),true);
 assert.equal(await reserveOpenAlex(DB,start),false);
});

const post=(body,authenticated=true,origin='https://app.example')=>new Request('https://app.example/api/research',{method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/json',...(authenticated?{'oai-authenticated-user-id':'fixture-user','oai-authenticated-user-email':'fixture@example.invalid'}:{})},body:JSON.stringify({provider:'openalex',term:'shoulder',...body})});
test('feature is off by default, cross-origin and anonymous requests cannot call provider; no DB fails closed',async t=>{
 const {DB}=fixture(t);const old=globalThis.fetch;let calls=0;let now=Date.now();t.mock.method(Date,'now',()=>now);globalThis.fetch=async()=>{calls++;throw Error('not expected');};t.after(()=>globalThis.fetch=old);
 assert.equal((await researchAPI(post({}),{DB})).status,503);
 assert.equal((await researchAPI(post({},false),{DB,OPENALEX_PILOT:'true'})).status,401);
 assert.equal((await researchAPI(post({},true,'https://external.example'),{DB,OPENALEX_PILOT:'true'})).status,403);
 assert.equal((await researchAPI(post({filters:{type:'review'}}),{DB,OPENALEX_PILOT:'true'})).status,400);
 assert.equal((await researchAPI(post({cursor:'next'}),{DB,OPENALEX_PILOT:'true'})).status,400);
 assert.equal((await researchAPI(post({}),{OPENALEX_PILOT:'true'})).status,503);
 assert.equal(calls,0);
});
test('a provider error consumes a slot, never retries or forwards identities, and excess calls never leave the Worker',async t=>{
 const {DB}=fixture(t);const old=globalThis.fetch;let calls=0;let now=Date.now();t.mock.method(Date,'now',()=>now);
 globalThis.fetch=async(url,options)=>{calls++;assert.equal(url.hostname,'api.openalex.org');assert.deepEqual(options.headers,{accept:'application/json'});assert.equal(options.credentials,'omit');assert.equal(options.redirect,'manual');return calls===1?new Response('',{status:429}):Response.json({results:[record]});};
 t.after(()=>globalThis.fetch=old);
 const env={DB,OPENALEX_PILOT:'true'};
 assert.equal((await researchAPI(post({}),env)).status,429);
 assert.equal((await researchAPI(post({}),env)).status,429);assert.equal(calls,1);now+=60001;
 for(let i=0;i<4;i++){const r=await researchAPI(post({}),env);assert.equal(r.status,200);assert.equal((await r.json()).papers[0].pmid,'123');}
 assert.equal((await researchAPI(post({}),env)).status,429);
 assert.equal(calls,5);
});

test('bounded exact metadata cache avoids provider quota writes but respects no-store and per-account controls',async t=>{
 const {DB,sql}=fixture(t),old=globalThis.fetch;
 let calls=0;globalThis.fetch=async url=>{
   calls++;
   const pmid=url.searchParams.get('filter').split(':')[1];
   return Response.json({results:[{...record,ids:{pmid:'https://pubmed.ncbi.nlm.nih.gov/'+pmid+'/'}}]},
     {headers:{'cache-control':pmid==='56789'?'public, max-age=60, no-store':'public, max-age=60'}});
 };
 t.after(()=>{globalThis.fetch=old;});
 const env={DB,OPENALEX_PILOT:'true'};
 assert.equal((await researchAPI(post({term:'PMID:56788'}),env)).status,200);
 const cached=await (await researchAPI(post({term:'56788'}),{...env,DOI_WORKSPACE:'true'})).json();
 assert.equal(cached.doiWorkspace,true);assert.equal(cached.papers[0].pmid,'56788');
 assert.equal(calls,1);
 for(let i=0;i<2;i++)assert.equal((await researchAPI(post({term:'56789'}),env)).status,200);
 assert.equal(calls,3);
 assert.equal(sql.prepare("SELECT day_requests FROM publication_budgets WHERE subject_hash LIKE 'provider:%'").get().day_requests,3);
 assert.equal(sql.prepare("SELECT day_requests FROM publication_budgets WHERE subject_hash NOT LIKE 'provider:%'").get().day_requests,4);
 assert.equal((await researchAPI(post({term:'56788'},false),env)).status,401);
 assert.equal((await researchAPI(post({term:'56788'}),{})).status,503);
 assert.equal(calls,3);
});

test('a fictional server key is sent only in the fixed OpenAlex bearer header',async t=>{
 const {DB}=fixture(t),old=globalThis.fetch, secret='fixture-only-openalex-token';
 let calls=0;
 globalThis.fetch=async(url,opts)=>{
   calls++;
   assert.equal(url.origin,'https://api.openalex.org');
   assert.equal(url.pathname,'/works');
   assert.ok(!url.href.includes(secret)&&!url.searchParams.has('api_key'));
   assert.deepEqual(opts.headers,{accept:'application/json',authorization:'Bearer '+secret});
   assert.equal(opts.credentials,'omit');
   assert.equal(opts.redirect,'manual');
   return Response.json({results:[record]});
 };
 t.after(()=>globalThis.fetch=old);
 const r=await researchAPI(post({}),{DB,OPENALEX_PILOT:'true',OPENALEX_API_KEY:secret});
 assert.equal(r.status,200);
 const body=await r.text();
 assert.ok(!body.includes(secret));
 assert.equal(JSON.parse(body).papers[0].pmid,'123');
 assert.equal(calls,1);
});

test('OpenAlex failure diagnostics are fixed and do not expose request keys, provider data, or errors',async t=>{
 const old=globalThis.fetch, secret='fixture-only-openalex-token';
 const env={OPENALEX_PILOT:'true',OPENALEX_API_KEY:secret};
 let calls=0, logged=[];
 const error=console.error, warn=console.warn, log=console.log;
 console.error=console.warn=console.log=(...args)=>logged.push(args);
 t.after(()=>{globalThis.fetch=old;console.error=error;console.warn=warn;console.log=log;});
 for(const [mock,status,code] of [
   [()=>new Response(secret,{status:503}),503,'OPENALEX_UPSTREAM_HTTP_5XX'],
   [()=>new Response(secret,{status:302,headers:{location:'https://untrusted.example/'+secret}}),503,'OPENALEX_UPSTREAM_REDIRECT'],
   [()=>new Response(secret,{status:403}),503,'OPENALEX_UPSTREAM_AUTH_403_NON_JSON'],
   [()=>Response.json({error:secret},{status:401}),503,'OPENALEX_UPSTREAM_AUTH_401_JSON'],
   [()=>new Response(secret,{status:403,headers:{'cf-mitigated':'challenge','content-type':'text/html'}}),503,'OPENALEX_EDGE_CHALLENGE'],
   [()=>new Response(secret,{status:429}),429,'OPENALEX_UPSTREAM_LIMIT'],
   [()=>new Response(secret,{status:400}),503,'OPENALEX_UPSTREAM_HTTP_OTHER'],
   [()=>{throw Error(secret);},503,'OPENALEX_TRANSPORT'],
   [()=>Response.json({results:[{...record,title:secret}]}),503,'OPENALEX_RESPONSE'],
   [()=>new Response('<html>not JSON</html>'),503,'OPENALEX_RESPONSE'],
 ]){
   const {DB}=fixture(t);
   globalThis.fetch=async()=>{calls++;return mock();};
   const r=await researchAPI(post({}),{...env,DB});
   assert.equal(r.status,status);
   const body=await r.text();
   assert.ok(!body.includes(secret));
   assert.equal(JSON.parse(body).code,code);
 }
 assert.equal(calls,10); // no keyless fallback, parallel fallback, or retry
 assert.deepEqual(logged,[]);
 const {DB}=fixture(t);
 const malformed=await researchAPI(post({}),{...env,DB,OPENALEX_API_KEY:secret+'\n'});
 assert.equal(malformed.status,503);
 assert.equal((await malformed.json()).code,'OPENALEX_CONFIG');
 const missing=await researchAPI(post({}),{DB,OPENALEX_PILOT:'true',OPENALEX_REQUIRE_KEY:'true'});
 assert.equal((await missing.json()).code,'OPENALEX_KEY_BINDING_MISSING');
 assert.equal(calls,10);
});
