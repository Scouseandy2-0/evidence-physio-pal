import {plain,doiURL,citation} from './research.js';
export const referenceStyles={harvard:'Harvard · Leeds variant',apa:'APA 7th edition',vancouver:'Vancouver · six-author variant',ama:'AMA 11th edition'};
const key='physiosidekick.reference-style.v1';
const text=v=>typeof v==='string'?plain(v).slice(0,2000):'';
export function preferredReferenceStyle(storage){try{const s=storage.getItem(key);return Object.hasOwn(referenceStyles,s)?s:'harvard';}catch{return 'harvard';}}
export function rememberReferenceStyle(storage,style){if(!Object.hasOwn(referenceStyles,style))return false;try{storage.setItem(key,style);return storage.getItem(key)===style;}catch{return false;}}
const sentence=s=>/[.!?]$/.test(s)?s:s+'.';
const initials=(given,dotted)=>text(given).split(/\s+/u).filter(Boolean).map(word=>word.split('-').filter(Boolean).map(v=>[...v][0].toUpperCase()+(dotted?'.':'')).join(dotted?'-':'')).join(dotted?' ':'');
export function formatReference(p,style='harvard',{metadata,number=1}={}){
 if(!Object.hasOwn(referenceStyles,style))throw Error('Choose a supported referencing style.');
 if(!Number.isInteger(number)||number<1||number>9999)throw Error('Use a reference number from 1 to 9999.');
 const verified=metadata&&doiURL(p.doi)&&metadata.doi?.toLowerCase()===p.doi.toLowerCase();
 const m=verified?metadata:p, indexedType=Array.isArray(p.types)?p.types.find(v=>/book|chapter|dataset|dissertation|proceeding|preprint/i.test(v)):'', type=text(m.type)||text(indexedType)||'journal-article', notes=[];
 if(['book','monograph','edited-book','book-chapter','book-section'].includes(type))return formatBookReference(p,m,type,style,number,verified);
 const title=text(m.title), journal=text(m.journal), year=/^[1-9]\d{3}$/.test(String(m.year))?String(m.year):'n.d.';
 const structured=verified&&Array.isArray(m.authors)&&m.authors.length>0&&m.authors.every(a=>a.name||a.family);
 const names=structured?m.authors:[], fallback=Array.isArray(p.authorList)?p.authorList.map(text).filter(Boolean):text(p.authors)?[text(p.authors)]:[];
 if(!structured&&fallback.length)notes.push('Author names are copied as indexed. Check surname order and initials against the source; this app has not guessed them.');
 if(!names.length&&!fallback.length)notes.push('Author information is missing.');
 if(!title)notes.push('The title is missing.');if(year==='n.d.')notes.push('The publication date is missing.');if(!journal)notes.push('The journal title is missing.');
 if(m.authorsTruncated)notes.push('The provider author list was truncated; retrieve the complete list before submitting.');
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
  add((authorText?sentence(authorText)+' ':'')+'('+year+'). '+sentence(title||'[Title unavailable]')+' ');add(journal||'[Journal unavailable]',true);if(volume){add(', ');add(volume,true);}if(issue)add('('+issue+')');if(pages)add(', '+(!m.pages&&m.articleNumber?'Article ':'')+pages);add('.'+(doi?' '+doi:''));
 }else if(style==='harvard'){
  add((authorText?authorText+' ':'')+year+'. '+sentence(title||'[Title unavailable]')+' ');add(journal||'[Journal unavailable]',true);if(volume)add('. '+volume);if(issue)add('('+issue+')');if(pages)add(', '+(/^\d+[–-]\d+$/.test(pages)?'pp.':'p.')+pages);add('.'+(doi?' '+doi:''));notes.push('Harvard conventions vary. This uses the Leeds journal pattern; check online-access details required by your institution.');
 }else{
  const shortened=text(m.journalAbbreviation);add((authorText?sentence(authorText)+' ':'')+sentence(title||'[Title unavailable]')+' ');add(shortened||journal||'[Journal unavailable]',style==='ama');add('. '+year);if(volume)add(';'+volume);if(issue)add('('+issue+')');if(pages)add(':'+pages);add('.'+(doi?(style==='ama'?' doi:'+m.doi:' doi: '+m.doi):''));if(!shortened)notes.push('Journal abbreviation has not been verified. The full indexed title is retained; check the NLM journal abbreviation.');
 }
 let inText='';const family=names.map(a=>text(a.name)||text(a.family));
 if(style==='vancouver'){inText='['+number+']';notes.push('Match this number to the first-citation order in your document.');}else if(style==='ama'){inText=String(number).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);notes.push('Match this number to the first-citation order in your document.');}
 else if(family.length)inText='('+(family.length>2?family[0]+' et al.':family.join(style==='apa'?' & ':' and '))+', '+year+')';
 else notes.push('In-text author citation is unavailable until surname metadata is verified.');
 if(p.retracted===true)notes.push('This source is marked retracted in the saved index record; check the notice before using it.');
 return {text:runs.map(r=>r.text).join(''),runs,inText,notes,complete:!notes.length,type};
}
function formatBookReference(p,m,type,style,number,verified){
 const chapter=['book-chapter','book-section'].includes(type),notes=[];
 const authors=Array.isArray(m.authors)?m.authors.filter(a=>a&&typeof a==='object'&&(a.family||a.name)):[];
 const editors=Array.isArray(m.editors)?m.editors.filter(a=>a&&typeof a==='object'&&(a.family||a.name)):[];
 const people=authors.length?authors:chapter?[]:editors;
 const dotted=['apa','harvard'].includes(style),name=a=>text(a.name)||text(a.family)+(a.given?(dotted?', ':' ')+(style==='harvard'?initials(a.given,true).replaceAll(' ',''):style==='vancouver'?[...initials(a.given,false)].slice(0,2).join(''):initials(a.given,dotted)):'');
 let listed=people.map(name);if(style==='apa'&&listed.length>20)listed=[...listed.slice(0,19),'…',listed.at(-1)];if(style==='vancouver'&&listed.length>6)listed=[...listed.slice(0,6),'et al.'];if(style==='ama'&&listed.length>6)listed=[...listed.slice(0,3),'et al'];
 const join=names=>style==='apa'&&names.includes('…')?names.slice(0,-2).join(', ')+', … '+names.at(-1):['apa','harvard'].includes(style)&&names.length>1?names.slice(0,-1).join(', ')+(style==='apa'?', & ':' and ')+names.at(-1):names.join(', ');
 const title=text(m.title)||'[Title unavailable]',container=text(m.journal)||'[Book title unavailable]',publisher=text(m.publisher)||'[Publisher unavailable]',place=text(m.publisherPlace)||'[Place unavailable]',pages=text(m.pages),doi=doiURL(m.doi),year=/^[1-9]\d{3}$/.test(String(m.year))?String(m.year):'n.d.';
 const ed=text(m.edition);const n=/^\d{1,2}$/.test(ed)?Number(ed):null;const ordinal=n?String(n)+(n%100>=11&&n%100<=13?'th':n%10===1?'st':n%10===2?'nd':n%10===3?'rd':'th'):'';const edition=ed&&ed!=='1'?(ordinal||ed)+( /\bed\.?$/i.test(ed)?'':' ed.'):'';
 if(!verified)notes.push('Book metadata has not been verified against an exact DOI.');
 if(!people.length)notes.push('Author or whole-book editor metadata is missing; names have not been inferred.');
 if(!m.title)notes.push('The title is missing.');if(!m.publisher)notes.push('The publisher is missing.');if(year==='n.d.')notes.push('The publication year is missing.');
 if(chapter&&!m.journal)notes.push('The containing book title is missing.');if(chapter&&!editors.length)notes.push('The book editor metadata is missing.');if(chapter&&!pages)notes.push('The chapter page range is missing.');
 if(['harvard','vancouver'].includes(style)&&!m.publisherPlace)notes.push('The publisher place is missing.');
 const runs=[],add=(value,italic=false)=>{if(value)runs.push({text:value,...(italic?{italic:true}:{})});};
 const role=!chapter&&!authors.length&&editors.length?(style==='apa'?' ('+(editors.length===1?'Ed.':'Eds.')+')':style==='harvard'?(editors.length===1?' ed.':' eds.'):(editors.length===1?', editor':', editors')):'';
 const by=join(listed)+role;
 if(style==='apa'){
  add((by?sentence(by)+' ':'')+'('+year+'). ');
  if(chapter){add(sentence(title)+' In ');const names=editors.map(a=>text(a.name)||[initials(a.given,true),text(a.family)].filter(Boolean).join(' '));add((names.length?join(names):'[Editors unavailable]')+' ('+(names.length===1?'Ed.':'Eds.')+'), ');add(container,true);const detail=[edition,pages?'pp. '+pages:''].filter(Boolean).join(', ');if(detail)add(' ('+detail+')');add('. ');}
  else{add(title,true);if(edition)add(' ('+edition+')');add('. ');}
  add(publisher+'.'+(doi?' '+doi:''));
 }else if(style==='harvard'){
  add((by?by+' ':'')+year+'. ');if(chapter){add(sentence(title)+' In: '+(editors.length?join(editors.map(name)):'[Editors unavailable]')+(editors.length===1?' ed. ':' eds. '));add(container,true);add('. ');}else{add(title,true);add('. ');}if(edition)add(edition+' ');add(place+': '+publisher+(chapter&&pages?', pp.'+pages:'')+'.');if(doi)add(' '+doi);
 }else if(style==='vancouver'){
  add((by?sentence(by)+' ':'')+sentence(title)+' ');if(chapter){add('In: '+(editors.length?join(editors.map(name)):'[Editors unavailable]')+(editors.length===1?', editor. ':', editors. ')+sentence(container)+' ');}if(edition)add(edition+' ');add(place+': '+publisher+'; '+year+'.');if(chapter&&pages)add(' p. '+pages+'.');if(doi)add(' doi: '+m.doi);
 }else{
  add(by?sentence(by)+' ':'');if(chapter){add(sentence(title)+' In: '+(editors.length?join(editors.map(name)):'[Editors unavailable]')+(editors.length===1?', ed. ':', eds. '));add(container,true);}else add(title,true);add('. ');if(edition)add(edition+' ');add(publisher+'; '+year+(chapter&&pages?':'+pages:'')+'.'+(doi?' doi:'+m.doi:''));
 }
 const family=people.map(a=>text(a.name)||text(a.family));let inText='';
 if(style==='vancouver')inText='['+number+']';else if(style==='ama')inText=String(number).replace(/\d/g,d=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);else if(family.length)inText='('+(family.length>2?family[0]+' et al.':family.join(style==='apa'?' & ':' and '))+', '+year+')';
 notes.push(chapter?'Check that this is a chapter in an edited book. For a chapter of a wholly authored book, follow the whole-book convention.':'Check the edition and year against the book’s title/copyright page.');
 if(style==='harvard')notes.push('Harvard conventions vary; this uses the Leeds pattern.');if(['ama','vancouver'].includes(style))notes.push('Match the citation number to first-citation order in your document.');
 return {text:runs.map(r=>r.text).join(''),runs,inText,notes,complete:false,type};
}

