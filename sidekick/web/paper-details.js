import {identifyPaper, learningSourceID, paperReference, doiPaperID} from './research.js';
export async function loadOriginalAbstract(pmid, { fetcher = (...args) => globalThis.fetch(...args), timeoutMs = 16000 } = {}) {
  if (!/^[1-9]\d{0,8}$/.test(pmid)) throw new Error('Invalid PMID.');
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(`/api/paper?pmid=${encodeURIComponent(pmid)}`, { credentials: 'same-origin', signal: controller.signal });
    const record = await response.json().catch(() => { throw new Error('PubMed details are unavailable. Please retry.'); });
    if (!response.ok) throw new Error(typeof record?.error === 'string' && record.error.trim() ? record.error : 'PubMed details are unavailable.');
    if (!record || typeof record !== 'object' || Array.isArray(record) || (record.retracted !== undefined && typeof record.retracted !== 'boolean') || typeof record.title !== 'string' || !record.title.trim() || record.abstractURL !== `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` || record.pmid !== pmid || !['available', 'notIndexed'].includes(record.abstractStatus) || typeof record.abstract !== 'string' || record.abstract.length > 80000 || (record.abstractStatus === 'available') !== Boolean(record.abstract.trim()) || record.abstractSource !== 'PubMed (NCBI)' || !Number.isFinite(Date.parse(record.abstractRetrievedAt)) || typeof record.abstractCopyright !== 'string' || record.abstractCopyright.length > 10000) throw new Error('PubMed returned unexpected publication details.');
    return record;
  } catch (error) { if (error.name === 'AbortError') throw new Error('Loading the abstract took too long. Please retry.'); throw error; }
  finally { clearTimeout(timer); }
}
export function applyOriginalAbstract(paper, record) {
  if (paper.pmid !== record.pmid) throw new Error('Publication identifiers do not match.');
  const retracted = paper.retracted || record.retracted === true;
  // A cached or late provider response cannot overwrite a newer verified
  // snapshot. A newly seen retraction flag is still retained independently.
  if (paper.abstractSource==='PubMed (NCBI)' && Date.parse(paper.abstractRetrievedAt)>Date.parse(record.abstractRetrievedAt))
    return {...paper,retracted};
  return { ...paper, abstract: record.abstract, abstractStatus: record.abstractStatus, abstractSource: record.abstractSource, abstractRetrievedAt: record.abstractRetrievedAt, abstractCopyright: record.abstractCopyright, retracted };
}

export function retainSourceWarning(workspace, paper) {
  const ref=paperReference(paper?.id);
  if(paper?.retracted!==true||!ref||(paper.pmid??'')!==ref.pmid||
    (ref.pmid&&learningSourceID({pmid:ref.pmid})!==paper.id)||
    (ref.doi&&doiPaperID(paper.doi)!==paper.id))return false;
  let changed = false;
  for (const appraisal of workspace.appraisals) if (appraisal.paperId === paper.id && !appraisal.sourceRetracted) { appraisal.sourceRetracted = true; changed = true; }
  for (const reflection of workspace.reflections || []) if (reflection.paperId === paper.id && !reflection.sourceRetracted) { reflection.sourceRetracted = true; changed = true; }
  const sources = [...workspace.teachingPlans.flatMap(plan => plan.sources), ...workspace.studySets.flatMap(set => set.cards.map(card => card.source))];
  for (const source of sources) if (learningSourceID(source) === paper.id && source.retracted !== true) { source.retracted = true; changed = true; }
  return changed;
}

// Read positive evidence only from the explicitly supplied owner's workspace.
// No mutation, provider lookup or interpretation of free-text references.
export function hasSourceWarning(workspace,id){
  const ref=paperReference(id);if(!ref)return false;
  if((workspace?.saved||[]).some(p=>p.id===id&&(p.pmid??'')===ref.pmid&&(!ref.doi||doiPaperID(p.doi)===id)&&p.retracted===true))return true;
  if((workspace?.appraisals||[]).some(a=>a.paperId===id&&(a.pmid??'')===ref.pmid&&a.sourceRetracted===true))return true;
  if((workspace?.reflections||[]).some(r=>r.paperId===id&&r.sourceRetracted===true))return true;
  return (workspace?.teachingPlans||[]).some(p=>(p.sources||[]).some(s=>learningSourceID(s)===id&&s.retracted===true))||
    (workspace?.studySets||[]).some(s=>(s.cards||[]).some(c=>learningSourceID(c.source)===id&&c.source.retracted===true));
}

// Fixed institutional destinations; store no institution credentials or session data.
const routes = Object.freeze({
  nhs: 'https://library.nhs.uk/knowledgehub/',
  athens: 'https://my.openathens.net/'
});

export function libraryRouteURL(choice) {
  return Object.hasOwn(routes, choice) ? routes[choice] : null;
}

function preferenceKey(accountId) {
  if (typeof accountId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(accountId)) return null;
  return 'physiosidekick-library-route:account:v1:' + accountId;
}

export function readLibraryChoice(storage, accountId) {
  const key = preferenceKey(accountId);
  if (!key) return '';
  try {
    const choice = storage.getItem(key);
    return libraryRouteURL(choice) ? choice : '';
  } catch { return ''; }
}

export function saveLibraryChoice(storage, accountId, choice) {
  const key = preferenceKey(accountId);
  if (!key || (choice !== '' && !libraryRouteURL(choice))) return false;
  try {
    if (choice === '') storage.removeItem(key);
    else storage.setItem(key, choice);
    return true;
  } catch { return false; }
}

// A user-opened lookup, not a full-text guarantee or server-side provider call.
export function doajLookupURL(value) {
  const ref=typeof value==='string'&&value.length<=512?identifyPaper(value):null;
  if(ref?.kind!=='DOI')return null;
  const url=new URL('https://doaj.org/openurl');
  url.search=new URLSearchParams({url_ver:'Z39.88-2004','rft.genre':'article','rft.doi':ref.value}).toString();
  return url.href;
}

// Progress describes saved work, never access entitlement, reading or competence.
export function paperLearningState(workspace,paperId){
 const saved=workspace.saved.some(p=>p.id===paperId);
 const appraisal=workspace.appraisals.filter(a=>a.paperId===paperId)
  .reduce((latest,a)=>!latest||(Date.parse(a.updatedAt)||0)>(Date.parse(latest.updatedAt)||0)?a:latest,null);
 const reflections=appraisal?workspace.reflections.filter(r=>r.appraisalId===appraisal.id):[];
 return {saved,appraisal,reflections};
}
