import { readingLabels, teachingSource } from './teaching.js';
import {learningSourceID,learningSourceURL,paperReference} from './research.js';
import {workspaceIdentifier} from './workspace-search.js';
export const recallLabels = { again: 'Needs another look', recalled: 'Recalled (self-rated)', unrated: 'Not rated' };
export const newStudySet = (id = crypto.randomUUID(), now = new Date()) => ({ id, title: 'Untitled study set', cards: [], updatedAt: now.toISOString() });
export function studyCardDraftText({setTitle='',sourceId='',existingSource,origin,sourceRetracted=false,question='',answer=''}){
  const id=paperReference(origin?.paperId)?origin.paperId:paperReference(sourceId)?sourceId:'';
  const candidate=origin?origin.sourceSnapshot:existingSource;
  const source=id&&learningSourceID(candidate)===id?candidate:null;
  const lines=['Unsaved revision-card draft','This download does not save the set or card to your account.',`Study set: ${setTitle||'Untitled study set'}`,`Source: ${id||'Not selected'}`,`Reading basis: ${source?(readingLabels[source.readingBasis]||'Reading basis not recorded'):'Not pinned; choose and check the source before saving.'}`];
  if(source){lines.push(`Source title: ${source.title}`,`Source citation: ${source.citation}`,learningSourceURL(source)||'Original source link unavailable');if(source.attachedAt)lines.push(`Source attached: ${source.attachedAt}`);}
  if(source&&origin){lines.push(`Appraisal: ${origin.appraisalId||'Not recorded'}`);if(origin.appraisalUpdatedAt)lines.push(`Appraisal last edited: ${origin.appraisalUpdatedAt}`);}
  if(source?.retracted===true||sourceRetracted===true)lines.push('WARNING: source marked as retracted in the saved source evidence. Investigate the original notice.');
  return lines.join('\n')+`\n\nQuestion:\n${question}\n\nAnswer:\n${answer}`;
}
export function cardFromNotes(appraisal) {
  if (!appraisal?.findings?.trim()) throw new Error('Add your own findings to this paper’s appraisal first.');
  const answer = [`My findings:\n${appraisal.findings}`, ...(appraisal.limitations ? [`Limitations:\n${appraisal.limitations}`] : []), ...(appraisal.uncertainties ? [`Uncertainty:\n${appraisal.uncertainties}`] : [])].join('\n\n');
  if (answer.length > 6000) throw new Error('These notes exceed the card limit. Write a shorter answer in your own words.');
  return { question: 'What did I learn from this paper, and what limitations should I remember?', answer };
}
// Clipboard/platform line endings and trailing whitespace do not change the
// learning content. Keep the new formatting without discarding existing recall.
const revisionContent = value => value.normalize('NFC').split(/\r\n|\r|\n/)
  .map(line=>line.trimEnd()).join('\n').trim();
