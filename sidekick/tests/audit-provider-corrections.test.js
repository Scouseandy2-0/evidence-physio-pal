import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {openAlexResults} from '../worker/openalex.js';import {mergeOpenAlexPapers} from '../web/research.js';import {researchAPI,readPublicationJSON} from '../worker/research.js';import {lookupCrossrefStatus} from '../worker/crossref.js';import {providerRetryAfter} from '../worker/provider-cooldown.js';
const database=()=>{const db=new DatabaseSync(':memory:');db.exec(readFileSync('drizzle/0008_publication_budgets.sql','utf8'));return {db,DB:{prepare:s=>({bind:(...a)=>({first:async()=>db.prepare(s).get(...a)??null,run:async()=>db.prepare(s).run(...a)})})}};};
const request=()=>new Request('https://app.example/api/research',{method:'POST',headers:{origin:'https://app.example','content-type':'application/json','oai-authenticated-user-id':'fixture','oai-authenticated-user-email':'fixture@example.invalid'},body:JSON.stringify({provider:'openalex',term:'fictional shoulder'})});
test('OpenAlex identifies its eight-name cap and the provider truncation flag independently from open-access entitlement',()=>{
 const record={id:'https://openalex.org/W123',title:'Fictional',authorships:Array.from({length:9},(_,i)=>({author:{display_name:'Author '+i}})),open_access:{is_oa:true}};
 const [p]=openAlexResults({results:[record]});assert.equal(p.authors.length,8);assert.equal(p.authorsTruncated,true);assert.equal(p.providerOpenAccess,true);assert.equal(p.oaURL,null);
 assert.equal(openAlexResults({results:[{...record,authorships:[],is_authors_truncated:true}]})[0].authorsTruncated,true);
});
test('deduplication inside one page strengthens retraction warnings, including transitive DOI/PMID aliases',()=>{
 const records=[{id:'https://openalex.org/W123',title:'First',doi:'https://doi.org/10.1234/dup',ids:{}},{id:'https://openalex.org/W124',title:'Separate',ids:{pmid:'https://pubmed.ncbi.nlm.nih.gov/123/'}},{id:'https://openalex.org/W125',title:'Bridge',doi:'https://doi.org/10.1234/DUP',ids:{pmid:'https://pubmed.ncbi.nlm.nih.gov/123/'},is_retracted:true}];
 const result=openAlexResults({results:records});assert.equal(result.length,1);assert.equal(result[0].title,'First');assert.equal(result[0].retracted,true);
 const later=mergeOpenAlexPapers(result,[{id:'https://openalex.org/W123',retracted:false}]);assert.equal(later[0].retracted,true);assert.equal(records[0].is_retracted,undefined);
 const nextPage=mergeOpenAlexPapers(result,[{id:'https://openalex.org/W125',title:'Known alias without DOI or PMID'}]);assert.equal(nextPage.length,1);assert.equal(nextPage[0].retracted,true);
});
test('Retry-After parsing preserves long delays and HTTP dates, with a safe fallback for malformed inputs',()=>{
 const now=Date.parse('2026-12-12T23:59:00Z');assert.equal(providerRetryAfter('86400',now),86400);assert.equal(providerRetryAfter('Sun, 13 Dec 2026 23:59:00 GMT',now),86400);for(const value of ['-1','1.5','tomorrow','',null])assert.equal(providerRetryAfter(value,now),60);assert.equal(providerRetryAfter('0',now),1);
});
test('429 and 503 enforce a long cross-isolate/day-change OpenAlex fence without upstream replay',async t=>{
 const prior=globalThis.fetch,now=Date.parse('2026-12-12T23:59:00Z');t.mock.method(Date,'now',()=>now);t.after(()=>globalThis.fetch=prior);
 for(const status of [429,503])for(const header of ['7200','Sun, 13 Dec 2026 01:59:00 GMT']){
  const {db,DB}=database();try{let calls=0;globalThis.fetch=async()=>{calls++;return new Response('',{status,headers:{'retry-after':header}});};
   const env={DB,OPENALEX_PILOT:'true'},response=await researchAPI(request(),env);assert.equal(response.status,status);assert.equal(response.headers.get('retry-after'),'7200');
   const {researchAPI:restart}=await import('../worker/research.js?fence='+status+header);const limited=await restart(request(),env);assert.equal(limited.status,429);assert.ok(Number(limited.headers.get('retry-after'))>=7200);assert.equal(calls,1);
   const stored=db.prepare("SELECT updated_at FROM publication_budgets WHERE subject_hash LIKE 'provider:openalex:%'").get();assert.equal(stored.updated_at,now+7200000);
  }finally{db.close();}
 }
});
test('Crossref 429/503 long cooldowns survive independent lookup modules and never shorten to thirty minutes',async t=>{
 const now=Date.parse('2026-12-12T23:59:00Z');t.mock.method(Date,'now',()=>now);
 for(const status of [429,503]){const {db,DB}=database();try{let calls=0;const fetcher=async()=>{calls++;return new Response('',{status,headers:{'retry-after':'86400'}});},env={DB,CROSSREF_DOI_STATUS:'true'};
  const r=await lookupCrossrefStatus('10.1234/fence'+status,env,readPublicationJSON,fetcher);assert.equal(r.headers.get('retry-after'),'86400');
  const {lookupCrossrefStatus:restart}=await import('../worker/crossref.js?fence='+status);assert.equal((await restart('10.1234/fence'+status,env,readPublicationJSON,fetcher)).status,429);assert.equal(calls,1);
  assert.equal(db.prepare("SELECT updated_at FROM publication_budgets WHERE subject_hash LIKE 'provider:crossref:%'").get().updated_at,now+86400000);
 }finally{db.close();}}
});
