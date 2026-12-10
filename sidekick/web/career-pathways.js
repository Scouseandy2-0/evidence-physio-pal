// A browser preference, never a role, subscription, credential or workspace record.
export const careerPathways=Object.freeze({
 student:{label:'Student',summary:'Learning units, personal revision, sources and reflection.'},
 professional:{label:'Professional',summary:'CPD review dates, appraisal, research and your portfolio.'},
 advanced:{label:'Advanced',summary:'Evidence, teaching plans, saved searches and follow-ups.'}
});
export const validCareerPathway=value=>typeof value==='string'&&Object.hasOwn(careerPathways,value);
export function careerPathwayKey(accountId){
 return typeof accountId==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(accountId)
  ? 'physiosidekick-career-pathway:account:v1:'+accountId : null;
}
export function createCareerPreferences(storage=()=>globalThis.localStorage){
 const visit=new Map();
 return {
  read(accountId){
   const key=careerPathwayKey(accountId);if(!key)return '';
   if(visit.has(key))return visit.get(key);
   try{const value=storage()?.getItem(key);return validCareerPathway(value)?value:'';}catch{return '';}
  },
  save(accountId,value){
   const key=careerPathwayKey(accountId);
   if(!key||value!==''&&!validCareerPathway(value))return false;
   try{
    const target=storage();if(!target)throw Error('Storage unavailable');
    if(value)target.setItem(key,value);else target.removeItem(key);
    visit.delete(key);return true;
   }catch{visit.set(key,value);return false;}
  },
  forgetVisit(){visit.clear();}
 };
}
const newest=rows=>(rows||[]).reduce((last,row)=>!last||
 (Date.parse(row.updatedAt)||0)>(Date.parse(last.updatedAt)||0)?row:last,null);
export function careerDashboard(choice,workspace,{due=0}={}){
 if(!validCareerPathway(choice))return [];
 const study=newest(workspace.studySets),plan=newest(workspace.teachingPlans),appraisal=newest(workspace.appraisals);
 const card=(title,detail,action,label,record='')=>({title,detail,action,label,record});
 const revision=card('Personal revision',study?study.title:'Keep your own questions and answers.','revision','Open revision');
 const evidence=card('Resume appraisal',appraisal?appraisal.title:'Find a paper and record what you actually read.',appraisal?'appraisal':'research',appraisal?'Open appraisal':'Find a source',appraisal?.id);
 const followups=card('CPD follow-ups',`${due} review dates due today or earlier.`,'due','View due reviews');
 if(choice==='student')return [
  card('Keep learning',study?'Continue your latest revision set: '+study.title:'Start with one learning unit.',study?'study':'units',study?'Continue revision':'Open starter units',study?.id),
  revision,card('Find or save a source','Follow the original paper, then keep it in your library.','research','Find a source'),
  card('Reflect and follow up','Capture a learning point and choose a review date.','reflection','Write a reflection')
 ];
 if(choice==='professional')return [
  card('Your CPD',due?`${due} review dates due today or earlier.`:'Capture one thing you learned.',due?'due':'reflection',due?'Review due learning':'Write a reflection'),
  evidence,card('Saved papers and research','Return to your sources, collections and notes.','library','Open saved papers'),
  card('Portfolio and export','Review your learning, optional monthly goal and selected exports.','cpd','Open My CPD')
 ];
 return [
  card('Evidence to teaching',plan?plan.title:'Plan a short teaching session.',plan?'teaching':'new-teaching',plan?'Continue teaching plan':'Create teaching plan',plan?.id),
  evidence,card('Return to a saved search',workspace.searches?.[0]?.term||workspace.searches?.[0]?.filters?.author||'Save a research question to return to it.',workspace.searches?.length?'saved-search':'research',workspace.searches?.length?'Run with original filters':'Find a source'),
  followups,card('FCP education','Open the existing draft packs. Check their review status before use.','fcp','Open FCP workspace')
 ];
}
