import {plain,doiURL,citation} from './research.js';
export const referenceStyles={harvard:'Harvard · Leeds journal variant',apa:'APA 7th · journal articles',vancouver:'Vancouver · six-author variant',ama:'AMA 11th · journal articles'};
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
 const title=text(m.title), journal=text(m.journal), year=/^[1-9]\d{3}$/.test(String(m.year))?String(m.year):'n.d.';
 const structured=verified&&Array.isArray(m.authors)&&m.authors.length>0&&m.authors.every(a=>a.name||a.family);
 const names=structured?m.authors:[], fallback=Array.isArray(p.authorList)?p.authorList.map(text).filter(Boolean):text(p.authors)?[text(p.authors)]:[];
 if(!structured&&fallback.length)notes.push('Author names are copied as indexed. Check surname order and initials against the source; this app has not guessed them.');
 if(!names.length&&!fallback.length)notes.push('Author information is missing.');
 if(!title)notes.push('The title is missing.');if(year==='n.d.')notes.push('The publication date is missing.');if(!journal)notes.push('The journal title is missing.');
 if(m.authorsTruncated)notes.push('The provider author list was truncated; retrieve the complete list before submitting.');
 if(type!=='journal-article')return {text:citation(p),runs:[{text:citation(p)}],inText:'',notes:[...notes,`This record is ${type}. These journal templates do not format it; use its original metadata in a reference manager.`],complete:false,type};
 const dotted=['apa','harvard'].includes(style);
 let authors=names.map(a=>a.name?text(a.name):text(a.family)+(a.given?(dotted?', ':' ')+initials(a.given,dotted):''));
 if(!structured)authors=fallback;
 if(style==='apa'&&authors.length>20)authors=[...authors.slice(0,19),'…',authors.at(-1)];
 else if(style==='vancouver'&&authors.length>6)authors=[...authors.slice(0,6),'et al.'];
 else if(style==='ama'&&authors.length>6)authors=[...authors.slice(0,3),'et al'];
 const join=list=>style==='apa'&&list.length>1&&!list.includes('…')?list.slice(0,-1).join(', ')+', & '+list.at(-1):style==='harvard'&&list.length>1?list.slice(0,-1).join(', ')+' and '+list.at(-1):style==='apa'&&list.includes('…')?list.slice(0,-2).join(', ')+', … '+list.at(-1):list.join(', ');
 const authorText=join(authors), volume=text(m.volume), issue=text(m.issue), pages=text(m.pages)||text(m.articleNumber), doi=doiURL(m.doi), runs=[];
 const add=(s,italic=false)=>{if(s)runs.push({text:s,...(italic?{italic:true}:{})});};
 if(style==='apa'){
  add((authorText?sentence(authorText)+' ':'')+'('+year+'). '+sentence(title||'[Title unavailable]')+' ');add(journal||'[Journal unavailable]',true);if(volume){add(', ');add(volume,true);}if(issue)add('('+issue+')');if(pages)add(', '+pages);add('.'+(doi?' '+doi:''));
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
export function referenceSections(papers,style,options={}){
 if(!Array.isArray(papers)||!papers.length)throw Error('Select at least one paper before exporting references.');
 const rows=papers.map((p,i)=>({p,number:i+1}));
 // Author/date styles use alphabetical reference order; numeric styles retain
 // the user's selected order, which must match first citation in their document.
 if(['harvard','apa'].includes(style))rows.sort((a,b)=>(a.p.authors||a.p.title||'').localeCompare(b.p.authors||b.p.title||''));
 const sections=[{kind:'title',text:'My reference list'},{kind:'text',text:'PhysioSidekick · '+referenceStyles[style]},{kind:'text',text:'Check original metadata and your institution’s requirements before submission. Missing information is not invented. Numeric reference order must match your document.'}];
 for(const {p,number}of rows){const r=formatReference(p,style,{metadata:options.metadata?.get(p.doi?.toLowerCase()),number});sections.push({kind:'text',text:r.text,runs:r.runs});for(const note of r.notes)sections.push({kind:'text',text:'Check: '+note});}
 return sections;
}
