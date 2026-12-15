import {paperReference,doiPaperID,learningSourceID} from '../web/research.js';
const paperID=p=>{const ref=paperReference(p?.id);return ref&&(p.pmid??'')===ref.pmid&&(!ref.doi||doiPaperID(p.doi)===p.id)?p.id:null;};
const linkedID=p=>{const ref=paperReference(p?.paperId);return ref&&(p.pmid===undefined||(p.pmid??'')===ref.pmid)?p.paperId:null;};
// Call only after owner/revision validation, on that owner's prior workspace.
// Retraction is positive publication evidence, not a reversible reading choice.
export function retainWorkspaceSourceWarnings(next,prior){
 const known=new Set(),remember=(id,flag)=>{if(id&&flag===true)known.add(id);};
 for(const w of [prior,next]){
  for(const p of w?.saved||[])remember(paperID(p),p.retracted);
  for(const a of w?.appraisals||[])remember(linkedID(a),a.sourceRetracted);
  for(const r of w?.reflections||[])remember(linkedID(r),r.sourceRetracted);
  for(const p of w?.teachingPlans||[])for(const s of p.sources||[])remember(learningSourceID(s),s.retracted);
  for(const set of w?.studySets||[])for(const c of set.cards||[])remember(learningSourceID(c.source),c.source?.retracted);
 }
 for(const p of next.saved)if(known.has(paperID(p)))p.retracted=true;
 for(const a of next.appraisals)if(known.has(linkedID(a)))a.sourceRetracted=true;
 for(const r of next.reflections)if(known.has(linkedID(r)))r.sourceRetracted=true;
 for(const p of next.teachingPlans)for(const s of p.sources)if(known.has(learningSourceID(s)))s.retracted=true;
 for(const set of next.studySets)for(const c of set.cards)if(known.has(learningSourceID(c.source)))c.source.retracted=true;
 return next;
}
