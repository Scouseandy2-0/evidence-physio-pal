import { safeURL, defaultFilters, paperReference, doiPaperID, learningSourceID } from './research.js';
export const emptyWorkspace = () => ({ saved: [], reflections: [], searches: [], appraisals: [], teachingPlans: [], studySets: [] });
const fail = message => { throw new Error(message); };
const str = (v, max, label, required = false) => {
  if (v == null && !required) return '';
  if (typeof v !== 'string' || v.length > max || (required && !v.trim())) fail(`Invalid ${label}.`);
  return v;
};
const list = (v, max, label) => { if (!Array.isArray(v) || v.length > max) fail(`Invalid ${label}; limit ${max}.`); return v; };
function unique(items, key, label) {
  if (new Set(items.map(key)).size !== items.length) fail(`Duplicate ${label}.`);
  return items;
}
function learningSnapshot(source,label,retractedPapers) {
  const id=learningSourceID(source);
  if(!id||!['notRead','notRecorded','abstract','fullText'].includes(source.readingBasis)||!Number.isFinite(Date.parse(source.attachedAt)))
    fail('Invalid '+label+'.');
  const doi=id.startsWith('DOI:');
  return { ...(doi?{paperId:id}:{pmid:source.pmid}),
    title:str(source.title,4000,label+' title',true),citation:str(source.citation,20000,label+' citation',true),
    readingBasis:source.readingBasis,retracted:source.retracted===true||
      (doi&&retractedPapers.has(id)),
    attachedAt:str(source.attachedAt,100,label+' attachment time') };
}
export function validateWorkspace(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Invalid workspace.');
  const saved = list(input.saved, 500, 'saved papers').map(p => {
    const ref=paperReference(p?.id);
    if (!ref || (p.pmid ?? '')!==ref.pmid || (ref.doi && doiPaperID(p.doi)!==p.id)) fail('Invalid paper identifier.');
    const doi = str(p.doi, 1000, 'DOI');
    if (doi && !/^10\.\d{4,9}\/[^\s"<>\\]+$/i.test(doi)) fail('Invalid DOI.');
    const link = url => { if (!safeURL(url)) fail('Invalid full-text URL.'); return safeURL(url); };
    const paper = {
      id: p.id, pmid: ref.pmid, title: str(p.title, 4000, 'paper title', true), authors: str(p.authors, 12000, 'authors'),
      authorList: list(p.authorList || [], 1000, 'author names').map(a => str(a, 500, 'author name')),
      journal: str(p.journal, 2000, 'journal'), year: str(p.year, 20, 'year'), date: str(p.date, 30, 'date'),
      volume: str(p.volume, 100, 'volume'), issue: str(p.issue, 100, 'issue'), pages: str(p.pages, 100, 'pages'), doi:ref.doi||doi,
      abstract: str(p.abstract, 80000, 'abstract'), types: list(p.types || [], 100, 'publication types').map(t => str(t, 200, 'publication type')),
      openAccess: p.openAccess === true, retracted: p.retracted === true,
      fullText: p.fullText ? link(p.fullText) : null,
      fullTextLinks: list(p.fullTextLinks || [], 50, 'full-text links').map(l => ({ url: link(l.url), style: str(l.style, 100, 'link style'), provider: str(l.provider, 200, 'link provider') })),
      recordURL: ref.url, indexedURL: ref.pmid?`https://europepmc.org/article/MED/${ref.pmid}`:ref.url,
      retrievedAt: str(p.retrievedAt, 100, 'retrieval time'), savedAt: str(p.savedAt, 100, 'saved time'),
      notes: str(p.notes, 20000, 'paper notes'), collection: str(p.collection, 80, 'collection')
    };
    if (ref.doi && p.openAlexURL) {
      if (typeof p.openAlexURL!=='string' || !/^https:\/\/openalex\.org\/W[1-9]\d{0,19}$/.test(p.openAlexURL)) fail('Invalid OpenAlex provenance.');
      Object.assign(paper,{openAlexURL:p.openAlexURL,indexedURL:p.openAlexURL});
    }
    if (p.abstractSource) {
      if (!ref.pmid || p.abstractSource !== 'PubMed (NCBI)' || !['available', 'notIndexed'].includes(p.abstractStatus) || !Number.isFinite(Date.parse(p.abstractRetrievedAt)) || (p.abstractStatus === 'available') !== Boolean(paper.abstract.trim())) fail('Invalid abstract provenance.');
      Object.assign(paper, { abstractSource: p.abstractSource, abstractStatus: p.abstractStatus, abstractRetrievedAt: str(p.abstractRetrievedAt, 100, 'abstract retrieval time'), abstractCopyright: str(p.abstractCopyright, 10000, 'abstract copyright') });
    }
    return paper;
  });
  const reflections = list(input.reflections, 1000, 'reflections').map(r => {
    if (!r || !/^[a-zA-Z0-9_-]{1,100}$/.test(r.id)) fail('Invalid reflection identifier.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !Number.isFinite(Date.parse(r.date)) || new Date(r.date).toISOString().slice(0, 10) !== r.date) fail('Invalid reflection date.');
    if (r.followUpDate && (!/^\d{4}-\d{2}-\d{2}$/.test(r.followUpDate) || !Number.isFinite(Date.parse(r.followUpDate)) || new Date(r.followUpDate).toISOString().slice(0,10) !== r.followUpDate || r.followUpDate < r.date)) fail('Choose a valid review date on or after the activity date.');
    if (!Number.isInteger(r.minutes) || r.minutes < 1 || r.minutes > 1440) fail('Invalid learning time.');
    if (r.appraisalId && (!/^[a-zA-Z0-9_-]{1,100}$/.test(r.appraisalId) || !paperReference(r.paperId) || !['abstract', 'fullText'].includes(r.basis))) fail('Invalid linked appraisal reflection.');
    return { id: r.id, date: r.date, minutes: r.minutes, title: str(r.title, 180, 'reflection title', true), kind: str(r.kind, 100, 'activity', true), learning: str(r.learning, 10000, 'learning', true), action: str(r.action, 10000, 'next step', true), source: str(r.source, 1000, 'source'), ...(r.sourceRetracted === true || saved.some(p => p.id === r.paperId && p.retracted) ? { sourceRetracted: true } : {}), outcome: str(r.outcome, 6000, 'follow-up outcome'), followUpDate: str(r.followUpDate, 10, 'follow-up date'), ...(r.appraisalId ? { appraisalId: str(r.appraisalId, 100, 'linked appraisal'), paperId: str(r.paperId, 484, 'linked paper'), basis: str(r.basis, 30, 'reflection reading basis') } : {}) };
  });
  const appraisals = list(input.appraisals || [], 1000, 'appraisals').map(a => {
    const ref=paperReference(a?.paperId);
    if (!ref || !/^[a-zA-Z0-9_-]{1,100}$/.test(a.id) || (a.pmid??'')!==ref.pmid) fail('Invalid appraisal identifier.');
    if (!Number.isFinite(Date.parse(a.updatedAt))) fail('Invalid appraisal time.');
    if (!['notRead', 'abstract', 'fullText'].includes(a.basis)) fail('Invalid appraisal reading basis.');
    const result = { id: a.id, paperId: a.paperId, pmid: ref.pmid, sourceRetracted: a.sourceRetracted === true || saved.some(p => p.id === a.paperId && p.retracted), basis: a.basis, title: str(a.title, 4000, 'appraisal paper title', true), citation: str(a.citation, 20000, 'appraisal citation'), design: str(a.design, 200, 'study design'), updatedAt: str(a.updatedAt, 100, 'appraisal time') };
    for (const key of ['question', 'findings', 'strengths', 'limitations', 'applicability', 'uncertainties', 'nextStep']) result[key] = str(a[key], 5000, 'appraisal notes');
    return result;
  });
  const retractedPapers=new Set([...saved.filter(p=>p.retracted).map(p=>p.id),
    ...appraisals.filter(a=>a.sourceRetracted).map(a=>a.paperId)]);
  const teachingPlans = list(input.teachingPlans || [], 200, 'teaching plans').map(t => {
    if (!t || !/^[a-zA-Z0-9_-]{1,100}$/.test(t.id) || !Number.isFinite(Date.parse(t.updatedAt))) fail('Invalid teaching plan identifier or time.');
    if (!Number.isInteger(t.minutes) || t.minutes < 5 || t.minutes > 480) fail('Invalid session length; use 5 to 480 minutes.');
    const plan = { id: t.id, title: str(t.title, 180, 'session title'), audience: str(t.audience, 120, 'session audience'), minutes: t.minutes, updatedAt: str(t.updatedAt, 100, 'session time') };
    for (const key of ['objectives', 'discussion', 'agenda', 'preparation', 'takeaways', 'guidance']) plan[key] = str(t[key], 6000, 'teaching plan notes');
    plan.sources=unique(list(t.sources||[],20,'session sources')
      .map(source=>learningSnapshot(source,'teaching source',retractedPapers)),learningSourceID,'session sources');
    return plan;
  });
  const studySets = list(input.studySets || [], 100, 'study sets').map(set => {
    if (!set || !/^[a-zA-Z0-9_-]{1,100}$/.test(set.id) || !Number.isFinite(Date.parse(set.updatedAt))) fail('Invalid study set identifier or time.');
    const cards = unique(list(set.cards || [], 100, 'revision cards').map(card => {
      if (!card || !/^[a-zA-Z0-9_-]{1,100}$/.test(card.id) || !Number.isFinite(Date.parse(card.updatedAt)) || !['unrated', 'again', 'recalled'].includes(card.rating) || !Number.isInteger(card.reviews) || card.reviews < 0 || card.reviews > 1000000) fail('Invalid revision card.');
      if (card.rating !== 'unrated' && !Number.isFinite(Date.parse(card.reviewedAt))) fail('Invalid card review time.');
      const source=learningSnapshot(card.source,'revision source',retractedPapers);
      return { id: card.id, question: str(card.question, 1000, 'revision question', true), answer: str(card.answer, 6000, 'revision answer', true), updatedAt: str(card.updatedAt, 100, 'card edit time'), rating: card.rating, reviewedAt: str(card.reviewedAt, 100, 'review time'), reviews: card.reviews, source };
    }), card => card.id, 'revision cards');
    return { id: set.id, title: str(set.title, 180, 'study set title'), updatedAt: str(set.updatedAt, 100, 'study edit time'), cards };
  });
  const searches = list(input.searches || [], 20, 'saved searches').map(s => {
    const f = s.filters || {};
    const filters = { ...defaultFilters };
    for (const [key, values] of Object.entries({ type: ['all', 'trial', 'review'], years: ['', '2', '5'], sort: ['relevance', 'newest'], match: ['all', 'any', 'phrase'], field: ['titleAbstract', 'title', 'all'] })) {
      if (f[key] != null && !values.includes(f[key])) fail('Invalid saved search option.');
      if (f[key] != null) filters[key] = f[key];
    }
    filters.openAccess = f.openAccess === true; filters.author = str(f.author, 100, 'search author');
    return { term: str(s.term, 250, 'search term'), filters, savedAt: str(s.savedAt, 100, 'search time') };
  });
  return { saved: unique(saved, p => p.id, 'papers'), reflections: unique(reflections, r => r.id, 'reflections'), searches, appraisals: unique(appraisals, a => a.id, 'appraisals'), teachingPlans: unique(teachingPlans, t => t.id, 'teaching plans'), studySets: unique(studySets, set => set.id, 'study sets') };
}
export function hasRecords(w) { return w.saved.length + w.reflections.length + (w.searches.length + (w.appraisals?.length || 0) + (w.teachingPlans?.length || 0) + (w.studySets?.length || 0)) > 0; }
const bibliographyFields=['authors','journal','year','date','volume','issue','pages','doi','retrievedAt'];
const abstractFields=['abstract','abstractSource','abstractStatus','abstractRetrievedAt','abstractCopyright'];
const deviceAnnotationStart=/^\n\n\[Device (?:note\]\n|collection\] )/;
function containsDeviceAnnotation(notes,entry){
  const chunk='\n\n'+entry;
  for(let i=notes.indexOf(chunk);i!==-1;i=notes.indexOf(chunk,i+chunk.length)){
    const tail=notes.slice(i+chunk.length);
    if(tail===''||deviceAnnotationStart.test(tail))return true;
  }
  return false;
}
function mergePaper(current,alternate){
  const previousAuthors=current.authors;
  for(const key of bibliographyFields)if(!current[key])current[key]=alternate[key];
  if(!current.authorList.length&&(!previousAuthors||previousAuthors===alternate.authors)){
    current.authorList=alternate.authorList;
  }
  const types=new Set(current.types);
  for(const type of alternate.types)if(!types.has(type)){current.types.push(type);types.add(type);}
  current.fullText ||= alternate.fullText;
  // Keep the first copy's order and source labels, including distinct labels
  // for the same URL. Final validation refuses over-limit merges, not truncation.
  const linkKey=link=>JSON.stringify([link.url,link.style,link.provider]);
  const links=new Set(current.fullTextLinks.map(linkKey));
  for(const link of alternate.fullTextLinks){
    const key=linkKey(link);
    if(!links.has(key)){current.fullTextLinks.push(link);links.add(key);}
  }
  current.retracted ||= alternate.retracted;
  // Don't replace a verified current snapshot, including recorded absence.
  // A verified alternate may add provenance only to blank or identical text.
  if(!current.abstractSource && alternate.abstractSource && (!current.abstract || current.abstract===alternate.abstract)){
    for(const key of abstractFields)current[key]=alternate[key];
  }else if(!current.abstractSource && !current.abstract && alternate.abstract){
    current.abstract=alternate.abstract;
  }
  if(alternate.notes){
    const entry='[Device note]\n'+alternate.notes;
    const alreadyPrimary=current.notes.startsWith(alternate.notes)&&
      (current.notes===alternate.notes||deviceAnnotationStart.test(current.notes.slice(alternate.notes.length)));
    if(!alreadyPrimary&&!containsDeviceAnnotation(current.notes,entry)){
      current.notes=current.notes?current.notes+'\n\n'+entry:alternate.notes;
    }
  }
  if(!current.collection)current.collection=alternate.collection;
  else if(alternate.collection&&alternate.collection!==current.collection){
    const entry='[Device collection] '+alternate.collection;
    if(!containsDeviceAnnotation(current.notes,entry))current.notes+='\n\n'+entry;
  }
}
// A repeat import must reuse the copy it made, not grow the workspace
// with duplicates. The short digest is only an address; full equality is
// required before reusing a record, and occupied different records survive.
function deviceCopyKey(record){
  let hash=2166136261;
  const text=JSON.stringify(record);
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return 'device_'+record.id.slice(0,65)+'_'+(hash>>>0).toString(36);
}
// A prior recovered copy may have gained a warning from the account's
// newer source record. It is the same copy only if every other field
// matches and no warning in the incoming copy would be lost by reuse.
function sameOrStrongerWarnings(prior,candidate) {
  const warning=key=>key==='retracted'||key==='sourceRetracted';
  const nonWarning=(key,value)=>warning(key)?undefined:value;
  if(JSON.stringify(prior,nonWarning)!==JSON.stringify(candidate,nonWarning))return false;
  const retained=(a,b)=>Object.entries(b).every(([key,value])=>{
    if(warning(key))return value!==true||a?.[key]===true;
    return value===null||typeof value!=='object'||retained(a?.[key],value);
  });
  return retained(prior,candidate);
}
function preserveDeviceCopy(records,entry,reserved,newId) {
  const address=deviceCopyKey(entry);
  for(let n=0;n<=records.size+reserved.size;n++){
    const id=newId?newId():address+(n?'_'+n:'');
    if(reserved.has(id))continue;
    const candidate={...entry,id}, prior=records.get(id);
    if(!prior){records.set(id,candidate);return id;}
    if(JSON.stringify(prior)===JSON.stringify(candidate)||sameOrStrongerWarnings(prior,candidate))return id;
  }
  fail('Could not keep a separate copy of a conflicting device record. Account records have not been changed.');
}
export function mergeWorkspaces(remote, device, newId = null) {
  const a = validateWorkspace(remote), b = validateWorkspace(device);
  const papers = new Map(a.saved.map(p => [p.id, p]));
  for (const p of b.saved) {
    const existing = papers.get(p.id);
    if (!existing) papers.set(p.id, p);
    else mergePaper(existing,p);
  }
  const appraisals = new Map(a.appraisals.map(entry => [entry.id, entry]));
  const remapped = new Map(), reservedAppraisals=new Set(b.appraisals.map(r=>r.id));
  for (const entry of b.appraisals) {
    const existing = appraisals.get(entry.id);
    if (!existing) appraisals.set(entry.id, entry);
    else if (JSON.stringify(existing) !== JSON.stringify(entry)) {
      remapped.set(entry.id,preserveDeviceCopy(appraisals,entry,reservedAppraisals,newId));
    }
  }
  const reflections = new Map(a.reflections.map(r => [r.id, r])),reservedReflections=new Set(b.reflections.map(r=>r.id));
  for (const original of b.reflections) {
    const r = remapped.has(original.appraisalId) ? { ...original, appraisalId: remapped.get(original.appraisalId) } : original;
    if (!reflections.has(r.id)) reflections.set(r.id, r);
    else if (JSON.stringify(reflections.get(r.id)) !== JSON.stringify(r)) preserveDeviceCopy(reflections,r,reservedReflections,newId);
  }
  const teachingPlans = new Map(a.teachingPlans.map(t => [t.id, t])),reservedPlans=new Set(b.teachingPlans.map(r=>r.id));
  for (const t of b.teachingPlans) {
    if (!teachingPlans.has(t.id)) teachingPlans.set(t.id, t);
    else if (JSON.stringify(teachingPlans.get(t.id)) !== JSON.stringify(t)) preserveDeviceCopy(teachingPlans,t,reservedPlans,newId);
  }
  const studySets = new Map(a.studySets.map(set => [set.id, set])),reservedSets=new Set(b.studySets.map(r=>r.id));
  for (const set of b.studySets) {
    if (!studySets.has(set.id)) studySets.set(set.id, set);
    else if (JSON.stringify(studySets.get(set.id)) !== JSON.stringify(set)) preserveDeviceCopy(studySets,set,reservedSets,newId);
  }
  const searches = new Map([...a.searches, ...b.searches].map(s => [JSON.stringify([s.term, s.filters]), s]));
  return validateWorkspace({ saved: [...papers.values()], reflections: [...reflections.values()], searches: [...searches.values()], appraisals: [...appraisals.values()], teachingPlans: [...teachingPlans.values()], studySets: [...studySets.values()] });
}
