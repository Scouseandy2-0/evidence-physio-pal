import { citation, paperReference, doiPaperID, learningSourceURL } from './research.js';
export const readingLabels = { notRead: 'Not yet read', notRecorded: 'Reading basis not recorded', abstract: 'Abstract only', fullText: 'Full text' };
export function suggestedAgenda(minutes) {
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) throw new Error('Use a session length from 5 to 480 minutes.');
  const labels = ['Question and learning objectives', 'Examine the original source and its limitations', 'Discuss the fictional case or question', 'Agree takeaways, uncertainty and a next action'];
  const weights = [2, 5, 5, 3];
  const remaining = minutes - 4, raw = weights.map(w => remaining * w / 15);
  const slots = raw.map(n => 1 + Math.floor(n));
  const fractions = raw.map((n,i) => ({ i, fraction: n % 1 })).sort((a,b) => b.fraction - a.fraction || a.i - b.i);
  for (let left = minutes - slots.reduce((sum,n) => sum+n,0), i=0; i<left; i++) slots[fractions[i].i]++;
  return labels.map((label,i) => `${slots[i]} min: ${label}`).join('\n');
}
export function newTeachingPlan(topic = {}, id = crypto.randomUUID(), now = new Date()) {
  return { id, title: topic.title || 'Untitled teaching session', audience: 'FCP team', minutes: 15, objectives: topic.objectives || '', discussion: '', agenda: suggestedAgenda(15), preparation: '', takeaways: '', guidance: topic.source || '', sources: [], updatedAt: now.toISOString() };
}
export function teachingSource(paper, appraisal) {
  // Appraisals attached to another paper cannot describe this source.
  const matching = appraisal && (appraisal.pmid == null || String(appraisal.pmid) === String(paper.pmid))
    && (appraisal.paperId == null || appraisal.paperId === 'MED:' + paper.pmid) ? appraisal : null;
  const readingBasis = ['notRead', 'abstract', 'fullText'].includes(matching?.basis) ? matching.basis : 'notRecorded';
  return { pmid: paper.pmid, title: paper.title, citation: citation(paper).slice(0,20000), readingBasis, retracted: paper.retracted === true || matching?.sourceRetracted === true, attachedAt: new Date().toISOString() };
}
// Store this as ordinary guidance text, not as a structured PMID source.
export function teachingDOINote(guidance,paper,{retracted=false}={}) {
  const ref=paperReference(paper?.id);
  if(!ref?.doi||paper.pmid||doiPaperID(paper.doi)!==paper.id)throw Error('Choose a saved DOI-only paper.');
  const line='Original DOI: '+ref.url;
  const basis='Reading basis not recorded. Check current publication status before use.';
  const warning='WARNING: Source marked as retracted. Check the original notice before use.';
  const flagged=paper.retracted===true||retracted===true;
  // Keep original offsets and delimiters: guidance is learner-authored text.
  const lines=[...guidance.matchAll(/([^\r\n]*)(\r\n|\r|\n|$)/g)].filter(m=>m[0]||m.index<guidance.length);
  const matches=lines.map((m,i)=>m[1].trim()===line?i:-1).filter(i=>i>=0);
  if(matches.length){
    if(!flagged)return guidance;
    if(matches.length!==1)throw Error('There are multiple notes for this DOI; review them before adding a warning.');
    let index=matches[0];
    if(lines[index+1]?.[1].trim()===basis)index++;
    if(lines[index+1]?.[1].trim()===warning)return guidance;
    const row=lines[index],eol=row[2]||lines.find(m=>m[2])?.[2]||'\n';
    const end=row.index+row[0].length;
    const next=guidance.slice(0,end)+(row[2]?'':eol)+warning+(row[2]?eol:'')+guidance.slice(end);
    if(next.length>6000)throw Error('This citation will not fit. Shorten the existing guidance before adding it.');
    return next;
  }
  const safeTitle=String(paper.title||'').replace(/[\p{Cc}\p{Cf}\s]+/gu,' ').trim();
  if(!safeTitle)throw Error('This paper has no usable title.');
  const note=['Paper to check: '+safeTitle,line,'Reading basis not recorded. Check current publication status before use.',
    ...(paper.retracted===true||retracted?['WARNING: Source marked as retracted. Check the original notice before use.']:[])].join('\n');
  const next=guidance?guidance+'\n\n'+note:note;
  if(next.length>6000)throw Error('This citation will not fit. Shorten the existing guidance before adding it.');
  return next;
}
// Count only clearly timed items. Untimed items remain visible and should
// not be treated as having zero time or as evidence of delivered teaching.
export function teachingAgendaCheck(minutes, agenda = '') {
  if(!Number.isInteger(minutes)||minutes<5||minutes>480)return 'Choose a planned duration of 5 to 480 minutes before comparing the agenda.';
  const items=String(agenda??'').split(/\r\n|\r|\n/).map(line=>line.trim()).filter(Boolean);
  if(!items.length)return 'No agenda entered. Add timed items such as 5 min: Discuss the source.';
  let timed=0,total=0;
  for(const item of items){
    const match=/^(?:[-*•]\s+)?([1-9]\d{0,2})\s*(?:minutes?|mins?)\s*[:–—-]\s*\S/i.exec(item);
    if(match&&Number(match[1])<=480){timed++;total+=Number(match[1]);}
  }
  if(!timed)return 'No timed items recognised. Begin each timed line with a duration such as 5 min: Discuss the source.';
  const missed=items.length-timed,remaining=minutes-total;
  const timing=remaining<0?`${-remaining} min over the plan`
    :remaining>0?`${remaining} min not yet allocated to timed items`
    :missed?'timed items alone fill the planned duration':'timed items fit the planned duration';
  return `${total} min in timed items; ${timing}.${missed?` ${missed} ${missed===1?'line has':'lines have'} no recognised duration; check before teaching.`:''}`;
}

