import test from 'node:test';
import assert from 'node:assert/strict';
import {crossrefPublicationMetadata} from '../worker/crossref.js';
import {openAlexQuery} from '../worker/openalex.js';
const doi='10.1234/fictional';
const deposited=message=>({status:'ok','message-type':'work',message:{DOI:doi,...message}});
test('Crossref metadata preserves structured names, publication precision and type without claiming access',()=>{
 const m=crossrefPublicationMetadata(deposited({title:['<i>Fictional</i> title'],author:[{family:'van der Meer',given:'Anne-Marie'},{name:'Fictional research group'}],type:'journal-article','container-title':['Journal'],published:{'date-parts':[[2024,2,29]]},volume:'12',issue:'2',page:'14-21',abstract:'Never copied',link:[{URL:'https://paid.invalid'}]}),doi);
 assert.equal(m.title,'Fictional title');assert.equal(m.date,'2024-02-29');assert.equal(m.authors[0].family,'van der Meer');assert.equal(m.authors[1].name,'Fictional research group');assert.deepEqual(m.missing,[]);assert.equal(m.type,'journal-article');assert.equal(m.abstract,undefined);assert.equal(m.fullText,undefined);
 assert.throws(()=>crossrefPublicationMetadata(deposited({DOI:'10.1234/other'}),doi),/match/);
});
test('missing or malformed Crossref metadata stays missing; book chapters are not relabelled journals',()=>{
 const m=crossrefPublicationMetadata(deposited({type:'book-chapter',published:{'date-parts':[[2025,2,29]]},issued:{'date-parts':[[2023]]}}),doi);
 assert.equal(m.type,'book-chapter');assert.equal(m.date,'2023');assert.equal(m.year,'2023');assert.deepEqual(m.missing,['title','authors']);
 assert.equal(crossrefPublicationMetadata(deposited({}),doi).date,'');
 const long=crossrefPublicationMetadata(deposited({author:Array.from({length:101},()=>({family:'Fictional'}))}),doi);assert.equal(long.authors.length,100);assert.equal(long.authorsTruncated,true);
});
test('OpenAlex supports only honest shared filters and exact DOI bypasses discovery filters',()=>{
 const q=openAlexQuery('shoulder',{openAccess:true,years:'2',sort:'newest'},new Date('2026-12-11T12:00:00Z'));
 assert.equal(q.url.searchParams.get('filter'),'open_access.is_oa:true,from_publication_date:2024-12-11,to_publication_date:2026-12-11');assert.equal(q.url.searchParams.get('sort'),'publication_date:desc');assert.equal(q.url.searchParams.get('per_page'),'8');
 assert.equal(openAlexQuery(doi,{years:'5'}).url.searchParams.get('filter'),'doi:'+doi);
 assert.throws(()=>openAlexQuery('shoulder',{type:'trial'}),/supports/);assert.throws(()=>openAlexQuery('shoulder',{years:'2000,evil:true'}),/supports/);assert.throws(()=>openAlexQuery('shoulder',{openAccess:'true'}),/supports/);
});
