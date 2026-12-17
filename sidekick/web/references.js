import {formatCtrReference,ctrReferenceList,ctrWebLink,ctrDOI,ctrKey} from './harvard-ctr.js';
import {actualAccessDate} from './reference-safety.js';
export {actualAccessDate} from './reference-safety.js';
import {plain,doiURL,citation,safeURL} from './research.js';
export const referenceStyles={'harvard-ctr':'Harvard (Cite Them Right)',harvard:'Harvard · Leeds variant',apa:'APA 7th edition',vancouver:'Vancouver · six-author variant',ama:'AMA 11th edition'};
// The fifth style is visible only in an explicitly prepared private review page.
export const availableReferenceStyles=(privateReview=false)=>Object.fromEntries(Object.entries(referenceStyles).filter(([id])=>id!=='harvard-ctr'||privateReview===true));
const key='physiosidekick.reference-style.v1';
const text=v=>typeof v==='string'?plain(v).slice(0,2000):'';
export function preferredReferenceStyle(storage){try{const s=storage.getItem(key);return Object.hasOwn(referenceStyles,s)?s:'harvard';}catch{return 'harvard';}}
export function rememberReferenceStyle(storage,style){if(!Object.hasOwn(referenceStyles,style))return false;try{storage.setItem(key,style);return storage.getItem(key)===style;}catch{return false;}}
const sentence=s=>/[.!?]$/.test(s)?s:s+'.';
const terminated=s=>/[.!?]$/.test(s)?'':'.';
const matchedMetadata=(p,m)=>m&&doiURL(p.doi)&&m.doi?.toLowerCase()===p.doi.toLowerCase();
// Matching DOI is not proof that an OpenAlex byline is complete. Never
// clear a saved explicit truncation warning with unrelated or unknown metadata.
const uncertainAuthors=(p,m)=>p.authorsTruncated===true||m.authorsTruncated===true||
 !!(p.openAlexURL&&!(m!==p&&matchedMetadata(p,m)&&m.authorsTruncated===false&&
    Array.isArray(m.authors)&&m.authors.length&&m.authors.every(a=>a&&(a.name||a.family&&a.given))));
const shortenedCitationNote='Different publications have the same shortened author/year citation. Resolve this against the complete assignment; no disambiguation rule was invented.';
const accessNote='For an online Leeds Harvard reference, enter the date you actually accessed the source; the app does not infer it from retrieval or export time.';
export function publicationWarnings(p,m={}) {
 const notes=[];
 if(p.retracted===true)notes.push('WARNING: This source is marked retracted by a research index; check the notice before using it.');
 for(const n of [...(Array.isArray(m.publicationNotices)?m.publicationNotices:[]),...(Array.isArray(m.notices)?m.notices:[])]){
  const label=({retraction:'Retraction',withdrawal:'Withdrawal',concern:'Expression of concern',correction:'Correction',reinstatement:'Reinstatement'})[n?.kind];
  if(label&&doiURL(n.doi))notes.push('WARNING: '+label+' notice indexed by Crossref: '+doiURL(n.doi)+'. Review the notice and publisher record.');
 }
 return [...new Set(notes)];
}
function referenceChecks(p,m,style) {
 const notes=publicationWarnings(p,m);
 if(m.publicationNoticesIncomplete)notes.push('Some publication-status records could not be retained or interpreted. Check the publisher.');
 if(uncertainAuthors(p,m))notes.push('The author list is truncated or may be incomplete. Verify the complete byline before submitting.');
 if(m.editorsTruncated)notes.push('The provider editor list was truncated; retrieve all editor names.');
 if([...(Array.isArray(m.authors)?m.authors:[]),...(Array.isArray(m.editors)?m.editors:[])].some(a=>a?.family&&!a.given&&!a.name))notes.push('Some personal names have incomplete given-name metadata. Confirm the full byline or legitimate single-name author before submission.');
 if(style==='apa')notes.push('Check APA sentence case: retain proper nouns and abbreviations, and capitalise the first word of the title and subtitle. Indexed capitalisation is preserved because proper nouns cannot be inferred safely.');
 if(['apa','harvard'].includes(style))notes.push('Same-author/same-year letters are scoped to the selected list. Match every letter and in-text citation to your complete assignment; ambiguous et al. citations still need review.');
 return notes;
}
function onlineHarvard(m,notes) {
 if(m.readingMedium==='print'||m.mediumDeclared&&!m.readingMedium)return '';
 const url=doiURL(m.doi)||(typeof m.url==='string'?safeURL(m.url):null);
 if(!url)return '';
 const date=actualAccessDate(m.accessDate);
 if(!date)notes.push(accessNote);
 return ' [Accessed'+(date?' '+date:': date required')+']. Available from: '+url;
}