export function teachingSourceCheck(sources) {
  if(!sources.length)return 'No papers attached. Add a reference if this session relies on a specific paper.';
  const count={fullText:0,abstract:0,notRead:0,notRecorded:0};
  let retracted=0;
  for(const source of sources){
    const basis=Object.hasOwn(count,source.readingBasis)?source.readingBasis:'notRecorded';
    count[basis]++;
    if(source.retracted===true)retracted++;
  }
  return `Reading recorded: ${count.fullText} full text · ${count.abstract} abstract only · ${count.notRead} not yet read · ${count.notRecorded} not recorded.`
    + (retracted?` ${retracted} ${retracted===1?'source is':'sources are'} marked as retracted; check retraction notices before using these references.`:'')
    + ' These are recorded reading states, not evidence quality or clinical approval.';
}
export function teachingMarkdown(plan) {
  return `# ${plan.title || 'Untitled teaching session'}\n\nDraft teaching plan; clinical content requires professional review before delivery.\nAudience: ${plan.audience || 'Not recorded'}\nPlanned duration: ${plan.minutes} minutes\nTiming check: ${teachingAgendaCheck(plan.minutes,plan.agenda)}\nLast edited: ${plan.updatedAt}\n\n## Learning objectives\n${plan.objectives || 'Not recorded'}\n\n## Agenda\n${plan.agenda || 'Not recorded'}\n\n## Fictional case / discussion\n${plan.discussion || 'Not recorded'}\n\n## Facilitator preparation\n${plan.preparation || 'Not recorded'}\n\n## Takeaways and next action\n${plan.takeaways || 'Not recorded'}\n\n## Guidance / other references to check\n${plan.guidance || 'Not recorded'}\n\n## Indexed paper references\n${teachingSourceCheck(plan.sources)}\n\n${plan.sources.length ? plan.sources.map((s,i) => `${i+1}. ${s.citation}\n   ${learningSourceURL(s)||'Original link unavailable'}\n   Reading basis: ${readingLabels[s.readingBasis]}\n   Attached: ${s.attachedAt}${s.retracted ? '\n   WARNING: marked as retracted in the attached index record. Investigate the retraction notice.' : ''}`).join('\n\n') : ''}\n\nReferences are saved snapshots; check the original record, its currency and any applicable local pathway before teaching. This plan provides no accreditation or competency sign-off.\n`;
}

// Text reference only: no new persisted relationship, ownership or schema field.
export function teachingReflectionReference(plan){
 if(!plan||!/^[a-zA-Z0-9_-]{1,100}$/.test(plan.id)||!Number.isFinite(Date.parse(plan.updatedAt)))throw Error('Reopen a saved teaching session before reflecting.');
 return `Teaching session snapshot: ${String(plan.title||'Untitled teaching session').slice(0,180)} · ID ${plan.id} · last edited ${plan.updatedAt}. Not a live link; check the original evidence.${plan.sources?.some(s=>s.retracted===true)?' WARNING: an attached source is marked as retracted.':''}`;
}
