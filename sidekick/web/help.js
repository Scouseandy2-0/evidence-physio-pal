import {formatNavigationDiagnostics,navigationRoute} from './navigation-diagnostics.js';
export const appRelease = '2026-12-03-password-security';
export const guideKey = 'physiosidekick.guide.hidden.v1';
export function guideProgress(workspace = {}) {
  const has = key => Array.isArray(workspace?.[key]) && workspace[key].length > 0;
  const saved=has('saved'), appraised=has('appraisals'), reflected=has('reflections');
  return [
    {title:'Keep a real paper',route:'research',done:saved,detail:saved
      ? 'You have a saved paper. In Research, follow another question or open the original of the paper you plan to use.'
      : 'Search a topic or PMID, open the original source and save a paper you want to look at again.'},
    {title:'Question what you read',route:saved||appraised?'appraisal':'research',done:appraised,detail:appraised
      ? 'Review a saved appraisal. Update the reading basis and notes if you have since read more of the paper.'
      : saved ? 'Open a saved paper and choose Appraise. Record whether you read the abstract or full text and add your own findings.'
      : 'Start in Research. Open a paper and choose Appraise to save it and write down what you read.'},
    {title:'Capture your learning',route:'cpd',done:reflected,detail:reflected
      ? 'Open My CPD to see your reflections. Add what changed or follow up on a planned action.'
      : 'In My CPD, add a reflection, your next step and the time you actually spent learning. You can start here without a paper.'}
  ];
}
export function guideHidden(storage) { try {return storage.getItem(guideKey)==='yes';}catch{return false;} }
export function setGuideHidden(storage,hidden) {
  if(typeof hidden!=='boolean')return false;
  try {
    const value=hidden?'yes':'no';
    storage.setItem(guideKey,value);
    // A privacy or restricted storage adapter can ignore a write without throwing.
    return storage.getItem(guideKey)===value;
  }catch{return false;}
}
export const reportCategories = {research:'Research search or paper links',saving:'Saving or syncing',anatomy:'Anatomy viewer',accessibility:'Reading or accessibility',other:'Something else'};
export function buildProblemReport(input, context = {}, now = new Date()) {
  if(!Object.hasOwn(reportCategories,input.category))throw new Error('Choose a problem area.');
  const description=String(input.description||'').trim(),expected=String(input.expected||'').trim();
  if(description.length<10||description.length>2000)throw new Error('Describe what happened in 10–2,000 characters.');
  if(expected.length>1000)throw new Error('Use up to 1,000 characters for what you expected.');
  const route=navigationRoute(context.route);
  const status=['loading','saved','pending','saving','offline','conflict','unavailable','error'].includes(context.syncStatus)?context.syncStatus:'unknown';
  const device=['iPhone or iPad','Mac','Other','Not specified'].includes(input.device)?input.device:'Not specified';
  const mode=['trial','browse','account'].includes(context.mode)?context.mode:'unknown';
  const storage={trial:'Browser trial (this tab only)',browse:'Browsing without account saving',account:'Account workspace',unknown:'Not confirmed'}[mode];
  const saveLine=mode==='browse'?'Account saving: not enabled':mode==='unknown'?'Save status: not confirmed':`${mode==='trial'?'Trial':'Account'} save status: ${status}`;
  const pending=context.pending===true?'yes':context.pending===false?'no':'not confirmed';
  const navigation=input.includeNavigation===true ? formatNavigationDiagnostics(context.navigation) : 'Recent app navigation: not included.';
  return `PhysioSidekick problem report\nCreated: ${now.toISOString()}\nApp release: ${appRelease}\nArea: ${reportCategories[input.category]}\nPage: ${route}\nDevice (chosen by me): ${device}\nStorage: ${storage}\n${saveLine}\nUnconfirmed device changes: ${pending}\n\nWhat happened / steps to reproduce:\n${description}\n\nWhat I expected:\n${expected||'Not provided'}\n\n${navigation}\n\nReport prepared on this device. It has not been sent. Review for private information before sharing.\n`;
}

export const versionReviewSteps = [
 {title:'Follow a research question',route:'research',detail:'Search a topic or exact PMID/DOI, open the original record and abstract, then save a paper. Check that retry and Stop search are understandable.'},
 {title:'Connect appraisal and CPD',route:'appraisal',detail:'From a saved paper, record your reading basis and own appraisal notes. Create a reflection, enter actual learning time and choose a review date. Try PDF and Word exports.'},
 {title:'Explore student learning',route:'learn',detail:'Open a supplied unit, follow its sources and try a personal revision card. Check that draft material and your own answers stay distinct.'},
 {title:'Check reading and navigation',route:'home',detail:'From the Overview, open Reading & iPhone setup. Check that enlarged text reflows and focus stays visible when opening or closing a dialog. Note the exact device, browser and input you actually used.'},
 {title:'Prepare a teaching session',route:'fcp',detail:'Read a supplied FCP draft, follow the source checkpoints and make an editable personal copy. Check attached references and export the plan.'},
 {title:'Check your saved work',route:'cpd',detail:'Wait for Account saved, reload, and check your reflection and review date. On another device, use the same account and Refresh from account. Export a backup from Your data & privacy.'}
];
export function buildVersionReview(input, now = new Date()) {
 const notes=String(input.notes||'').trim(),device=String(input.device||'Not specified');
 if(notes.length>8000)throw new Error('Keep review notes within 8,000 characters.');
 if(!['Not specified','iPhone or iPad','Mac','Other'].includes(device))throw new Error('Choose a review device.');
 return `PhysioSidekick owner review\nApp release: ${appRelease}\nPrepared: ${now.toISOString()}\nDevice: ${device}\n\nMy review notes:\n${notes||'No observations entered yet.'}\n\nSuggested areas to cover:\n${versionReviewSteps.map((step,i)=>`${i+1}. ${step.title}: ${step.detail}`).join('\n\n')}\n\nScope: anatomy is paused and is not part of this review. Report only the devices and accessibility tools you actually used. Independent content review, remaining device/accessibility coverage and final public-launch data/support arrangements are separate. This is an owner-review build, not clinical approval, a complete V1 sign-off or an App Store release.\n\nPrepared on this device; not submitted automatically. Avoid patient-identifiable information.\n`;
}