const initials=(given,dotted)=>text(given).split(/\s+/u).filter(Boolean).map(word=>word.split('-').filter(Boolean).map(v=>[...v][0].toUpperCase()+(dotted?'.':'')).join(dotted?'-':'')).join(dotted?' ':'');
export function formatReference(p,style='harvard',options={}){
 if(style==='harvard-ctr'){const m=matchedMetadata(p,options.metadata)?options.metadata:p;return formatCtrReference({...m,retracted:p.retracted===true||m.retracted===true,authorsTruncated:uncertainAuthors(p,m)},options);}
 const result=baseFormatReference(p,style,options),m=matchedMetadata(p,options.metadata)?options.metadata:p;
 return linkReferenceDOI(identifyRetraction(result,p,m),m);
}
// Single-item clipboard flow only. This read-medium choice is transient and not
// paper metadata. The list/export path and explicit private CTR gates are unchanged.
export function planSingleReferenceCopy(p,style,options={}){
 const {readingMedium, ...rest}=options;
 const initial=formatReference(p,style,rest),mediumApplicable=style==='harvard'&&initial.type==='journal-article';
 if(!mediumApplicable)return {formatted:initial,mediumApplicable,showDate:['harvard','harvard-ctr'].includes(style),hold:initial.canExport===false?'reference':style==='harvard'&&!actualAccessDate(rest.accessDate)?'date':null};
 const selected=['online','print'].includes(readingMedium)?readingMedium:'';
 const formatted=formatReference(p,style,{...rest,readingMedium:selected});
 const m=matchedMetadata(p,rest.metadata)?rest.metadata:p;
 const locator=doiURL(m.doi)||safeURL(m.url||p.url||p.recordURL||'');
 const hold=!selected?'medium':formatted.canExport===false?'reference':selected==='online'&&!locator?'locator':selected==='online'&&!actualAccessDate(rest.accessDate)?'date':null;
 return {formatted,mediumApplicable,showDate:selected==='online',hold};
}
function baseFormatReference(p,style='harvard',{metadata,number=1,yearSuffix='',accessDate,readingMedium}={}){
 if(!Object.hasOwn(referenceStyles,style))throw Error('Choose a supported referencing style.');
 if(!Number.isInteger(number)||number<1||number>9999)throw Error('Use a reference number from 1 to 9999.');
 if(!/^[a-z]{0,3}$/.test(yearSuffix))throw Error('Invalid year suffix.');
 const verified=matchedMetadata(p,metadata);
 const sourceMetadata=verified?metadata:p;
 const m={...sourceMetadata,url:sourceMetadata.url||p.url||p.recordURL,accessDate:accessDate||'',yearSuffix,mediumDeclared:readingMedium!==undefined,readingMedium:['online','print'].includes(readingMedium)?readingMedium:''}, indexedType=Array.isArray(p.types)?p.types.find(v=>/book|chapter|dataset|dissertation|proceeding|preprint/i.test(v)):'', type=text(m.type)||text(indexedType)||'journal-article', notes=referenceChecks(p,m,style);
 if(['book','monograph','edited-book','book-chapter','book-section'].includes(type))return formatBookReference(p,m,type,style,number,verified);
 const title=text(m.title), indexedJournal=text(m.journal).replace(/\.$/,''), journal=style==='apa'?apaJournalTitle(indexedJournal,m.year):indexedJournal, year=/^[1-9]\d{3}$/.test(String(m.year))?String(m.year)+(m.yearSuffix||''):'n.d.';
 const structured=verified&&Array.isArray(m.authors)&&m.authors.length>0&&m.authors.every(a=>a.name||a.family);
 const names=structured?m.authors:[], fallback=Array.isArray(p.authorList)?p.authorList.map(text).filter(Boolean):text(p.authors)?[text(p.authors)]:[];
 if(!structured&&fallback.length)notes.push('Author names are copied as indexed. Check surname order and initials against the source; this app has not guessed them.');
 if(!names.length&&!fallback.length)notes.push('Author information is missing.');
 if(!title)notes.push('The title is missing.');if(year==='n.d.')notes.push('The publication date is missing.');if(!journal)notes.push('The journal title is missing.');
 if(type!=='journal-article')return {text:citation(p),runs:[{text:citation(p)}],inText:'',notes:[...notes,`This record is ${type}. These journal templates do not format it; use its original metadata in a reference manager.`],complete:false,type};
 const dotted=['apa','harvard'].includes(style);
 let authors=names.map(a=>a.name?text(a.name):text(a.family)+(a.given?(dotted?', ':' ')+(style==='harvard'?initials(a.given,true).replaceAll(' ',''):style==='vancouver'?[...initials(a.given,false)].slice(0,2).join(''):initials(a.given,dotted)):''));
 if(!structured)authors=fallback;
 if(style==='apa'&&authors.length>20)authors=[...authors.slice(0,19),'…',authors.at(-1)];
 else if(style==='vancouver'&&authors.length>6)authors=[...authors.slice(0,6),'et al.'];
 else if(style==='ama'&&authors.length>6)authors=[...authors.slice(0,3),'et al'];
 const join=list=>style==='apa'&&list.length>1&&!list.includes('…')?list.slice(0,-1).join(', ')+', & '+list.at(-1):style==='harvard'&&list.length>1?list.slice(0,-1).join(', ')+' and '+list.at(-1):style==='apa'&&list.includes('…')?list.slice(0,-2).join(', ')+', … '+list.at(-1):list.join(', ');
 const authorText=join(authors), volume=text(m.volume), issue=text(m.issue), pages=text(m.pages)||text(m.articleNumber), doi=doiURL(m.doi), runs=[];
 const add=(s,italic=false)=>{if(s)runs.push({text:s,...(italic?{italic:true}:{})});};
 if(style==='apa'){
  add((authorText?sentence(authorText)+' ':'')+'('+year+'). '+sentence(title||'[Title unavailable]')+' ');add(journal||'[Journal unavailable]',true);if(volume){add(', ');add(volume,true);}if(issue)add('('+issue+')');if(pages)add(', '+(!m.pages&&m.articleNumber?'Article ':'')+(m.pages?apaPageRange(pages):pages));add('.'+(doi?' '+doi:''));
 }else if(style==='harvard'){
  add((authorText?authorText+' ':'')+year+'. '+sentence(title||'[Title unavailable]')+' ');add(journal||'[Journal unavailable]',true);add('.'+((m.readingMedium==='online'||!m.mediumDeclared&&doi)&&safeURL(m.url||doi)?' [Online].':''));if(!m.readingMedium)notes.push('Confirm whether you used the printed or online version; an indexed link does not establish what you read.');if(volume)add(' '+volume);if(issue)add('('+issue+')');if(pages)add(', '+(!m.pages&&m.articleNumber?'article no: '+pages+' [no pagination]':(/[–-]/.test(pages)?'pp.':'p.')+pages));add('.'+onlineHarvard(m,notes));notes.push('Harvard conventions vary. This uses the Leeds journal pattern.');
 }else{
  const shortened=verifiedJournalAbbreviation(m.journal,m.year)?.abbreviation||'';add((authorText?sentence(authorText)+' ':'')+sentence(title||'[Title unavailable]')+' ');add(shortened||journal||'[Journal unavailable]',style==='ama');add('. '+year);if(volume)add(';'+volume);if(issue)add('('+issue+')');if(pages)add(':'+pages);add('.'+(doi?(style==='ama'?' doi:'+m.doi:' doi: '+m.doi):''));if(!shortened)notes.push('Journal abbreviation has not been verified. The full indexed title is retained; check the NLM journal abbreviation.');
 }
 let inText='';const family=names.map(a=>text(a.name)||text(a.family));
 if(style==='vancouver'){inText='['+number+']';notes.push('Match this number to the first-citation order in your document.');}else if(style==='ama'){inText=String(number).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);notes.push('Match this number to the first-citation order in your document.');}
 else if(family.length)inText='('+(family.length>2?family[0]+' et al.':family.join(style==='apa'?' & ':' and '))+', '+year+')';
 else notes.push('In-text author citation is unavailable until surname metadata is verified.');
 return {text:runs.map(r=>r.text).join(''),runs,inText,notes,complete:!notes.length,type};
}
function formatBookReference(p,m,type,style,number,verified){
 const chapter=['book-chapter','book-section'].includes(type),notes=referenceChecks(p,m,style);
 const authors=Array.isArray(m.authors)?m.authors.filter(a=>a&&typeof a==='object'&&(a.family||a.name)):[];
 const editors=Array.isArray(m.editors)?m.editors.filter(a=>a&&typeof a==='object'&&(a.family||a.name)):[];
 const people=authors.length?authors:chapter?[]:editors;
 const dotted=['apa','harvard'].includes(style),name=a=>text(a.name)||text(a.family)+(a.given?(dotted?', ':' ')+(style==='harvard'?initials(a.given,true).replaceAll(' ',''):style==='vancouver'?[...initials(a.given,false)].slice(0,2).join(''):initials(a.given,dotted)):'');
 let listed=people.map(name);if(style==='apa'&&listed.length>20)listed=[...listed.slice(0,19),'…',listed.at(-1)];if(style==='vancouver'&&listed.length>6)listed=[...listed.slice(0,6),'et al.'];if(style==='ama'&&listed.length>6)listed=[...listed.slice(0,3),'et al'];
 const join=names=>style==='apa'&&names.includes('…')?names.slice(0,-2).join(', ')+', … '+names.at(-1):['apa','harvard'].includes(style)&&names.length>1?names.slice(0,-1).join(', ')+(style==='apa'?', & ':' and ')+names.at(-1):names.join(', ');
 const indexedTitle=text(m.title)||'[Title unavailable]',indexedContainer=text(m.journal)||'[Book title unavailable]',title=style==='ama'&&!chapter?capitaliseTitleWords(indexedTitle,'ama'):indexedTitle,container=style==='ama'?capitaliseTitleWords(indexedContainer,'ama'):indexedContainer,publisher=text(m.publisher)||'[Publisher unavailable]',place=text(m.publisherPlace)||'[Place unavailable]',pages=style==='apa'?apaPageRange(text(m.pages)):text(m.pages),doi=doiURL(m.doi),year=/^[1-9]\d{3}$/.test(String(m.year))?String(m.year)+(m.yearSuffix||''):'n.d.';
 const ed=text(m.edition),match=/^(\d{1,2})(?:st|nd|rd|th)?(?:\s+(?:ed\.?|edition))?$/i.exec(ed),n=match?Number(match[1]):null;
 const ordinal=n?String(n)+(n%100>=11&&n%100<=13?'th':n%10===1?'st':n%10===2?'nd':n%10===3?'rd':'th'):'';
 const edition=ed&&n!==1?(ordinal?ordinal+' ed.':/\bed\.?$/i.test(ed)?sentence(ed):ed+' ed.'):'';
 if(!verified)notes.push('Book metadata has not been verified against an exact DOI.');
 if(!people.length)notes.push('Author or whole-book editor metadata is missing; names have not been inferred.');
 if(!m.title)notes.push('The title is missing.');if(!m.publisher)notes.push('The publisher is missing.');if(year==='n.d.')notes.push('The publication year is missing.');
 if(chapter&&!m.journal)notes.push('The containing book title is missing.');if(chapter&&!editors.length)notes.push('The book editor metadata is missing.');if(chapter&&!pages)notes.push('The chapter page range is missing.');
 if(['harvard','vancouver'].includes(style)&&!m.publisherPlace)notes.push('The publisher place is missing.');
 const runs=[],add=(value,italic=false)=>{if(value)runs.push({text:value,...(italic?{italic:true}:{})});};
 const role=!chapter&&!authors.length&&editors.length?(style==='apa'?' ('+(editors.length===1?'Ed.':'Eds.')+')':style==='harvard'?(editors.length===1?' ed.':' eds.'):style==='ama'?(editors.length===1?', ed.':', eds.'):(editors.length===1?', editor':', editors')):'';
 const by=join(listed)+role;
 if(style==='apa'){
  add((by?sentence(by)+' ':'')+'('+year+'). ');
  if(chapter){add(sentence(title)+' In ');const names=editors.map(a=>text(a.name)||[initials(a.given,true),text(a.family)].filter(Boolean).join(' '));add((names.length===2?names.join(' & '):names.length?join(names):'[Editors unavailable]')+' ('+(names.length===1?'Ed.':'Eds.')+'), ');const detail=[edition,pages?'pp. '+pages:''].filter(Boolean).join(', ');add(detail?container.replace(/\.$/,''):container,true);if(detail)add(' ('+detail+')');add((detail?'.':terminated(container))+' ');}
  else{add(edition?title.replace(/\.$/,''):title,true);if(edition)add(' ('+edition+')');add((edition?'.':terminated(title))+' ');}
  add(sentence(publisher)+(doi?' '+doi:''));
 }else if(style==='harvard'){
  add((by?by+' ':'')+year+'. ');if(chapter){add(sentence(title)+' In: '+(editors.length?join(editors.map(name)):'[Editors unavailable]')+(editors.length===1?' ed. ':' eds. '));add(container,true);add(terminated(container)+(doi||safeURL(m.url)?' [Online]. ':' '));}else{add(title,true);add(terminated(title)+(doi||safeURL(m.url)?' [Online]. ':' '));}if(edition)add(edition+' ');add(place+': '+publisher.replace(/\.$/,'')+(chapter&&pages?', pp.'+pages:'')+'.');add(onlineHarvard(m,notes));
 }else if(style==='vancouver'){
  add((by?sentence(by)+' ':'')+sentence(title)+' ');if(chapter){add('In: '+(editors.length?join(editors.map(name)):'[Editors unavailable]')+(editors.length===1?', editor. ':', editors. ')+sentence(container)+' ');}if(edition)add(edition+' ');add(place+': '+publisher.replace(/\.$/,'')+'; '+year+'.');if(chapter&&pages)add(' p. '+sentence(pages));if(doi)add(' doi: '+m.doi);
 }else{
  add(by?sentence(by)+' ':'');if(chapter){add(sentence(title)+' In: '+(editors.length?join(editors.map(name)):'[Editors unavailable]')+(editors.length===1?', ed. ':', eds. '));add(container,true);}else add(title,true);add(terminated(chapter?container:title)+' ');if(edition)add(edition+' ');add(publisher.replace(/\.$/,'')+'; '+year+(chapter&&pages?':'+pages:'')+'.'+(doi?' doi:'+m.doi:''));
 }
 const family=people.map(a=>text(a.name)||text(a.family));let inText='';
 if(style==='vancouver')inText='['+number+']';else if(style==='ama')inText=String(number).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);else if(family.length)inText='('+(family.length>2?family[0]+' et al.':family.join(style==='apa'?' & ':' and '))+', '+year+')';
 notes.push(chapter?'Check that this is a chapter in an edited book. For a chapter of a wholly authored book, follow the whole-book convention.':'Check the edition and year against the book’s title/copyright page.');
 if(style==='ama')notes.push('Check AMA book title case against the title page; existing acronyms and mixed-case proper names are preserved, and uncertain source capitalisation still needs review.');
 if(style==='harvard')notes.push('Harvard conventions vary; this uses the Leeds pattern.');if(['ama','vancouver'].includes(style))notes.push('Match the citation number to first-citation order in your document.');
 return {text:runs.map(r=>r.text).join(''),runs,inText,notes,complete:false,type};
}

