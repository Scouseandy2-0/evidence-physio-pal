import test from 'node:test';
import assert from 'node:assert/strict';
import {buildQuery,identifyPaper,citation,searchPapers,toRIS} from '../web/research.js';
import {loadOriginalAbstract,applyOriginalAbstract} from '../web/paper-details.js';
import {pubmedQuery} from '../worker/research.js';

const id='77777';
const paper={id:'MED:'+id,pmid:id,title:'Fictional paper',authors:'Example A',journal:'Fixture journal'};
const upstream={source:'MED',id,title:paper.title,authorString:paper.authors};
const result=(records,extra={})=>({hitCount:records.length,resultList:{result:records},...extra});
async function withFetch(mock,run){
 const former=globalThis.fetch;globalThis.fetch=mock;
 try{await run();}finally{globalThis.fetch=former;}
}

test('Research uses exact PubMed identity from legacy links, Europe PMC MED links and MED labels',async()=>{
 for(const input of [
  'MED: 77777','https://www.ncbi.nlm.nih.gov/pubmed/77777/#abstract',
  'https://ncbi.nlm.nih.gov/pubmed/77777','https://europepmc.org/article/MED/77777',
  'https://www.europepmc.org/article/MED/77777/?source=fixture'
 ]){
  assert.deepEqual(identifyPaper(input),{kind:'PMID',value:id},input);
  assert.equal(buildQuery(input,{type:'trial'}),'EXT_ID:'+id+' AND SRC:MED');
  assert.equal(pubmedQuery(input,{type:'review'}),id+'[UID]');
 }
 for(const input of ['MED:','MED:00077777','https://europepmc.org/article/PMC/77777',
  'https://europepmc.org.example.invalid/article/MED/77777','https://europepmc.org/article/MED/77777/download']){
  assert.equal(identifyPaper(input),null,input);
  assert.throws(()=>buildQuery(input),/complete DOI, PMID/);
 }
 await withFetch(async(url,init)=>{
  assert.equal(url,'/api/research');
  assert.equal(JSON.parse(init.body).term,'https://europepmc.org/article/MED/77777');
  return Response.json(result([upstream]));
 },async()=>assert.equal((await searchPapers('https://europepmc.org/article/MED/77777',{})).papers[0].pmid,id));
});

test('plain text and RIS derive a missing year from valid indexed dates without adding precision',()=>{
 for(const [dates,expected,risDate] of [
  [{year:'bad',date:'2024-02-29'},'2024','2024/02/29/'],
  [{year:'',date:'2023-05'},'2023','2023/05//'],
  [{year:'',date:'1998'},'1998',null],
  [{year:'2002',date:'2003-12-01'},'2002','2003/12/01/'],
  [{year:'0000',date:'2023-02-29'},null,null]
 ]){
  const p={...paper,...dates};
  assert.ok(citation(p).includes('('+ (expected??'date unavailable')+').'));
  const lines=toRIS([p]).split('\r\n');
  assert.deepEqual(lines.filter(l=>l.startsWith('PY  -')),expected?['PY  - '+expected]:[]);
  assert.deepEqual(lines.filter(l=>l.startsWith('DA  -')),risDate?['DA  - '+risDate]:[]);
 }
});

test('already-confirmed retraction warnings follow copied and RIS citations without changing titles or links',()=>{
 const retracted={...paper,doi:'10.1234/fixture',retracted:true};
 const expected='Retracted publication; check the original retraction notice.';
 const copied=citation(retracted);
 assert.ok(copied.includes('['+expected+']'));
 assert.ok(copied.endsWith('https://doi.org/10.1234/fixture'));
 const lines=toRIS([retracted,{...paper,title:'Fictional notice',retracted:false}]).split('\r\n');
 assert.deepEqual(lines.filter(l=>l.startsWith('N1  -')),['N1  - '+expected]);
 assert.deepEqual(lines.filter(l=>l.startsWith('TI  -')),['TI  - '+paper.title,'TI  - Fictional notice']);
 assert.doesNotMatch(citation({...paper,retracted:false}),/Retracted publication/);
});

test('a stale abstract retrieval preserves current verified text, rights, notes and any fresh warning',async()=>{
 const fresh={...paper,notes:'Fictional personal note',collection:'Fictional collection',abstract:'Current verified abstract',
  abstractStatus:'available',abstractSource:'PubMed (NCBI)',abstractRetrievedAt:'2026-12-04T16:00:00.000Z',
  abstractCopyright:'Current rights',retracted:false};
 const older={pmid:id,title:paper.title,abstract:'',abstractStatus:'notIndexed',abstractSource:'PubMed (NCBI)',
  abstractRetrievedAt:'2026-12-03T16:00:00.000Z',abstractCopyright:'',abstractURL:'https://pubmed.ncbi.nlm.nih.gov/'+id+'/',retracted:true};
 const loaded=await loadOriginalAbstract(id,{fetcher:async()=>Response.json(older)});
 assert.deepEqual(applyOriginalAbstract(fresh,loaded),{...fresh,retracted:true});
 const newer={...loaded,abstract:'A newly verified correction',abstractStatus:'available',abstractRetrievedAt:'2026-12-04T16:05:00.000Z',abstractCopyright:'New rights',retracted:false};
 const updated=applyOriginalAbstract({...fresh,retracted:true},newer);
 assert.equal(updated.abstract,'A newly verified correction');
 assert.equal(updated.abstractCopyright,'New rights');
 assert.equal(updated.notes,fresh.notes);
 assert.equal(updated.collection,fresh.collection);
 assert.equal(updated.retracted,true);
});

test('a stale empty next page never publishes zero over a prior list; genuine empty first pages still work',async()=>{
 const empty=result([]);
 for(const hosted of [Response.json(empty),Response.json({error:'Unavailable'},{status:503})]){
  let calls=0;
  await withFetch(async()=>++calls===1?hosted:Response.json(empty),async()=>{
   await assert.rejects(searchPapers('Fictional topic',{},'later-page'),/result list changed.*No result count/);
   assert.equal(calls,2);
  });
 }
 let calls=0;
 await withFetch(async()=>{calls++;return Response.json(empty);},async()=>{
  const initial=await searchPapers('Fictional topic',{});
  assert.equal(initial.total,0);
  await assert.rejects(searchPapers('Fictional topic',{},'ncbi:8'),/result list changed/);
  assert.equal(calls,2);
 });
 await withFetch(async()=>Response.json(result([upstream],{nextCursorMark:'repeated-lookup'})),async()=>{
  const exact=await searchPapers('MED:77777',{});
  assert.equal(exact.total,1);
  assert.equal(exact.nextCursor,null);
 });
});
