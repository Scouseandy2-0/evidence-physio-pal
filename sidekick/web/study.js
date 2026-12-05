import { readingLabels, teachingSource } from './teaching.js';
export const recallLabels = { again: 'Needs another look', recalled: 'Recalled (self-rated)', unrated: 'Not rated' };
export const newStudySet = (id = crypto.randomUUID(), now = new Date()) => ({ id, title: 'Untitled study set', cards: [], updatedAt: now.toISOString() });
export function cardFromNotes(appraisal) {
  if (!appraisal?.findings?.trim()) throw new Error('Add your own findings to this paper’s appraisal first.');
  const answer = [`My findings:\n${appraisal.findings}`, ...(appraisal.limitations ? [`Limitations:\n${appraisal.limitations}`] : []), ...(appraisal.uncertainties ? [`Uncertainty:\n${appraisal.uncertainties}`] : [])].join('\n\n');
  if (answer.length > 6000) throw new Error('These notes exceed the card limit. Write a shorter answer in your own words.');
  return { question: 'What did I learn from this paper, and what limitations should I remember?', answer };
}
export function saveStudyCard({ question, answer, paper, appraisal, source, existing, id = crypto.randomUUID(), now = new Date() }) {
  if (!question.trim() || question.length > 1000 || !answer.trim() || answer.length > 6000) throw new Error('Complete a question (up to 1,000 characters) and answer (up to 6,000 characters).');
  const candidate = source || (paper ? teachingSource(paper, appraisal) : null);
  if (!candidate) throw new Error('Choose a saved paper as the source.');
  // A source snapshot may outlast the library record. An edit or a less
  // complete index result must not erase a known warning for the same paper.
  const knownRetracted = (existing?.source.pmid === candidate.pmid && existing.source.retracted === true)
    || (paper?.pmid === candidate.pmid && teachingSource(paper, appraisal).retracted);
  const updatedSource = knownRetracted && !candidate.retracted ? { ...candidate, retracted: true } : candidate;
  const sourceChanged = !existing || ['pmid', 'title', 'citation', 'readingBasis', 'retracted'].some(key => existing.source[key] !== updatedSource[key]);
  const reference = sourceChanged ? updatedSource : existing.source;
  const changed = sourceChanged || existing.question !== question || existing.answer !== answer;
  return { id: existing?.id || id, question, answer, source: structuredClone(reference), updatedAt: changed ? now.toISOString() : existing.updatedAt, rating: changed ? 'unrated' : existing.rating, reviewedAt: changed ? '' : existing.reviewedAt, reviews: existing?.reviews || 0 };
}
export function rateStudyCard(card, rating, now = new Date()) {
  if (!['again', 'recalled'].includes(rating)) throw new Error('Choose a recall rating.');
  return { ...card, rating, reviewedAt: now.toISOString(), reviews: Math.min(1000000, card.reviews + 1) };
}
export function studyMarkdown(set) {
  return `# ${set.title || 'Untitled study set'}\n\nPersonal revision cards; answers are written by the user and are not verified clinical guidance.\nRecall ratings are self-reported, not competency scores.\n\n${set.cards.map((card,i) => `## ${i+1}. ${card.question}\n\n${card.answer}\n\nSource: ${card.source.citation}\nhttps://pubmed.ncbi.nlm.nih.gov/${card.source.pmid}/\nReading basis: ${readingLabels[card.source.readingBasis]}${card.source.retracted ? '\nWARNING: source marked as retracted in the attached index record.' : ''}\nLast recall rating: ${recallLabels[card.rating]}\nLast reviewed: ${card.reviewedAt || 'Not reviewed'}\nReview attempts: ${card.reviews}\nCard last edited: ${card.updatedAt}`).join('\n\n---\n\n')}\n`;
}

export function filterStudyCards(cards,{term='',rating='all'}={}){
 if(!['all','unrated','again','recalled'].includes(rating))throw Error('Choose a valid recall-rating filter.');
 if(typeof term!=='string'||term.length>250)throw Error('Use up to 250 characters to find cards.');
 const normalize=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en-GB');
 const words=normalize(term).trim().split(/\s+/).filter(Boolean);
 return cards.filter(card=>(rating==='all'||card.rating===rating)&&words.every(word=>normalize([card.question,card.answer,card.source.title,card.source.citation,card.source.pmid].join(' ')).includes(word)));
}
