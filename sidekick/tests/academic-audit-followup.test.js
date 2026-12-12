import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {formatReference,referenceSections} from '../web/references.js';
import {academicDocumentDefinition,documentWord,documentPDF} from '../src/portfolio-exports.js';
// Expected literals come from the official external examples listed beside each
// fixture, not from a call to another renderer or the current output generator.
const format=(m,style,opts={})=>formatReference(m,style,{metadata:m,...opts});
const hendrick={doi:'10.1037/0000138-014',type:'book-chapter',title:'Measuring love',year:'2019',authors:[{family:'Hendrick',given:'Susan S.'},{family:'Hendrick',given:'Clyde'}],editors:[{family:'Gallagher',given:'Matthew W.'},{family:'Lopez',given:'Shane J.'}],journal:'Positive psychological assessment: A handbook of models and measures',publisher:'American Psychological Association',pages:'219-232'};
test('official APA edited-chapter example has two uninverted editors without a serial comma and an en-dash range',()=>{
 // https://apastyle.apa.org/blog/publisher-locations-in-book-references
 const r=format(hendrick,'apa');assert.equal(r.text,'Hendrick, S. S., & Hendrick, C. (2019). Measuring love. In M. W. Gallagher & S. J. Lopez (Eds.), Positive psychological assessment: A handbook of models and measures (pp. 219–232). American Psychological Association. https://doi.org/10.1037/0000138-014');assert.equal(r.runs.find(x=>x.italic).text,hendrick.journal);assert.equal(hendrick.pages,'219-232');
});
test('APA journal title case uses exact NLM identities and preserves branded/acronym spelling in other titles',()=>{
 // NLM 0022623, 7908150, 0432520, 100968565 plus APA title-case rules.
 const titles=[['Physical therapy','Physical Therapy'],['The Journal of orthopaedic and sports physical therapy','The Journal of Orthopaedic and Sports Physical Therapy'],['British journal of sports medicine','British Journal of Sports Medicine'],['BMC musculoskeletal disorders','BMC Musculoskeletal Disorders'],['eLife and NHS research: WHO works with iPhone','eLife and NHS Research: WHO Works With iPhone']];
 for(const [journal,expected]of titles){const r=format({doi:'10.0000/fixture',type:'journal-article',title:'A source title',authors:[{family:'Example',given:'Alice'}],year:'2025',journal,volume:'7',pages:'e12-e15'},'apa');assert.equal(r.runs.find(x=>x.italic).text,expected);assert.match(r.text,/e12–e15/);}
 const article=format({doi:'10.0000/article',type:'journal-article',title:'NHS and WHO: eLife and iPhone',authors:[{family:'Example',given:'Alice'}],year:'2025',journal:'BMC musculoskeletal disorders',articleNumber:'e12-e15'},'apa');assert.match(article.text,/Article e12-e15/);assert.match(article.text,/NHS and WHO: eLife and iPhone/);
});
test('Leeds authored ebook and chapter match official online templates with explicit example access dates',()=>{
 // https://library.leeds.ac.uk/directory_record/92/e-book-online-or-via-e-book-reader
 const book={type:'book',authors:[{family:'Hollensen',given:'Svend'}],year:'2011',title:'Global marketing: a decision oriented approach',edition:'5',publisherPlace:'Harlow',publisher:'Financial Times Prentice Hall',url:'https://www.vlebooks.com/Product/Index/1999706'};
 assert.equal(format(book,'harvard',{accessDate:'2024-09-04'}).text,'Hollensen, S. 2011. Global marketing: a decision oriented approach. [Online]. 5th ed. Harlow: Financial Times Prentice Hall. [Accessed 4 September 2024]. Available from: https://www.vlebooks.com/Product/Index/1999706');
 // Leeds chapter example, /referencing-examples/9/leeds-harvard/74/book-chapter--in-an-edited-book-
 const chapter={doi:'10.4324/9780203366981',type:'book-chapter',title:'Children’s print culture: tradition and innovation',authors:[{family:'Tilley',given:'Carol L.'}],editors:[{family:'Dafna',given:'L.'}],journal:'Children and advertising policies in the US and beyond',year:'2013',publisherPlace:'London',publisher:'Routledge',pages:'87-94'};
 assert.equal(format(chapter,'harvard',{accessDate:'2020-07-24'}).text,'Tilley, C.L. 2013. Children’s print culture: tradition and innovation. In: Dafna, L. ed. Children and advertising policies in the US and beyond. [Online]. London: Routledge, pp.87-94. [Accessed 24 July 2020]. Available from: https://doi.org/10.4324/9780203366981');
 assert.doesNotMatch(format({...book,url:''},'harvard').text,/\[Online\]|\[Accessed/);assert.match(format(book,'harvard').text,/Accessed: date required/);
});
test('Leeds edited ebook puts Online after the title and before edition/place, while dates remain user supplied',()=>{
 // Same official Leeds ebook template; its edited-book illustration omits
 // [Online], so this expectation follows the explicit template and owner audit.
 const b={doi:'10.0000/edited',type:'edited-book',authors:[],editors:[{family:'Example',given:'Alice'},{family:'Jones',given:'Ben'}],title:'NHS learning',edition:'2',publisherPlace:'Leeds',publisher:'Fictional Press',year:'2025'};
 assert.equal(format(b,'harvard',{accessDate:'2026-12-01'}).text,'Example, A. and Jones, B. eds. 2025. NHS learning. [Online]. 2nd ed. Leeds: Fictional Press. [Accessed 1 December 2026]. Available from: https://doi.org/10.0000/edited');
});
test('AMA official edited-book example keeps eds and title case; chapter title and source metadata stay unchanged',()=>{
 // JAMA Network Open Instructions for Authors, reference example McPhee et al.
 const b={doi:'10.0000/ama-fixture',type:'edited-book',authors:[],editors:[{family:'McPhee',given:'Stephen J.'},{family:'Winker',given:'Margaret A.'},{family:'Rabow',given:'Michael W.'},{family:'Pantilat',given:'Steven Z.'},{family:'Markowitz',given:'Amy J.'}],title:'Care at the close of life: evidence and experience',publisher:'McGraw Hill Medical',year:'2011'};
 assert.match(format(b,'ama').text,/^McPhee SJ, Winker MA, Rabow MW, Pantilat SZ, Markowitz AJ, eds\. Care at the Close of Life: Evidence and Experience\./);
 const c=format(hendrick,'ama');assert.match(c.text,/Measuring love\. In: Gallagher MW, Lopez SJ, eds\. Positive Psychological Assessment: A Handbook of Models and Measures\./);assert.equal(hendrick.title,'Measuring love');assert.match(format({...b,editors:b.editors.slice(0,1),title:'WHO and eLife: iPhone use in the NHS'},'ama').text,/McPhee SJ, ed\. WHO and eLife: iPhone Use in the NHS/);
});
test('all four Word/PDF academic exports use real canonical DOI links with black typography and unchanged layout',async()=>{
 const p={id:'link-fixture',doi:'10.0000/'+('long-segment-'.repeat(15))+'abc(1);NHS',type:'journal-article',title:'Fictional link control',year:'2025',journal:'Physical therapy',authors:[{family:'Example',given:'Alice'}],volume:'7',pages:'31-40'},url='https://doi.org/10.0000/'+('long-segment-'.repeat(15))+'abc(1)%3BNHS';
 for(const style of ['apa','harvard','vancouver','ama']){
  const options={metadata:new Map([[p.doi.toLowerCase(),p]]),accessDates:new Map([[p.doi.toLowerCase(),'2026-12-01']])},sections=referenceSections([p],style,options),r=sections[1];assert.equal(r.runs.filter(x=>x.link).map(x=>x.link).join(''),url);
  const def=academicDocumentDefinition(sections),runs=def.content[1].text||def.content[1].columns[1].text,link=runs.find(r=>r.link);assert.equal(link.link,url);assert.equal(link.color,'#000000');assert.deepEqual(def.pageMargins,[72,72,72,72]);
  const zip=unzipSync(await documentWord(sections,'References')),xml=strFromU8(zip['word/document.xml']),rels=strFromU8(zip['word/_rels/document.xml.rels']);assert.match(xml,/<w:hyperlink /);assert.ok(rels.includes('Target="'+url+'"'));assert.match(xml,/w:color w:val="000000"/);assert.match(xml,/w:u w:val="none"/);assert.ok((await documentPDF(sections,'References')).length>1000);
 }
});
test('untrusted run links cannot create script, arbitrary-site or credential-bearing hyperlink actions',async()=>{
 for(const link of ['javascript:alert(1)','https://example.invalid/','https://evil@doi.org/10.0000/bad','https://doi.org/10.0000/bad?query=1']){const sections=[{kind:'title',text:'References',academicStyle:'apa'},{kind:'reference',text:'Control',runs:[{text:'Control',link}]}],def=academicDocumentDefinition(sections);assert.equal(def.content[1].text[0].link,undefined);const zip=unzipSync(await documentWord(sections,'References'));assert.doesNotMatch(strFromU8(zip['word/document.xml']),/<w:hyperlink /);}
});