export function saveStudyCard({ question, answer, paper, appraisal, source, existing, id = crypto.randomUUID(), now = new Date() }) {
  if (!question.trim() || question.length > 1000 || !answer.trim() || answer.length > 6000) throw new Error('Complete a question (up to 1,000 characters) and answer (up to 6,000 characters).');
  const candidate = source || (paper ? teachingSource(paper, appraisal) : null);
  if (!candidate) throw new Error('Choose a saved paper as the source.');
  // A source snapshot may outlast the library record. An edit or a less
  // complete index result must not erase a known warning for the same paper.
  const candidateID=learningSourceID(candidate);
  if(!candidateID)throw new Error('Choose a valid source paper.');
  const knownRetracted = (learningSourceID(existing?.source) === candidateID && existing.source.retracted === true)
    || (paper && (paper.id||'MED:'+paper.pmid) === candidateID &&
      (candidateID.startsWith('DOI:') ? paper.retracted===true||
        (appraisal?.paperId===candidateID&&appraisal.sourceRetracted===true) : teachingSource(paper,appraisal).retracted));
  const updatedSource = knownRetracted && !candidate.retracted ? { ...candidate, retracted: true } : candidate;
  const sourceChanged = !existing || ['pmid', 'paperId', 'title', 'citation', 'readingBasis', 'retracted'].some(key => existing.source[key] !== updatedSource[key]);
  const reference = sourceChanged ? updatedSource : existing.source;
  const savedEdit = sourceChanged || existing.question !== question || existing.answer !== answer;
  const learningEdit = sourceChanged || revisionContent(existing.question)!==revisionContent(question) ||
    revisionContent(existing.answer)!==revisionContent(answer);
  return { id: existing?.id || id, question, answer, source: structuredClone(reference), updatedAt: savedEdit ? now.toISOString() : existing.updatedAt, rating: learningEdit ? 'unrated' : existing.rating, reviewedAt: learningEdit ? '' : existing.reviewedAt, reviews: existing?.reviews || 0 };
}
export function rateStudyCard(card, rating, now = new Date()) {
  if (!['again', 'recalled'].includes(rating)) throw new Error('Choose a recall rating.');
  return { ...card, rating, reviewedAt: now.toISOString(), reviews: Math.min(1000000, card.reviews + 1) };
}
export const revisionPracticeNote='Try these prompts before reading your saved answers later in this export.';
export const revisionPracticeQuestions=set=>set.cards.map((card,index)=>`${index+1}. ${card.question.replace(/\s+/g,' ').trim()}`);
export function studyMarkdown(set) {
  const questions=revisionPracticeQuestions(set);
  const practice=questions.length?`## Questions for practice\n\n${revisionPracticeNote}\n\n${questions.join('\n\n')}\n\n## Saved answers and sources\n\n`:'No revision cards recorded.\n';
  return `# ${set.title || 'Untitled study set'}\n\nPersonal revision cards; answers are written by the user and are not verified clinical guidance.\nRecall ratings are self-reported, not competency scores.\n\n${practice}${set.cards.map((card,i) => `### ${i+1}. ${card.question}\n\n${card.answer}\n\nSource: ${card.source.citation}\n${learningSourceURL(card.source)||'Original link unavailable'}\nReading basis: ${readingLabels[card.source.readingBasis]}${card.source.retracted ? '\nWARNING: source marked as retracted in the attached index record.' : ''}\nLast recall rating: ${recallLabels[card.rating]}\nLast reviewed: ${card.reviewedAt || 'Not reviewed'}\nReview attempts: ${card.reviews}\nCard last edited: ${card.updatedAt}`).join('\n\n---\n\n')}\n`;
}

