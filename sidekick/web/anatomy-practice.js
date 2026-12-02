import { anatomySystems } from './anatomy.js';
import { structureDetails } from './anatomy-details.js';

export const anatomyPracticeModes = { identity: 'Structure identity (text)', Origin: 'Origins', Insertion: 'Insertions', 'Nerve supply': 'Innervation', Actions: 'Muscle actions' };
export function anatomyPracticeCards(system, ids, mode = 'identity') {
  if (!anatomyPracticeModes[mode]) throw Error('Choose a supported anatomy exercise.');
  const catalog = anatomySystems[system]?.catalog || [], allowed = new Set(ids);
  const cards = catalog.filter(s => allowed.has(s.id)).flatMap(s => {
    const detail = structureDetails(system, s.id);
    if (!detail.hasProfile || !detail.sources.length) return [];
    if (mode === 'identity') {
      const clues = detail.fields.slice(0,2).map(f=>`${f.label}: ${f.value}`).join('\n');
      return [{id:s.id,question:`Within this selection, which structure matches these draft notes?\n${clues}`,answer:s.name,sources:detail.sources,version:detail.review.version}];
    }
    const field = detail.fields.find(f => f.label === mode);
    if (!field) return [];
    return [{ id:s.id, question:`${mode} — ${s.name}?`, answer:field.value, sources:detail.sources, version:detail.review.version }];
  });
  // Notes may describe a bilateral pair or multiple groups identically. Keep
  // all matching labels instead of presenting one side/name as the only answer.
  if(mode !== 'identity') return cards;
  const clues = new Map();
  for(const card of cards){
    if(clues.has(card.question)){
      const existing=clues.get(card.question);existing.answer += ` / ${card.answer}`;
      for(const source of card.sources)if(!existing.sources.some(s=>s.url===source.url))existing.sources.push(source);
    }else clues.set(card.question,{...card,sources:[...card.sources]});
  }
  return [...clues.values()];
}
// Session-only self-ratings. Opening a model, revealing an answer or skipping
// cannot create a completion, CPD duration or competency score.
export function createAnatomyPractice(cards) {
  let index = 0, revealed = false;
  const ratings = new Map();
  return {
    get card() { return cards[index] || null; },
    get position() { return index + 1; },
    get total() { return cards.length; },
    get revealed() { return revealed; },
    get progress() { return {rated:ratings.size, recalled:[...ratings.values()].filter(r=>r==='recalled').length}; },
    reveal() { if (cards[index]) revealed = true; },
    rate(value) { if (!revealed || !cards[index] || !['again','recalled'].includes(value)) throw Error('Reveal the reference before rating your recall.'); ratings.set(index,value); },
    next() { if(cards.length) index = (index+1)%cards.length; revealed = false; },
    retry() { const again=cards.filter((_,i)=>ratings.get(i)==='again');return createAnatomyPractice(again); }
  };
}
