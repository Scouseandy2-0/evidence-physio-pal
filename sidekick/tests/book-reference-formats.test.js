import test from 'node:test';import assert from 'node:assert/strict';
import {formatReference,referenceSections} from '../web/references.js';
import {crossrefPublicationMetadata} from '../worker/crossref.js';
const p={doi:'10.1234/book',title:'Saved book',year:'2024'};
const book={doi:p.doi,title:'Fictional learning methods',type:'book',year:'2024',authors:[{family:'Example',given:'Alice'}],publisher:'Fictional Press',publisherPlace:'Leeds',edition:'2'};
const chapter={...book,type:'book-chapter',title:'Fictional reading skills',journal:'Fictional learning methods',editors:[{family:'Editor',given:'Ben'}],pages:'14-21'};
test('APA book and edited-chapter patterns retain publisher, edition, editor roles and chapter DOI',()=>{
 assert.equal(formatReference(p,'apa',{metadata:book}).text,'Example, A. (2024). Fictional learning methods (2nd ed.). Fictional Press. https://doi.org/10.1234/book');
 assert.equal(formatReference(p,'apa',{metadata:chapter}).text,'Example, A. (2024). Fictional reading skills. In B. Editor (Ed.), Fictional learning methods (2nd ed., pp. 14–21). Fictional Press. https://doi.org/10.1234/book');
 const edited=formatReference(p,'apa',{metadata:{...book,authors:[],editors:chapter.editors}});assert.match(edited.text,/Editor, B. \(Ed.\)\. \(2024\)/);
});
test('Harvard and Vancouver retain known place, AMA omits location, and missing book fields remain explicit',()=>{
 assert.match(formatReference(p,'harvard',{metadata:book}).text,/Leeds: Fictional Press/);
 assert.match(formatReference(p,'vancouver',{metadata:chapter}).text,/In: Editor B, editor/);
 assert.doesNotMatch(formatReference(p,'ama',{metadata:book}).text,/Leeds/);
 const missing=formatReference(p,'harvard',{metadata:{...chapter,publisher:'',publisherPlace:'',editors:[]}});assert.match(missing.text,/Publisher unavailable/);assert.match(missing.notes.join(' '),/editor metadata is missing/);assert.match(missing.notes.join(' '),/publisher place is missing/i);
});
test('Crossref bibliographic fields and ordered reference lists do not invent dates, roles or numbering',()=>{
 const m=crossrefPublicationMetadata({status:'ok','message-type':'work',message:{DOI:p.doi,type:'book-chapter',editor:[{given:'Ben',family:'Editor'}],edition:'2','publisher-location':'Leeds'}},p.doi);assert.equal(m.editors[0].family,'Editor');assert.equal(m.edition,'2');assert.equal(m.publisherPlace,'Leeds');assert.equal(m.date,'');
 const numeric=referenceSections([p],'vancouver',{metadata:new Map([[p.doi,book]])});assert.equal(numeric[1].number,1);assert.match(numeric[1].text,/^Example/);
 const letters=referenceSections([{...p,doi:'10.1234/second',title:'A title'},p],'apa',{metadata:new Map([[p.doi,{...book,authors:[{family:'Aardvark',given:'A'}]}],['10.1234/second',{...book,doi:'10.1234/second',authors:[{family:'Zebra',given:'Z'}]}]])});assert.match(letters[1].text,/^Aardvark/);
});
