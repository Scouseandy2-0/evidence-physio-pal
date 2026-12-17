// Shared commercial policy. Server identity and stored membership decide access.
export const freeLimits = Object.freeze({saved:25,appraisals:10,reflections:10,teachingPlans:3,studySets:3,cards:20});
export const planLabels={saved:'saved papers',appraisals:'paper appraisals',reflections:'CPD reflections',teachingPlans:'teaching plans',studySets:'revision sets',cards:'cards per revision set'};
const singularLabels={saved:'saved paper',appraisals:'paper appraisal',reflections:'CPD reflection',teachingPlans:'teaching plan',studySets:'revision set',cards:'card per revision set'};
export const planLabel=(key,count)=>count===1?singularLabels[key]:planLabels[key];
export function freeAllowanceSummary(key,count){
 const limit=freeLimits[key],remaining=Math.max(0,limit-count);
 return count<=limit?`${count} of ${limit} ${planLabel(key,limit)} saved · ${remaining} remaining.`:`${count} ${planLabel(key,count)} saved · Free includes ${limit} ${planLabel(key,limit)} · ${remaining} remaining.`;
}
export function freeLimitMessage(key){
 return `Free includes ${freeLimits[key]} ${planLabel(key,freeLimits[key])} at a time. Existing records remain available to read, edit and export.`;
}
export const plusPrices={monthly:{amount:799,label:'£7.99',period:'month'},annual:{amount:7900,label:'£79',period:'year'}};
export function plusAccess(membership,now=Date.now()){
 return !!membership && (membership.kind==='owner' || (['trial','paid'].includes(membership.kind)&&Number(membership.expiresAt)>now));
}
// Existing records remain editable/removable/exportable after downgrade. A new ID
// cannot sneak into an over-limit collection through an import or older client.
export function freeWorkspaceViolation(next,prior={}){
 for(const key of ['saved','appraisals','reflections','teachingPlans','studySets']){
  const before=prior[key]||[],after=next[key]||[];
  if(after.length<=freeLimits[key])continue;
  const existing=new Set(before.map(row=>row.id));
  if(after.some(x=>!existing.has(x.id)))return freeLimitMessage(key)+' Sidekick+ offers more space.';
 }
 const priorSets=new Map((prior.studySets||[]).map(set=>[set.id,set.cards]));
 for(const set of next.studySets||[]){
  if(set.cards.length<=freeLimits.cards)continue;
  const existing=new Set((priorSets.get(set.id)||[]).map(card=>card.id));
  if(set.cards.some(c=>!existing.has(c.id)))return freeLimitMessage('cards')+' Sidekick+ offers more space.';
 }
 return '';
}

// Existing openly labelled sample remains available. Additional Free material
// is a named slot, not the result of rearranging the catalogue, and is never
// opened by a browser entitlement hint. Review must cover the exact version.
const freeLearningSlots=Object.freeze({
 unit:Object.freeze(['finding-papers','study-design','interpreting-results']),
 pack:Object.freeze(['knee-oa-evidence','low-back-pain-evidence'])
});
function completedReviewDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const time=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===value&&time<=Date.now();
}
export function freeLearningAccess(kind,item){
 if(!item||!Object.hasOwn(freeLearningSlots,kind))return false;
 const slot=freeLearningSlots[kind].indexOf(item.id);
 if(slot===0)return true;
 if(slot<0)return false;
 const review=item.review;
 return review?.state==='reviewed'&&typeof review.reviewer==='string'&&!!review.reviewer.trim()&&
  completedReviewDate(review.reviewedAt)&&
  typeof item.version==='string'&&!!item.version&&review.reviewedVersion===item.version;
}
export function learningAccessSummary(kind,items){
 const count=items.filter(item=>freeLearningAccess(kind,item)).length;
 const cap=Object.hasOwn(freeLearningSlots,kind)?freeLearningSlots[kind].length:0;
 return count<cap?`${count} available now · up to ${cap} after independent review`:`${count} available`;
}