// A saved citation snapshot ends in its original DOI resolver link when
// available. References mentioned in the question/answer are not its source.
function revisionSourceDOI(source) {
 const terminal=/(?:^|\s)(https:\/\/(?:dx\.)?doi\.org\/[^\s?#]+)\s*$/i.exec(source.citation||'');
 const identifier=terminal&&workspaceIdentifier(terminal[1]);
 return identifier?.type==='doi'?identifier.value:null;
}
export function filterStudyCards(cards,{term='',rating='all'}={}){
 if(!['all','unrated','again','recalled'].includes(rating))throw Error('Choose a valid recall-rating filter.');
 if(typeof term!=='string'||term.length>250)throw Error('Use up to 250 characters to find cards.');
 const normalize=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en-GB');
 const words=normalize(term).trim().split(/\s+/).filter(Boolean),identifier=workspaceIdentifier(term);
 return cards.filter(card=>{
  if(rating!=='all'&&card.rating!==rating)return false;
  if(identifier?.type==='pmid')return card.source.pmid===identifier.value;
  if(identifier?.type==='doi')return (paperReference(learningSourceID(card.source))?.doi||revisionSourceDOI(card.source))===identifier.value;
  if(!words.length)return true;
  const value=normalize([card.question,card.answer,card.source.title,card.source.citation,card.source.pmid].join(' '));
  return words.every(word=>value.includes(word));
 });
}

// Derived solely from saved, self-rated cards. No automatic scheduling,
// proficiency judgement, or additional account writes.
export function revisionReturn(sets) {
 return sets.map(set=>{
  const again=set.cards.filter(card=>card.rating==='again').length;
  const unrated=set.cards.filter(card=>card.rating==='unrated').length;
  const last=set.cards.reduce((latest,card)=>card.reviewedAt>latest?card.reviewedAt:latest,'');
  const attempts=set.cards.reduce((n,card)=>n+card.reviews,0);
  return {set,again,unrated,last,attempts};
 }).sort((a,b)=>Number(b.again>0)-Number(a.again>0)||b.last.localeCompare(a.last)||b.set.updatedAt.localeCompare(a.set.updatedAt));
}

// Only existing catalogue IDs are stored. The bookmark is not an entitlement.
const bookmarkKey=(account,kind)=>typeof account==='string'&&account&&['unit','pack'].includes(kind)
 ? 'physiosidekick.learning-bookmarks.v1:'+kind+':'+encodeURIComponent(account):null;
export function learningBookmarks(storage,account,kind,allowed) {
 const key=bookmarkKey(account,kind);
 if(!key)return [];
 try {
  const raw=storage?.getItem(key);
  const ids=raw&&raw.length<=4096?JSON.parse(raw):[];
  return Array.isArray(ids)?[...new Set(ids.filter(id=>allowed.includes(id)))]:[];
 }catch{return [];}
}
export function toggleLearningBookmark(storage,account,kind,id,allowed) {
 const key=bookmarkKey(account,kind);
 if(!key||!allowed.includes(id)||!storage)return null;
 const ids=learningBookmarks(storage,account,kind,allowed);
 const next=ids.includes(id)?ids.filter(value=>value!==id):[id,...ids];
 try{storage.setItem(key,JSON.stringify(next));return next;}catch{return null;}
}

// Suggestions only. Existing self-ratings and dates already sync as part of
// the workspace; no separate progress copy, timed job or competency score.
export function scheduledRevision(sets,now=new Date()) {
 const hour=60*60*1000, at=now.getTime();
 return sets.flatMap(set=>{
  const scheduled=set.cards.flatMap(card=>{
   if(!['again','recalled'].includes(card.rating))return [];
   const reviewed=Date.parse(card.reviewedAt);
   if(!Number.isFinite(reviewed)||reviewed>at)return [];
   const next=reviewed+(card.rating==='again'?24:72)*hour;
   return [{id:card.id,next}];
  }).sort((a,b)=>a.next-b.next);
  const due=scheduled.filter(row=>row.next<=at).map(row=>row.id);
  return scheduled.length?[{set,due,next:scheduled[0].next}]:[];
 }).sort((a,b)=>a.next-b.next);
}

export function createLearningPreferenceClient(accountId,fetcher=fetch) {
 let snapshot=null, pending=null, knownRevision=-1, lastConfirmed=null;
 const choices=['goalMinutes','unitBookmarks','packBookmarks'];
 const sameChoices=(left,right)=>choices.every(key=>JSON.stringify(left[key])===JSON.stringify(right[key]));
 const publicSnapshot=()=>structuredClone(snapshot);
 const confirm=async (method,body)=>{
  const response=await fetcher('/api/learning-preferences',{
   method,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(7000),
   ...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})
  });
  if(!response.ok)throw Error(response.status===409?'Changed elsewhere. Reload account choices before editing.':
   method==='PUT'?'Save not confirmed. Reload account choices to check what was saved. Nothing will retry automatically.':'Account choices could not be checked. No retry was queued.');
  const data=await response.json();
  if(data?.accountId!==accountId||!Number.isSafeInteger(data.revision)||data.revision<0||data.revision>=Number.MAX_SAFE_INTEGER||
    ![0,30,60,120,240,480].includes(data.goalMinutes)||!['unitBookmarks','packBookmarks'].every(key=>
     Array.isArray(data[key])&&data[key].length<=16&&new Set(data[key]).size===data[key].length
     &&data[key].every(id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/.test(id))))throw Error('Invalid account response. Reload account choices.');
  if(method==='PUT'&&(data.revision!==body.revision+1||!sameChoices(data,body)))
   throw Error('Save not confirmed. Reload account choices to check what was saved.');
  if(data.revision<knownRevision||(data.revision===knownRevision&&lastConfirmed&&!sameChoices(data,lastConfirmed)))
   throw Error('The account returned older or inconsistent choices. Reload before editing.');
  snapshot={accountId,revision:data.revision,goalMinutes:data.goalMinutes,unitBookmarks:[...data.unitBookmarks],packBookmarks:[...data.packBookmarks]};
  knownRevision=snapshot.revision;lastConfirmed=snapshot;
  return publicSnapshot();
 };
 const perform=(method,body)=>{
  pending=confirm(method,body).catch(error=>{
   snapshot=null;
   if(error instanceof TypeError||error instanceof SyntaxError||['TimeoutError','AbortError'].includes(error?.name))
    throw Error(method==='PUT'?'Save not confirmed. Reload account choices to check what was saved. Nothing will retry automatically.':'Could not load account choices. Try reloading.');
   throw error;
  }).finally(()=>{pending=null;});
  return pending;
 };
 return {
  load:(refresh=false)=>pending||(snapshot&&!refresh?Promise.resolve(publicSnapshot()):perform('GET')),
  save(fields){
   if(pending||!snapshot)return Promise.reject(Error('Wait for account choices or reload before saving.'));
   if(!fields||typeof fields!=='object'||Array.isArray(fields)||Object.keys(fields).some(key=>!choices.includes(key)))
    return Promise.reject(Error('Choose valid learning preferences.'));
   const next={...snapshot,...structuredClone(fields)};
   if(sameChoices(next,snapshot))return Promise.resolve(publicSnapshot());
   return perform('PUT',next);
  }
 };
}
