// Shared commercial policy. Server identity and stored membership decide access.
export const freeLimits = Object.freeze({saved:10,appraisals:3,reflections:3,teachingPlans:1,studySets:1,cards:10});
export const planLabels={saved:'saved papers',appraisals:'paper appraisals',reflections:'CPD reflections',teachingPlans:'teaching plans',studySets:'revision sets',cards:'cards per revision set'};
export const plusPrices={monthly:{amount:799,label:'£7.99',period:'month'},annual:{amount:7900,label:'£79',period:'year'}};
export function plusAccess(membership,now=Date.now()){
 return !!membership && (membership.kind==='owner' || (['trial','paid'].includes(membership.kind)&&Number(membership.expiresAt)>now));
}
// Existing records remain editable/removable/exportable after downgrade. A new ID
// cannot sneak into an over-limit collection through an import or older client.
export function freeWorkspaceViolation(next,prior={}){
 for(const key of ['saved','appraisals','reflections','teachingPlans','studySets']){
  const before=prior[key]||[],after=next[key]||[];
  if(after.length>freeLimits[key] && after.some(x=>!before.some(y=>y.id===x.id)))return `Free includes ${freeLimits[key]} ${planLabels[key]}. Keep your existing records or choose PhysioSidekick+ to add more.`;
 }
 for(const set of next.studySets||[]){
  const before=(prior.studySets||[]).find(s=>s.id===set.id)?.cards||[];
  if(set.cards.length>freeLimits.cards&&set.cards.some(c=>!before.some(old=>old.id===c.id)))return 'Free includes 10 cards per revision set. Save your existing work or choose PhysioSidekick+ to add more.';
 }
 return '';
}