export function referenceSections(papers,style,options={}){
 if(!Array.isArray(papers)||!papers.length)throw Error('Select at least one paper before exporting references.');
 const rows=papers.map((p,i)=>({p,number:i+1}));
 // Author/date styles use alphabetical reference order; numeric styles retain
 // the user's selected order, which must match first citation in their document.
 if(['harvard','apa'].includes(style)){const sortKey=p=>{const m=options.metadata?.get(p.doi?.toLowerCase());return m?.doi?.toLowerCase()===p.doi?.toLowerCase()?(m.authors?.[0]?.family||m.authors?.[0]?.name||m.title||p.title||''):(p.authors||p.title||'');};rows.sort((a,b)=>sortKey(a.p).localeCompare(sortKey(b.p)));}
 const sections=[{kind:'title',text:'My reference list'},{kind:'text',text:'PhysioSidekick · '+referenceStyles[style]},{kind:'text',text:'Check original metadata and your institution’s requirements before submission. Missing information is not invented. Numeric reference order must match your document.'}];
 for(const {p,number}of rows){const r=formatReference(p,style,{metadata:options.metadata?.get(p.doi?.toLowerCase()),number});const numbered=['vancouver','ama'].includes(style);sections.push({kind:'text',text:(numbered?number+'. ':'')+r.text,runs:[...(numbered?[{text:number+'. '}]:[]),...r.runs]});for(const note of r.notes)sections.push({kind:'text',text:'Check: '+note});}
 return sections;
}

// Export-only enrichment from an exact DOI match. Never rewrite the workspace
// or guess missing author roles, names, identifiers or publication types.
export function referenceManagerRecords(papers,metadata) {
 return papers.map(p=>{
  const m=metadata?.get(p.doi?.toLowerCase());if(!m||!doiURL(p.doi)||m.doi?.toLowerCase()!==p.doi.toLowerCase())return structuredClone(p);
  const authors=Array.isArray(m.authors)?m.authors.map(a=>text(a.name)||[text(a.family),text(a.given)].filter(Boolean).join(', ')).filter(Boolean):[];
  return {...structuredClone(p),...Object.fromEntries(['title','journal','year','date','volume','issue','pages','publisher','publisherPlace','edition'].filter(k=>text(m[k])).map(k=>[k,text(m[k])])),...(m.type?{types:[text(m.type)]}:{}),...(Array.isArray(m.editors)?{editors:m.editors.map(a=>text(a.name)||[text(a.family),text(a.given)].filter(Boolean).join(', ')).filter(Boolean)}:{}),...(authors.length?{authorList:authors}:{}),doi:p.doi};
 });
}
