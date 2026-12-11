import test from 'node:test';import assert from 'node:assert/strict';
import {toRIS} from '../web/research.js';import {referenceManagerRecords} from '../web/references.js';
const paper={id:'DOI:10.1234/chapter',doi:'10.1234/chapter',title:'Fictional chapter',journal:'Book title',authorList:['Saved author']};
test('reference manager exports retain deposited type without treating chapters, books or datasets as journals',()=>{
 for(const [type,tag]of [['book-chapter','CHAP'],['book','BOOK'],['dataset','DATA'],['posted-content','MANSCPT'],['proceedings-article','CPAPER'],['unknown-type','GEN']]){
  const output=toRIS([{...paper,types:[type],publisher:'Fictional Publisher'}]);assert.match(output,new RegExp('^TY  - '+tag));assert.match(output,/DO  - 10.1234\/chapter/);assert.match(output,/ER  - /);if(type==='book-chapter'){assert.match(output,/T2  - Book title/);assert.doesNotMatch(output,/JO  - /);}
 }
});
test('DOI-matched enrichment is export-only, preserves structured names and ignores mismatches',()=>{
 const metadata=new Map([[paper.doi,{doi:paper.doi,type:'book-chapter',title:'Deposited chapter',journal:'Fictional source book',publisher:'Fictional Press',authors:[{family:'van der Meer',given:'Anne-Marie'}],date:'2024-09',year:'2024'}]]);
 const before=JSON.stringify(paper);const result=referenceManagerRecords([paper],metadata);assert.equal(JSON.stringify(paper),before);assert.equal(result[0].authorList[0],'van der Meer, Anne-Marie');const ris=toRIS(result);assert.match(ris,/TY  - CHAP/);assert.match(ris,/PB  - Fictional Press/);assert.match(ris,/DA  - 2024\/09\//);
 metadata.get(paper.doi).doi='10.1234/other';assert.deepEqual(referenceManagerRecords([paper],metadata),[paper]);
});