// Exact titles from NLM Catalog; no guessed abbreviations or fuzzy matches.
const nlmCatalog=[
 {titles:['Physical therapy','Physical therapy & rehabilitation journal'],apaTitles:['Physical Therapy','Physical Therapy & Rehabilitation Journal'],abbreviation:'Phys Ther',id:'0022623',since:1964},
 {titles:['The Journal of orthopaedic and sports physical therapy'],apaTitles:['The Journal of Orthopaedic and Sports Physical Therapy'],abbreviation:'J Orthop Sports Phys Ther',id:'7908150',since:1979},
 {titles:['British journal of sports medicine'],apaTitles:['British Journal of Sports Medicine'],abbreviation:'Br J Sports Med',id:'0432520',since:1969},
 {titles:['BMC musculoskeletal disorders'],apaTitles:['BMC Musculoskeletal Disorders'],abbreviation:'BMC Musculoskelet Disord',id:'100968565',since:2000}
];
const titleKey=v=>text(v).normalize('NFC').replace(/\.$/,'').replace(/\s+/g,' ').trim().toLocaleLowerCase('en');
export function verifiedJournalAbbreviation(journal,year){
 const found=nlmCatalog.find(r=>r.titles.some(t=>titleKey(t)===titleKey(journal))&&Number(year)>=r.since);
 return found?{abbreviation:found.abbreviation,url:'https://www.ncbi.nlm.nih.gov/nlmcatalog/'+found.id,checkedOn:'2026-12-12'}:null;
}
// Raise only all-lowercase words: never lowercase acronyms, brand spellings or
// existing proper-name capitals. Source-specific/non-English judgement remains explicit.
const titleMinor={apa:new Set('a an the and as but for if nor or so yet at by in of off on per to up via de del da di van von'.split(' ')),ama:new Set('a an the and as but for if nor or so yet at by in of off on per to up via about above across after against along among around before behind below beneath beside between beyond despite down during except from inside into like near onto opposite outside over past since through throughout toward towards under underneath unlike until upon versus with within without de del da di van von'.split(' '))};
function capitaliseTitleWords(value,style){return value.replace(/\p{L}[\p{L}\p{M}\p{N}'’]*/gu,(word,at)=>{
 if(word!==word.toLocaleLowerCase('en'))return word;
 const before=value.slice(0,at),first=!/\p{L}/u.test(before)||/[:—.!?]\s*$/u.test(before);
 if(!first&&titleMinor[style].has(word))return word;
 const initial=word[0].toUpperCase();return initial.length===1?initial+word.slice(1):word;
});}
function apaJournalTitle(journal,year){const found=nlmCatalog.find(r=>r.titles.some(t=>titleKey(t)===titleKey(journal))&&Number(year)>=r.since);return found?found.apaTitles[found.titles.findIndex(t=>titleKey(t)===titleKey(journal))]:capitaliseTitleWords(journal,'apa');}
const apaPageRange=pages=>pages.replace(/(\d)\s*[-‐‑‒–]\s*(?=[A-Za-z]?\d)/g,'$1–');
function linkReferenceDOI(row,m){
 const target=doiURL(m.doi);if(!target)return row;
 const display=row.text.includes(target)?target:row.text.includes(m.doi)?m.doi:null;if(!display)return row;
 const start=row.text.lastIndexOf(display),end=start+display.length;let cursor=0;
 const runs=row.runs.flatMap(run=>{const lo=cursor,hi=cursor+run.text.length;cursor=hi;if(hi<=start||lo>=end)return [run];const parts=[];if(lo<start)parts.push({...run,text:run.text.slice(0,start-lo)});parts.push({...run,text:run.text.slice(Math.max(0,start-lo),Math.min(run.text.length,end-lo)),link:target});if(hi>end)parts.push({...run,text:run.text.slice(end-lo)});return parts;});
 return {...row,runs};
}
export function academicReferenceLayout(style,count=1){
 if(!Object.hasOwn(referenceStyles,style))throw Error('Unknown academic reference style.');
 const numeric=['vancouver','ama'].includes(style);
 return {font:'Liberation Serif',fontSize:12,margin:72,hanging:36,numeric,numberIndent:Math.max(24,String(Math.max(1,count)).length*6+12),lineMultiple:style==='apa'?2:['harvard','harvard-ctr'].includes(style)?1.5:1.15,spaceAfter:style==='apa'?0:6,titleSize:style==='apa'?12:14,titleAlignment:style==='apa'?'center':'left'};
}
export const referenceKey=p=>p.ctrManual===true?ctrKey(p):doiURL(p.doi)?p.doi.toLowerCase():p.id||p.pmid||p.title;
const effectiveMetadata=(p,options)=>{const m=options.metadata?.get(p.doi?.toLowerCase());return matchedMetadata(p,m)?m:p;};
const byline=(p,options)=>{
 const m=effectiveMetadata(p,options),role=m.authors?.length?'author':'editor',names=role==='author'?m.authors:m.editors;
 const editorByline=role!=='editor'||['book','monograph','edited-book'].includes(m.type);
 const complete=editorByline&&matchedMetadata(p,m)&&Array.isArray(names)&&names.length>0&&names.every(a=>a&&(a.name||a.family&&a.given))&&!uncertainAuthors(p,m)&&!m.editorsTruncated;
 return {role,names:Array.isArray(names)&&names.length&&names.every(a=>a&&(a.family||a.name))?names.map(a=>[text(a.family)||text(a.name),text(a.given)].map(s=>s.normalize('NFC').trim()).join(' ')):Array.isArray(p.authorList)?p.authorList.map(text):[text(p.authors)||text(p.title)],complete};
};
const suffixAt=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(97+(i-1)%26)+s;return s;};
function identifyRetraction(row,p,m){
 if(!(p.retracted===true||m.publicationNotices?.some(n=>n.kind==='retraction')))return row;
 const title=text(m.title).replace(/\.$/,''),marker=m.publicationNotices?.some(n=>n.kind==='reinstatement')?' [Retraction and reinstatement notices; verify status]':row.type==='journal-article'?' [Retracted article]':' [Retracted source]';let done=false;
 const runs=row.runs.flatMap(run=>{const at=title?run.text.toLocaleLowerCase('en').indexOf(title.toLocaleLowerCase('en')):-1;if(done||at<0)return [run];done=true;return [{...run,text:run.text.slice(0,at+title.length)},{text:marker},{...run,text:run.text.slice(at+title.length)}];});
 if(!done)runs.push({text:marker});return {...row,runs,text:runs.map(r=>r.text).join('')};
}
export function referenceListEntries(papers,style,options={}) {
 if(!Array.isArray(papers)||!papers.length)throw Error('Select at least one paper before exporting references.');
 if(!Object.hasOwn(referenceStyles,style))throw Error('Choose a supported referencing style.');
 if(style==='harvard-ctr')return ctrReferenceList(papers.map(p=>{const m=effectiveMetadata(p,options);return {...m,retracted:p.retracted===true||m.retracted===true,authorsTruncated:uncertainAuthors(p,m)};}),options);
 const rows=papers.map((p,index)=>({p,index,key:referenceKey(p),by:byline(p,options),m:effectiveMetadata(p,options),suffix:'',issues:[]})),compare=(a,b)=>a.localeCompare(b,'en',{sensitivity:'variant'});
 if(['harvard','apa'].includes(style))rows.sort((a,b)=>{
  for(let i=0;i<Math.max(a.by.names.length,b.by.names.length);i++){if(i>=a.by.names.length)return -1;if(i>=b.by.names.length)return 1;const c=compare(a.by.names[i],b.by.names[i]);if(c)return c;}
  return compare(String(a.m.year||''),String(b.m.year||''))||compare(text(a.m.title).replace(/^(?:a|an|the)\s+/i,''),text(b.m.title).replace(/^(?:a|an|the)\s+/i,''));
 });
 if(['harvard','apa'].includes(style)){
  const groups=new Map();
  for(const r of rows){if(!r.by.complete||!/^\d{4}$/.test(String(r.m.year)))continue;const key=JSON.stringify([r.by.role,r.by.names,r.m.year]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
  for(const group of groups.values())if(group.length>1){
   const unique=new Set(group.map(r=>titleKey(r.m.title))),ids=new Set(group.map(r=>r.key));
   if(unique.size===group.length&&ids.size===group.length&&group.every(r=>text(r.m.title))&&!rows.some(r=>!r.by.complete&&String(r.m.year)===String(group[0].m.year)&&titleKey(r.by.names[0])===titleKey(group[0].by.names[0])))group.forEach((r,i)=>r.suffix=suffixAt(i));
   else group.forEach(r=>r.issues.push('Year letters cannot be assigned safely to duplicate, indistinguishable or potentially matching incomplete bylines. Resolve these in the complete assignment.'));
  }
 }
 const formattedRows=rows.map((r,i)=>{
  const mediumApplicable=style==='harvard'&&!/book|chapter|dataset|dissertation|proceeding|preprint/i.test(r.m.type||r.p.types?.join(' ')||''),medium=options.readingMedia instanceof Map?(options.readingMedia.get(r.key)||''):undefined,mediumRequired=mediumApplicable&&options.readingMedia instanceof Map&&!['online','print'].includes(medium);
  const date=options.accessDates?.get(r.key),formatted=formatReference(r.p,style,{metadata:options.metadata?.get(r.p.doi?.toLowerCase()),number:i+1,yearSuffix:r.suffix,accessDate:date,readingMedium:mediumApplicable?medium:undefined});
  const result=formatted;
  return {number:i+1,key:r.key,inputIndex:r.index,yearSuffix:r.suffix,mediumApplicable,mediumRequired,...result,notes:[...result.notes,...r.issues],journalVerification:['ama','vancouver'].includes(style)?verifiedJournalAbbreviation(r.m.journal,r.m.year):null,accessDateRequired:style==='harvard'&&!mediumRequired&&options.readingMedia?.get(r.key)!=='print'&&Boolean(doiURL(r.m.doi)||safeURL(r.m.url||r.p.url||r.p.recordURL||''))&&!actualAccessDate(date)};
 });
 if(['harvard','apa'].includes(style)){const groups=new Map();for(const row of formattedRows)if(row.inText){const key=row.inText.normalize('NFC');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}for(const group of groups.values())if(new Set(group.map(r=>r.key)).size>1)for(const row of group)row.notes.push(shortenedCitationNote);}
 return formattedRows;
}
const isGuidance=n=>/^(?:Check APA sentence case|Check AMA book title case|Same-author\/same-year|Harvard conventions|Match (?:this|the citation).*number|Check (?:that this|the edition))/.test(n);
export function referenceReview(papers,style,options={}){
 let entries=referenceListEntries(papers,options.managerTransfer&&style==='harvard-ctr'?'harvard':style,options);
 if(options.managerTransfer)entries=entries.map(r=>({...r,text:text(effectiveMetadata(papers[r.inputIndex],options).title)||r.text,yearSuffix:'',inText:'',journalVerification:null,notes:r.notes.filter(n=>!isGuidance(n)&&n!==accessNote&&n!==shortenedCitationNote&&!n.startsWith('Journal abbreviation has not been verified')&&!n.includes('These journal templates do not format it')&&!n.startsWith('Year letters cannot be assigned safely')),accessDateRequired:false,mediumRequired:false}));
 const guidance=options.managerTransfer?['RIS transfers source metadata, not an assignment-ready citation style. Choose your style and resolve complete-assignment citations in Zotero, EndNote or Mendeley; check imported author/editor roles and notes.']:[...new Set(entries.flatMap(r=>r.notes.filter(isGuidance)))];
 if(!options.managerTransfer&&['apa','harvard','harvard-ctr'].includes(style))guidance.unshift('Year letters and in-text citations must match your complete assignment. Letters here apply only to this selected list; no assignment-wide citation fields are created.');
 if(style==='harvard-ctr'&&!options.managerTransfer)guidance.unshift('Private Cite Them Right review. Conditional university profiles require explicit acceptance; held formats cannot be exported. Check your assignment requirements.');
 return {style,entries:entries.map(r=>({...r,issues:r.notes.filter(n=>!isGuidance(n)),flagged:r.notes.some(n=>!isGuidance(n))})),guidance,missingReadingMedia:entries.filter(r=>r.mediumRequired).map(r=>r.key),missingAccessDates:entries.filter(r=>r.accessDateRequired).map(r=>r.key)};
}
export function referenceSections(papers,style,options={}) {
 const review=referenceReview(papers,style,options);
 if(style==='harvard-ctr'&&review.entries.some(r=>!r.canExport))throw Error('Resolve or exclude held references and explicitly review conditional profiles and publication notices before exporting.');
 if(review.missingReadingMedia.length)throw Error('Confirm the printed or online version you actually used for every included Leeds Harvard journal source before exporting.');
 if(review.missingAccessDates.length)throw Error('Enter the actual access date for every included online Leeds Harvard source before exporting.');
 const sections=[{kind:'title',text:'References',academicStyle:style}];
 for(const r of review.entries)sections.push({kind:'reference',academicStyle:style,text:r.text,runs:r.runs,...(['ama','vancouver'].includes(style)?{number:r.number}:{})});
 return sections;
}
export function referenceVerificationSections(papers,style,options={}){
 const review=referenceReview(papers,style,options),sections=[{kind:'title',text:'Reference verification report',referenceStyle:style},{kind:'text',text:'PhysioSidekick · '+(options.managerTransfer?'Structured RIS metadata':referenceStyles[style])},{kind:'text',text:'Formatting and metadata checks only. This report does not certify submission readiness, source reliability or full-text entitlement.'}];
 for(const text of review.guidance)sections.push({kind:'text',text});
 for(const p of options.excludedPapers||[]){if(p.retracted||[...(p.notices||[]),...(p.publicationNotices||[])].some(n=>n.kind==='retraction'))sections.push({kind:'text',text:'RETRACTED_EXCLUDED_FROM_REFERENCE_LIST: '+text(p.title)+'. Retraction warning retained in this report.'});}
 for(const r of review.entries){sections.push({kind:'heading',text:r.number+'. '+r.text,...(!options.managerTransfer?{runs:[{text:r.number+'. '},...r.runs]}:{})});if(r.yearSuffix)sections.push({kind:'text',text:'Selected-list year suffix: '+r.yearSuffix+'; in-text citation: '+r.inText});if(r.journalVerification)sections.push({kind:'link',text:'NLM abbreviation verified '+r.journalVerification.checkedOn+': '+r.journalVerification.abbreviation,url:r.journalVerification.url});for(const note of r.issues)sections.push({kind:'text',text:note.replace(/^(?:Check:\s*)+/,'')});if(!r.issues.length)sections.push({kind:'text',text:'No missing-field or publication-status warning detected in this snapshot. Review the original source and institution requirements.'});}
 return sections;
}
export const referenceListText=(papers,style,options={})=>referenceSections(papers,style,options).map(s=>s.number?s.number+'. '+s.text:s.text).join('\n\n');
export const referenceVerificationText=(papers,style,options={})=>referenceVerificationSections(papers,style,options).map(s=>s.text).join('\n\n');
export const referenceCopyText=r=>r.text+(r.notes.length?'\n\n'+r.notes.map(n=>n.replace(/^(?:Check:\s*)+/, '')).join(' '):'');
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function referenceCopyHTML(r){return '<p>'+r.runs.map(run=>{const value=run.italic?'<em>'+escapeHTML(run.text)+'</em>':escapeHTML(run.text);return run.link&&(ctrDOI(run.link)===run.link||r.style==='harvard-ctr'&&ctrWebLink(run.link))?'<a href="'+escapeHTML(run.link)+'" style="color:#000000;text-decoration:none">'+value+'</a>':value;}).join('')+'</p>'+(r.notes.length?'<ul>'+r.notes.map(n=>'<li>'+escapeHTML(n)+'</li>').join('')+'</ul>':'');}
export async function copyFormattedReference(r,{clipboard=globalThis.navigator?.clipboard,ClipboardItem=globalThis.ClipboardItem,Blob=globalThis.Blob}={}) {
 if(r.canExport===false)throw Error('This reference is held for review.');
 if(clipboard?.write&&ClipboardItem&&Blob){try{await clipboard.write([new ClipboardItem({'text/html':new Blob([referenceCopyHTML(r)],{type:'text/html'}),'text/plain':new Blob([referenceCopyText(r)],{type:'text/plain'})})]);return 'rich';}catch{/* Try the plain-text API if the browser denies rich formats. */}}
 if(!clipboard?.writeText)throw Error('Clipboard unavailable');
 await clipboard.writeText(referenceCopyText(r));return 'plain';
}

// Export-only enrichment from an exact DOI match. Never rewrite the workspace
// or guess missing author roles, names, identifiers or publication types.
export function referenceManagerRecords(papers,metadata) {
 return papers.map(p=>{
  if(p.ctrManual===true){const name=a=>text(a.name)||[text(a.family),text(a.given)].filter(Boolean).join(', '),type=({journal:'journal-article',edited_book:'edited-book',chapter:'book-chapter',webpage:'webpage',clinical_guideline:'report',government_publication:'report',thesis:'dissertation',conference_paper:'conference-paper'})[p.type]||p.type;return {...structuredClone(p),types:[type],authors:'',authorList:(p.authors||[]).map(name),editors:(p.editors||[]).map(name),journal:p.container||p.journal,doi:ctrDOI(p.doi)?.slice('https://doi.org/'.length)||p.doi,publicationWarnings:publicationWarnings(p,p)};}
  const m=metadata?.get(p.doi?.toLowerCase());if(!m||!doiURL(p.doi)||m.doi?.toLowerCase()!==p.doi.toLowerCase())return {...structuredClone(p),...(p.openAlexURL?{authorsTruncated:true}:{}),...(publicationWarnings(p).length?{publicationWarnings:publicationWarnings(p)}:{})};
  const authors=Array.isArray(m.authors)?m.authors.map(a=>text(a.name)||[text(a.family),text(a.given)].filter(Boolean).join(', ')).filter(Boolean):[];
  return {...structuredClone(p),...Object.fromEntries(['title','journal','year','date','volume','issue','pages','publisher','publisherPlace','edition','articleNumber'].filter(k=>text(m[k])).map(k=>[k,text(m[k])])),...(m.type?{types:[text(m.type)]}:{}),...(Array.isArray(m.editors)?{editors:m.editors.map(a=>text(a.name)||[text(a.family),text(a.given)].filter(Boolean).join(', ')).filter(Boolean)}:{}),...(authors.length?{authorList:authors}:{}),authorsTruncated:uncertainAuthors(p,m),publicationWarnings:publicationWarnings(p,m),doi:p.doi};
 });
}

// Visit-only enrichment: exact DOI, bounded notices, and monotonic warnings.
// An unknown/later response never silently clears an earlier notice.
export function mergeReferenceMetadata(doi,previous,data) {
 if(!doiURL(doi)||data?.matched!==true||data.doi?.toLowerCase()!==doi.toLowerCase()||data.metadata?.doi?.toLowerCase()!==doi.toLowerCase())return null;
 const notices=new Map();
 for(const n of [...(previous?.publicationNotices||[]),...(Array.isArray(data.notices)?data.notices:[])])if(['retraction','withdrawal','concern','correction','reinstatement'].includes(n?.kind)&&doiURL(n.doi))notices.set(n.kind+'|'+n.doi.toLowerCase(),{kind:n.kind,doi:n.doi.toLowerCase()});
 return {...data.metadata,publicationNotices:[...notices.values()].slice(0,30),publicationNoticesIncomplete:previous?.publicationNoticesIncomplete===true||data.incomplete===true||notices.size>30};
}
