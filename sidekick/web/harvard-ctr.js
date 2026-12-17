// Private, original implementation of publicly documented conventions.
// No publisher guidance text, examples, fixture IDs or network lookups are bundled.
import {plain,doiURL} from './research.js';
import {actualAccessDate} from './reference-safety.js';
export const ctrProfiles={
 'newcastle-chapter':{label:'Newcastle edited-chapter punctuation',url:'https://www.ncl.ac.uk/mediav8/academic-skills-kit/file-downloads/manage-info/2025%20Cite%20Them%20Right%20Harvard%20Style%20Sheet.pdf'},
 'newcastle-report':{label:'Newcastle report reference-number placement',url:'https://www.ncl.ac.uk/mediav8/academic-skills-kit/file-downloads/manage-info/2025%20Cite%20Them%20Right%20Harvard%20Style%20Sheet.pdf'},
 'newcastle-conference':{label:'Newcastle conference paper published in a journal',url:'https://www.ncl.ac.uk/mediav8/academic-skills-kit/file-downloads/manage-info/2025%20Cite%20Them%20Right%20Harvard%20Style%20Sheet.pdf'},
 'wolverhampton-manuscript':{label:'Wolverhampton mutable accepted-manuscript profile',url:'https://wlv.libanswers.com/faq/248650'}
};
const str=v=>typeof v==='string'?plain(v).trim().slice(0,2000):typeof v==='number'?String(v):'';
const join=xs=>xs.length<2?(xs[0]||''):xs.slice(0,-1).join(', ')+' and '+xs.at(-1);
const stop=s=>/[.!?]$/.test(s)?s:s+'.';
const range=s=>str(s).replace(/(\d)\s*[-‐‑‒–]\s*(?=\d)/g,'$1–');
const initials=s=>str(s).split(/\s+/u).filter(Boolean).map(w=>w.split('-').map(x=>[...x][0]?.toUpperCase()+'.').join('-')).join('');
const person=(a,inverted=true)=>str(a.name)|| (inverted?str(a.family)+', '+initials(a.given):initials(a.given)+' '+str(a.family));
const people=m=>m.type==='edited_book'?m.editors:m.authors;
const goodPeople=xs=>Array.isArray(xs)&&xs.length>0&&xs.every(a=>a&&typeof a==='object'&&(str(a.name)&&a.kind==='organisation'||str(a.family)&&str(a.given)&&str(a.given).split(/\s+/u).every(w=>w.split('-').every(part=>/\p{L}/u.test(part)))));
const suffixAt=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(97+(i-1)%26)+s;return s;};
const titleKey=v=>str(v).normalize('NFC').replace(/^(?:a|an|the)\s+/i,'');
const yearOf=m=>/^[1-9]\d{3}$/.test(str(m.year))?str(m.year):m.publicationDateAbsentConfirmed===true?'no date':'';
const normalType=t=>({'journal-article':'journal','book-chapter':'chapter','book-section':'chapter','edited-book':'edited_book',monograph:'book'}[t]||t);
export function ctrRecord(source){return {...source,type:normalType(source.type),container:source.container||source.journal};}
export function ctrDOI(value){if(typeof value!=='string'||/[\s<>"'\\\u0000-\u001f\u007f]/u.test(value)||/%(?:0[0-9a-f]|1[0-9a-f]|7f)/i.test(value))return null;const s=str(value).replace(/^https:\/\/doi\.org\//i,'');return doiURL(s);}
// Keep the exact destination: reject credentials, controls, unsafe schemes and
// secret-like parameters; URL parsing is validation, never silent rewriting.
export function ctrWebLink(value){
 if(typeof value!=='string'||value!==value.trim()||/[\s<>"'\\\u0000-\u001f\u007f]/u.test(value))return null;
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||!u.hostname||/^(?:localhost|127\.|0\.|\[?::1)/i.test(u.hostname))return null;
  if([...u.searchParams.keys()].some(k=>/(?:token|password|secret|signature|authorization|session|credential|api[-_]?key)/i.test(k)))return null;return value;
 }catch{return null;}
}
const ordinal=n=>String(n)+(n%100>=11&&n%100<=13?'th':n%10===1?'st':n%10===2?'nd':n%10===3?'rd':'th');
function edition(m){if(!str(m.edition)||Number(m.edition)===1)return '';const found=/^(\d{1,2})(?:st|nd|rd|th)?(?:\s+(?:edn?\.?|edition))?$/i.exec(str(m.edition));return found&&Number(found[1])>1?ordinal(Number(found[1]))+' edn.':'';}
function citationRuns(m,suffix='',narrative=false){
 const ps=people(m),year=yearOf(m);if(!year||m.authorsTruncated||m.editorsTruncated||!goodPeople(ps)&&m.authorAbsenceConfirmed!==true)return [];
 const names=goodPeople(ps)?ps.map(a=>str(a.name)||str(a.family)):[];
 const yearText=year+suffix,loc=m.locator,locLabel=loc&&({page:'p. ',pages:'pp. ',paragraph:'para. '}[loc.kind]),pin=locLabel&&/^[\d–-]+$/.test(str(loc.value))?', '+locLabel+range(loc.value):'';
 let runs=[];
 if(!names.length){const title=str(m.title).replace(/\p{L}[\p{L}\p{M}'’]*/gu,(w,at)=>w!==w.toLocaleLowerCase('en')||at>0&&new Set(['a','an','the','and','or','but','for','of','in','to','on','with']).has(w)?w:w[0].toUpperCase()+w.slice(1));runs=[{text:title,italic:true}];}
 else if(names.length>3)runs=[{text:names[0]+' '},{text:'et al.',italic:true}];else runs=[{text:join(names)}];
 return narrative?[...runs,{text:' ('+yearText+pin+')'}]:[{text:'('},...runs,{text:', '+yearText+pin+')'}];
}
export function formatCtrReference(source,options={}){
 const m=ctrRecord(source),type=m.type,codes=[],notes=[],runs=[],add=(text,italic=false,link)=>{if(text)runs.push({text,...(italic?{italic:true}:{}),...(link?{link}: {})});};
 let status='allowed',profile=null;
 const warn=c=>{if(!codes.includes(c))codes.push(c);};
 const block=(...cs)=>{cs.forEach(warn);status='blocked';};
 const preview=(...cs)=>{cs.forEach(warn);if(status!=='blocked')status='preview_only';};
 const useProfile=(name,...cs)=>{if(status==='blocked')return;profile=name;cs.forEach(warn);if(status==='allowed')status='allowed_only_if_profile_reviewed';};
 const ps=people(m),year=yearOf(m),suffix=options.yearSuffix||'';
 if(!/^[a-z]{0,3}$/.test(suffix))throw Error('Invalid year suffix.');
 if(!str(m.title))block('MISSING_TITLE');
 if(m.publicationNoticesIncomplete)block('PUBLICATION_NOTICE_METADATA_INCOMPLETE');
 if(m.authorsTruncated||m.editorsTruncated)block('BYLINE_TRUNCATED','CITATION_IDENTITY_UNCERTAIN');
 if(!goodPeople(ps)){
  if(Array.isArray(ps)&&ps.length===0&&m.authorAbsenceConfirmed===true)warn('AUTHOR_ABSENT_CONFIRMED_CHECK_SOURCE');
  else block(!ps?.length?'BYLINE_ABSENCE_NOT_CONFIRMED':'STRUCTURED_BYLINE_REQUIRED');
 }
 if(!year&&type!=='clinical_guideline')block('PUBLICATION_YEAR_UNCONFIRMED');
 if(year==='no date')warn('PUBLICATION_DATE_UNAVAILABLE');
 const notices=[...(Array.isArray(m.notices)?m.notices:[]),...(Array.isArray(m.publicationNotices)?m.publicationNotices:[])].filter(n=>n&&typeof n==='object'),retracted=m.retracted===true||notices.some(n=>n.kind==='retraction');
 if(retracted&&notices.some(n=>n.kind==='reinstatement'))block('CONFLICTING_PUBLICATION_NOTICES','HUMAN_REVIEW_REQUIRED');
 else if(retracted){['RETRACTED','OFFER_EXCLUDE','SEPARATE_NOTICE_REPORT','CONFIRM_RETENTION_IN_DRAFT'].forEach(warn);if(status==='allowed')status='only_if_explicit_retention_and_safe';}
 if(notices.some(n=>['withdrawal','concern'].includes(n.kind)))block('PUBLICATION_STATUS_REQUIRES_REVIEW');
 if(!retracted&&notices.some(n=>n.kind==='reinstatement'))block('UNRESOLVED_REINSTATEMENT');
 const correction=notices.some(n=>n.kind==='correction');if(correction)warn('CORRECTION_NOTICE_REVIEW');
 if(m.noticeFor){if(m.noticeRelationshipVerified===true)warn('NOTICE_LINKED_TO_ORIGINAL');else block('NOTICE_RELATIONSHIP_UNVERIFIED');}
 if(suffix)warn('SUFFIX_SELECTED_LIST');
 const doi=ctrDOI(m.doi),url=ctrWebLink(m.url),dateInput=Object.hasOwn(options,'accessDate')?options.accessDate:m.accessDate,date=actualAccessDate(dateInput,options.now),onlineJournal=type==='journal'&&m.medium==='online',book=['book','edited_book','chapter'].includes(type);
 let needsLink=false,needsDate=false,href=null;
 if(['journal','book','edited_book','chapter','conference_paper','thesis','dissertation','clinical_guideline','government_publication','report','webpage'].includes(type)){
  if(book){
   if(!str(m.publisher))block('MISSING_PUBLISHER');
   if(!['print','print_like_ebook','unpaginated_ebook'].includes(m.medium))block('SOURCE_MEDIUM_UNCONFIRMED');
   if(str(m.edition)&&Number(m.edition)!==1&&!edition(m))block('EDITION_UNCONFIRMED');
   if(m.medium==='unpaginated_ebook'){needsLink=true;href=doi||url;needsDate=!doi;}
   if(type==='chapter'){
    if(!goodPeople(m.editors))block('CHAPTER_EDITORS_MISSING');
    if(!str(m.container))block('CONTAINING_BOOK_TITLE_MISSING');
    if(m.medium==='unpaginated_ebook'&&doi)preview('CHAPTER_DOI_DATE_CONFLICT','PREVIEW_ONLY');
    else useProfile('newcastle-chapter','CHAPTER_PUNCTUATION_PROFILE');
    if(m.medium!=='unpaginated_ebook'&&!str(m.pages))block('CHAPTER_PAGES_MISSING');
   }
  }else if(type==='journal'){
   if(!['print','online'].includes(m.medium))block('SOURCE_MEDIUM_UNCONFIRMED');
   if(!str(m.journal))block('JOURNAL_TITLE_MISSING');
   if(m.publicationForm==='accepted_author_manuscript'&&str(m.versionLabel)&&m.forthcomingJournalExplicitlyStated===true&&m.versionMayChange===true){useProfile('wolverhampton-manuscript','WOLVERHAMPTON_MUTABLE_MANUSCRIPT_PROFILE_ONLY');needsLink=true;needsDate=true;href=doi||url;}
   else if(m.publicationForm&&m.publicationForm!=='version_of_record'){block('PUBLICATION_VERSION_LABEL_UNCONFIRMED','ACTUAL_ACCESS_DATE_NEEDED_IF_MUTABLE');}
   else{
    if(!str(m.volume))block('JOURNAL_VOLUME_MISSING');
    if(!str(m.pages)&&!str(m.articleNumber)&&!(m.publicationForm==='version_of_record'&&m.locatorAbsenceConfirmed===true))block('ARTICLE_LOCATOR_UNCONFIRMED');
    if(onlineJournal){needsLink=true;href=doi||url;needsDate=!doi;}
   }
   if(Array.isArray(ps)&&ps.some(a=>str(a?.given).includes('-'))||/^S/i.test(str(m.issue))||/^S/i.test(str(m.pages)))preview('HYPHENATED_INITIALS_SUPPLEMENT_PROFILE_UNCONFIRMED','PREVIEW_ONLY');
  }else if(type==='conference_paper'){
   if(m.publicationForm==='oral_only')block('NO_VERIFIED_ORAL_CONFERENCE_TEMPLATE');
   else if(m.publicationForm==='print_proceedings')preview('PROCEEDINGS_PUNCTUATION_REVIEW','PREVIEW_ONLY');
   else if(m.publicationForm==='journal'){
    useProfile('newcastle-conference','CONFIRM_MODULE_CONFERENCE_PROFILE','NEWCASTLE_CONFERENCE_JOURNAL_PROFILE_ONLY');
    if(![m.meetingTitle,m.meetingPlace,m.meetingDatesDisplay,m.journal,m.volume,m.pages].every(str))block('CONFERENCE_PUBLICATION_METADATA_MISSING');
    needsLink=m.medium==='online';href=doi||url;needsDate=needsLink&&!doi;
   }else block('CONFERENCE_PUBLICATION_FORM_UNCONFIRMED');
  }else if(type==='thesis'||type==='dissertation'){
   if(m.yearRole!=='submission'||m.institutionRole!=='awarding_body'||![m.degree,m.institution].every(str))block('THESIS_PROVENANCE_UNCONFIRMED');
   if(doi&&!url)block('THESIS_DOI_ACCESS_POLICY_UNCONFIRMED');
   if(!['print','online'].includes(m.medium))block('SOURCE_MEDIUM_UNCONFIRMED');
   needsLink=m.medium==='online';href=url;needsDate=needsLink;
  }else if(type==='webpage'){needsLink=true;needsDate=true;href=url;}
  else{
   if(type==='clinical_guideline'&&(!year||m.learnerVersionConfirmed===false))block('GUIDELINE_VERSION_UNRESOLVED');
   if(m.medium==='print')block('DEPARTMENTAL_PRINT_TEMPLATE_CONFLICT');
   else if(m.medium!=='online')block('SOURCE_MEDIUM_UNCONFIRMED');
   if(doi&&!url)block(type==='report'?'REPORT_DOI_ACCESS_POLICY_UNCONFIRMED':'GUIDELINE_DOI_ACCESS_POLICY_UNCONFIRMED');
   else{needsLink=true;needsDate=true;href=url;}
   if(type==='report'&&str(m.reportNumber))useProfile('newcastle-report','REPORT_NUMBER_VS_SERIES_PROFILE');
  }
 }else if(type==='preprint')block('PREPRINT_NOT_PEER_REVIEWED','CTR13_TEMPLATE_UNCONFIRMED');else block('CTR13_TEMPLATE_UNCONFIRMED');
 // Do not decorate an unsupported template with a plausible but misleading URL/date.
 if(needsLink&&status!=='blocked'){
  if(!href)block('UNSAFE_LOCATOR','SAFE_SOURCE_REQUIRED');
  else if(needsDate&&!date)block(dateInput?'INVALID_ACCESS_DATE':'ACTUAL_ACCESS_DATE_REQUIRED');
 }
 const blocked=status==='blocked',inTextRuns=type==='clinical_guideline'&&!year?[]:citationRuns(m,suffix),narrativeRuns=citationRuns(m,suffix,true);
 if(!blocked){
  const authorless=!ps?.length,by=goodPeople(ps)?join(ps.map(a=>person(a))):str(m.title),role=type==='edited_book'?(ps.length===1?' (ed.)':' (eds)'):'';
  add(by,!ps?.length);add(role+' ('+year+suffix+') ');
  const marker=retracted?' [Retracted article]':'';
  if(type==='journal'||type==='conference_paper'){
   add('‘'+str(m.title)+'’'+marker);
   if(type==='conference_paper'&&m.publicationForm==='print_proceedings'){
    add(', ');add(str(m.meetingTitle),true);add('. '+[str(m.meetingPlace),str(m.meetingDatesDisplay)].filter(Boolean).join(', ')+'. '+stop(str(m.publisher))+' pp. '+stop(range(m.pages)));
   }else if(profile==='wolverhampton-manuscript'){
    add('. To be published in ');add(str(m.journal),true);add(' ['+str(m.versionLabel)+'].');
   }else{
    if(type==='conference_paper')add(' (from the '+[str(m.meetingTitle),str(m.meetingPlace),str(m.meetingDatesDisplay)].join(', ')+')');
    add(', ');add(str(m.journal),true);add(', '+str(m.volume)+(str(m.issue)?'('+str(m.issue)+')':''));
    if(str(m.pages))add(', '+(/[–-]/.test(str(m.pages))?'pp. ':'p. ')+range(m.pages));else if(str(m.articleNumber))add(', article '+str(m.articleNumber).replace(/^article\s+/i,''));add('.');
   }
  }else if(type==='chapter'){
   add('‘'+str(m.title)+'’, in '+join(m.editors.map(a=>person(a,false)))+(m.editors.length===1?' (ed.) ':' (eds.) '));add(str(m.container),true);add('. '+(edition(m)?edition(m)+' ':'')+str(m.publisher)+(str(m.pages)?', pp. '+range(m.pages):'')+'.');
  }else if(book){add(str(m.title),true);add('. '+(edition(m)?edition(m)+' ':'')+stop(str(m.publisher)));}
  else if(type==='thesis'||type==='dissertation'){add(str(m.title),true);add('. '+stop(str(m.degree))+' '+stop(str(m.institution)));}
  else{if(!authorless){add(str(m.title),true);add('.');}const code=str(m.seriesId)||str(m.reportNumber);if(code)add(' '+stop(code));}
  if(needsLink&&href){add(authorless?'Available at: ':' Available at: ');add(href,false,href);add(needsDate?' (Accessed: '+date+').':'.');}
 }
 if(status==='allowed'){if(suffix)status='allowed_with_list_context_warning';else if(m.noticeFor)status='allowed_with_link_notice';else if(codes.length)status='allowed_with_source_warning';}
 const accepted=profile&&Array.isArray(options.acceptedProfiles)&&options.acceptedProfiles.includes(profile),retained=options.retainFlagged===true;
 const canExport=!blocked&&status!=='preview_only'&&(!profile||accepted)&&(!retracted||retained)&&(!(m.noticeFor||correction)||options.reviewedNotice===true);
 const messages={ACTUAL_ACCESS_DATE_REQUIRED:'Enter the date you actually accessed this source.',INVALID_ACCESS_DATE:'Enter a real access date, no later than today.',SOURCE_MEDIUM_UNCONFIRMED:'Confirm which printed or online version you used.',BYLINE_TRUNCATED:'The author or editor list is incomplete. Check the complete published byline.',STRUCTURED_BYLINE_REQUIRED:'Enter verified family and given names, or confirmed organisation names.',BYLINE_ABSENCE_NOT_CONFIRMED:'Check the source byline; missing metadata does not mean that no author exists.',PUBLICATION_YEAR_UNCONFIRMED:'Confirm the publication year or explicitly verify that the source gives no date.',RETRACTED:'This publication is retracted. Review the notice before retaining or excluding it.',OFFER_EXCLUDE:'You can exclude this source before exporting.',SEPARATE_NOTICE_REPORT:'Detailed publication notices remain in the separate verification report.',CONFIRM_RETENTION_IN_DRAFT:'Explicitly confirm retention before including a retracted source.',SUFFIX_SELECTED_LIST:'Year letters apply to this selected list and must match your complete assignment.',UNSAFE_LOCATOR:'The source address is unsafe or cannot be verified.',SAFE_SOURCE_REQUIRED:'Supply a stable HTTPS address or valid DOI from the source.',ARTICLE_LOCATOR_UNCONFIRMED:'Confirm the page range, article number, or genuine absence of both in the published version.',PUBLICATION_VERSION_LABEL_UNCONFIRMED:'Confirm the exact publication version; an accepted manuscript is not a final journal article.',ACTUAL_ACCESS_DATE_NEEDED_IF_MUTABLE:'A mutable manuscript needs an actual access date.',HUMAN_REVIEW_REQUIRED:'Conflicting publication notices require human review; export is held.',CONFLICTING_PUBLICATION_NOTICES:'Retraction and reinstatement notices conflict.',PREVIEW_ONLY:'This proposed format is for research review only and cannot be exported.',MISSING_PUBLISHER:'The publisher is missing. Check the source imprint.',CHAPTER_EDITORS_MISSING:'The containing book editors are missing. Do not promote the chapter author to editor.'};
 for(const code of codes)notes.push(messages[code]||code.toLowerCase().replaceAll('_',' ')+'.');
 if(profile)notes.push('Conditional profile: '+ctrProfiles[profile].label+'. Confirm your assignment accepts this variant.');
 for(const n of notices)notes.push('Publication notice: '+str(n.kind)+(ctrDOI(n.doi)?' — '+ctrDOI(n.doi):' — unresolved identifier')+'.');
 return {style:'harvard-ctr',type,text:runs.map(r=>r.text).join(''),runs,inText:inTextRuns.map(r=>r.text).join(''),inTextRuns,narrative:narrativeRuns.map(r=>r.text).join(''),narrativeRuns,notes,warningCodes:codes,exportStatus:status,canExport,complete:canExport,requiredProfile:profile,noticeReviewRequired:Boolean(m.noticeFor||correction),accessDateRequired:needsDate&&!date,accessDateNeeded:needsDate,yearSuffix:suffix,hyperlink:!blocked&&needsLink?href:null};
}
function identity(m){const ps=people(m);return goodPeople(ps)&&!m.authorsTruncated&&!m.editorsTruncated?JSON.stringify([m.type==='edited_book'?'editor':'author',ps.map(a=>[str(a.name)||str(a.family),str(a.given)].map(s=>s.normalize('NFC')))]):null;}
export const ctrKey=m=>ctrDOI(m.doi)?.toLocaleLowerCase('en')||str(m.recordId)||str(m.id)||JSON.stringify([identity(m),m.year,m.title,m.type]);
export function ctrReferenceList(sources,options={}){
 const seen=new Map(),duplicates=new Set(),rows=[];
 sources.forEach((p,index)=>{const m=ctrRecord(p),key=ctrKey(m);if(seen.has(key)){duplicates.add(key);const previous=seen.get(key),old=previous.m;previous.duplicateConflict||=JSON.stringify([identity(old),old.title,old.year,old.type])!==JSON.stringify([identity(m),m.title,m.year,m.type]);previous.m={...old,publicationNoticesIncomplete:Boolean(old.publicationNoticesIncomplete||m.publicationNoticesIncomplete),editorsTruncated:Boolean(old.editorsTruncated||m.editorsTruncated),retracted:old.retracted===true||m.retracted===true,authorsTruncated:old.authorsTruncated===true||m.authorsTruncated===true,notices:[...(old.notices||[]),...(m.notices||[]),...(old.publicationNotices||[]),...(m.publicationNotices||[])]};return;}const row={m,key,inputIndex:index};seen.set(key,row);rows.push(row);});
 const collator=new Intl.Collator('en',{sensitivity:'variant'}),cmp=(a,b)=>collator.compare(a,b),sortNames=m=>(goodPeople(people(m))?people(m).map(a=>(str(a.name)||str(a.family))+' '+str(a.given)):[str(m.title)]);
 rows.sort((a,b)=>{const ax=sortNames(a.m),bx=sortNames(b.m);for(let i=0;i<Math.max(ax.length,bx.length);i++){if(i>=ax.length)return -1;if(i>=bx.length)return 1;const c=cmp(ax[i],bx[i]);if(c)return c;}return cmp(yearOf(a.m),yearOf(b.m))||cmp(titleKey(a.m.title),titleKey(b.m.title))||cmp(a.key,b.key);});
 const groups=new Map();for(const r of rows){const by=identity(r.m);if(!by||!yearOf(r.m))continue;const group=by+'|'+yearOf(r.m);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(r);}
 const map=options.assignmentSuffixes;
 for(const group of groups.values())if(group.length>1){const unsafe=rows.some(r=>!identity(r.m)&&yearOf(r.m)===yearOf(group[0].m)&&str(people(r.m)?.[0]?.family||people(r.m)?.[0]?.name)===str(people(group[0].m)?.[0]?.family||people(group[0].m)?.[0]?.name))||new Set(group.map(r=>titleKey(r.m.title))).size!==group.length;if(unsafe)group.forEach(r=>r.yearAmbiguous=true);else group.forEach((r,i)=>r.suffix=suffixAt(i));}
 const assigned=new Map();
 for(const r of rows){const known=map instanceof Map?map.get(r.key)??map.get(r.m.recordId):map?.[r.key]??map?.[r.m.recordId];if(known!==undefined){if(!/^[a-z]{0,3}$/.test(known))throw Error('Invalid assignment suffix.');r.suffix=known;r.known=true;}if(r.suffix){const group=identity(r.m)+'|'+yearOf(r.m)+'|'+r.suffix;if(assigned.has(group)&&assigned.get(group)!==r.key)throw Error('Conflicting assignment suffixes.');assigned.set(group,r.key);}}
 const result=rows.map((r,i)=>{
  const hasDate=options.accessDates instanceof Map&&options.accessDates.has(r.key),formatted=formatCtrReference(r.m,{...options,retainFlagged:options.retainedKeys instanceof Set?options.retainedKeys.has(r.key):options.retainFlagged,reviewedNotice:options.reviewedNoticeKeys instanceof Set?options.reviewedNoticeKeys.has(r.key):options.reviewedNotice,yearSuffix:r.suffix||'',...(hasDate?{accessDate:options.accessDates.get(r.key)}:{})});
  if(r.yearAmbiguous&&!r.known){formatted.canExport=false;formatted.complete=false;formatted.warningCodes.push('YEAR_SUFFIX_IDENTITY_UNRESOLVED');formatted.notes.push('Year letters cannot be assigned safely with indistinguishable titles or potentially matching incomplete bylines. Resolve the complete assignment before exporting.');}
  if(r.duplicateConflict){formatted.canExport=false;formatted.complete=false;formatted.warningCodes.push('DUPLICATE_METADATA_CONFLICT');formatted.notes.push('Duplicate identifiers have conflicting bibliographic metadata. Resolve the conflict before exporting.');}
  if(!formatted.canExport&&(r.duplicateConflict||(r.yearAmbiguous&&!r.known))){formatted.complete=false;formatted.exportStatus='blocked';formatted.hyperlink=null;formatted.runs=formatted.runs.map(({link,...run})=>run);}
  if(duplicates.has(r.key)){formatted.warningCodes.push('DUPLICATE_RECORD_REVIEW');formatted.notes.push('Duplicate publication removed from this selected list. Check the retained metadata.');}
  if(r.known){formatted.warningCodes.push('PRESERVE_ASSIGNMENT_SUFFIX');formatted.notes.push('Preserve this supplied complete-assignment suffix in every in-text citation.');}
  return {...formatted,key:r.key,inputIndex:r.inputIndex,number:i+1};
 });
 const citations=new Map();for(const row of result)if(row.inText){const key=row.inText.normalize('NFC');if(!citations.has(key))citations.set(key,[]);citations.get(key).push(row);}
 for(const group of citations.values())if(new Set(group.map(r=>r.key)).size>1)for(const row of group){row.warningCodes.push('SHORT_CITATION_AMBIGUOUS');row.notes.push('Different publications have the same shortened author/year citation. Resolve the distinction using your complete assignment and required style; no extra initials or suffix were invented.');}
 return result;
}
