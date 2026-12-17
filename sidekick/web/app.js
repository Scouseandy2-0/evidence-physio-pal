import {workspaceCapacity} from './workspace-capacity.js';
import {ctrSourceEditor,readCtrSourceEditor,refreshCtrSourceEditor} from './reference-source-review.js';
import {ctrProfiles,ctrRecord,ctrKey} from './harvard-ctr.js';
import {resourceDocumentSections} from './learning-documents.js';
import {availableReferenceStyles,referenceStyles,planSingleReferenceCopy,preferredReferenceStyle,rememberReferenceStyle,referenceSections,referenceReview,referenceVerificationSections,referenceVerificationText,referenceKey,actualAccessDate,referenceManagerRecords,referenceListText,copyFormattedReference,mergeReferenceMetadata} from './references.js';
import {installInformationNavigation} from './internal-navigation.js';
import {careerPathways,validCareerPathway,createCareerPreferences,createCareerPreferenceClient,careerDashboard} from './career-pathways.js';
import { anatomyPracticeModes, anatomyPracticeCards, createAnatomyPractice } from './anatomy-practice.js';
import {freeLimits,planLabels,planLabel,freeAllowanceSummary,freeLimitMessage,freeWorkspaceViolation,plusAccess,freeLearningAccess,learningAccessSummary} from './plans.js';
import {EditDrafts} from './edit-drafts.js';
import {setupScrollableTabs} from './tab-navigation.js';
import {registerPendingSaveLifecycle} from './lifecycle-saves.js';
import {createNavigationDiagnostics} from './navigation-diagnostics.js';
import {anatomyInventoryCSV} from './anatomy-inventory.js';
import { structureDetails, detailCoverage } from './anatomy-details.js';
import { regionalGuides, regionSources, nerveNotes, regionalStructures, regionMarkdown } from './regional-anatomy.js';
import { studentUnits, studentSources, studentUnitCounts, studentUnitMarkdown, studentRevisionPrompt, sampleUnit, samplePack } from './learning-library.js';
import { learningPacks, learningPackCounts, teachingFromPack, learningPackMarkdown } from './learning-library.js';
import { v1Criteria, v1Audience, readinessReviewed } from './readiness.js';
import { parseWorkspaceBackup, workspaceBackup, backupLimit, backupFilename } from './backup.js';
import { appRelease, versionReviewSteps, buildVersionReview, guideProgress, guideHidden, setGuideHidden, reportCategories, buildProblemReport } from './help.js';
import { anatomySystems, filterAnatomy, anatomyResearchTerm, anatomyLearningDraft } from './anatomy.js';
import { searchWorkspace, workspaceTypes } from './workspace-search.js';
import { readingDefaults, loadReading, saveReading, applyReading, watchReadingStorage } from './reading.js';
import { filterReflections, portfolioSummary, portfolioHTML, portfolioMarkdown, followUpSummary, assignReviewDate, clearReviewDate, localDay, dashboardLearningMonth, dashboardLibrary, monthlyGoalOptions, readMonthlyGoal, saveMonthlyGoal } from './portfolio.js';
import { newStudySet, cardFromNotes, studyCardDraftText, saveStudyCard, rateStudyCard, studyMarkdown, filterStudyCards, revisionReturn, learningBookmarks, toggleLearningBookmark, scheduledRevision, createLearningPreferenceClient } from './study.js';
import { newTeachingPlan, teachingSource, teachingMarkdown, teachingDOINote, teachingReflectionReference, suggestedAgenda, readingLabels } from './teaching.js';
import { loadOriginalAbstract, applyOriginalAbstract, retainSourceWarning, hasSourceWarning, paperLearningState, libraryRouteURL, readLibraryChoice, saveLibraryChoice, doajLookupURL } from './paper-details.js';
import { newAppraisal, appraisalFields, basisLabels, reflectionFromAppraisal, reflectionDraftText, appraisalMarkdown, appraisalReadingLinks } from './appraisal.js';
import { WorkspaceSync } from './sync.js';
import { TrialWorkspaceSync } from './trial.js';
import { validateWorkspace, emptyWorkspace, hasRecords, mergeWorkspaces } from './workspace-data.js';
import { searchPapers, externalResearchLinks, doiURL, safeURL, paperReference, learningSourceID, learningSourceURL, openAlexDOIPaper, mergeOpenAlexPapers, citation, toRIS, defaultFilters } from './research.js';
import { resources, questions, teachingTopics } from './content.js';
import { loadAccount, accountMode, accountSignInURL, accountLogout } from './account.js';

const icons = {
  home: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  research: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  learn: '<path d="m2 8 10-5 10 5-10 5L2 8Z"/><path d="M6 10v7c4 3 8 3 12 0v-7M22 8v8"/>',
  practice: '<rect x="3" y="6" width="18" height="15" rx="2"/><path d="M8 6V3h8v3m-4 5v6m-3-3h6"/>',
  cpd: '<path d="M8 3H5a2 2 0 0 0-2 2v15a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V5a2 2 0 0 0-2-2h-3"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="m8 13 3 3 5-6"/>',
  fcp: '<path d="M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4Z"/><path d="m8 12 3 3 5-6"/>',
  library: '<path d="M6 3h12v19l-6-4-6 4V3Z"/>',
  book: '<path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15"/>',
  anatomy: '<circle cx="12" cy="4" r="2"/><path d="M8 9h8m-4-3v8m-4 7 4-7 4 7M8 9l-3 5m11-5 3 5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.book}</svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const main = document.querySelector('main');
const dialog = document.querySelector('dialog');
// Native modal dialogs make the page inert, but WebKit can still move Tab
// focus to the document body at the ends of the dialog. Keep keyboard focus
// inside the open dialog in every engine.
dialog.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || !dialog.open || event.ctrlKey || event.metaKey) return;
  const nodes = [...dialog.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')]
    .filter(node => !node.disabled && node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden');
  if (!nodes.length) { event.preventDefault(); return; }
  event.preventDefault();
  const index = nodes.indexOf(document.activeElement);
  const next = index === -1
    ? (event.shiftKey ? nodes.length - 1 : 0)
    : (index + (event.shiftKey ? -1 : 1) + nodes.length) % nodes.length;
  nodes[next].focus();
});
let guideHiddenForVisit=null;
let readingSettings = {...readingDefaults};
try { readingSettings = loadReading(localStorage); } catch {}
applyReading(readingSettings,document.documentElement);
try {
  watchReadingStorage(localStorage,window,settings=>{
    readingSettings=applyReading(settings,document.documentElement);
    const form=document.querySelector('dialog[open] #reading-form');
    if(!form)return;
    for(const [name,value] of Object.entries(readingSettings)){
      const field=form.querySelector(`[name="${name}"]`);if(field)field.value=value;
    }
    const status=form.querySelector('#reading-save-status');
    if(status)status.textContent='Reading preferences updated from another tab in this browser.';
  });
} catch { /* This browser may block preference storage. */ }
let workspaceQuery = '', workspaceType = 'all', workspaceMatches = [], workspaceFocus = null, workspaceResultReturn=null;
const KEY = 'physiosidekick.workspace.v1';
let storageFailed = false;
let legacyWorkspace = null;
try {
  const stored = JSON.parse(localStorage.getItem(KEY));
  if (stored) legacyWorkspace = validateWorkspace(stored);
} catch { storageFailed = true; }
let workspace = emptyWorkspace();
let sync;
let route = location.hash.slice(1) || 'home';
let paperMap = new Map(workspace.saved.map(p => [p.id, p]));
let workspaceEpoch = 0;
const navigationDiagnostics = createNavigationDiagnostics();
let paperReturn = { route:'research', id:'', scrollY:0 };
let paperLookup = null;
let openAlexState=null, openAlexRequest=null;
function clearOpenAlexState(){
  openAlexRequest?.controller.abort();
  openAlexRequest=null;dropOpenAlexCards();openAlexState=null;
}
let filters = { ...defaultFilters };
let searchState = { term: '', papers: [], total: 0, nextCursor: '*', error: '', searched: false, loading: false };
let researchDraftTerm=null;
let controller;
let requestNumber = 0;
const abstractRequests = new Map();
const abstractErrors = new Map();
let anatomyWorkbenchCleanup=null;
let anatomySystem='skeleton', anatomyGuideId='', anatomySide='all';
let anatomyViewer=null, anatomyReady=false, anatomyTerm='', anatomyRegion='', anatomySelected=null, anatomyLoadVersion=0;
let learnTab = 'units';
let learningTabsCleanup=null;
let quizIndex = 0;
let quizAnswered = false;
let quizFinished = false;
let libraryFilter = '', libraryCollection = '', libraryUnfiled=false, librarySort='saved', libraryProgress='';
let cpdFormOpen = false;
let reflectionEditing = null;
let portfolioFilters = { from:'', to:'', kind:'', term:'', followUp:'' };
let reflectionDraft = null;
let activeAppraisal = null;
let activeTeaching = null;
const teachingDurationDrafts = new Map();
const editDrafts = new EditDrafts();
let activeStudy = null;
let studyFilters = {setId:null,term:'',rating:'all'};
let learningDownloadURL = null;
let referenceReportDownloadURL = null;
let studyPractice = null;
let studyDraft = null;
let toastTimer;
let portfolioDownloadURL = null;
let portfolioExportBusy = false;
const nav = [['plans','Sidekick+'], ['home', 'Overview'], ['research', 'Research'], ['learn', 'Learn'], ['practice', 'Practice resources'], ['cpd', 'My CPD'], ['fcp', 'FCP workspace'], ['library', 'Saved papers']];
let planExpiryTimer;
let sectionNavigation=null;
const membership=()=>sync?.mode==='trial'?{kind:'free'}:sync?.membership||{kind:'free'};
const isPlus=()=>plusAccess(membership());
function showUpgrade(reason='Sidekick+ offers more space and the current draft learning library.',key='') {
  const count=key?(workspace[key]||[]).length:0;
  const existing=key&&count?`<button type="button" class="button secondary" id="upgrade-open-existing">${key==='teachingPlans'&&count===1?'Open my saved teaching plan':'Open my saved work'}</button>`:'';
  openDialog(`<span class="eyebrow">SIDEKICK+</span><h2 id="dialog-title">${key==='teachingPlans'?'Your Free teaching-plan space is in use.':'More room for your learning.'}</h2><p>${esc(reason)}</p>${key?`<p class="allowance-summary" role="status">${esc(freeAllowanceSummary(key,count))}</p>`:''}<p>Reading, editing, accessibility and exports of your existing work remain available on Free.</p><div class="button-row">${existing}<button type="button" class="text-button" id="upgrade-keep-free">Keep using Free</button><a class="text-button" href="#plans">Compare Free and Sidekick+</a></div>`);
  document.querySelector('#upgrade-keep-free').onclick=()=>dialog.close();
  document.querySelector('#upgrade-open-existing')?.addEventListener('click',()=>{
    dialog.close();
    if(key==='teachingPlans'&&workspace.teachingPlans.length===1){activeTeaching=workspace.teachingPlans[0].id;navigate('teaching');}
    else navigateSection(({saved:'library',appraisals:'appraisal',reflections:'cpd',teachingPlans:'fcp',studySets:'learn'})[key]||'home');
  });
}
function canCreate(key){
 if(isPlus())return true;
 if((workspace[key]||[]).length<freeLimits[key])return true;
 showUpgrade(freeLimitMessage(key),key);return false;
}
function teachingAllowance(){
 return `<p class="subtle allowance-summary" data-teaching-allowance>${isPlus()?`Sidekick+: ${workspace.teachingPlans.length} ${planLabel('teachingPlans',workspace.teachingPlans.length)} saved. More space is subject to workspace capacity.`:esc(freeAllowanceSummary('teachingPlans',workspace.teachingPlans.length))+` Free includes ${freeLimits.teachingPlans} saved teaching plans at a time. Removing a plan frees its space; export it first if you want to keep a copy.`}</p>`;
}
async function refreshMembership(){
 if(sync?.mode==='trial')return;
 try{const response=await fetch('/api/membership',{credentials:'same-origin'}),data=await response.json();if(!response.ok||!['free','owner','trial','paid'].includes(data.kind))throw Error();sync.membership=data;schedulePlanExpiry();if(route==='plans')plans();else updatePlanLabel();}
 catch{toast('Plan status could not be refreshed. Existing records remain available.');}
}
function updatePlanLabel(){const el=document.querySelector('#membership-label');if(el)el.textContent=isPlus()?(membership().kind==='trial'?'Sidekick+ trial':'Sidekick+'):'Free plan';}
function updateExpiredPlanSummary(){
 // Preserve current focus and in-flight controls when an already open plan page ages out.
 const badge=document.querySelector('#plan-tier-badge'),heading=document.querySelector('#plan-tier-heading'),expiry=document.querySelector('#plan-tier-expiry');
 if(badge)badge.textContent='PhysioSidekick Free';
 if(heading)heading.textContent='A useful workspace. Room to grow.';
 if(expiry){expiry.hidden=false;expiry.textContent='Your Sidekick+ access has ended. Your existing records remain available. Refresh plan status if you recently changed your subscription.';}
 const summary=document.querySelector('#plan-paid-summary');if(summary)summary.textContent='Refresh plan status to check your subscription.';
}
function schedulePlanExpiry(){clearTimeout(planExpiryTimer);updatePlanLabel();const end=Number(membership().expiresAt);if(end>Date.now())planExpiryTimer=setTimeout(()=>{if(!isPlus()){if(route==='learn'&&learnTab==='anatomy')learn();if(route==='plans')updateExpiredPlanSummary();updatePlanLabel();}else schedulePlanExpiry();},Math.min(end-Date.now()+20,2147483647));}
function plans(){
 const m=membership(),plus=isPlus(),signed=!!sync?.account&&sync?.mode!=='trial';
 const rows=[['Research, abstracts & original links','Included','Included'],['Saved papers',String(freeLimits.saved),'Expanded workspace'],['Appraisals & CPD reflections',`${freeLimits.appraisals} of each`,'Expanded workspace'],['Personal revision',`${freeLimits.studySets} sets · ${freeLimits.cards} cards each`,'Expanded workspace'],['Teaching plans',`${freeLimits.teachingPlans} plans`,'Expanded workspace'],['Starter learning units',learningAccessSummary('unit',studentUnits),'All current draft units'],['FCP learning packs',learningAccessSummary('pack',learningPacks),'All current draft packs'],['Your saved records & exports','Always accessible','Always accessible'],['Text sizing & accessibility','All included','All included']];
 main.innerHTML=`${intro('YOUR LEARNING, CONNECTED','Compare Free and Sidekick+.','Start with one paper. Use Sidekick+ when you need more room or the full draft learning library.')}<section class="card plan-status"><div role="status" aria-atomic="true"><span class="badge" id="plan-tier-badge">${plus?'Sidekick+':'PhysioSidekick Free'}</span><h2 id="plan-tier-heading">${m.kind==='owner'?'Your builder access is included.':m.kind==='trial'&&plus?'Your 14-day + trial is active.':m.kind==='paid'&&plus?'Your + subscription is active.':'A useful workspace. Room to grow.'}</h2>${m.expiresAt&&plus?`<p id="plan-tier-expiry">Current access ends ${esc(new Date(m.expiresAt).toLocaleString('en-GB'))}. Refresh plan status after a billing change.</p>`:''}</div><div class="button-row"><button class="button secondary" id="refresh-plan">Refresh plan status</button>${signed&&m.hasBillingAccount&&m.billingManageable===true?'<button class="button secondary" id="manage-subscription">Manage subscription</button>':''}</div>${signed&&m.hasBillingAccount&&m.billingManageable!==true?'<p class="notice">Subscription management is temporarily unavailable here. Renewals may continue; contact <a href="mailto:support@physiosidekick.com">support@physiosidekick.com</a> to manage or cancel.</p>':''}</section><div class="plan-grid"><section class="card"><span class="eyebrow">PHYSIOSIDEKICK FREE</span><h2>Start a useful habit.</h2><p class="plan-price">£0</p><p>Find research and try the complete paper-to-reflection journey with a small personal workspace.</p><a class="button secondary" href="#research">Explore research</a></section><section class="card plus-card"><span class="eyebrow">SIDEKICK+</span><h2>Keep your learning together.</h2><p class="plan-price">£7.99 <span>/ month</span></p><p>Or £79 per year, billed annually. Access remains subject to storage and technical limits.</p><p>More space for saved papers, appraisals, CPD reflections, revision and teaching plans, plus the current learning library.</p>${!signed?'<a class="button" href="'+accountSignInURL('/#plans')+'" target="_top">Sign in to your account</a><p class="subtle">The browser demo uses Free limits and stays in this tab. Account trial availability is shown after sign-in.</p>':m.canStartTrial?'<button class="button" id="start-plus-trial">Start my 14-day Sidekick+ trial</button><p>No card needed. No automatic charge. One trial per account.</p>':m.trialUsed&&!plus?'<p>Your Sidekick+ trial has ended. Your existing records remain available.</p>':!plus?'<p>New Sidekick+ trials are not available for this account right now.</p>':''}${signed&&m.billingEnabled===true&&m.kind!=='owner'&&m.kind!=='paid'?'<div class="button-row"><button class="button" data-checkout="monthly">Choose monthly · £7.99</button>'+(m.billingAnnualEnabled!==false?'<button class="button secondary" data-checkout="annual">Choose annual · £79</button>':'')+'</div><p>Choosing a paid plan starts a separate paid subscription with payment due now; your no-card trial never converts automatically. Subscriptions renew until cancelled. Manage or cancel through Manage subscription.</p>':m.billingEnabled===true?'<p id="plan-paid-summary">Your current + access is shown above.</p>':'<p class="notice">New paid purchases are not open. These are the planned prices. Closing purchases does not stop existing subscriptions renewing.</p>'}<p id="plan-action-status" role="status"></p></section></div><section class="card"><h2>Choose the space you need.</h2><div class="plan-table-wrap" tabindex="0" role="region" aria-label="Free and Sidekick+ feature comparison"><table class="plan-table"><thead><tr><th scope="col">Feature</th><th scope="col">Free</th><th scope="col">Sidekick+</th></tr></thead><tbody>${rows.map(row=>`<tr>${row.map((cell,i)=>i?`<td>${esc(cell)}</td>`:`<th scope="row">${esc(cell)}</th>`).join('')}</tr>`).join('')}</tbody></table></div></section><section class="notice"><strong>Your learning stays yours.</strong> After + ends, you can still read, edit, remove and export existing saved records. Free limits apply when adding more. Interactive anatomy is not part of the planned paid launch. Supplied units and packs await independent review. This is educational software, not accredited training or patient-specific advice.</section>`;
 document.querySelector('#refresh-plan').onclick=refreshMembership;
 const action=async(path,body)=>{const status=document.querySelector('#plan-action-status');if(!signed){status.textContent='Sign in before managing a subscription.';return;}const buttons=[...main.querySelectorAll('#start-plus-trial,[data-checkout],#manage-subscription')];buttons.forEach(b=>b.disabled=true);status.textContent='Checking your account…';try{const response=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})}),data=await response.json();if(!response.ok)throw Error(data.error||'Please retry shortly.');if(data.url){const target=new URL(data.url);if(target.protocol!=='https:'||!['checkout.stripe.com','billing.stripe.com'].includes(target.hostname))throw Error('Unexpected billing destination.');window.location.assign(target.href);}else{sync.membership=data;schedulePlanExpiry();if(sync.pending&&sync.status!=='conflict')void sync.flush();plans();toast('Your 14-day Sidekick+ trial has started. No payment was taken.');}}catch(error){if(status.isConnected)status.textContent=error.message;}finally{buttons.forEach(b=>{if(b.isConnected)b.disabled=false;});}};
 document.querySelector('#start-plus-trial')?.addEventListener('click',()=>action('/api/membership/trial'));
 document.querySelector('#manage-subscription')?.addEventListener('click',()=>action('/api/billing/portal'));
 document.querySelectorAll('[data-checkout]').forEach(b=>b.onclick=()=>action('/api/billing/checkout',{interval:b.dataset.checkout}));
}
function persist() {
  if (!sync?.account) { toast('Connect to your account before saving.'); return false; }
  return sync.queue(workspace);
}
function queueRecordChanges(changes) {
  const previous = Object.fromEntries(Object.keys(changes).map(key => [key, workspace[key]]));
  Object.assign(workspace, changes);
  if (persist()) return true;
  Object.assign(workspace, previous);
  toast('The change could not be queued. Your existing records are unchanged. Check the save status and retry.');
  return false;
}
function queueObjectChanges(record, changes) {
  const previous = Object.fromEntries(Object.keys(changes).map(key => [key, record[key]]));
  Object.assign(record, changes);
  if (persist()) return true;
  Object.assign(record, previous);
  toast('The reference change could not be queued. Your existing references are unchanged. Check the save status and retry.');
  return false;
}
const editKey=(collection,record)=>`${collection}:${record.id}`;
let draftReviewFocus='',draftSummarySignature='';
function focusDraftReview(){
  if(!draftReviewFocus)return false;
  const key=draftReviewFocus;draftReviewFocus='';
  const heading=[...main.querySelectorAll('[data-edit-draft]')].find(el=>el.dataset.editDraft===key&&!el.hidden)?.querySelector('[role="status"]');
  if(!heading)return false;
  heading.tabIndex=-1;heading.scrollIntoView?.({block:'nearest'});heading.focus({preventScroll:true});return true;
}
// In-memory recovery metadata stays with the draft entry, including after its
// accepted record is removed. It is never added to the workspace or account API.
function stageEditorFields(collection,record,fields){
  const key=editKey(collection,record);editDrafts.stage(key,record,fields);
  const entry=editDrafts.entries.get(key);if(!entry)return;
  if(!entry.recovery){
    const lines=[`Record: ${collection} · ${record.id}`,`Saved title: ${record.title||'Not recorded'}`],ids=[];
    if(record.updatedAt)lines.push(`Accepted record last edited: ${record.updatedAt}`);
    const addSource=(id,source,basis)=>{
      const ref=paperReference(id);if(!ref)return;
      ids.push(id);lines.push(`Source: ${id}`,ref.url);
      if(source?.title)lines.push(`Source title: ${source.title}`);
      if(source?.citation)lines.push(`Source citation: ${source.citation}`);
      if(basis)lines.push(`Reading basis: ${readingLabels[basis]||'Reading basis not recorded'}`);
      if(source?.attachedAt)lines.push(`Source attached: ${source.attachedAt}`);
    };
    if(collection==='saved')addSource(record.id,record);
    if(collection==='appraisals')addSource(record.paperId,record,record.basis);
    for(const source of collection==='teachingPlans'?record.sources||[]:collection==='studySets'?(record.cards||[]).map(c=>c.source):[])addSource(learningSourceID(source),source,source?.readingBasis);
    entry.recovery={ownerId:sync?.account?.id,text:lines.join('\n'),ids:[...new Set(ids)],warnings:new Set()};
  }
  if(entry.recovery.ownerId===sync?.account?.id)for(const id of entry.recovery.ids)if(hasSourceWarning(workspace,id))entry.recovery.warnings.add(id);
}
function editorDraftText(key){
  const text=editDrafts.text(key),context=editDrafts.entries.get(key)?.recovery;if(!text||!context)return text;
  if(context.ownerId===sync?.account?.id)for(const id of context.ids)if(hasSourceWarning(workspace,id))context.warnings.add(id);
  return [text,'Captured accepted source context (not a live link):',context.text,...[...context.warnings].map(id=>`WARNING: source ${id} marked as retracted. Investigate the original notice.`)].join('\n\n');
}
function saveEditorFields(collection,record,fields){
  const key=editKey(collection,record);
  stageEditorFields(collection,record,fields);
  return retryEditorFields(collection,record);
}
function retryEditorFields(collection,record){
  const key=editKey(collection,record);
  const ok=editDrafts.attempt(key,record,next=>{
    if(workspace[collection].find(r=>r.id===record.id)!==record)throw Error('The saved record changed. Download this draft before reopening the record.');
    if(!sync?.account||sync.combining||sync.replacing||sync.status==='loading')return false;
    const timestamp=collection==='saved'?{}:{updatedAt:new Date().toISOString()};
    const candidate={...next,...timestamp};
    const data={...workspace,[collection]:workspace[collection].map(r=>r===record?candidate:r)};
    validateWorkspace(data);
    if(!sync.queue(data))return false;
    Object.assign(record,candidate);return true;
  });
  updateEditorDrafts();return ok;
}
function editorDraftPanel(collection,record,anchor){
  const key=editKey(collection,record),panel=document.createElement('section');
  const cue=document.createElement('div');cue.className='autosave-cue';cue.dataset.autosaveKey=key;
  const label=document.createElement('strong');label.textContent=collection==='studySets'?'Set title saves automatically. Cards use Save card.':collection==='saved'?'Collection and notes save automatically.':'Saves automatically as you type.';
  const feedback=document.createElement('span');feedback.dataset.autosaveStatus='';
  if(collection!=='saved')feedback.setAttribute('role','status');
  cue.append(label,feedback);
  // Saved-paper collections can have multiple editors; use their existing
  // field/button area, while the other editors place the cue before fields.
  if(collection==='saved')anchor.querySelector('.saved-extra')?.prepend(cue);
  else anchor.prepend(cue);

  panel.className='notice';panel.dataset.editDraft=key;
  const status=document.createElement('p');status.setAttribute('role','status');panel.append(status);
  const buttons=document.createElement('div');buttons.className='button-row';panel.append(buttons);
  for(const [label,action] of [['Retry these edits',()=>{if(retryEditorFields(collection,record)){toast('Edits queued for saving');anchor.querySelector('input,textarea,select')?.focus({preventScroll:true});}}],['Download unsaved text',()=>download('physiosidekick-unsaved-edit.txt',editorDraftText(key),'text/plain')],['Discard these edits',()=>confirmDraftDiscard('unsaved text',()=>{editDrafts.forget(key);render();main.focus({preventScroll:true});})]]){
    const button=document.createElement('button');button.type='button';button.className='button secondary';button.textContent=label;button.onclick=action;buttons.append(button);
  }
  anchor.append(panel);updateEditorDrafts();
}
function updateAutosaveCues(state=sync){
  for(const cue of document.querySelectorAll('[data-autosave-key]')){
    const key=cue.dataset.autosaveKey,feedback=cue.querySelector('[data-autosave-status]');
    const invalidDuration=key.startsWith('teachingPlans:')&&teachingDurationDrafts.has(key.slice('teachingPlans:'.length));
    let message,tone='pending';
    if(invalidDuration||editDrafts.has(key)){message=invalidDuration?'Duration not saved — correct the value.':'Edits not yet saved — review the unsaved text below.';tone='error';}
    else if(!state?.account||state.status==='loading'||state.combining||state.replacing){message='Waiting for workspace access.';}
    else if(state.invalidPending||state.recoveryRequired||['offline','error','conflict','capacity','unavailable'].includes(state.status)){message='Save needs attention — check workspace status.';tone='error';}
    else if(state.pending||state.status==='saving'||state.status==='pending'){message=state.status==='saving'?'Saving workspace changes…':'Workspace changes pending…';}
    else if(state.status==='saved'){message=state.mode==='trial'?'Workspace saved in this tab only.':'Workspace saved.';tone='saved';}
    else message='Check workspace save status.';
    if(feedback.textContent!==message)feedback.textContent=message;
    cue.dataset.state=tone;
  }
}
function updateEditorDrafts(){
  updateAutosaveCues();
  document.querySelectorAll('[data-edit-draft]').forEach(panel=>{
    const key=panel.dataset.editDraft,visible=editDrafts.has(key),status=panel.querySelector('[role="status"]');
    panel.hidden=!visible;
    const message=visible?`Unsaved text: ${editDrafts.error(key)||'This text is not yet queued. Use Save collection & notes to save it now.'}`:'';
    if(status.textContent!==message)status.textContent=message;
  });
  let summary=document.querySelector('#unsubmitted-drafts');
  if(!summary){summary=document.createElement('section');summary.id='unsubmitted-drafts';summary.className='notice error';main.before(summary);}
  const rows=[...editDrafts.entries.keys()].map(key=>{
    const [collection,...parts]=key.split(':'),id=parts.join(':');
    const record=workspace[collection]?.find(item=>item.id===id)??null;
    const label=record?.title||record?.paperTitle||record?.source?.title||'';
    return {key,collection,id,available:!!record,label};
  });
  const signature=JSON.stringify(rows);
  if(draftSummarySignature===signature)return;
  draftSummarySignature=signature;
  summary.hidden=!rows.length;summary.replaceChildren();if(!rows.length)return;
  const status=document.createElement('p');status.setAttribute('role','status');status.textContent=`${rows.length} ${rows.length===1?'record has':'records have'} unsaved text in this tab. Download it before closing or reloading. Workspace backups include accepted records, not these drafts.`;summary.append(status);
  const labels={saved:'paper notes',appraisals:'appraisal',teachingPlans:'teaching session',studySets:'revision title'};
  for(const {key,collection,id,available,label} of rows){
    const row=document.createElement('div');row.className='button-row';summary.append(row);
    const button=document.createElement('button');button.type='button';button.className='text-button';
    if(!available){
      const note=document.createElement('span');note.textContent=`Saved ${labels[collection]} no longer available. The draft is still here.`;row.append(note);
      button.textContent=`Download this ${labels[collection]} draft`;
      button.onclick=()=>download('physiosidekick-unsaved-edit.txt',editorDraftText(key),'text/plain');
      const discard=document.createElement('button');discard.type='button';discard.className='text-button';discard.textContent='Discard this unavailable record’s draft';
      discard.onclick=()=>confirmDraftDiscard('unsaved text',()=>{editDrafts.forget(key);updateEditorDrafts();(summary.querySelector('button')||main).focus({preventScroll:true});});
      row.append(button,discard);continue;
    }
    button.textContent=`Review unsaved ${labels[collection]}${label?`: ${label}`:''}`;
    button.onclick=()=>{
      draftReviewFocus=key;
      if(collection==='saved'){
        const visible=[...main.querySelectorAll('[data-edit-draft]')].some(el=>el.dataset.editDraft===key&&!el.hidden);
        if(!visible){libraryFilter='';libraryCollection='';libraryUnfiled=false;libraryProgress='';}
      }else{
        if(collection==='appraisals')activeAppraisal=id;
        if(collection==='teachingPlans')activeTeaching=id;
        if(collection==='studySets'){activeStudy=id;studyPractice=null;}
      }
      const next={saved:'library',appraisals:'appraisal',teachingPlans:'teaching',studySets:'study'}[collection];
      const sameRoute=location.hash===`#${next}`;navigate(next);if(sameRoute&&!focusDraftReview())main.focus({preventScroll:true});
    };
    row.append(button);
  }
  const exportButton=document.createElement('button');exportButton.type='button';exportButton.className='button secondary';exportButton.textContent='Download all unsaved text';exportButton.onclick=downloadUnsavedEdits;summary.append(exportButton);
}
function downloadUnsavedEdits(){download('physiosidekick-unsaved-edits.txt',[...editDrafts.entries.keys()].map(key=>`${key.split(':')[0]}\n${editorDraftText(key)}`).join('\n\n---\n\n'),'text/plain');}
function allowEditorExport(collection,record){
  if(editDrafts.has(editKey(collection,record))){toast('Retry, download or discard your unsaved text before exporting this saved record.');return false;}return true;
}
function toast(message) {
  clearTimeout(toastTimer); const el = document.querySelector('#toast'); el.textContent = message; el.classList.add('toast-show');
  toastTimer = setTimeout(() => el.classList.remove('toast-show'), 4500);
}
let dialogReturnFocus = null;
let dialogGeneration=0;
function openDialog(html, opener = null) {
  dialogGeneration++;
  if (!dialog.open) dialogReturnFocus = opener || document.activeElement;
  if(referenceReportDownloadURL){URL.revokeObjectURL(referenceReportDownloadURL);referenceReportDownloadURL=null;}
  if(learningDownloadURL){URL.revokeObjectURL(learningDownloadURL);learningDownloadURL=null;}
  dialog.dataset.paperId = '';
  const content=dialog.querySelector('#dialog-content');
  content.innerHTML = `<div class="dialog-body">${html}</div>`;
  const heading=content.querySelector('#dialog-title');
  if(heading){heading.tabIndex=-1;heading.setAttribute('autofocus','');}
  if(!dialog.open)dialog.showModal();
  if(heading&&document.activeElement!==heading)heading.focus({preventScroll:true});
  // Return to the beginning even when reusing a previously scrolled dialog.
  content.scrollTop=0;dialog.scrollTop=0;
}
function confirmDraftDiscard(label, discard) {
  openDialog(`<h2 id="dialog-title">Discard this ${label} draft?</h2><p>Your unfinished changes have not been saved. Keep editing to return to the draft.</p><div class="button-row"><button class="button" id="keep-draft">Keep editing</button><button class="danger-button" id="discard-draft">Discard draft</button></div>`);
  document.querySelector('#keep-draft').onclick = () => dialog.close();
  document.querySelector('#discard-draft').onclick = () => { dialog.close(); discard(); };
}
function navigate(next) { if (location.hash === `#${next}`) render(); else location.hash = next; }
function focusPageHeading(){
 const heading=main.querySelector('h1');
 if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
 else main.focus({preventScroll:true});
}
function navigateSection(next){
 sectionNavigation=next;
 if(location.hash===`#${next}`){render();sectionNavigation=null;window.scrollTo(0,0);focusPageHeading();}
 else if(window.history?.pushState){
   // New section activation must not inherit fragment-history restoration.
   // Browser Back/Forward and the dedicated paper/search return paths keep their existing handling.
   window.history.pushState(window.history.state,'',`#${next}`);handleRouteChange();
 }else navigate(next);
}

// Actual fixed bar heights can grow when text is enlarged or labels reflow.
 // Keep browser keyboard scrolling and the document footer clear of both bars.
if (typeof ResizeObserver === 'function') {
  const bars = [[document.querySelector('.topbar'), '--mobile-header-height'],
    [document.querySelector('#mobile-nav'), '--mobile-nav-height']];
  const observer = new ResizeObserver(() => {
    for (const [bar, variable] of bars) {
      const height = bar?.getBoundingClientRect().height || 0;
      if (height) document.documentElement.style.setProperty(variable, Math.ceil(height)+'px');
    }
  });
  for (const [bar] of bars) if (bar) observer.observe(bar);
}

function updateNav() {
  document.querySelector('#desktop-nav').innerHTML = nav.map(([id, label]) => `<a href="#${id}" class="nav-item ${route === id ? 'active' : ''}" ${route === id ? 'aria-current="page"' : ''}>${icon(id)}<span class="nav-title">${label}</span>${id === 'fcp' ? '<span class="premium">PREVIEW</span>' : ''}${id === 'library' ? `<span class="count">${workspace.saved.length}</span>` : ''}</a>`).join('');
  const mobile = [['home', 'Home'], ['research', 'Research'], ['learn', 'Learn'], ['cpd', 'CPD']];
  document.querySelector('#mobile-nav').innerHTML = mobile.map(([id, label]) => `<a href="#${id}" class="${route === id ? 'active' : ''}" ${route === id ? 'aria-current="page"' : ''}>${icon(id)}<span>${label}</span></a>`).join('')+`<button type="button" id="mobile-more" aria-haspopup="dialog" class="${['fcp','practice','library','plans','account-settings'].includes(route)?'active':''}">${icon('book')}<span>More</span></button>`;
  document.querySelector('#mobile-more').onclick=()=>{
    openDialog('<h2 id="dialog-title">More from PhysioSidekick</h2><nav aria-label="More workspace destinations" class="more-destinations">'+[['fcp','FCP workspace'],['practice','Practice resources'],['library','Saved papers'],['plans','Sidekick+'],['account-settings','Account settings']].map(([id,label])=>`<a href="#${id}" class="button secondary" ${route===id?'aria-current="page"':''}>${label}</a>`).join('')+'</nav>');
    dialog.querySelectorAll('.more-destinations a').forEach(a=>a.onclick=()=>dialog.close());
  };
  document.querySelector('#breadcrumb').textContent = nav.find(([id]) => route === id)?.[1] || (route === 'paper' ? 'Paper details' : route === 'appraisal' ? 'Paper appraisal' : route === 'teaching' ? 'Teaching session' : route === 'study' ? 'My revision' : route === 'workspace-search' ? 'Search workspace' : 'Overview');
}
function intro(eyebrow, title, description, action = '') {
  const back=workspaceResultReturn?.route===route?'<nav aria-label="Return to workspace search"><a class="text-button" id="back-to-workspace-results" href="#workspace-search">Back to workspace results</a></nav>':'';
  return `<div class="page-intro"><span class="eyebrow">${eyebrow}</span><div class="title-row"><h1>${title}</h1>${action}</div>${back}<p>${description}</p></div>`;
}
function searchForm(id, value = '', hero = false) {
  return `<form id="${id}" class="${hero ? '' : 'searchbox research-search'}">${hero ? '<div class="searchbox">' : ''}${icon('research')}<input type="search" name="topic" aria-label="Search research papers" placeholder="${hero ? 'Search a topic' : 'Topic, DOI or PMID'}" value="${esc(value)}" maxlength="250" ${hero ? 'required' : ''}><button class="button ${hero ? 'light' : ''}" type="submit">Search</button>${hero ? '</div>' : ''}</form>`;
}
function workspaceSearchPage() {
  main.innerHTML = `${intro('FIND WHAT YOU KEPT', 'Search your workspace.', 'Find your saved papers, notes, appraisals, reflections, teaching sessions and revision cards.')}<form id="workspace-search-form" class="card"><div class="form-row"><div class="field"><label for="workspace-query">Search saved content</label><input id="workspace-query" type="search" maxlength="250" value="${esc(workspaceQuery)}" placeholder="A topic, note, author, DOI or PMID"></div><div class="field"><label for="workspace-type">Record type</label><select id="workspace-type">${Object.entries(workspaceTypes).map(([key,label]) => `<option value="${key}" ${workspaceType === key ? 'selected' : ''}>${label}</option>`).join('')}</select></div></div><div class="button-row"><button class="button" type="submit">Search my records</button><button class="button secondary" id="reset-workspace-search" type="button">Clear search</button></div></form><div class="notice">This searches the workspace loaded on this device. Use Refresh from account to load another device’s latest saves. To discover new publications, open Research.</div><p id="workspace-search-status" class="subtle" role="status" aria-atomic="true"></p><section id="workspace-matches" aria-label="Workspace search results"></section>`;
  const query=main.querySelector('#workspace-query'), type=main.querySelector('#workspace-type');
  const apply=()=>{workspaceQuery=query.value;workspaceType=type.value;renderWorkspaceMatches();};
  main.querySelector('#workspace-search-form').onsubmit=e=>{e.preventDefault();apply();};
  main.querySelector('#reset-workspace-search').onclick=()=>{
    query.value='';type.value='all';apply();query.focus({preventScroll:true});
  };
  main.querySelector('#workspace-matches').onclick=e=>{
    const button=e.target.closest('[data-open-workspace-result],#broaden-workspace-search');
    if(!button)return;
    if(button.id==='broaden-workspace-search'){
      type.value='all';apply();query.focus({preventScroll:true});return;
    }
    openWorkspaceResult(workspaceMatches[Number(button.dataset.openWorkspaceResult)]);
  };
  renderWorkspaceMatches();
}
function renderWorkspaceMatches() {
  const area = document.querySelector('#workspace-matches');
  const status = document.querySelector('#workspace-search-status');
  workspaceMatches=[];
  status.textContent='';
  if (!sync?.account) { area.innerHTML = '<p>Connect to your account to search saved records.</p>'; return; }
  if (!workspaceQuery.trim()) { area.innerHTML = '<div class="empty"><h2>What are you looking for?</h2><p>Search words from a title, a personal note or a learning activity.</p></div>'; return; }
  let data;
  try { data = searchWorkspace(workspace,workspaceQuery,{type:workspaceType}); } catch(e) { status.textContent=e.message;area.replaceChildren();return; }
  workspaceMatches = data.results;
  status.textContent = `${data.total} matching ${data.total === 1 ? 'record' : 'records'}${data.total > data.results.length ? ` · Showing ${data.results.length}; narrow your words or record type to see specific matches` : ''}`;
  area.innerHTML = data.results.length ? `<div class="paper-list">${data.results.map((result,index) => `<article class="card"><span class="badge">${esc(workspaceTypes[result.type])}</span><h2>${esc(result.title)}</h2><p class="subtle">${esc(result.meta)}</p><p>${esc(result.snippet)}</p><button class="button secondary" data-open-workspace-result="${index}" data-workspace-result-key="${esc(workspaceResultKey(result))}" ${result.type==='paper'?`data-workspace-paper-return="${esc(result.id)}"`:''} aria-label="Open ${esc(result.title)}">Open matching record</button></article>`).join('')}</div>` : `<div class="empty"><h2>No saved records match</h2><p>Try fewer words or look in a different type of record. New publication searches are in Research.</p>${workspaceType==='all'?'':'<button class="button secondary" type="button" id="broaden-workspace-search">Search all record types</button>'}</div>`;
}
const workspaceResultKey=result=>JSON.stringify([result.type,result.id,result.childId||'']);
function openWorkspaceResult(result) {
  if (!result) return;
  if (studyDraft?.dirty) { activeStudy = studyDraft.setId; navigate('study'); toast('Save or cancel the current revision card first.'); return; }
  if (cpdFormOpen && reflectionDraft) { navigate('cpd'); toast('Save or cancel the current reflection first.'); return; }
  if (result.type === 'paper') { paperDetail(result.id); return; }
  const resultRoute={appraisal:'appraisal',reflection:'cpd',teaching:'teaching',revision:'study'}[result.type];
  if(resultRoute)workspaceResultReturn={route:resultRoute,key:workspaceResultKey(result),scrollY:window.scrollY||0};
  if (result.type === 'appraisal') { activeAppraisal = result.id; navigate('appraisal'); return; }
  if (result.type === 'reflection') { portfolioFilters = {from:'',to:'',kind:'',term:'',followUp:''}; workspaceFocus = {selector:`[data-reflection="${result.id}"]`}; navigate('cpd'); return; }
  if (result.type === 'teaching') { activeTeaching = result.id; navigate('teaching'); return; }
  if (result.type === 'revision') { activeStudy = result.id; studyPractice = null; studyDraft = null; workspaceFocus = {selector:`[data-study-card="${result.childId}"]`}; navigate('study'); }
}
function applyWorkspaceFocus() {
  if (!workspaceFocus) return;
  const target = document.querySelector(workspaceFocus.selector); workspaceFocus = null;
  if (!target) return;
  target.setAttribute('tabindex','-1'); target.classList.add('workspace-found'); target.focus({preventScroll:true}); target.scrollIntoView({block:'start',behavior:'instant'});
  setTimeout(() => target.classList.remove('workspace-found'),4000);
}
function readingAndInstall() {
  const installed = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  openDialog(`<span class="eyebrow">MAKE IT COMFORTABLE</span><h2 id="dialog-title">Reading & app installation</h2><form id="reading-form"><div class="field"><label for="reading-size">Text size</label><select id="reading-size" name="size"><option value="standard">Standard</option><option value="larger">Larger · 112.5%</option><option value="largest">Largest · 125%</option></select></div><div class="field"><label for="reading-spacing">Text spacing</label><select id="reading-spacing" name="spacing"><option value="standard">Standard</option><option value="comfortable">More space between lines and words</option></select></div><div class="field"><label for="reading-motion">Motion</label><select id="reading-motion" name="motion"><option value="system">Follow device preference</option><option value="reduced">Reduce motion</option></select></div><p id="reading-save-status" role="status">Reading preferences apply to this browser or Home Screen app on this device.</p><button type="button" class="text-button" id="reset-reading">Reset reading preferences</button></form><section class="install-help" aria-labelledby="learn-tabs-help"><h3 id="learn-tabs-help">Find more Learn tabs</h3><p>On a narrow screen, the Learn tabs can wrap onto a second row. Choose Starter units, My revision or Critical appraisal to continue. If the tabs overflow at your text size, use Earlier tabs or More tabs.</p></section><details class="voiceover-help" id="voiceover-help"><summary>Using VoiceOver on iPhone</summary><p>VoiceOver is your iPhone’s screen reader. Its gestures and voice are controlled by iOS. It does not need to be enabled to use text sizing here.</p><ol><li>Tap a title or control once and wait for its spoken name.</li><li>Double-tap anywhere on the screen to activate the selected item. You do not need to aim both taps at the text.</li><li>Swipe right or left with one finger to move between items.</li><li>Swipe up with three fingers together to scroll down one screen; swipe down with three fingers to scroll up.</li></ol><p>Paper titles open a full page. The paper heading is at the beginning; Back to research results is below the record. Publication and full-text links open a separate website in another tab.</p><p>To turn VoiceOver on or off, ask Siri, or use iPhone Settings → Accessibility → VoiceOver. Keep it enabled if you rely on it.</p><p>If opening a paper still sends you back, use Report a problem. Its locally prepared report includes the release and recent page/control sequence, without adding your searches, paper titles or learning notes. Nothing is submitted automatically.</p><p><a href="https://support.apple.com/en-gb/guide/iphone/iph3e2e2281/ios" target="_blank" rel="noopener noreferrer">Apple’s VoiceOver gesture guide</a></p></details><section class="install-help"><img src="/icon-180.png" width="72" height="72" alt="PhysioSidekick Home Screen icon"><h3>Keep PhysioSidekick on your iPhone</h3>${installed ? '<p>This window is already running in Home Screen app mode.</p>' : '<ol><li>Open PhysioSidekick in Safari. Sign in to use account saving.</li><li>Open Safari’s Share menu. If needed, use More or View More to see the available actions.</li><li>Choose Add to Home Screen and turn on Open as Web App if shown.</li><li>Tap Add, then open the PhysioSidekick icon from your Home Screen.</li></ol>'}<p>This is the web app, not an App Store installation. An internet connection is needed for sign-in, account saves and live research. You may need to sign in again when first opening the Home Screen version; use the same account to load your saved workspace.</p><p><a href="https://support.apple.com/en-gb/guide/iphone/iphea86e5236/27/ios/27" target="_blank" rel="noopener noreferrer">Apple’s Home Screen instructions</a></p><h3>Use it on Android</h3><p>Open the same private address in Chrome. From its menu, choose Add to Home screen, then Install if offered. If Chrome only offers a shortcut, you can use that instead. No app store is needed. Internet and an authorised account are still required for workspace access.</p></section>`);
  const form = document.querySelector('#reading-form');
  const fill = () => { for (const [key,value] of Object.entries(readingSettings)) form.elements[key].value = value; };
  const save = () => {
    readingSettings = applyReading(Object.fromEntries(new FormData(form)),document.documentElement);
    let stored = false; try { stored = saveReading(readingSettings,localStorage); } catch { /* Device storage may be disabled. */ }
    document.querySelector('#reading-save-status').textContent = stored ? 'Reading preferences saved on this device.' : 'Preferences applied for this visit. This browser could not save them.';
  };
  fill(); form.onchange = save; form.onsubmit = e => e.preventDefault();
  document.querySelector('#reset-reading').onclick = () => { readingSettings = {...readingDefaults}; fill(); save(); };
}

let versionReviewDraft = {device:'Not specified',notes:''};
function betaReadiness() {
  openDialog(`<span class="eyebrow">PRODUCT REVIEW</span><h2 id="dialog-title">Review this version</h2><p>App release <strong>${esc(appRelease)}</strong>. Review the connected experience in one pass, then keep one set of notes.</p><p>The research, learning, appraisal, CPD and teaching workflows are available to review. Comprehensive anatomy and independent content approval remain open; the current models and supplied content show their limits.</p><ol class="guide-steps">${versionReviewSteps.map(step=>`<li><h3>${esc(step.title)}</h3><p>${esc(step.detail)}</p><a class="button secondary" data-review-route="${step.route}" href="#${step.route}" ${step.anatomy?'id="review-anatomy"':''}>${step.anatomy?'Open anatomy':step.route==='appraisal'?'Open appraisals':step.route==='cpd'?'Open My CPD':step.route==='fcp'?'Open FCP':'Open '+step.route}</a></li>`).join('')}</ol><form id="version-review-form"><h3>Your review notes</h3><p class="subtle">Notes remain in this visit while you move between screens. Download them before closing/reloading the app. Nothing is submitted automatically; leave out patient information.</p><div class="field"><label for="version-review-device">Review device</label><select id="version-review-device">${['Not specified','iPhone or iPad','Mac','Other'].map(value=>`<option ${versionReviewDraft.device===value?'selected':''}>${value}</option>`).join('')}</select></div><div class="field"><label for="version-review-notes">What works, what needs changing, and anything missing</label><textarea id="version-review-notes" maxlength="8000" rows="8">${esc(versionReviewDraft.notes)}</textarea></div><p id="version-review-status" role="status"></p><button class="button" type="submit">Download review notes (.txt)</button></form><details class="readiness-list"><summary>Detailed V1 completion criteria</summary><p>Scope baseline ${esc(readinessReviewed)}. Intended audience: ${esc(v1Audience)}. Implementation, developer checks and independent review remain separate.</p>${v1Criteria.map(item=>`<section><span class="eyebrow">${item.id}</span><h3>${esc(item.title)}</h3><strong>${esc(item.state)}</strong><p><b>Finished when:</b> ${esc(item.doneWhen)}</p></section>`).join('')}<p>The current responsive web/Home Screen app is the implementation route. Native Apple signing, TestFlight and App Store submission remain a separate distribution gate.</p></details><div class="button-row"><button class="button secondary" id="readiness-report">Report a specific problem</button></div>`);
  const form=document.querySelector('#version-review-form');
  const capture=()=>{versionReviewDraft={device:document.querySelector('#version-review-device').value,notes:document.querySelector('#version-review-notes').value};};
  form.oninput=capture;form.onchange=capture;
  form.onsubmit=e=>{e.preventDefault();capture();try{download(`physiosidekick-review-${appRelease}.txt`,buildVersionReview(versionReviewDraft),'text/plain');document.querySelector('#version-review-status').textContent='Review notes prepared for download. They have not been sent.';}catch(error){document.querySelector('#version-review-status').textContent=error.message;}};
  document.querySelectorAll('[data-review-route]').forEach(link=>link.onclick=e=>{e.preventDefault();if(link.id==='review-anatomy')learnTab='anatomy';dialog.close();navigate(link.dataset.reviewRoute);});
  document.querySelector('#readiness-report').onclick=problemReport;
}
const guideRouteLabel=route=>({research:'Research',library:'Saved papers',appraisal:'My appraisals',cpd:'My CPD'}[route]);
function gettingStarted() {
  const steps=guideProgress(workspace);
  openDialog(`<span class="eyebrow">START HERE</span><h2 id="dialog-title">Make PhysioSidekick useful to you.</h2><p>Start with a question, follow a real source, then keep your own learning record.</p><ol class="guide-steps">${steps.map(step=>`<li><h3>${esc(step.title)}</h3><p>${esc(step.detail)}</p><a class="button secondary" href="#${step.route}">Open ${guideRouteLabel(step.route)}</a></li>`).join('')}</ol><h3>Here to study or teach?</h3><div class="button-row"><a class="button secondary" href="#learn">Open student learning</a><a class="button secondary" href="#fcp">Open FCP teaching</a></div><h3>Keep your work safe</h3>${sync?.mode === 'trial' ? '<p>Trial records stay in this browser tab. Export a workspace backup before closing it. They do not sync or upload to an account.</p>' : ''}<p>For account work, wait for “Account saved” before switching devices. On another device, use the same account and choose Refresh from account. If two versions conflict, review recovery options before combining.</p><p>Use Your data & privacy to export a backup. Your progress here records saved items, not evidence of reading, competence or accredited CPD. Keep identifiable patient information out of notes and reports.</p><div class="button-row"><button class="button secondary" id="guide-reading">Reading & app installation</button><button class="text-button" id="guide-privacy">Backups & privacy</button><button class="text-button" id="show-guide-card">Show guide on Overview</button></div>`);
  document.querySelector('#guide-reading').onclick=readingAndInstall;
  document.querySelector('#guide-privacy').onclick=privacy;
  document.querySelector('#show-guide-card').onclick=()=>{guideHiddenForVisit=false;let ok=false;try{ok=setGuideHidden(localStorage,false);}catch{}dialog.close();navigate('home');toast(ok?'Getting-started guide restored.':'Guide shown for this visit.');};
}
function guideCard() {
  if(guideHiddenForVisit)return '';
  if(guideHiddenForVisit===null)try {if(guideHidden(localStorage))return '';}catch{}
  const steps=guideProgress(workspace),done=steps.filter(step=>step.done).length;
  const next=steps.find(step=>!step.done);
  return `<section class="card start-guide" aria-labelledby="guide-heading"><div class="section-heading"><h2 id="guide-heading">Your first useful steps</h2><button class="text-button" id="hide-guide">Hide guide</button></div><p>${done} of 3 saved-record steps completed. This is a setup guide, not a reading or competency score.</p>${done===3?'<details class="completed-guide"><summary>Setup complete · review the steps</summary>':''}<ol class="guide-steps">${steps.map(step=>`<li><strong>${step.done?'Saved record present · ':''}${esc(step.title)}</strong><p>${esc(step.detail)}</p></li>`).join('')}</ol>${done===3?'</details>':''}<div class="button-row">${next?`<a class="button" href="#${next.route}">Continue in ${guideRouteLabel(next.route)}</a>`:''}<button class="button secondary" data-start-guide>Open getting-started guide</button></div></section>`;
}
const emptyProblemReport=()=>({category:'research',device:'Not specified',description:'',expected:'',includeNavigation:true});
let problemReportDraft=emptyProblemReport();
function problemReport() {
  openDialog(`<span class="eyebrow">HELP IMPROVE YOUR SIDEKICK</span><h2 id="dialog-title">Report a problem</h2><p>Create a report to email to PhysioSidekick support or share with the person helping you test. Reports are prepared on this device; nothing is sent automatically. Draft text stays when you close and reopen this window during the current workspace visit; reloading clears it.</p><details class="report-details"><summary>What the report includes</summary><p class="subtle">The report adds the app release, page name, save status and whether changes are pending. Optional recent page and control events exclude searches, paper titles, URLs, learning notes and account identity.</p></details><p class="subtle">Keep patient information, passwords, verification codes and private account details out of this report.</p><form id="problem-form"><div class="field"><label for="problem-area">Problem area</label><select id="problem-area" name="category">${Object.entries(reportCategories).map(([value,label])=>`<option value="${value}">${esc(label)}</option>`).join('')}</select></div><div class="field"><label for="problem-device">Device (optional)</label><select id="problem-device" name="device">${['Not specified','iPhone or iPad','Mac','Other'].map(value=>`<option>${value}</option>`).join('')}</select></div><div class="field"><label for="problem-description">What happened? Include the steps to repeat it.</label><textarea id="problem-description" name="description" required minlength="10" maxlength="2000"></textarea></div><div class="field"><label for="problem-expected">What did you expect? (optional)</label><textarea id="problem-expected" name="expected" maxlength="1000"></textarea></div><label class="check-field"><input type="checkbox" id="problem-include-navigation"> Include up to 20 recent page/control events</label><p id="problem-status" role="status"></p><div class="button-row"><button class="button" type="submit">Preview report</button><button class="button secondary" type="button" id="clear-problem-draft">Clear this report draft</button></div></form><section id="problem-preview" hidden><h3>Review before sharing</h3><div class="field"><label for="problem-text">Report preview</label><textarea id="problem-text" rows="12" readonly></textarea></div><div class="button-row"><button class="button secondary" id="copy-problem">Copy report</button><button class="button secondary" id="download-problem">Download report (.txt)</button><a class="button secondary" href="mailto:support@physiosidekick.com?subject=PhysioSidekick%20support">Email support (opens your email app)</a></div><p class="subtle">The report has not been submitted. Email support opens a draft in your mail app; paste the reviewed report or attach its downloaded file, then choose whether to send. You can also share it with the person helping you test the app.</p></section>`);
  let report='';const form=document.querySelector('#problem-form'),status=document.querySelector('#problem-status');
  const includeNavigation=form.querySelector('#problem-include-navigation');
  const preview=document.querySelector('#problem-preview'), previewText=document.querySelector('#problem-text');
  const fillDraft=()=>{for(const [key,value]of Object.entries(problemReportDraft)){const field=form.querySelector(`[name="${key}"]`);if(field)field.value=value;}includeNavigation.checked=problemReportDraft.includeNavigation;};
  const readDraft=()=>({...Object.fromEntries(new FormData(form)),includeNavigation:includeNavigation.checked});
  const erasePreview=()=>{report='';preview.hidden=true;previewText.value='';};
  fillDraft();
  form.querySelector('#clear-problem-draft').onclick=()=>{problemReportDraft=emptyProblemReport();fillDraft();erasePreview();status.textContent='Draft cleared on this device. Nothing was sent.';form.querySelector('#problem-description').focus();};
  const captureReport=()=>{problemReportDraft=readDraft();erasePreview();status.textContent='Draft kept for this visit. Preview again to update the report.';};
  form.oninput=captureReport;form.onchange=captureReport;
  form.onsubmit=e=>{e.preventDefault();erasePreview();try{problemReportDraft=readDraft();report=buildProblemReport(problemReportDraft,{route,navigation:problemReportDraft.includeNavigation?navigationDiagnostics.snapshot():[],mode:sync?.mode || (sync?.account ? 'account' : 'browse'),syncStatus:sync?.status,pending:!!(sync?.pending||sync?.invalidPending||editDrafts.size)});document.querySelector('#problem-text').value=report;document.querySelector('#problem-preview').hidden=false;status.textContent=problemReportDraft.includeNavigation?'Preview ready. Nothing has been sent.':'Preview ready. Recent page and control events were left out. Nothing has been sent.';document.querySelector('#problem-text').focus();}catch(error){status.textContent=error.message;}};
  document.querySelector('#copy-problem').onclick=async()=>{if(!report)return;try{await navigator.clipboard.writeText(report);status.textContent='Report copied. It has not been sent.';}catch{const text=document.querySelector('#problem-text');text.focus();text.select();status.textContent='Select and copy the preview text. Nothing has been sent.';}};
  document.querySelector('#download-problem').onclick=()=>{if(report)download('physiosidekick-problem-report.txt',report,'text/plain');};
}
let learningPreferenceOwner, learningPreferenceClient;
function currentLearningPreferenceClient(){
  const account=sync?.account;
  if(!account?.learningPreferences || sync.mode==='trial')return null;
  if(learningPreferenceOwner!==account){learningPreferenceOwner=account;learningPreferenceClient=createLearningPreferenceClient(account.id);}
  return learningPreferenceClient;
}
// Explicit reload after a lost/conflicting write; never replay it or replace
// an unknown account value with the browser preference.
function wireAccountLearning(root,render){
  const client=currentLearningPreferenceClient();if(!client)return null;
  const status=root.querySelector('[data-account-learning-status]');
  const refresh=root.querySelector('[data-account-learning-refresh]');
  const active=()=>root.isConnected&&client===currentLearningPreferenceClient();
  const perform=async(operation,success)=>{
    render(null);status.textContent='Checking account choices…';refresh.disabled=true;
    try{const value=await operation();if(active()){render(value);status.textContent=success;}}
    catch(error){if(active()){render(null);status.textContent=error.message;}}
    finally{if(active())refresh.disabled=false;}
  };
  refresh.onclick=()=>perform(()=>client.load(true),'Account choices loaded.');
  void perform(()=>client.load(),'Account choices loaded.');
  return fields=>perform(()=>client.save(fields),'Saved to your account.');
}
const accountLearningTools=()=>'<p data-account-learning-status role="status"></p><button type="button" class="text-button" data-account-learning-refresh>Reload account choices</button>';
function homePersonalLearning(accountId){
  if(!accountId)return '';
  const month=dashboardLearningMonth(workspace.reflections);
  const {collections,recent}=dashboardLibrary(workspace.saved);
  const newest=records=>records.reduce((last,row)=>!last||Date.parse(row.updatedAt)>Date.parse(last.updatedAt)?row:last,null);
  const study=newest(workspace.studySets), teaching=newest(workspace.teachingPlans);
  return `<section class="two-col" aria-label="Your personal learning this month"><article class="card">
  <h2>Your CPD this month</h2><p><strong>${month.minutes} recorded minutes</strong> from ${month.count} ${month.count===1?'reflection':'reflections'} through today.</p>
  <label for="home-monthly-goal">Personal monthly goal (minutes)</label>
  <select id="home-monthly-goal"><option value="0">No goal</option>${monthlyGoalOptions.map(n=>`<option value="${n}">${n} minutes</option>`).join('')}</select>
  <p id="home-goal-progress" role="status" aria-atomic="true"></p>
  <p class="subtle">Optional. ${sync?.account?.learningPreferences?'Saved to your account in this pilot. Existing browser choices are kept separately.':'Saved on this browser for this account.'} This isn’t an HCPC target or a record of compliance.</p>
  ${sync?.account?.learningPreferences?`${accountLearningTools()}<button id="import-learning-goal" class="text-button" type="button" hidden>Use this browser’s goal</button>`:''}
  <button id="home-monthly-cpd" class="button secondary" type="button">Open this month in My CPD</button></article>
  <article class="card"><h2>Continue your learning</h2>
  ${collections.length?`<h3>Paper collections</h3><div class="button-row">${collections.map(([name,count])=>`<button type="button" class="button secondary" data-home-collection="${esc(name)}">${esc(name)} (${count})</button>`).join('')}</div>`:''}
  ${recent.length?`<h3>Recently saved papers</h3><ul>${recent.map(p=>`<li><a data-detail="${esc(p.id)}" data-paper-link class="paper-title" href="${esc(paperHref(p.id))}">${esc(p.title)}</a></li>`).join('')}</ul>`:''}
  ${study?`<p><button class="button secondary" type="button" data-open-study="${esc(study.id)}">Open revision set: ${esc(study.title)}</button></p>`:''}
  ${teaching?`<p><button class="button secondary" type="button" data-open-teaching="${esc(teaching.id)}">Open teaching plan: ${esc(teaching.title)}</button></p>`:''}
  ${!collections.length&&!recent.length&&!study&&!teaching?'<p>Saved papers, revision sets and teaching plans will appear here when you create them.</p>':''}
  </article></section>`;
}
function wireHomePersonalLearning(accountId) {
  const goal=main.querySelector('#home-monthly-goal');if(!goal||!accountId)return;
  let storage;try{storage=localStorage;}catch{}
  const month=dashboardLearningMonth(workspace.reflections);
  const announce=(n,suffix='')=>{
    const remaining=Math.max(0,n-month.minutes);
    const state=n?`${month.minutes} of ${n} minutes recorded. ${remaining?`${remaining} minutes to your goal.`:'Personal goal reached.'}`:'No personal goal set.';
    main.querySelector('#home-goal-progress').textContent=state+(suffix?' '+suffix:'');
  };
  const saved=readMonthlyGoal(storage,accountId);
  if(sync?.account?.learningPreferences){
    const copy=main.querySelector('#import-learning-goal');
    const save=wireAccountLearning(goal.closest('article'),value=>{
      goal.disabled=!value;copy.hidden=!value||value.goalMinutes!==0||!saved;
      if(value){goal.value=String(value.goalMinutes);announce(value.goalMinutes);}
      else main.querySelector('#home-goal-progress').textContent='';
    });
    goal.onchange=()=>save?.({goalMinutes:Number(goal.value)});
    copy.onclick=()=>save?.({goalMinutes:saved});
  }else{
    goal.value=String(saved);announce(saved);
    goal.onchange=()=>{
      if(sync?.account?.id!==accountId)return;
      const choice=Number(goal.value);
      announce(choice,saveMonthlyGoal(storage,accountId,choice)?'':'This browser could not save that choice.');
    };
  }
  main.querySelector('#home-monthly-cpd').onclick=()=>{
    portfolioFilters={from:month.from,to:month.to,kind:'',term:'',followUp:'',review:''};navigate('cpd');
  };
  for(const button of main.querySelectorAll('[data-home-collection]'))button.onclick=()=>{
    if(sync?.account?.id!==accountId)return;
    libraryFilter='';libraryUnfiled=false;libraryProgress='';libraryCollection=button.dataset.homeCollection;navigate('library');
  };
}
const careerPreferences=createCareerPreferences();
const pathwayAccount=()=>sync?.mode==='trial'?null:sync?.account?.id||null;
let careerPreferenceOwner,careerPreferenceClient,careerPreferenceError='';
function currentCareerPreferenceClient(){
 const account=sync?.account;
 if(!account?.careerPreferences||sync.mode==='trial')return null;
 if(careerPreferenceOwner!==account){
  careerPreferenceClient?.dispose();careerPreferenceOwner=account;
  careerPreferenceClient=createCareerPreferenceClient(account.id);careerPreferenceError='';
 }
 return careerPreferenceClient;
}
function activeCareerChoice(accountId){
 const client=currentCareerPreferenceClient();
 return client?client.peek()?.choice||'':careerPreferences.read(accountId);
}
async function loadCareerPathway(refresh=false){
 const client=currentCareerPreferenceClient();if(!client)return;
 try{await client.load(refresh);if(client!==currentCareerPreferenceClient())return;careerPreferenceError='';}
 catch(error){if(client!==currentCareerPreferenceClient())return;careerPreferenceError=error.message;}
 if(route==='home')home();
 if(dialog.open&&dialog.querySelector('#career-pathway-form select:disabled'))chooseCareerPathway();
}
function chooseCareerPathway(){
 const accountId=pathwayAccount();if(!accountId)return;
 const client=currentCareerPreferenceClient(),current=activeCareerChoice(accountId),known=!client||!!client.peek();
 openDialog(`<h2 id="dialog-title">Choose your priorities</h2><p>One workspace throughout your career. A pathway puts useful actions first on Overview. All your tools and records stay available.</p><form id="career-pathway-form"><div class="field"><label for="career-pathway">Your pathway (optional)</label><select id="career-pathway" ${known?'':'disabled'}><option value="">General Overview · no pathway</option>${Object.entries(careerPathways).map(([value,p])=>`<option value="${value}" ${value===current?'selected':''}>${p.label}</option>`).join('')}</select></div><p id="career-pathway-preview" role="status" aria-atomic="true"></p><p class="subtle">${client?'Saved to your account in this optional pilot. Browser choices stay separate and are never uploaded automatically.':'Saved in this browser for this account.'} This choice does not change your plan, access, qualifications or records. You can change or clear it at any time.</p>${client?`<p id="career-account-status" role="status">${esc(careerPreferenceError||(!known?'Checking account pathway…':''))}</p><button class="text-button" type="button" id="reload-career-pathway">Reload account pathway</button>${known&&careerPreferences.read(accountId)?'<button class="text-button" type="button" id="use-browser-career">Use this browser’s pathway</button>':''}`:''}<div class="button-row"><button class="button" type="submit" ${known?'':'disabled'}>Save priorities</button><button class="text-button" type="button" id="career-pathway-cancel">Keep current priorities</button></div></form>`);
 const form=dialog.querySelector('#career-pathway-form'),select=form.querySelector('select');
 const preview=()=>{form.querySelector('#career-pathway-preview').textContent=careerPathways[select.value]?.summary||'Keep the general Overview.';};
 preview();select.onchange=preview;
 form.querySelector('#career-pathway-cancel').onclick=()=>dialog.close();
 const reload=form.querySelector('#reload-career-pathway');
 if(reload)reload.onclick=async()=>{reload.disabled=true;await loadCareerPathway(true);if(pathwayAccount()===accountId&&dialog.open&&form.isConnected)chooseCareerPathway();};
 const useBrowser=form.querySelector('#use-browser-career');
 if(useBrowser)useBrowser.onclick=()=>{select.value=careerPreferences.read(accountId);preview();form.querySelector('#career-account-status').textContent='Browser choice selected. Save priorities to copy it to your account.';};
 form.onsubmit=async e=>{
  e.preventDefault();if(pathwayAccount()!==accountId||client!==currentCareerPreferenceClient()){dialog.close();return;}
  const choice=select.value;if(choice!==''&&!validCareerPathway(choice))return;
  let saved=true;
  if(client){
   select.disabled=true;form.querySelector('[type="submit"]').disabled=true;if(reload)reload.disabled=true;
   try{await client.save(choice);careerPreferenceError='';}
   catch(error){if(pathwayAccount()===accountId&&client===currentCareerPreferenceClient()&&form.isConnected){careerPreferenceError=error.message;form.querySelector('#career-account-status').textContent=error.message;if(reload)reload.disabled=false;}return;}
   if(pathwayAccount()!==accountId||client!==currentCareerPreferenceClient()||!form.isConnected)return;
  }else saved=careerPreferences.save(accountId,choice);
  dialog.close();home();main.querySelector('#change-career-pathway')?.focus({preventScroll:true});
  toast((choice?careerPathways[choice].label+' priorities selected.':'General Overview restored.')+(saved?'':' This browser could not save the choice; it applies for this visit.'));
 };
}

function homeCareerCards(choice,followUps){
  const cards=careerDashboard(choice,workspace,followUps);
  if(!cards.length)return '';
  return `<section class="career-cards" aria-label="Your pathway priorities">${cards.map((c,i)=>`<article class="card ${i===0?'career-lead':''}"><h2>${esc(c.title)}</h2><p>${esc(c.detail)}</p><button type="button" class="button ${i===0?'':'secondary'}" data-career-action="${c.action}" data-career-record="${esc(c.record)}" ${{study:`data-open-study="${esc(c.record)}"`,teaching:`data-open-teaching="${esc(c.record)}"`,appraisal:`data-open-appraisal="${esc(c.record)}"`,'new-teaching':'data-new-teaching','saved-search':'data-run-search="0"'}[c.action]||''}>${esc(c.label)}</button></article>`).join('')}</section>`;
}
function wireCareerDashboard(accountId){
  const client=currentCareerPreferenceClient();
  if(client&&!client.peek()&&!careerPreferenceError)void loadCareerPathway();
  main.querySelector('#change-career-pathway')?.addEventListener('click',chooseCareerPathway);
  for(const button of main.querySelectorAll('[data-career-action]'))button.onclick=e=>{
    if(!accountId||pathwayAccount()!==accountId){e.stopImmediatePropagation();return;}
    const action=button.dataset.careerAction;
    // Existing delegated handlers retain draft protection, quotas and source filters.
    if(['study','teaching','appraisal','new-teaching','saved-search'].includes(action))return;
    if(action==='units'){learnTab='units';navigate('learn');}
    else if(action==='revision'){learnTab='revision';navigate('learn');}
    else if(action==='reflection'){
      if(cpdFormOpen){navigate('cpd');toast('Continue your open reflection.');return;}
      if(!canCreate('reflections'))return;
      reflectionEditing=null;reflectionDraft=null;cpdFormOpen=true;navigate('cpd');
    }
    else if(action==='due'){portfolioFilters={from:'',to:'',kind:'',term:'',followUp:'',review:'due'};navigate('cpd');}
    else if(['research','library','cpd','fcp'].includes(action))navigate(action);
  };
}
function home() {
  const accountId=pathwayAccount(),pathway=activeCareerChoice(accountId);
  const followUps=followUpSummary(workspace.reflections);
  const minutes = workspace.reflections.reduce((sum, r) => sum + Number(r.minutes || 0), 0);
  const researchShortcuts=sync?.account?workspace.searches.slice(0,3):[];
  const recentAppraisal=sync?.account?workspace.appraisals.reduce((latest,entry)=>!latest||entry.updatedAt>latest.updatedAt?entry:latest,null):null;
  const linkedCPD=recentAppraisal&&workspace.reflections.some(r=>r.appraisalId===recentAppraisal.id);
  main.innerHTML = `${intro('PHYSIOSIDEKICK', 'Your lifelong physiotherapy companion.', 'From your first lecture to your final day in practice.', `<span class="date-pill">${icon('calendar')}${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }).format(new Date())}</span>`)}
${accountId?`<div class="career-choice"><span class="badge">${esc(careerPathways[pathway]?.label||'General Overview')}</span><button class="text-button" type="button" id="change-career-pathway">${pathway?'Change pathway':'Choose a pathway'}</button></div>`:''}
${homeCareerCards(pathway,followUps)}
<section class="hero" aria-labelledby="hero-title"><div><span class="eyebrow">START WITH A QUESTION</span><h2 id="hero-title">Good practice starts<br>with better questions.</h2><p>Find real research. Follow the original paper. Build your own understanding.</p>${searchForm('home-search', '', true)}<div class="suggestions"><span>Explore a topic</span>${['Rotator cuff exercise', 'Knee osteoarthritis', 'Low back pain'].map(t => `<button data-search="${t}">${t}</button>`).join('')}</div></div><div class="hero-icon">${icon('book')}</div></section>
<div class="workspace-quick-actions"><button class="button secondary" data-workspace-search>Search my saved workspace</button><button class="text-button" data-reading-setup>Reading & app installation</button></div>
  ${guideCard()}<section class="card learning-followups"><h2>Your learning follow-ups</h2><p>${followUps.due} review dates due today or earlier · ${followUps.upcoming} future dates</p><button class="button secondary" id="home-due-followups">View due review dates</button><p class="subtle">Dates you entered for reviewing your learning. No notification is scheduled and a due date does not establish whether an action is complete.</p></section>
  ${homePersonalLearning(sync?.account?.id)}
  ${pathway?'<details class="career-more"><summary>More from your shared workspace</summary>':''}
  <div class="section-heading"><h2>Make it your sidekick</h2><span class="subtle">From study to practice</span></div>
  <section class="cards" aria-label="Explore your workspace">
  <a href="#learn" class="card feature-card"><span class="tile-icon">${icon('learn')}</span><h3>Build your understanding</h3><p>Critical appraisal, learning checks and revision.</p><span class="mini-label">LEARN SOMETHING NEW</span></a>
  <a href="#library" class="card feature-card"><span class="tile-icon blue">${icon('library')}</span><h3>A library that’s yours</h3><p>Keep papers, collections and your own notes together.</p><span class="mini-label">${workspace.saved.length} SAVED ${workspace.saved.length === 1 ? 'PAPER' : 'PAPERS'}</span></a>
  <a href="#cpd" class="card feature-card"><span class="tile-icon gold">${icon('cpd')}</span><h3>Make learning count</h3><p>Capture a reflection and decide what you’ll do next.</p><span class="mini-label">${workspace.reflections.length} REFLECTIONS · ${minutes} MIN LOGGED</span></a></section>
  ${(researchShortcuts.length||recentAppraisal)?`<section class="card" aria-labelledby="home-research-shortcuts"><h2 id="home-research-shortcuts">Pick up your research</h2>${recentAppraisal?`<p><strong>Last appraisal:</strong> ${esc(recentAppraisal.title)}<br><span class="subtle">${esc(basisLabels[recentAppraisal.basis])} · ${linkedCPD?'CPD reflection linked':'No CPD reflection linked'}</span></p><button class="button secondary" type="button" data-open-appraisal="${esc(recentAppraisal.id)}">Open last appraisal</button>`:''}${researchShortcuts.length?'<p>Run a recent saved search again with its original filters.</p>':''}<div class="button-row">${researchShortcuts.map((entry,i)=>`<button class="button secondary" type="button" data-run-search="${i}">${esc(entry.term||(entry.filters.author?'Author: '+entry.filters.author:'Saved search'))}</button>`).join('')}<a class="text-button" href="#research">All saved searches</a></div></section>`:''}
  <div class="two-col"><section><div class="section-heading"><h2>Follow your curiosity</h2><a href="#research" class="text-button">Explore research</a></div><div class="card topic-list">${[['Shoulder & upper limb', 'Rotator cuff rehabilitation', 'Rotator cuff exercise'], ['Knee & lower limb', 'Exercise and osteoarthritis', 'Knee osteoarthritis exercise'], ['Spine & pain', 'Understanding low back pain', 'Low back pain physiotherapy']].map(([title, sub, query]) => `<div class="topic-item"><span class="topic-symbol">${icon('research')}</span><div><strong>${title}</strong><small>${sub}</small></div><button class="text-button" data-search="${query}">Find papers</button></div>`).join('')}</div></section>
  <section class="card fcp-card" style="margin-top:30px"><span class="eyebrow">FOR FIRST CONTACT PHYSIOS</span><h3>A space for your<br>next teaching session.</h3><p>Turn a learning question into a structured team discussion.</p><a href="#fcp" class="button secondary">Explore the FCP workspace</a></section></div>
  ${storageFailed ? '<div class="notice error">Browser storage could not be read. Use “Your data & privacy” to export changes before closing this page.</div>' : ''}${pathway?'</details>':''}`;
  document.querySelector('#hide-guide')?.addEventListener('click',()=>{guideHiddenForVisit=true;let ok=false;try{ok=setGuideHidden(localStorage,true);}catch{}document.querySelector('.start-guide')?.remove();if(!ok)toast('Guide hidden for this visit.');});
  document.querySelector('#home-review-version')?.addEventListener('click',betaReadiness);
  document.querySelector('#home-due-followups').onclick=()=>{portfolioFilters={from:'',to:'',kind:'',term:'',followUp:'',review:'due'};navigate('cpd');};
  wireHomePersonalLearning(sync?.account?.id);
  wireCareerDashboard(accountId);
  document.querySelector('#home-search').addEventListener('submit', e => { e.preventDefault(); startSearch(new FormData(e.currentTarget).get('topic')); });
}
function research() {
  main.innerHTML = `${intro('FOLLOW THE SOURCE', 'Real papers. Clear starting points.', 'Find a paper by topic, title, author, DOI or PMID. Follow the source and decide what the evidence means.')}${searchForm('research-search', researchDraftTerm??searchState.term)}
  <p id="research-draft-status" class="subtle" role="status" aria-atomic="true"></p>
  <details class="search-options" ${filters.author || filters.match !== 'all' || filters.field !== 'titleAbstract' ? 'open' : ''}><summary>Search options · words, phrases & authors</summary><div class="search-option-fields"><div class="field"><label for="match-mode">Match</label><select id="match-mode"><option value="all">All words</option><option value="any">Any word</option><option value="phrase">Exact phrase</option></select></div><div class="field"><label for="search-field">Search within</label><select id="search-field"><option value="titleAbstract">Title & abstract</option><option value="title">Title only</option><option value="all">All indexed fields</option></select></div><div class="field"><label for="author-filter">Author (optional)</label><input id="author-filter" maxlength="100" value="${esc(filters.author)}" placeholder="e.g. Hopewell S"></div></div><p class="subtle">Paste a DOI, PMID or PubMed link for an exact paper lookup. Discovery filters are ignored for exact lookups. Use “Search” after entering an author.</p></details>
  <div id="saved-searches"></div>
  <details id="openalex-panel" class="search-options" ${openAlexState||openAlexRequest?'open':''}><summary>Search a second index: OpenAlex pilot</summary><p class="subtle">Uses the topic or identifier above, with the year, open-access and ordering filters. Author and study-design filters apply only to PubMed. Up to three pages of eight results; each page uses the existing request allowance. Only send research terms, not patient or personal information.</p><div class="button-row"><button class="button secondary" type="button" id="openalex-search">Search OpenAlex</button><button class="text-button" type="button" id="openalex-clear" hidden>Clear OpenAlex results</button></div><p id="openalex-status" role="status" aria-live="polite" aria-atomic="true"></p><div id="openalex-results"></div></details>
  <div class="research-layout"><aside class="card filter-panel" aria-label="Research filters"><details class="filter-disclosure" ${typeof window.matchMedia!=='function'||window.matchMedia('(min-width:701px)').matches?'open':''}><summary>Search filters</summary><div class="filter-disclosure-body"><h2 class="visually-hidden">Refine your search</h2>
  <div class="field"><label for="study-type">Publication type</label><select id="study-type"><option value="all">All publications</option><option value="review">Systematic reviews</option><option value="trial">Randomised trials</option></select></div>
  <div class="field"><label for="year-filter">Publication date</label><select id="year-filter"><option value="">Any date</option><option value="5">Last 5 years</option><option value="2">Last 2 years</option></select></div>
  <div class="field"><label for="sort-filter">Sort results</label><select id="sort-filter"><option value="relevance">Relevance</option><option value="newest">Newest first</option></select></div>
  <label class="check-field"><input type="checkbox" id="open-access"> Open access only</label><button class="text-button" id="reset-filters">Reset search options</button><p class="subtle">Filters use indexed publication/access labels and can miss relevant papers. Try All publications or an exact PMID/DOI if a known paper is missing. Labels do not establish study quality.</p></div></details></aside><section aria-label="Search results"><p id="results-announcement" class="visually-hidden" role="status" aria-live="polite" aria-atomic="true"></p><div id="results"></div></section></div>`;
  [['study-type', 'type'], ['year-filter', 'years'], ['sort-filter', 'sort'], ['match-mode', 'match'], ['search-field', 'field']].forEach(([id, key]) => {
    document.getElementById(id).value = filters[key];
    document.getElementById(id).addEventListener('change', e => { filters[key] = e.target.value; if (searchState.searched) runSearch(document.querySelector('#research-search input').value); });
  });
  document.querySelector('#research-search [name="topic"]').addEventListener('input',e=>{researchDraftTerm=e.target.value;updateResearchDraftStatus();updateOpenAlexStatus();});
  document.querySelector('#author-filter').addEventListener('input', e => { filters.author = e.target.value;updateResearchDraftStatus(); });
  document.querySelector('#author-filter').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runSearch(document.querySelector('#research-search input').value); } });
  document.querySelector('#open-access').checked = filters.openAccess;
  document.querySelector('#open-access').addEventListener('change', e => { filters.openAccess = e.target.checked; if (searchState.searched) runSearch(document.querySelector('#research-search input').value); });
  document.querySelector('#research-search').addEventListener('submit', e => { e.preventDefault(); runSearch(String(new FormData(e.currentTarget).get('topic'))); });
  document.querySelector('#reset-filters').onclick = () => { const term = document.querySelector('#research-search input').value; filters = { ...defaultFilters }; searchState.term = term; research(); if (searchState.searched) runSearch(term); };
  document.querySelector('#openalex-search').onclick=()=>runOpenAlex();
  document.querySelector('#openalex-clear').onclick=()=>{
    clearOpenAlexState();renderOpenAlex();
    document.querySelector('#openalex-search')?.focus({preventScroll:true});
  };
  renderSavedSearches();renderResults();renderOpenAlex();
}
function updateOpenAlexStatus(){
  const status=document.querySelector('#openalex-status');
  if(!status)return;
  const owner=sync?.account?.id||null;
  const state=openAlexState?.owner===owner?openAlexState:null;
  const request=openAlexRequest?.owner===owner?openAlexRequest:null;
  const current=document.querySelector('#research-search [name="topic"]')?.value.trim();
  const count=state?.papers?.length;
  const was=state?.term;
  const prior=count!=null?`OpenAlex: ${count} shown for “${was}”.`:'';
  let message=request?`Searching OpenAlex for “${request.term}”.`:state?.error||'';
  if(prior)message=[message,prior,'This search shows up to 24 results across three pages of eight. Duplicates may reduce the count; refine your keywords for other results.',current!==was?'The topic has changed. Search OpenAlex again to update these results.':''].filter(Boolean).join(' ');
  if(!message&&state?.error)message=state.error;
  if(status.textContent!==message)status.textContent=message;
}
function dropOpenAlexCards(){
  for(const hit of openAlexState?.papers||[]){
    const p=openAlexDOIPaper(hit);
    if(p&&!workspace.saved.some(row=>row.id===p.id))paperMap.delete(p.id);
  }
}
function indexOpenAlexCards(state){
    for(const hit of state.papers)if(hit.retracted===true){if(doiURL(hit.doi))indexedRetractions.add('doi:'+hit.doi.toLowerCase());if(/^[1-9]\d{0,8}$/.test(hit.pmid||''))indexedRetractions.add('pmid:'+hit.pmid);}
    const paperIDs=new Map();
    for(const hit of state.papers){
      const doiOnly=state.doiWorkspace===true?openAlexDOIPaper(hit):null;
      const explicit=/^[1-9]\d{0,8}$/.test(hit.pmid||'')?`MED:${hit.pmid}`:null;
      const same=matchingPaperID(workspace.saved,{id:explicit||doiOnly?.id,pmid:hit.pmid,doi:hit.doi});
      const id=same||explicit||doiOnly?.id;
      if(doiOnly&&!same)paperMap.set(doiOnly.id,doiOnly);
      if(id)paperIDs.set(hit.id,id);
    }
    return paperIDs;
}
function renderOpenAlex(){
  const button=document.querySelector('#openalex-search'),output=document.querySelector('#openalex-results');
  if(!button||!output)return;
  const owner=sync?.account?.id||null;
  const state=openAlexState?.owner===owner?openAlexState:null;
  button.disabled=openAlexRequest?.owner===owner;output.setAttribute('aria-busy',String(button.disabled));
  document.querySelector('#openalex-clear').hidden=!state&&!button.disabled;
  updateOpenAlexStatus();output.innerHTML='';
  if(!state?.papers)return;
    const link=(url,label)=>`<a class="button secondary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} (new tab)</a>`;
    const cards=state.papers;
    const paperIDs=indexOpenAlexCards(state);
    if(cards.length)output.innerHTML=`<ul class="paper-list">${cards.map(p=>`<li class="card"><h3>${esc(p.title)}</h3><p class="subtle">${matchingPaperID(workspace.saved,p)?'Already in Saved papers · OpenAlex result':'OpenAlex result'}</p><p>${esc([...(Array.isArray(p.authors)?p.authors:[]),p.source,p.year].filter(Boolean).join(' · '))}</p>${p.authorsTruncated?'<p class="subtle">Author list shortened. Check the complete byline at the original source before citing.</p>':''}${p.providerOpenAccess?'<p class="subtle">Open access reported by OpenAlex; full-text access and reuse rights are not verified.</p>':''}${p.retracted?'<p class="notice error">Marked retracted by OpenAlex. Check the original notice before using the findings.</p>':''}<div class="button-row">${link(p.id,'OpenAlex record')}${p.oaURL&&safeURL(p.oaURL)?link(p.oaURL,'Open-access link listed by OpenAlex'):''}${doiURL(p.doi)?link(doiURL(p.doi),'Publisher') : ''}${paperIDs.has(p.id)?`<a class="button secondary" data-detail="${esc(paperIDs.get(p.id))}" data-openalex-return="${esc(paperIDs.get(p.id))}" data-paper-link href="${esc(paperHref(paperIDs.get(p.id)))}">Open in Sidekick to save or appraise</a>`:''}</div>${paperIDs.has(p.id)?'':'<p class="subtle">This result can be opened at its original source but is not available to save from this copy.</p>'}</li>`).join('')}</ul>`;
  if(state.nextCursor){const more=document.createElement('button');more.id='openalex-more';more.className='button secondary';more.type='button';more.textContent='Load more OpenAlex results';more.disabled=button.disabled;more.onclick=()=>runOpenAlex(state.nextCursor);output.append(more);}
}
async function runOpenAlex(cursor='*'){
  const previous=cursor==='*'?null:openAlexState;
  if(previous&&cursor!==previous.nextCursor)return;
  const term=previous?.term||document.querySelector('#research-search [name="topic"]').value.trim();
  const appliedFilters=previous?.appliedFilters||{years:filters.years||'',openAccess:filters.openAccess===true,sort:filters.sort||'relevance'};
  const owner=sync?.account?.id||null;
  if(openAlexRequest)return;
  if(!term){document.querySelector('#openalex-status').textContent='Enter research keywords, DOI or PMID above.';return;}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
  const request={controller,term,owner};openAlexRequest=request;
  renderOpenAlex();
  const current=()=>openAlexRequest===request&&(sync?.account?.id||null)===owner;
  try {
    const response=await fetch('/api/research',{method:'POST',credentials:'same-origin',signal:controller.signal,headers:{'content-type':'application/json'},body:JSON.stringify({provider:'openalex',term,filters:appliedFilters,cursor})});
    const data=await response.json();
    if(!response.ok)throw Error(typeof data.error==='string'?data.error:'OpenAlex is temporarily unavailable.');
    if(data.provider!=='OpenAlex'||!Array.isArray(data.papers)||data.papers.length>8)throw Error('OpenAlex returned an unexpected response.');
    if(current()){
      dropOpenAlexCards();
      openAlexState={owner,term,appliedFilters,nextCursor:/^openalex:[23]$/.test(data.nextCursor??'')?data.nextCursor:null,doiWorkspace:data.doiWorkspace===true,
        papers:mergeOpenAlexPapers(previous?.papers||[],data.papers.filter(p=>typeof p?.title==='string'&&typeof p.id==='string'&&/^https:\/\/openalex\.org\/W[1-9]\d{0,19}$/.test(p.id)))};
    }
  }catch(error){
    if(current())openAlexState={...(openAlexState?.owner===owner?openAlexState:{owner,term}),error:error.name==='AbortError'?'OpenAlex took too long. Your other results are unchanged.':error.message};
  }finally{
    clearTimeout(timer);
    if(openAlexRequest===request){openAlexRequest=null;renderOpenAlex();}
  }
}
function updateResearchDraftStatus(){
  const status=main.querySelector('#research-draft-status');
  if(!status)return;
  const formTerm=main.querySelector('#research-search [name="topic"]')?.value.trim()??'';
  const hasDraft=searchState.searched&&(formTerm!==searchState.term||
    String(filters.author||'').trim()!==String(searchState.usedFilters?.author||'').trim());
  const message=hasDraft?'Topic or author edits are not applied yet. Choose Search to run them; loading more or retrying keeps the original search.':'';
  if(status.textContent!==message)status.textContent=message;
}
function renderSavedSearches() {
  const area = document.querySelector('#saved-searches'); if (!area) return;
  area.innerHTML = workspace.searches.length ? `<div class="saved-search-bar"><span class="field-label">Your saved searches</span><div class="saved-search-list">${workspace.searches.map((s, i) => `<span class="saved-search-chip"><button data-run-search="${i}" title="${esc(searchDescription(s.filters))}">${esc(s.term || s.filters.author)}</button><button data-remove-search="${i}" aria-label="Remove saved search: ${esc(s.term || s.filters.author)}">×</button></span>`).join('')}</div></div>` : '';
}
function confirmRemoveSavedSearch(index,opener){
  const entry=workspace.searches[index];
  if(!entry)return;
  const accountId=sync?.account?.id,epoch=workspaceEpoch;
  openDialog(`<h2 id="dialog-title" tabindex="-1" autofocus>Remove this saved search?</h2><p>Remove “${esc(entry.term||entry.filters.author)}” from your shortcuts? Your saved papers, notes and current research results are not changed.</p><p id="remove-search-status" role="status"></p><div class="button-row"><button class="button secondary" type="button" id="keep-saved-search">Keep search</button><button class="danger-button" type="button" id="confirm-remove-saved-search">Remove saved search</button></div>`,opener);
  document.querySelector('#keep-saved-search').onclick=()=>dialog.close();
  document.querySelector('#confirm-remove-saved-search').onclick=()=>{
    const current=workspace.searches.indexOf(entry);
    if(sync?.account?.id!==accountId||workspaceEpoch!==epoch||current<0){
      document.querySelector('#remove-search-status').textContent='Saved searches changed. Close this window and choose the search again.';return;
    }
    if(!queueRecordChanges({searches:workspace.searches.filter(search=>search!==entry)}))return;
    dialog.close();renderSavedSearches();
    const next=main.querySelector(`[data-run-search="${Math.min(current,workspace.searches.length-1)}"]`)||main.querySelector('#research-search input');
    next?.focus({preventScroll:true});toast('Saved search removal queued for saving.');
  };
}
function searchDescription(f) {
  return `${f.match === 'phrase' ? 'Exact phrase' : f.match === 'any' ? 'Any word' : 'All words'} · ${f.field === 'title' ? 'title only' : f.field === 'all' ? 'all indexed fields' : 'title & abstract'}${f.author ? ` · author: ${f.author}` : ''}${f.type !== 'all' ? ` · ${f.type === 'review' ? 'systematic reviews' : 'randomised trials'}` : ''}${f.years ? ` · last ${f.years} years` : ''}${f.openAccess ? ' · open access' : ''}`;
}
function startSearch(term, initialFilters={}) { researchDraftTerm=null;filters = { ...defaultFilters, ...initialFilters }; searchState.term = term; navigate('research'); if (route === 'research') research(); runSearch(term); }
async function runSearch(term, more = false, reuseApplied = false, focusMore = false) {
  term = term.trim();
  const cursor=more?searchState.nextCursor:'*';
  if(!cursor)return;
  const keepDraft=more||reuseApplied;
  const existingIds=more&&focusMore?new Set(searchState.papers.map(p=>p.id)):null;
  if(!keepDraft)researchDraftTerm=null;
  controller?.abort(); controller = new AbortController(); const current = ++requestNumber;
  const usedFilters = { ...(keepDraft ? searchState.usedFilters : filters) };
  searchState = { ...searchState, term, loading: true, loadingMore:more, searched: true, error: '', failedMore: false, cancelled: false, cancelledMore:false, usedFilters, ...(more ? {} : { papers: [], total: 0, nextCursor: '*', query: '', identifier: null, provider: '', note: '' }) };
  if (route === 'research') { const input = document.querySelector('#research-search input'); if (input&&!keepDraft) input.value = term; renderResults(); }
  const focusWhileLoading=route==='research'&&existingIds?main.querySelector('#cancel-search'):null;
  focusWhileLoading?.focus({preventScroll:true});
  try {
    const data = await searchPapers(term, usedFilters, cursor, controller.signal);
    if (current !== requestNumber) return;
    const all = more ? [...searchState.papers, ...data.papers] : data.papers;
    searchState = { ...searchState, papers: [...new Map(all.map(p => [p.id, p])).values()], total: data.total, nextCursor: data.papers.length ? data.nextCursor : null, loading: false, loadingMore:false, query: data.query, provider: data.provider, note: data.note, identifier: data.identifier, searchedAt: new Date().toISOString() };
    data.papers.forEach(p => paperMap.set(p.id, p));
  } catch (e) { if (current !== requestNumber || e.name === 'AbortError') return; searchState.loading = false; searchState.loadingMore=false; searchState.failedMore = more; searchState.error = e.message || 'Search failed. Please try again.'; }
  if (route === 'research'){
    const stillFocused=focusWhileLoading&&document.activeElement===focusWhileLoading&&focusWhileLoading.isConnected;
    renderResults();
    if(stillFocused){
      const firstNew=[...main.querySelectorAll('.paper-title')].find(link=>!existingIds.has(link.dataset.detail));
      const target=main.querySelector('#retry-search')||firstNew||main.querySelector('#load-more,#research-result-total');
      target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});
    }
  }
}
function cancelSearch() {
  if (!searchState.loading) return;
  controller?.abort(); requestNumber++;
  searchState = { ...searchState, loading: false, loadingMore:false, cancelled: true, cancelledMore:searchState.loadingMore, error: '', failedMore: false };
  renderResults();
  document.querySelector('#research-search input')?.focus();
}
function renderResults() {
  const el = document.querySelector('#results'); if (!el) return;
  el.setAttribute('aria-busy',String(searchState.loading));
  updateResearchDraftStatus();
  const announcement=document.querySelector('#results-announcement');if(announcement)announcement.textContent=!searchState.searched?'':searchState.loading?'Searching publication records.':searchState.cancelled?'Search stopped. Previously loaded papers are retained.':searchState.error?searchState.error:`${searchState.total.toLocaleString()} indexed ${searchState.total===1?'result':'results'}. ${searchState.papers.length} ${searchState.papers.length===1?'paper':'papers'} shown.`;
  if (!searchState.searched) { el.innerHTML = `<div class="empty">${icon('research')}<h3>Your next discovery starts here</h3><p>Search a topic or paper title, or paste a DOI, PMID or PubMed link. Use search options to narrow the words and author.</p><p class="subtle">For physiotherapy reviews, trials and guidelines, <a href="https://pedro.org.au/english/learn/search-help/" target="_blank" rel="noopener noreferrer">search PEDro separately (new tab)</a>.</p><button class="button secondary" data-search="Knee osteoarthritis exercise">Try knee osteoarthritis</button></div>`; return; }
  const f = searchState.usedFilters || filters;
  let sourceLink='', exactExternal=null;
  try { const links=externalResearchLinks(searchState.term,f); sourceLink=links.europePMC; exactExternal=links.publisher||links.pubmed; } catch {}
  if (searchState.loading && !searchState.papers.length) { el.innerHTML = `<div class="loading"><span class="spinner"></span>Searching real publication records…</div><button class="button secondary" id="cancel-search">Stop search</button><p class="subtle">The research index can be slow. ${sourceLink ? `<a href="${esc(sourceLink)}" target="_blank" rel="noopener noreferrer">Open the same search on Europe PMC</a> while this loads.` : ''}</p>`; document.querySelector('#cancel-search').onclick=cancelSearch; return; }
  const exact = searchState.identifier;
  el.innerHTML = `${searchState.cancelled ? `<div class="notice">${searchState.cancelledMore?'Loading more was stopped. Previously loaded papers are kept.':'Search stopped. No new result count was returned.'} <button class="text-button" id="resume-search">${searchState.cancelledMore?'Continue loading papers':'Search again'}</button></div>` : ''}${searchState.loading ? '<button class="button secondary" id="cancel-search">Stop search</button>' : ''}${searchState.error ? `<div class="notice error">${esc(searchState.error)} <button class="text-button" id="retry-search">${searchState.failedMore?'Retry loading more papers':'Retry search'}</button>${sourceLink ? `<p><a class="button secondary" href="${esc(sourceLink)}" target="_blank" rel="noopener noreferrer">Open this search on Europe PMC</a></p><small>The same keywords and filters are preserved. This opens the research index directly.</small>` : ''}</div>` : ''}
  ${exact ? `<div class="notice">Exact ${exact.kind} lookup: <strong>${esc(exact.value)}</strong>. Keyword, author, date, publication-type and access filters were ignored so they cannot hide this paper.</div>` : ''}
  ${searchState.note ? `<div class="notice">${esc(searchState.note)}</div>` : ''}
  ${searchState.query ? `<p class="subtle">Results for ${searchState.term?`“${esc(searchState.term)}”`:'an author-only search'}${f.author&&!exact?` · Author: ${esc(f.author)}`:''}</p><div class="result-toolbar"><strong id="research-result-total" tabindex="-1">${searchState.total.toLocaleString()} indexed ${searchState.total === 1 ? 'result' : 'results'}</strong><span>${esc(searchState.provider || 'Europe PMC / PubMed')}<br>Relevance is not evidence quality</span></div>` : ''}
  ${searchState.query ? `<div class="search-tools"><button class="button secondary" id="save-search">${icon('library')}Save this search</button><button class="text-button" id="export-search">Export search record</button></div><details class="query-details"><summary>How this search was run</summary><p>${exact ? `Exact ${exact.kind} lookup` : esc(searchDescription(f))}. Sorted by ${f.sort === 'newest' && !exact ? 'newest first' : 'relevance'}.</p><code>${esc(searchState.query)}</code><p>Run ${esc(new Date(searchState.searchedAt).toLocaleString('en-GB'))}. This is a discovery search, not a comprehensive systematic-review strategy.</p></details>` : ''}
  ${!searchState.papers.length && !searchState.error && !searchState.cancelled ? `<div class="empty">${icon('research')}<h3>${exact ? 'No indexed record found for this identifier' : 'No matching papers found'}</h3><p>${exact ? 'This index only searches PubMed records. The paper may still exist; check the identifier at its original destination.' : 'Try fewer words, “Any word”, all indexed fields or reset the filters.'}</p>${exact ? (exactExternal ? `<a class="button secondary" href="${esc(exactExternal)}" target="_blank" rel="noopener noreferrer">${exact.kind==='DOI'?'Check publisher via DOI':'Check PubMed record'} (new tab)</a>` : '') : '<button class="button secondary" id="broaden-search">Broaden this search</button>'}</div>` : ''}
  <div class="paper-list">${searchState.papers.map(p => paperCard(p)).join('')}</div>
  ${!searchState.cancelledMore && !searchState.failedMore && searchState.nextCursor && searchState.papers.length < searchState.total && searchState.papers.length ? `<button id="load-more" class="button secondary" style="margin-top:20px" ${searchState.loading ? 'disabled' : ''}>${searchState.loading ? 'Loading…' : 'Load more papers'}</button>` : ''}`;
  document.querySelector('#cancel-search')?.addEventListener('click', cancelSearch);
  document.querySelector('#resume-search')?.addEventListener('click', e => runSearch(searchState.term,searchState.cancelledMore,true,document.activeElement===e.currentTarget));
  document.querySelector('#retry-search')?.addEventListener('click', e => runSearch(searchState.term,searchState.failedMore,true,document.activeElement===e.currentTarget));
  document.querySelector('#load-more')?.addEventListener('click', e => runSearch(searchState.term,true,false,document.activeElement===e.currentTarget));
  document.querySelector('#broaden-search')?.addEventListener('click', () => { researchDraftTerm=null;filters = { ...defaultFilters, match: 'any', field: 'all' }; research(); runSearch(searchState.term); });
  document.querySelector('#save-search')?.addEventListener('click', () => {
    const entry = { term: searchState.term, filters: { ...searchState.usedFilters }, savedAt: new Date().toISOString() };
    if (workspace.searches.some(s => s.term === entry.term && JSON.stringify(s.filters) === JSON.stringify(entry.filters))) { toast('This search is already saved'); return; }
    if (workspace.searches.length >= 20) { toast('You have 20 saved searches. Remove one before adding another.'); return; }
    if(!queueRecordChanges({searches:[entry,...workspace.searches]}))return;
    toast('Search queued for saving'); renderSavedSearches();
  });
  document.querySelector('#export-search')?.addEventListener('click', () => download('physiosidekick-search-record.txt', `PhysioSidekick research search\nSource: ${searchState.provider}\nRun: ${searchState.searchedAt}\nEntered search: ${searchState.term || '[author only]'}\nOptions: ${exact ? 'Exact identifier lookup; discovery filters ignored' : searchDescription(f)}\nQuery: ${searchState.query}\nSource note: ${searchState.note || 'None'}\nResults reported at search time: ${searchState.total}\n\nDiscovery search only; not a comprehensive systematic-review strategy.\n`, 'text/plain'));
}
function matchingPaperID(saved,paper){
  if(saved.some(p=>p.id===paper.id))return paper.id;
  const doi=typeof paper.doi==='string'?paper.doi.toLowerCase():'';
  if(!doi||!doiURL(doi))return null;
  const matches=saved.filter(p=>p.doi?.toLowerCase()===doi);
  if(matches.length!==1 || (matches[0].pmid&&paper.pmid&&matches[0].pmid!==paper.pmid))return null;
  return matches[0].id;
}
function paperHref(id){
  const ref=paperReference(id);
  return ref?.pmid?`#paper/${ref.pmid}`:ref?.doi?`#paper/doi/${encodeURIComponent(ref.doi)}`:'#research';
}
function paperIDFromHash(hash){
  const med=/^#paper\/([1-9]\d{0,8})$/.exec(hash);
  if(med)return `MED:${med[1]}`;
  const doi=/^#paper\/doi\/([^/]{1,2000})$/.exec(hash);
  if(!doi)return null;
  try {const id='DOI:'+decodeURIComponent(doi[1]);return paperReference(id)?id:null;} catch {return null;}
}
function paperCard(p, savedView = false, {label='', hasAppraisal=false} = {}) {
  if(savedView)p=editDrafts.view(editKey('saved',p),p);
  const saved = savedView || workspace.saved.some(s => s.id === p.id);
  const inputID=p.pmid||encodeURIComponent(p.id);
  const sourceWarning=p.retracted===true||hasSourceWarning(workspace,p.id);
  const type = p.types?.find(t => /systematic review|meta-analysis|randomized controlled trial/i.test(t)) || p.types?.[0] || 'Indexed publication';
  return `<article class="card paper-card" data-paper="${esc(p.id)}"><div class="paper-tags"><span class="badge neutral">${esc(type==='Indexed publication'?type:'Indexed: '+type)}</span><span class="badge ${p.openAccess ? 'oa' : ''}">${p.fullText ? 'Free full-text link indexed' : p.openAccess ? 'Open access indexed · link unavailable' : 'Free access not confirmed'}</span>${sourceWarning ? '<span class="badge" style="background:#ffe9e2;color:#a03f28">Retracted publication</span>' : ''}</div>
  <h3><a class="paper-title" data-detail="${esc(p.id)}" data-paper-link href="${esc(paperHref(p.id))}">${esc(p.title)}</a></h3><div class="paper-meta">${esc(p.authors || 'Authors not supplied')}<br>${esc(p.journal || 'Journal not supplied')} · ${esc(p.year || 'Date not supplied')}</div>
  <p class="paper-abstract">${esc(p.abstract || (p.abstractStatus === 'notIndexed' ? 'No English abstract is indexed in the retrieved PubMed record. Open the original source for details.' : 'Abstract not loaded in these search results. Open the record to check the original indexed abstract.'))}</p>
  <div class="paper-actions"><a class="text-button" data-detail="${esc(p.id)}" data-paper-link href="${esc(paperHref(p.id))}">Read record</a><a href="${esc(p.recordURL)}" target="_blank" rel="noopener noreferrer">${p.pmid?'PubMed':'Publisher / DOI'}</a>${p.fullText ? `<a class="full-text-link" href="${esc(p.fullText)}" target="_blank" rel="noopener noreferrer">Open indexed full-text link</a>` : ''}${p.doi && p.pmid ? `<a href="${esc(doiURL(p.doi))}" target="_blank" rel="noopener noreferrer">Publisher / DOI</a>` : ''}<button class="save-button ${saved ? 'saved' : ''}" data-save="${esc(p.id)}" aria-label="${saved ? 'Remove saved paper' : 'Save paper'}: ${esc(p.title)}">${icon('library')}${saved ? 'Saved' : 'Save'}</button></div>
  ${savedView ? `<div class="saved-extra">${label?`<p class="subtle paper-learning-status">${esc(label)}</p>`:''}<div class="button-row"><button class="button secondary" data-appraise="${esc(p.id)}">${hasAppraisal ? 'Continue appraisal' : 'Appraise this paper'}</button></div><div class="saved-grid"><div class="field"><label for="collection-${esc(inputID)}">Collection</label><input id="collection-${esc(inputID)}" value="${esc(p.collection || '')}" data-collection="${esc(p.id)}" placeholder="e.g. Shoulder assignment" maxlength="80" list="collection-options"></div><div class="field"><label>Reference</label><button class="button secondary" data-copy="${esc(p.id)}">Reference this paper</button></div></div><div class="field"><label for="note-${esc(inputID)}">Your notes</label><textarea id="note-${esc(inputID)}" data-note="${esc(p.id)}" maxlength="10000" placeholder="What did you learn? No identifiable patient information.">${esc(p.notes || '')}</textarea></div><button class="button secondary" data-save-notes="${esc(p.id)}">Save collection & notes</button></div>` : ''}</article>`;
}
function focusPaperHeading() {
  const heading=document.querySelector('#paper-heading');if(!heading)return;
  const pageDocument=heading.ownerDocument,viewLocation=location,expectedHash=location.hash;
  const priorFocus=pageDocument.activeElement;
  // Let layout and the accessibility tree settle before moving reading focus.
  requestAnimationFrame(()=>{
    if(route!=='paper'||viewLocation.hash!==expectedHash||!heading.isConnected||dialog.open)return;
    const active=pageDocument.activeElement;
    if(active!==priorFocus && active!==pageDocument.body && active!==main && active!==heading)return;
    heading.focus({preventScroll:true});
  });
}
function paperDetail(id,opener) {
  if(!paperReference(id))return;
  if(route!=='paper')paperReturn={route,id,scrollY:window.scrollY||0,openAlex:Boolean(opener?.dataset?.openalexReturn)};
  if(dialog.open)dialog.close();navigate(paperHref(id).slice(1));
}
function paperPage() {
  const id=paperIDFromHash(location.hash), ref=paperReference(id), pmid=ref?.pmid;
  const p=workspace.saved.find(p=>p.id===id)||paperMap.get(id)||(paperLookup?.pmid===pmid?paperLookup.paper:null);
  const returnRoute=['home','research','library','workspace-search','appraisal'].includes(paperReturn.route)?paperReturn.route:'research';
  const returnLabel={home:'Back to your overview',research:'Back to research results',library:'Back to saved papers','workspace-search':'Back to workspace results',appraisal:'Back to your appraisal'}[returnRoute];
  const back=`<a class="button secondary" id="paper-back" href="#${returnRoute}">${returnLabel}</a>`;
  const quickBack=`<nav class="button-row" aria-label="Results navigation"><a class="text-button" id="paper-back-top" href="#${returnRoute}">${returnLabel}</a></nav>`;
  if(!p){
    if(!pmid){main.innerHTML=`<section class="card"><h1 id="paper-heading" tabindex="-1">DOI paper</h1><p>This paper is not in your saved workspace. Run its DOI in OpenAlex to find it again.</p>${ref?.url?`<p><a href="${esc(ref.url)}" target="_blank" rel="noopener noreferrer">Open publisher via DOI (new tab)</a></p>`:''}${back}</section>`;return;}
    const error=paperLookup?.pmid===pmid?paperLookup.error:'';
    main.innerHTML=`<section class="card"><h1 id="paper-heading" tabindex="-1">Paper details</h1>${quickBack}<p role="status">${error?esc(error):'Loading the original indexed record…'}</p>${error?'<button class="button secondary" id="retry-paper-record">Retry paper lookup</button>':''}<p><a href="https://pubmed.ncbi.nlm.nih.gov/${pmid}/" target="_blank" rel="noopener noreferrer">Open original PubMed record (new tab)</a></p></section><div class="button-row" style="margin-top:20px">${back}</div>`;
    document.querySelector('#retry-paper-record')?.addEventListener('click',()=>{paperLookup=null;paperPage();});
    if(!paperLookup || paperLookup.pmid!==pmid)loadPaperPage(pmid);
    return;
  }
  paperMap.set(p.id,p);
  const focusedAbstract=document.activeElement?.id==='paper-abstract-action';
  main.innerHTML=`<article class="card paper-record" data-paper-record="${esc(id)}">${paperRecordContent(p,quickBack)}</article><nav class="button-row" aria-label="Return from paper" style="margin-top:20px">${back}</nav>`;
  main.querySelector('#check-doi-status')?.addEventListener('click',e=>checkPaperDOI(p.doi,e.currentTarget));
  const copyLibraryLookup=main.querySelector('#copy-library-lookup');
  if(copyLibraryLookup)copyLibraryLookup.onclick=async()=>{
    const status=main.querySelector('#library-lookup-status');
    const lookup=main.querySelector('#library-lookup');
    try{await navigator.clipboard.writeText(lookup.value);status.textContent='Copied. Paste it into your library search.';}
    catch{lookup.focus();lookup.select?.();status.textContent='Use your device’s Copy command, then paste into your library search.';}
  };
  const choice=main.querySelector('#library-preference'), preferred=main.querySelector('#preferred-library');
  if(choice&&preferred){
    const accountId=sync?.account?.id;
    let storage;try{storage=localStorage;}catch{}
    const panel=choice.closest('details'),status=main.querySelector('#library-preference-status');
    const active=()=>choice.isConnected&&sync?.account?.id===accountId;
    let remote=null, loading=false;
    const display=value=>{
      choice.value=value;
      const target=libraryRouteURL(value);
      preferred.hidden=!target;
      if(target)preferred.setAttribute('href',target);
      else preferred.removeAttribute('href');
    };
    const check=(data)=>data?.accountId===accountId&&Number.isSafeInteger(data.revision)&&data.revision>=0&&
      (data.choice===''||libraryRouteURL(data.choice));
    const refresh=async()=>{
      if(!accountId||loading||!active())return;
      loading=true;choice.disabled=true;
      try{
        const r=await fetch('/api/library-preference',{credentials:'same-origin',signal:AbortSignal.timeout(7000)});
        const data=r.ok?await r.json():null;
        if(!active())return;
        if(r.status===401){remote=null;display('');status.textContent='Sign in again to use library preferences.';return;}
        if(!check(data)){
          remote=null;status.textContent='Account sync is unavailable. You can use a shortcut on this browser.';return;
        }
        remote=data;display(data.choice);
        status.textContent='Library shortcut is synced to your account.';
      }catch{if(active()){remote=null;status.textContent='Account sync is unavailable. You can use a shortcut on this browser.';}}
      finally{loading=false;if(active())choice.disabled=false;}
    };
    display(readLibraryChoice(storage,accountId));choice.disabled=!accountId;
    panel?.addEventListener('toggle',()=>{if(panel.open)refresh();});
    choice.onchange=async()=>{
      if(!accountId||!active()||loading)return;
      const v=choice.value;
      if(!remote){
        display(v);
        status.textContent=saveLibraryChoice(storage,accountId,v)
          ?v?'Library shortcut saved on this browser only.':'Browser library shortcut removed.'
          :'This browser did not save the library shortcut.';
        return;
      }
      const before=remote;loading=true;choice.disabled=true;status.textContent='Saving library shortcut to your account…';
      try {
        const r=await fetch('/api/library-preference',{method:'PUT',credentials:'same-origin',headers:{'content-type':'application/json'},
          body:JSON.stringify({accountId,choice:v,revision:before.revision}),signal:AbortSignal.timeout(7000)});
        const data=r.ok?await r.json():null;
        if(!active())return;
        if(r.status===409){
          loading=false;await refresh();
          if(active())status.textContent='The preference changed or the account is unavailable. Check the current selection before saving again.';
          return;
        }
        if(!check(data)||data.choice!==v||data.revision!==before.revision+1)throw Error();
        remote=data;display(data.choice);
        status.textContent=v?'Library shortcut saved to your account.':'Account library shortcut removed.';
      }catch{if(active()){
        display(before.choice);status.textContent='The account save could not be confirmed. Close and reopen this panel to refresh.';
      }} finally{loading=false;if(active())choice.disabled=false;}
    };

  }
  if(focusedAbstract)document.querySelector('#paper-abstract-action')?.focus({preventScroll:true});
}
async function loadPaperPage(pmid){
  paperLookup?.controller?.abort();const task={pmid,controller:new AbortController(),error:'',paper:null};paperLookup=task;
  try{
    const data=await searchPapers(pmid,{...defaultFilters},'*',task.controller.signal);
    if(paperLookup!==task)return;
    task.paper=data.papers.find(p=>p.pmid===pmid)||null;
    if(!task.paper)throw new Error('No matching indexed record was returned. Retry or open the original PubMed record.');
    if(route==='paper' && location.hash===`#paper/${pmid}`){paperMap.set(task.paper.id,task.paper);paperPage();focusPaperHeading();}
  }catch(error){if(paperLookup!==task||error.name==='AbortError')return;task.error=error.message;if(route==='paper' && location.hash===`#paper/${pmid}`)paperPage();}
}
function paperRecordContent(p,quickBack){
 p=referencePaper(p);
  const id=p.id;
  const progress=paperLearningState(workspace,id);
  const doaj=!p.fullText?doajLookupURL(p.doi):null;
  return `<span class="eyebrow">ORIGINAL PUBLICATION RECORD</span><h1 id="paper-heading" tabindex="-1">${esc(p.title)}</h1>${quickBack}<p class="paper-meta">${esc(p.authors)}<br>${esc(p.journal)} · ${esc(p.year)}</p>
  <div class="notice error" id="paper-source-warning" ${p.retracted?'':'hidden'}>This record is marked as a retracted publication. Investigate the retraction notice before using its findings.</div>
  <div class="identifier">${p.pmid?`PMID: ${esc(p.pmid)}`:"No PubMed ID supplied"}${p.doi ? `<br>DOI: ${esc(p.doi)}` : ''}</div><div class="button-row">${p.fullText?`<a class="button" href="${esc(p.fullText)}" target="_blank" rel="noopener noreferrer">Open indexed full text (new tab)</a>`:''}<a class="button ${p.fullText?'secondary':''}" href="${esc(p.recordURL)}" target="_blank" rel="noopener noreferrer">${p.pmid?'Open PubMed record':'Open publisher via DOI'} (new tab)</a>${!p.fullText && p.doi && p.pmid ? `<a class="button secondary" href="${esc(doiURL(p.doi))}" target="_blank" rel="noopener noreferrer">Check publisher access</a>` : ''}</div>
  <p class="subtle">PubMed and full-text links open a separate website in a new browser tab.</p><section class="access-panel"><h2>Get the full paper</h2>${p.fullText ? `<p>A free full-text link is listed by the index. The provider controls access and the version available.</p><div class="button-row">${(p.fullTextLinks?.length ? p.fullTextLinks : [{ url: p.fullText, style: 'full text', provider: 'Indexed source' }]).map(l => `<a class="button secondary" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.style === 'pdf' ? 'PDF' : l.style === 'html' ? 'Full text' : l.style)} · ${esc(l.provider.replaceAll('_', ' '))}</a>`).join('')}</div>` : `<p>A free full-text link is not confirmed here. That does not necessarily mean the paper is paywalled.</p><ol><li>Open the publisher/DOI or PubMed record and check its full-text links.</li><li>If asked to pay, try your university, NHS or employer library’s institutional sign-in.</li><li>Ask your library about document supply or an authorised author manuscript.</li></ol>${doaj?`<p><a href="${esc(doaj)}" target="_blank" rel="noopener noreferrer">Look up this DOI in DOAJ (new tab)</a></p><p class="subtle">This is an open-access directory lookup, not a confirmed full-text link. Check the DOI on any result.</p>`:''}`}</section><details class="indexed-types"><summary>Check access through your institution</summary><p>Access is not confirmed by PhysioSidekick. Your institution controls which papers you can read. Sign in only on your library or provider’s website, then search there using the identifier or title below. If the provider still recognises your library session, it may not ask you to sign in again.</p><div class="field"><label for="library-lookup">Copy for your library search</label><input id="library-lookup" type="text" readonly value="${esc(doiURL(p.doi)?p.doi:p.title)}"></div><button class="button secondary" type="button" id="copy-library-lookup">Copy lookup</button><p id="library-lookup-status" role="status" aria-atomic="true"></p><ul><li><a href="https://library.nhs.uk/knowledgehub/" target="_blank" rel="noopener noreferrer">NHS Knowledge and Library Hub (new tab)</a> for eligible staff and learners.</li><li><a href="https://my.openathens.net/" target="_blank" rel="noopener noreferrer">Find your institution in MyAthens (new tab)</a> if your library uses OpenAthens.</li><li>Otherwise, use your university or employer library’s own website.</li></ul><div class="field"><label for="library-preference">Preferred library on this browser</label><select id="library-preference"><option value="">No preference</option><option value="nhs">NHS Knowledge and Library Hub</option><option value="athens">MyAthens</option></select></div><p id="library-preference-status" role="status" aria-atomic="true"></p><a class="button secondary" id="preferred-library" hidden target="_blank" rel="noopener noreferrer">Open preferred library (new tab)</a><p class="subtle">Sidekick does not sign you in or send your account details or search terms to your library. If account sync is unavailable, the shortcut stays on this browser.</p></details>${doiURL(p.doi)?`<section class="access-panel" aria-labelledby="doi-status-title"><h2 id="doi-status-title">Publication status</h2><p>Check Crossref for DOI-linked notices. A missing notice does not confirm research quality or that a paper is current.</p><button class="button secondary" type="button" id="check-doi-status" aria-describedby="doi-status-result">Check DOI and notices</button><p id="doi-status-result" role="status">Not checked.</p><ul id="doi-status-notices" hidden></ul></section>`:''}<section id="paper-abstract-region" aria-labelledby="paper-abstract-heading">${paperAbstractContent(p)}</section>
  <section class="learning-journey" aria-labelledby="paper-journey-heading"><h2 id="paper-journey-heading">From source to learning</h2><ol><li><strong>Access:</strong> ${p.fullText?'An indexed full-text link is available. The provider controls access.':'Full text is unconfirmed. Try the publisher or your library.'}</li><li><strong>Save:</strong> <span id="paper-saved-progress">${progress.saved?'Saved in your papers.':'Not saved in your papers yet.'}</span></li><li><strong>Appraise:</strong> ${progress.appraisal?`Saved appraisal · ${esc(basisLabels[progress.appraisal.basis]||'Reading basis not recorded')}.`:'Record what you read and its limitations.'}</li><li><strong>Reflect and revisit:</strong> ${progress.reflections.length?'A reflection is linked to this appraisal. Review it in My CPD and choose a follow-up date.':'Use your appraisal to draft a reflection; record your actual learning and time.'}</li></ol><div class="button-row"><button class="button" data-appraise="${esc(p.id)}">${progress.appraisal?'Continue appraisal':'Appraise this paper'}</button>${progress.reflections.length?'<a class="button secondary" href="#cpd">Review CPD and export</a>':''}</div><p class="subtle">Saved progress does not confirm full-text access, reading, research quality or accredited CPD.</p></section><details class="indexed-types"><summary>Indexed publication labels</summary><p>These labels are supplied by the research index. They can be incomplete and do not verify the study design or quality. Check the paper’s methods before classifying it yourself.</p><ul>${(p.types?.length ? p.types : ['No publication labels supplied']).map(type=>`<li>${esc(type)}</li>`).join('')}</ul></details><h2>Before applying the findings</h2><ul><li>Does the population and setting match your question?</li><li>How was the study designed, and what could bias its findings?</li><li>How large and uncertain are the effects, and were harms reported?</li><li>Have you read the full text, or only the abstract?</li></ul>
  <div class="button-row"><button class="button secondary" data-save="${esc(p.id)}">${icon('library')}${workspace.saved.some(s => s.id === id) ? 'Remove from saved papers' : 'Save to my papers'}</button><button class="button secondary" data-copy="${esc(p.id)}">Reference this paper</button></div><p class="subtle" style="margin-top:20px">Record retrieved ${esc(new Date(p.retrievedAt).toLocaleDateString('en-GB'))}. <a href="${esc(p.indexedURL)}" target="_blank" rel="noopener noreferrer">${p.pmid?'View Europe PMC record':p.openAlexURL?'View OpenAlex metadata':'View publisher record'}</a>. Bibliographic details may be updated by the source.</p>`;
}
const referenceStorage={getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)};
const referenceMetadata=new Map();
// Public identifiers only, scoped to this account visit. Clearing/changing search
// results must not erase a warning already seen; no saved workspace is rewritten.
const indexedRetractions=new Set();
function referencePaper(p){
 const warned=(p.doi&&indexedRetractions.has('doi:'+p.doi.toLowerCase()))||(p.pmid&&indexedRetractions.has('pmid:'+p.pmid));
 return warned?{...p,retracted:true}:p;
}
const doiNoticeLabels={retraction:'Retraction notice',withdrawal:'Withdrawal notice',concern:'Expression of concern',correction:'Correction notice',reinstatement:'Reinstatement notice'};
async function checkPaperDOI(doi,button) {
  if(!doiURL(doi)||button.disabled)return;
  const result=main.querySelector('#doi-status-result'),list=main.querySelector('#doi-status-notices');main.querySelector('#doi-bibliographic-metadata')?.remove();
  if(!result||!list)return;
  const epoch=workspaceEpoch, current=()=>result.isConnected&&workspaceEpoch===epoch&&route==='paper';
  button.disabled=true;list.replaceChildren();list.hidden=true;result.textContent='Checking Crossref…';
  try {
    const r=await fetch('/api/research',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},
      body:JSON.stringify({provider:'crossref-doi-status',term:doi}),signal:AbortSignal.timeout(10000)});
    const data=await r.json().catch(()=>null);
    if(!current())return;
    if(!r.ok||data?.matched!==true||!doiURL(data.doi)||data.doi.toLowerCase()!==doi.toLowerCase()||!Array.isArray(data.notices)){
      result.textContent=r.status===404?'Publication status unknown: Crossref did not return this DOI. Check the publisher.'
        :r.status===429?'Publication status unknown: DOI checking is at its limit. Try later or check the publisher.'
        :'Publication status unknown: Crossref could not be checked. Check the publisher.';
      return;
    }
    if(data.metadata?.doi?.toLowerCase()===doi.toLowerCase()){if(referenceMetadata.size>=64)referenceMetadata.delete(referenceMetadata.keys().next().value);referenceMetadata.set(doi.toLowerCase(),mergeReferenceMetadata(doi,referenceMetadata.get(doi.toLowerCase()),data));const block=document.createElement('div');block.id='doi-bibliographic-metadata';const heading=document.createElement('h3');heading.textContent='Publication metadata from Crossref';block.append(heading);for(const [name,value]of [['Title',data.metadata.title],['Authors',data.metadata.authors?.map(a=>a.name||[a.given,a.family].filter(Boolean).join(' ')).join('; ')],['Publication',data.metadata.journal],['Date',data.metadata.date],['Publication type',data.metadata.type]]){const row=document.createElement('p');row.textContent=name+': '+(value||'Not deposited');block.append(row);}const scope=document.createElement('p');scope.className='subtle';scope.textContent='Metadata and notices are held for up to 64 DOI checks in this visit only. They are not saved to your account. Reloading or signing out clears them; check again before a later export. Saved index retraction warnings remain.';block.append(scope);result.after(block);}
    const labels={retracted:'Retraction notice indexed',withdrawn:'Withdrawal notice indexed',concern:'Expression of concern indexed',corrected:'Correction notice indexed'};
    for(const notice of data.notices.slice(0,30)) {
      if(!Object.hasOwn(doiNoticeLabels,notice?.kind))continue;
      const url=doiURL(notice.doi);if(!url)continue;
      const li=document.createElement('li'),a=document.createElement('a');
      a.href=url;a.target='_blank';a.rel='noopener noreferrer';
      const source=notice.source==='retraction-watch'?'Crossref / Retraction Watch':notice.source==='publisher'?'publisher via Crossref':'Crossref';
      a.textContent=doiNoticeLabels[notice.kind]+' · '+source+' (new tab)';li.append(a);list.append(li);
    }
    list.hidden=!list.children.length;
    result.textContent=(list.children.length&&Object.hasOwn(labels,data.status)?labels[data.status]+'. '
      :list.children.length?'Status unresolved. Review the notices below. ':'DOI matched in Crossref. Publication status unknown; no supported notice was found. ')
      +(data.incomplete?'Some update records could not be interpreted. ':'')+'Check the publisher and appraise the evidence separately.';
  }catch{if(current())result.textContent='Publication status unknown: Crossref could not be reached. Check the publisher.';}
  finally{if(button.isConnected)button.disabled=false;}
}
function paperAbstractContent(p) {
  if(!p.pmid)return '<h2 id="paper-abstract-heading" tabindex="-1">Abstract not included</h2><p>This is an indexed citation, not a paper or abstract. Read the material at the original source and record what you actually read in your appraisal.</p>';
  const id=p.id;
  return `<h2 id="paper-abstract-heading" tabindex="-1">Indexed abstract</h2><p id="paper-abstract-status" role="status" aria-live="polite" ${abstractErrors.has(id)?'class="notice error"':''}>${esc(abstractRequests.has(id)?'Loading the original PubMed abstract…':abstractErrors.get(id)||(p.abstractSource==='PubMed (NCBI)'?(p.abstractStatus==='notIndexed'?'PubMed returned no indexed English abstract.':'Original PubMed abstract loaded.') : ''))}</p><p class="abstract-full">${esc(p.abstract || (p.abstractStatus === 'notIndexed' ? 'No English abstract is indexed in the retrieved PubMed record. The paper may have other-language material; check its original record.' : 'An abstract was not supplied with these search results. You can check the original PubMed record below.'))}</p>${p.abstract && !p.abstractSource ? `<p class="subtle">This abstract has not been freshly checked against PubMed. <a href="${esc(p.indexedURL)}" target="_blank" rel="noopener noreferrer">Verify at Europe PMC</a> or check the original PubMed abstract below.</p>` : ''}${p.abstractSource ? `<p class="subtle">Abstract source: ${esc(p.abstractSource)} · Retrieved ${esc(new Date(p.abstractRetrievedAt).toLocaleString('en-GB'))}. <a href="${esc(p.recordURL)}" target="_blank" rel="noopener noreferrer">Verify at PubMed</a></p>${p.abstractCopyright ? `<p class="subtle">${esc(p.abstractCopyright)}</p>` : ''}` : ''}${!p.abstract || p.abstractSource !== 'PubMed (NCBI)' ? `<button class="button secondary" id="paper-abstract-action" data-load-abstract="${esc(id)}" ${abstractRequests.has(id) ? 'disabled' : ''}>${abstractRequests.has(id) ? 'Loading original abstract…' : p.abstractStatus === 'notIndexed' ? 'Recheck PubMed abstract' : p.abstract ? 'Check original PubMed abstract' : 'Load original PubMed abstract'}</button>` : ''}<div class="notice">This is publication metadata and an indexed abstract, not an AI summary or a quality assessment. Full text may contain important methods, results and limitations omitted here.</div>`;
}
function updatePaperAbstract(id) {
  const region=document.querySelector('#paper-abstract-region');
  if(route!=='paper'||location.hash!==paperHref(id)||!region)return;
  const paper=workspace.saved.find(p=>p.id===id)||paperMap.get(id);if(!paper)return;
  const heldFocus=region.contains(document.activeElement);
  region.innerHTML=paperAbstractContent(paper);
  const warning=document.querySelector('#paper-source-warning');if(warning)warning.hidden=!paper.retracted;
  if(heldFocus){const action=document.querySelector('#paper-abstract-action');(action && !action.disabled?action:document.querySelector('#paper-abstract-heading'))?.focus({preventScroll:true});}
}
function updatePaperSaveControl() {
  const button=document.querySelector('.paper-record [data-save]');if(!button)return;
  const saved=workspace.saved.some(p=>p.id===button.dataset.save);
  button.innerHTML=`${icon('library')}${saved?'Remove from saved papers':'Save to my papers'}`;
  const progress=document.querySelector('#paper-saved-progress');if(progress)progress.textContent=saved?'Saved in your papers.':'Not saved in your papers yet.';
}
async function retrieveAbstract(id) {
  const p = workspace.saved.find(p => p.id === id) || paperMap.get(id); if (!p?.pmid || abstractRequests.has(id)) return;
  abstractErrors.delete(id);
  const epoch = workspaceEpoch;
  const request = loadOriginalAbstract(p.pmid); abstractRequests.set(id, request);updatePaperAbstract(id);
  try {
    const record = await request;
    if (workspaceEpoch !== epoch) return;
    // Apply only abstract metadata to the latest saved paper, preserving notes edited while loading.
    const latest = workspace.saved.find(paper => paper.id === id) || paperMap.get(id) || p;
    const updated = applyOriginalAbstract(latest, record); paperMap.set(id, updated);
    const saved = workspace.saved.find(paper => paper.id === id);
    if (saved) Object.assign(saved, updated);
    const warningChanged = retainSourceWarning(workspace, updated);
    if (saved || warningChanged) persist();
    searchState.papers = searchState.papers.map(paper => paper.id === id ? applyOriginalAbstract(paper, record) : paper);
  } catch (error) { abstractErrors.set(id, error.message); }
  finally {
    abstractRequests.delete(id);
    if (route === 'paper' && location.hash === `#paper/${p.pmid}`) updatePaperAbstract(id);
  }
}
function toggleSave(id,opener=null) {
  const p = paperMap.get(id); if (!p) return;
  if(editDrafts.has(editKey('saved',p))){toast('Retry, download or discard this paper’s unsaved notes in Saved papers before removing it.');return;}
  const saved=workspace.saved.find(s=>s.id===id);
  if(saved) {
    const accountId=sync?.account?.id,epoch=workspaceEpoch;
    const remove=()=>{
      if(sync?.account?.id!==accountId||workspaceEpoch!==epoch||workspace.saved.find(s=>s.id===id)!==saved||editDrafts.has(editKey('saved',saved))) {
        toast('This saved paper changed. Review it before removing it.');return false;
      }
      const changes={saved:workspace.saved.filter(s=>s.id!==id)};
      if(saved.retracted){
        const links=structuredClone({appraisals:workspace.appraisals,reflections:workspace.reflections,teachingPlans:workspace.teachingPlans,studySets:workspace.studySets});
        if(retainSourceWarning(links,saved))Object.assign(changes,links);
      }
      return queueRecordChanges(changes);
    };
    const done=()=>finishSave('Paper removal queued for saving',id);
    if(saved.notes || saved.collection) {
      openDialog(`<h2 id="dialog-title" tabindex="-1" autofocus>Remove this saved paper?</h2><p>“${esc(saved.title)}” will be removed from your saved papers, along with its collection assignment and any paper notes. Appraisals and linked CPD reflections are kept separately.</p><div class="button-row"><button class="button secondary" id="keep-saved-paper" type="button">Keep saved paper</button><button class="danger-button" id="confirm-unsave" type="button">Remove saved paper</button></div>`,opener);
      document.querySelector('#keep-saved-paper').onclick=()=>dialog.close();
      document.querySelector('#confirm-unsave').onclick=()=>{if(remove()){dialog.close();done();}};
      return;
    }
    if(remove())done();
  } else {
    if(matchingPaperID(workspace.saved,p)){toast('A matching DOI is already saved. Open it in Saved papers.');return;}
    if(!canCreate('saved'))return;
    if(queueRecordChanges({saved:[{ ...p, collection: '', notes: '', savedAt: new Date().toISOString() },...workspace.saved]}))finishSave('Paper queued for saving to your library',id);
  }
}
function finishSave(message,paperId) {
  if(route==='paper'){
    document.querySelectorAll('.nav-item .count').forEach(el=>el.textContent=workspace.saved.length);
    updatePaperSaveControl();
  }else{
    updateNav();if(route==='library')library();else if(route==='research')renderResults();
  }
  const equivalent=[...main.querySelectorAll('[data-save]')].find(button=>button.dataset.save===paperId);
  const fallback=route==='library'?main.querySelector('#library-search'):route==='research'?main.querySelector('#research-search input'):null;
  (equivalent||fallback)?.focus({preventScroll:true});
  toast(message);
}
function library(editedId='') {
  const collections = [...new Set(workspace.saved.map(p => p.collection).filter(c=>c?.trim()))].sort();
  const emptyRetained=libraryCollection&&!collections.includes(libraryCollection)?libraryCollection:'';
  if(emptyRetained&&!editedId)libraryCollection='';
  const collectionOptions=emptyRetained&&editedId?[...collections,emptyRetained]:collections;
  main.innerHTML = `${intro('KEEP WHAT MATTERS', 'Your saved papers.', 'Build collections for a module, a clinical question or your next teaching session.')}<h2 class="visually-hidden">Saved papers</h2>
  <div class="collection-bar"><input type="search" aria-label="Search saved papers" id="library-search" placeholder="Search your papers, collections and notes…" value="${esc(libraryFilter)}"><button type="button" class="button secondary" id="clear-library-filters">Clear filters</button><span class="subtle" id="library-result-count" role="status"></span></div>
  ${workspace.saved.length?`<div class="pill-list" role="group" aria-label="Filter by collection"><button type="button" class="pill" data-library-collection="">All collections</button><button type="button" class="pill" id="library-without-collection">Without a collection</button>${collectionOptions.map(c=>`<button type="button" class="pill" data-library-collection="${esc(c)}">${esc(c)}${c.trim().toLocaleLowerCase('en-GB')==='without a collection'?' (named collection)':''}${c===emptyRetained?' (empty)':''}</button>`).join('')}</div><div class="library-view-options"><div class="field"><label for="library-progress">Learning progress</label><select id="library-progress"><option value="">All saved papers</option><option value="not-started">No saved appraisal</option><option value="appraisal">Appraisal saved</option><option value="cpd">Linked CPD reflection</option></select></div><div class="field"><label for="library-sort">Sort saved papers</label><select id="library-sort"><option value="saved">Saved order</option><option value="title">Title A to Z</option><option value="year">Publication year, newest first</option></select></div></div>`:''}
  <div class="library-header button-row"><button class="button secondary" id="export-ris"></button><button class="text-button" id="export-citations">Download formatted references (.txt)</button><button class="button secondary" id="references-pdf">Reference list · PDF</button><button class="button secondary" id="references-word">Reference list · Word</button></div><div class="field"><label for="library-reference-style">Reference list style</label><select id="library-reference-style">${Object.entries(availableReferenceStyles(document.documentElement.dataset.privateCtrReview==='true')).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select><span class="subtle">Exports include only the papers shown here. Reference manager exports use structured RIS metadata for Zotero, EndNote or Mendeley; the style selector applies to formatted lists. Check source details and your institution’s rules.</span></div><p id="library-export-status" class="subtle" role="status" aria-atomic="true"></p>
  <div class="button-row" style="margin-bottom:20px"><a class="button secondary" href="#appraisal" data-all-appraisals>My appraisals (${workspace.appraisals.length})</a>${collections.length?'<button class="button secondary" id="rename-library-collection" type="button" hidden>Rename selected collection</button>':''}</div><datalist id="collection-options">${collections.map(c => `<option value="${esc(c)}"></option>`).join('')}</datalist>
  <div id="library-edit-feedback" hidden></div><div class="paper-list" id="library-results"></div><div class="notice">Your papers and notes save to your signed-in account. On another device, open this same private app and use “Refresh from account” to load the latest saved version. Keep a workspace export as an additional copy.</div>`;
  const search=main.querySelector('#library-search'), reset=main.querySelector('#clear-library-filters');
  const count=main.querySelector('#library-result-count'),results=main.querySelector('#library-results');
  const ris=main.querySelector('#export-ris'),citations=main.querySelector('#export-citations');
  const referenceStyle=main.querySelector('#library-reference-style');referenceStyle.value=preferredReferenceStyle(referenceStorage);if(!referenceStyle.value)referenceStyle.value='harvard';referenceStyle.onchange=()=>rememberReferenceStyle(referenceStorage,referenceStyle.value);
  const referencePDF=main.querySelector('#references-pdf'),referenceWord=main.querySelector('#references-word');
  const exportStatus=main.querySelector('#library-export-status'), rename=main.querySelector('#rename-library-collection');
  const collectionButtons=[...main.querySelectorAll('[data-library-collection]')];
  const unfiled=main.querySelector('#library-without-collection'),sort=main.querySelector('#library-sort');
  const editFeedback=main.querySelector('#library-edit-feedback'),progress=main.querySelector('#library-progress');
  const appraised=new Set(workspace.appraisals.map(a=>a.paperId));
  const reflected=new Set(workspace.reflections.filter(r=>r.appraisalId&&r.paperId).map(r=>r.paperId));
  const stageLabel=id=>[appraised.has(id)?'Appraisal saved':'',reflected.has(id)?'Linked CPD reflection':''].filter(Boolean).join(' · ');
  const matchesStage=id=>libraryProgress==='not-started'?!appraised.has(id):
    libraryProgress==='appraisal'?appraised.has(id):libraryProgress==='cpd'?reflected.has(id):true;
  if(progress)progress.value=libraryProgress;
  if(sort)sort.value=librarySort;
  const paperYear=p=>/^\d{4}$/.test(p.year)?Number(p.year):-Infinity;
  let papers=[];
  function showPapers(){
    exportStatus.textContent='';editFeedback.hidden=true;editFeedback.replaceChildren();
    const term=libraryFilter.trim().toLowerCase();
    papers=workspace.saved.filter(p=>matchesStage(p.id)&&(libraryUnfiled?!p.collection?.trim():!libraryCollection||p.collection===libraryCollection)&&
      (!term||[p.title,p.authors,p.collection,p.notes,p.pmid,p.doi].filter(Boolean).some(field=>String(field).toLowerCase().includes(term))));
    if(librarySort==='title')papers.sort((a,b)=>a.title.localeCompare(b.title,'en-GB',{sensitivity:'base',numeric:true}));
    if(librarySort==='year')papers.sort((a,b)=>{
      const left=paperYear(a),right=paperYear(b);
      return left===right?0:left>right?-1:1;
    });
    count.textContent=`${papers.length} of ${workspace.saved.length} saved ${workspace.saved.length===1?'paper':'papers'} shown`;
    reset.disabled=!libraryFilter&&!libraryCollection&&!libraryUnfiled&&!libraryProgress;
    if(rename)rename.hidden=!collections.includes(libraryCollection);
    if(unfiled){unfiled.setAttribute('aria-pressed',String(libraryUnfiled));unfiled.classList.toggle('active',libraryUnfiled);}
    for(const button of collectionButtons){
      const active=!libraryUnfiled&&libraryCollection===button.dataset.libraryCollection;
      if(emptyRetained&&button.dataset.libraryCollection===emptyRetained)button.hidden=!active;
      button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
    }
    ris.disabled=citations.disabled=referencePDF.disabled=referenceWord.disabled=!papers.length;
    ris.innerHTML=`${icon('download')}Export ${papers.length} ${papers.length===1?'reference':'references'} to a reference manager (.ris)`;
    results.innerHTML=papers.length?papers.map(p=>paperCard(p,true,{label:stageLabel(p.id),hasAppraisal:appraised.has(p.id)})).join(''):`<div class="empty">${icon('library')}<h3>${workspace.saved.length?'No matching saved papers':'Your library starts with one good paper'}</h3><p>${workspace.saved.length?'Try another keyword, change collection or learning progress, or clear filters.':'Save a research result, add it to a collection and make a note in your own words.'}</p><a class="button" href="#research">Find research</a></div>`;
    const cards=[...results.querySelectorAll('[data-paper]')];
    papers.forEach((record,i)=>editorDraftPanel('saved',record,cards[i]));
  }
  const applySearch=()=>{if(libraryFilter!==search.value){libraryFilter=search.value;showPapers();}};
  search.addEventListener('input',e=>{if(!e.isComposing)applySearch();});
  search.addEventListener('compositionend',applySearch);
  reset.onclick=()=>{libraryFilter=libraryCollection='';libraryUnfiled=false;libraryProgress='';if(progress)progress.value='';search.value='';search.focus({preventScroll:true});showPapers();};
  for(const button of collectionButtons)button.onclick=()=>{
    libraryUnfiled=false;libraryCollection=button.dataset.libraryCollection;showPapers();
  };
  if(unfiled)unfiled.onclick=()=>{libraryUnfiled=true;libraryCollection='';showPapers();};
  if(sort)sort.onchange=()=>{librarySort=sort.value;showPapers();};
  progress?.addEventListener('change',()=>{libraryProgress=progress.value;showPapers();});
  rename?.addEventListener('click',()=>renameLibraryCollection(libraryCollection,rename));
  ris.onclick=()=>exportReferenceDocument(papers,referenceStyle.value,'ris');
  citations.onclick=()=>exportReferenceDocument(papers,referenceStyle.value,'txt');
  referencePDF.onclick=()=>exportReferenceDocument(papers,referenceStyle.value,'pdf');referenceWord.onclick=()=>exportReferenceDocument(papers,referenceStyle.value,'docx');
  showPapers();
  if(editedId){
    const findAction=()=>[...results.querySelectorAll('[data-save-notes]')].find(button=>button.dataset.saveNotes===editedId);
    const action=findAction();
    if(action){action.focus({preventScroll:true});return;}
    if(!workspace.saved.some(p=>p.id===editedId))return;
    editFeedback.hidden=false;editFeedback.className='notice';
    editFeedback.innerHTML='<p id="hidden-edited-paper">Collection and notes queued for saving. Your current filters hide this paper.</p><button class="button secondary" type="button" id="reveal-edited-paper" aria-describedby="hidden-edited-paper">Clear filters and show the paper</button>';
    const reveal=editFeedback.querySelector('button');
    reveal.onclick=()=>{
      libraryFilter=libraryCollection='';libraryUnfiled=false;libraryProgress='';if(progress)progress.value='';search.value='';showPapers();
      const button=findAction();
      (button||search).focus({preventScroll:true});button?.scrollIntoView?.({block:'center'});
    };
    reveal.focus({preventScroll:true});reveal.scrollIntoView?.({block:'center'});
  }
}
function renameLibraryCollection(collection,opener) {
  if(!collection)return;
  if(hasOpenDraft()){toast('Save or cancel open drafts before renaming a collection.');return;}
  const canRename=()=>sync?.account && sync.status==='saved' && !sync.pending && !sync.invalidPending && !sync.refreshing && !sync.replacing && !sync.combining;
  if(!canRename()){toast('Wait for your current changes to finish saving before renaming a collection.');return;}
  const matching=()=>workspace.saved.filter(p=>p.collection===collection);
  const current=matching(),account=sync.account.id,sequence=sync.sequence,revision=sync.revision,epoch=workspaceEpoch;
  if(!current.length){toast('This collection no longer contains saved papers.');return;}
  openDialog(`<h2 id="dialog-title" tabindex="-1" autofocus>Rename “${esc(collection)}”</h2><p>This changes the collection name on all ${current.length} ${current.length===1?'paper':'papers'} in this collection, including papers hidden by a keyword search. Your papers, notes and appraisals are kept. After renaming, the library shows all papers in the renamed collection.</p><form id="rename-collection-form"><div class="field"><label for="renamed-collection-name">New collection name</label><input id="renamed-collection-name" value="${esc(collection)}" maxlength="80" required></div><p id="rename-collection-status" role="status"></p><div class="button-row"><button class="button" type="submit">Rename collection</button><button class="button secondary" id="cancel-rename-collection" type="button">Cancel</button></div></form>`,opener);
  const nameInput=document.querySelector('#renamed-collection-name'),status=document.querySelector('#rename-collection-status');
  document.querySelector('#cancel-rename-collection').onclick=()=>dialog.close();
  document.querySelector('#rename-collection-form').onsubmit=e=>{
    e.preventDefault();
    if(!canRename()||sync.account.id!==account||sync.sequence!==sequence||sync.revision!==revision||workspaceEpoch!==epoch||hasOpenDraft()){
      status.textContent='Saved records changed while this was open. Close this window and review the collection again.';return;
    }
    const nextName=nameInput.value.trim();
    if(!nextName||nextName.length>80){status.textContent='Enter a name with 1 to 80 characters.';return;}
    if(nextName===collection){status.textContent='Choose a different collection name.';return;}
    const compareName=value=>value.trim().normalize('NFKC').toLocaleLowerCase('en-GB');
    if(workspace.saved.some(p=>p.collection&&p.collection!==collection&&compareName(p.collection)===compareName(nextName))){
      status.textContent='A collection already uses that name. Choose another name; collections are not merged here.';return;
    }
    const updated=workspace.saved.map(p=>p.collection===collection?{...p,collection:nextName}:p);
    if(!queueRecordChanges({saved:updated})){status.textContent='The rename could not be queued. Your collection is unchanged.';return;}
    for(const p of updated)if(p.collection===nextName)paperMap.set(p.id,p);
    libraryFilter='';libraryCollection=nextName;libraryUnfiled=false;libraryProgress='';
    dialog.close();library();
    [...main.querySelectorAll('[data-library-collection]')].find(button=>button.dataset.libraryCollection===nextName)?.focus({preventScroll:true});
    toast('Collection rename queued for saving.');
  };
}
function resourceCard(r) { return `<article class="card resource-card"><span class="badge">${r.label}</span><h3>${r.name}</h3><p>${r.description}</p><a class="text-button" href="${r.url}" target="_blank" rel="noopener noreferrer">Open original resource</a></article>`; }
function disposeAnatomy() { anatomyWorkbenchCleanup?.();anatomyWorkbenchCleanup=null;anatomyLoadVersion++; if (anatomyViewer) { anatomyViewer.dispose(); anatomyViewer = null; } }
function renderAnatomy(area) {
  const current=anatomySystems[anatomySystem], catalog=current.catalog, model=current.model, muscle=anatomySystem==='muscles';
  const prefix=muscle?'muscles':'anatomy', coverage=detailCoverage(anatomySystem);
  if(!anatomySelected&&!anatomyGuideId&&!anatomyRegion&&!anatomyTerm)anatomySelected=model.defaultId;
  area.innerHTML=`<section class="card"><span class="eyebrow">ANATOMY PREVIEW · COVERAGE INCOMPLETE</span><h2>Connect structure, movement and evidence.</h2><p>Explore seven MSK learning regions with separate skeleton and muscle reference models. Regional groups include whole source structures; they are not cropped joint models or exact anatomical boundaries.</p><div class="anatomy-filters"><div class="field"><label for="anatomy-system">3D reference model</label><select id="anatomy-system"><option value="skeleton" ${!muscle?'selected':''}>Skeleton · 242 source structures</option><option value="muscles" ${muscle?'selected':''}>Muscle preview · 177 grouped entries</option></select></div><div class="field"><label for="anatomy-clinical-region">MSK learning region</label><select id="anatomy-clinical-region"><option value="">All source structures</option>${regionalGuides.map(g=>`<option value="${g.id}" ${g.id===anatomyGuideId?'selected':''}>${esc(g.title)}</option>`).join('')}</select></div><div class="field"><label for="anatomy-side">Skeletal side</label><select id="anatomy-side" ${muscle?'disabled':''}>${[['all','Both sides / midline'],['right','Right / midline'],['left','Left / midline']].map(([v,t])=>`<option value="${v}" ${anatomySide===v?'selected':''}>${t}</option>`).join('')}</select></div></div><div class="notice">${muscle?`This is not a complete human muscle atlas. Its 177 selectable groups combine 428 source meshes, often combining both sides and several heads. Only ${coverage.detailed} groups have origin/insertion and nerve notes. Bones are not shown in this model.`:'The skeletal model contains bones, selected cartilage and discs; its count is not a count of bones. Coccyx, teeth and ear ossicles are absent.'} Both models use a simplified adult male reference. Nerves, ligaments, joint capsules and labra are not rendered. Independent anatomical review is pending.</div></section><div class="anatomy-layout"><section class="card anatomy-view-card"><div class="button-row"><button class="button" id="load-anatomy">Load ${esc(current.label.toLowerCase())} · ${model.sizeLabel}</button><button class="text-button" id="reset-anatomy">Reset view & filters</button></div><p id="anatomy-status" role="status">The guide and structure list work without loading 3D. Devices without WebGL use a one-structure software view.</p><p class="subtle">Tap a structure to see its reference beside the model. ${coverage.detailed} of ${coverage.total} source structures have detailed notes; independent review is pending.</p><div class="anatomy-workbench" id="anatomy-workbench"><div class="anatomy-workbench-tools"><div class="field"><label for="anatomy-quick-select">Inspect a structure</label><select id="anatomy-quick-select"></select></div><button class="button secondary" id="show-anatomy-details" disabled aria-expanded="true" aria-controls="anatomy-selection">Show details</button><button class="button secondary" id="expand-anatomy">Expand viewer</button><button class="button secondary" id="close-expanded-anatomy" hidden>Exit expanded view</button><details class="anatomy-view-tools"><summary>View controls</summary><div class="button-row anatomy-controls"><button class="button secondary" data-anatomy-view="anterior" disabled>Anterior view</button><button class="button secondary" data-anatomy-view="posterior" disabled>Posterior view</button><button class="button secondary" data-anatomy-view="right" disabled>Right lateral view</button><button class="button secondary" data-anatomy-view="left" disabled>Left lateral view</button><button class="button secondary" id="anatomy-zoom-in" disabled aria-label="Zoom in on anatomy">Zoom in</button><button class="button secondary" id="anatomy-zoom-out" disabled aria-label="Zoom out on anatomy">Zoom out</button></div><div class="button-row"><button class="button secondary" id="restore-anatomy" disabled>Restore hidden structures</button><label><input type="checkbox" id="anatomy-context" checked> Show surrounding structures</label></div><p id="anatomy-hidden-status" role="status"></p><p class="subtle">Hide covering structures to explore deeper anatomy. This model has no verified layer classification.</p></details></div><div class="anatomy-stage" id="anatomy-stage"><p class="anatomy-stage-hint">Load this model when you are ready to explore. You can inspect reference notes from the list first.</p></div><aside id="anatomy-selection" class="anatomy-inspector" aria-label="Selected structure details"><p>Select a structure to inspect its reference here.</p></aside><p class="sr-only" id="anatomy-selection-announcement" role="status" aria-live="polite"></p></div><p class="subtle">Drag to rotate; pinch or scroll to zoom. With the model focused, arrow keys rotate and + / − zoom. Models are separate assets, not an aligned overlay. No joint motion or muscle contraction is simulated.</p></section><section class="card anatomy-browser"><h2>Find a structure</h2><div class="field"><label for="anatomy-query">Structure name or source ID</label><input type="search" id="anatomy-query" maxlength="150" value="${esc(anatomyTerm)}" placeholder="e.g. scaphoid, deltoid or FMA ID"></div><div class="field"><label for="anatomy-region">Source catalogue group</label><select id="anatomy-region"><option value="">All source groups</option>${[...new Set(catalog.map(s=>s.region))].map(region=>`<option value="${esc(region)}" ${anatomyRegion===region?'selected':''}>${esc(region)}</option>`).join('')}</select></div><p id="anatomy-count" class="subtle" role="status"></p><div class="field"><label for="anatomy-structure">Structure list</label><select id="anatomy-structure" size="8"></select></div></section></div><section class="card"><h2>Practise this selection</h2><p>Use the current search and region to choose a revision pool. Text exercises work without 3D and use draft notes only; missing notes are excluded. Self-ratings stay in this practice session and do not record CPD time or competence.</p><div class="field"><label for="anatomy-practice-mode">Exercise</label><select id="anatomy-practice-mode">${Object.entries(anatomyPracticeModes).map(([id,label])=>`<option value="${esc(id)}">${esc(label)}</option>`).join('')}</select></div><button class="button secondary" id="start-anatomy-practice">Start practice</button><div id="anatomy-practice-panel" aria-live="polite"></div></section><section id="regional-guide" class="card regional-guide"></section><details class="card anatomy-credits"><summary>Current model source, licence & limitations</summary><div class="button-row"><button type="button" class="button secondary" id="export-anatomy-inventory">Download named coverage (.csv)</button></div><p>${esc(model.credit)}</p><p>The model geometry is unchanged from the pinned OrganUI asset, adapted from BodyParts3D 3.0. Source meshes were selected, simplified, transformed and assigned illustrative colours. ${muscle?'Grouped muscle structures may include both sides and several source meshes. Most tendons and some muscles are absent.':'Selected cartilage and discs are included, but joint soft tissues are incomplete.'}</p><p>Model and derived views: <a href="${model.license}" target="_blank" rel="noopener noreferrer">CC BY-SA 2.1 Japan</a>. <a href="${model.source}" target="_blank" rel="noopener noreferrer">Pinned source repository</a> · <a href="/${prefix}-upstream-attribution.md" target="_blank" rel="noopener noreferrer">Model attribution</a> · <a href="/${prefix}-upstream-provenance.md" target="_blank" rel="noopener noreferrer">Preparation and limitations</a> · <a href="/${prefix}-source-license.txt" target="_blank" rel="noopener noreferrer">Source licence notice</a> · <a href="/anatomy-third-party.txt" target="_blank" rel="noopener noreferrer">Viewer software licence</a>${muscle?' · <a href="/muscles-manifest.json" target="_blank" rel="noopener noreferrer">Muscle checksum/source manifest</a> · <a href="/muscles-upstream-code-license.txt" target="_blank" rel="noopener noreferrer">Upstream catalogue code notice</a>':''}</p><p>Source representations can be missing or incorrect. These previews do not verify diagnosis, measurements or clinical decisions. DBCLS and the source authors do not endorse PhysioSidekick.</p></details>`;
  document.querySelector('#export-anatomy-inventory').onclick=()=>download('physiosidekick-anatomy-selection-coverage.csv', anatomyInventoryCSV(), 'text/csv');
  const status=(message,error=false)=>{const node=document.querySelector('#anatomy-status');if(!node)return;node.textContent=message;node.className=error?'notice error':'';};
  const regional=()=>regionalStructures(anatomyGuideId,anatomySystem,anatomySide);
  const found=()=>{const ids=new Set(regional().map(s=>s.id));return filterAnatomy(anatomyTerm,anatomyRegion,anatomySystem).filter(s=>ids.has(s.id));};
  const applyFilters=()=>{const allowed=regional().filter(s=>!anatomyRegion || s.region===anatomyRegion).map(s=>s.id);if(anatomySelected&&!allowed.includes(anatomySelected))anatomySelected=null;anatomyViewer?.setRegion(anatomyRegion);anatomyViewer?.setStructures(allowed);anatomyViewer?.select(anatomySelected);drawList();};
  function drawList(){const list=document.querySelector('#anatomy-structure'),items=found();list.innerHTML=items.map(s=>`<option value="${esc(s.id)}">${esc(s.name)} · ${structureDetails(anatomySystem,s.id).hasProfile?'reference notes':'reference missing'}</option>`).join('');list.value=anatomySelected||'';const quick=document.querySelector('#anatomy-quick-select');quick.innerHTML='<option value="">Choose a structure</option>'+items.map(s=>`<option value="${esc(s.id)}">${esc(s.name)} · ${structureDetails(anatomySystem,s.id).hasProfile?'reference notes':'reference missing'}</option>`).join('');quick.value=anatomySelected||'';document.querySelector('#anatomy-count').textContent=`${items.length} matching source structures of ${catalog.length}${items.length?'':'. Clear the search or change the region/group.'}`;drawSelection();}
  function select(id,fromViewer=false){anatomySelected=catalog.some(s=>s.id===id)?id:null;if(fromViewer&&!found().some(s=>s.id===id)){anatomyTerm='';document.querySelector('#anatomy-query').value='';}anatomyViewer?.select(anatomySelected);drawList();if(anatomySelected){document.querySelector('#anatomy-selection').hidden=false;document.querySelector('#anatomy-workbench').classList.remove('details-hidden');document.querySelector('#show-anatomy-details').setAttribute('aria-expanded','true');if(window.matchMedia?.('(max-width:700px)').matches)setExpanded(true);}}
  function drawSelection(){
    const item=structureDetails(anatomySystem,anatomySelected),panel=document.querySelector('#anatomy-selection'),show=document.querySelector('#show-anatomy-details');
    if(!item){panel.hidden=false;document.querySelector('#anatomy-workbench').classList.remove('details-hidden');panel.dataset.selectionKey='';panel.innerHTML='<p>Choose a structure from the model or list. Its reference will appear here without moving the page.</p>';show.disabled=true;return;}
    show.disabled=false;const key=`${anatomySystem}:${item.id}`,changed=panel.dataset.selectionKey!==key;
    if(!changed){panel.querySelectorAll('#focus-anatomy,#isolate-anatomy,#hide-anatomy-structure').forEach(b=>b.disabled=!anatomyReady);return;}
    panel.dataset.selectionKey=key;panel.hidden=false;document.querySelector('#anatomy-workbench').classList.remove('details-hidden');show.setAttribute('aria-expanded','true');
    panel.innerHTML=`<header class="anatomy-inspector-header"><div><span class="eyebrow">${item.hasProfile?'REFERENCE NOTES · DRAFT':'REFERENCE CONTENT MISSING'}</span><h3 id="anatomy-inspector-title">${esc(item.name)}</h3></div><button class="text-button" id="hide-anatomy-details" aria-label="Hide structure details">Hide</button></header><div class="anatomy-inspector-body" tabindex="0" aria-label="Reference details for ${esc(item.name)}">${item.hasProfile?`<dl class="anatomy-facts">${item.fields.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl><p class="subtle">Selected main anatomy only; variants and additional attachments can occur. Independent anatomical review pending. Nerve-root levels and a complete relationship/layer classification are not supplied in these notes.</p>`:'<div class="notice">Detailed attachment/landmark reference has not yet been added for this structure. No anatomy facts are inferred from the model label.</div>'}${item.groupedSides?'<p class="subtle">Both sides, and sometimes several heads, are selected together in this model.</p>':''}<details class="anatomy-detail-sources"><summary>Sources & model identity</summary>${item.sources.map(source=>`<p><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a><br>${esc(source.location)}<br>Source located ${esc(source.locatedAt)}</p>`).join('')}<p>Source ID: ${esc(item.sourceId)}<br>Original label: ${esc(catalog.find(s=>s.id===item.id).sourceName)}</p><a href="${esc(item.modelSource)}" target="_blank" rel="noopener noreferrer">Pinned model catalogue</a><p>Note version ${esc(item.review.version)} · review pending. Source-location dates are not review dates.</p></details><div class="button-row"><button class="button secondary" id="focus-anatomy" ${anatomyReady?'':'disabled'}>Focus selected</button><button class="button secondary" id="isolate-anatomy" ${anatomyReady?'':'disabled'}>Isolate</button><button class="button secondary" id="hide-anatomy-structure" ${anatomyReady?'':'disabled'}>Hide selected structure</button></div><div class="button-row"><button class="text-button" id="research-anatomy">Find research</button><button class="text-button" id="saved-anatomy">My related saved work</button><button class="text-button" id="reflect-anatomy">Write a reflection</button></div></div>`;
    document.querySelector('#anatomy-selection-announcement').textContent=`${item.name} selected. ${item.hasProfile?'Reference details are available beside the model.':'Detailed reference is not yet available; catalogue identity is shown.'}`;
    document.querySelector('#hide-anatomy-details').onclick=()=>{panel.hidden=true;document.querySelector('#anatomy-workbench').classList.add('details-hidden');show.setAttribute('aria-expanded','false');show.focus();};
    document.querySelector('#focus-anatomy').onclick=()=>anatomyViewer?.focusSelected();document.querySelector('#isolate-anatomy').onclick=()=>anatomyViewer?.isolate(true);
    document.querySelector('#hide-anatomy-structure').onclick=()=>{const count=anatomyViewer?.hideSelected()||0;document.querySelector('#anatomy-hidden-status').textContent=`${count} hidden source structures. Use Restore hidden structures to show them again.`;};
    const source=catalog.find(s=>s.id===item.id);
    document.querySelector('#research-anatomy').onclick=()=>startSearch(anatomyResearchTerm(source));
    document.querySelector('#saved-anatomy').onclick=()=>{workspaceQuery=source.sourceName.replace(/^(right|left)\s+/i,'');workspaceType='all';navigate('workspace-search');};
    document.querySelector('#reflect-anatomy').onclick=()=>{if(expanded)setExpanded(false);if(!sync?.account||sync.combining||sync.status==='loading'){toast('Connect to your account before writing a reflection.');return;}if(cpdFormOpen){toast('Save or cancel the existing reflection first.');navigate('cpd');return;}if(studyDraft?.dirty){activeStudy=studyDraft.setId;navigate('study');toast('Save or cancel your revision card first.');return;}reflectionDraft=anatomyLearningDraft(source,anatomySystem);reflectionEditing=null;cpdFormOpen=true;navigate('cpd');};
  }
  function drawGuide(){const panel=document.querySelector('#regional-guide'),g=regionalGuides.find(g=>g.id===anatomyGuideId);
    if(!g){panel.innerHTML=`<h2>Choose a regional learning guide</h2><p>Each guide links the skeletal landmarks, selected muscles, joint notes and key nerves. Notes are drafts pending anatomical review. Nerve notes are reference text, not rendered nerve paths.</p><div class="button-row">${regionalGuides.map(g=>`<button class="button secondary" data-guide-region="${g.id}">${esc(g.title)}</button>`).join('')}</div>`;panel.querySelectorAll('[data-guide-region]').forEach(b=>b.onclick=()=>chooseGuide(b.dataset.guideRegion));return;}
    const renderNote=n=>`<article><h3>${esc(n.title)}</h3><p>${esc(n.text)}</p><a href="${esc(regionSources[n.source].url)}" target="_blank" rel="noopener noreferrer">${esc(regionSources[n.source].title)}</a><p class="subtle">Source location: ${esc(n.location)}</p></article>`;
    panel.innerHTML=`<span class="eyebrow">${esc(g.title)} · GUIDE ${esc(g.version)} · REVIEW PENDING</span><h2>${esc(g.title)} learning guide</h2><div class="two-col">${renderNote(g.joint)}${renderNote(g.action)}</div><details><summary>Key nerves · source-linked notes, not 3D</summary><div class="resource-grid">${g.nerves.map(id=>renderNote(nerveNotes.find(n=>n.id===id))).join('')}</div><p class="subtle">Selected relationships only, not an exhaustive innervation, sensory territory or diagnostic map. Anatomical variants occur; no symptom pattern is used here to assign a diagnosis.</p></details><h3>Apply it</h3><p>${esc(g.task)}</p><div class="button-row"><button class="button secondary" id="guide-export">Download regional guide</button><button class="button secondary" id="guide-research">Find regional anatomy research</button><button class="button secondary" id="guide-revision">Start my paper revision draft</button><button class="text-button" id="guide-student">Anatomy-to-evidence starter unit</button></div>`;
    document.querySelector('#guide-export').onclick=()=>download(`physiosidekick-anatomy-${g.id}.md`,regionMarkdown(g.id),'text/markdown');
    document.querySelector('#guide-research').onclick=()=>startSearch(`${g.title.replace('&','')} anatomy`);
    document.querySelector('#guide-student').onclick=()=>openStudentUnit('anatomy-evidence');
    document.querySelector('#guide-revision').onclick=()=>{if(!sync?.account||sync.combining||sync.status==='loading'){toast('Wait for the account connection before creating a draft.');return;}if(studyDraft?.dirty){activeStudy=studyDraft.setId;navigate('study');toast('Save or cancel your current revision card first.');return;}if(!canCreate('studySets'))return;const set=newStudySet();set.title=`${g.title}: anatomy and evidence`;if(!queueRecordChanges({studySets:[set,...workspace.studySets]}))return;activeStudy=set.id;studyPractice=null;learnTab='revision';studyDraft={setId:set.id,question:`Which ${g.title.toLowerCase()} structures are relevant to this paper, and what does its evidence establish beyond an anatomical explanation?\n\nPrompt from PhysioSidekick ${g.title} guide ${g.version}; anatomical review pending.`,answer:'',sourceId:'',dirty:true};navigate('study');};
  }
  function chooseGuide(id){anatomyGuideId=regionalGuides.some(g=>g.id===id)?id:'';anatomyRegion='';anatomyTerm='';anatomySelected=null;document.querySelector('#anatomy-clinical-region').value=anatomyGuideId;document.querySelector('#anatomy-region').value='';document.querySelector('#anatomy-query').value='';applyFilters();drawGuide();}
  const bench=document.querySelector('#anatomy-workbench'),expand=document.querySelector('#expand-anatomy'),exit=document.querySelector('#close-expanded-anatomy');let expanded=false,previousOverflow='',inertNodes=[];
  const restoreBackground=()=>{inertNodes.forEach(([node,value])=>node.inert=value);inertNodes=[];};
  const setExpanded=value=>{if(expanded===value)return;expanded=value;if(value){previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';for(let node=bench;node.parentElement;node=node.parentElement){for(const sibling of node.parentElement.children)if(sibling!==node){inertNodes.push([sibling,sibling.inert]);sibling.inert=true;}if(node.parentElement===document.body)break;}bench.classList.add('is-expanded');bench.setAttribute('role','dialog');bench.setAttribute('aria-modal','true');bench.setAttribute('aria-label','Expanded anatomy viewer');expand.hidden=true;exit.hidden=false;exit.focus({preventScroll:true});}else{restoreBackground();document.body.style.overflow=previousOverflow;bench.classList.remove('is-expanded');bench.removeAttribute('role');bench.removeAttribute('aria-modal');bench.removeAttribute('aria-label');expand.hidden=false;exit.hidden=true;if(expand.isConnected)expand.focus({preventScroll:true});}};
  const escape=e=>{if(!expanded)return;if(e.key==='Escape'){e.preventDefault();setExpanded(false);}else if(e.key==='Tab'){const nodes=[...bench.querySelectorAll('button,select,input,a[href],[tabindex]:not([tabindex="-1"])')].filter(n=>!n.disabled&&n.getClientRects().length);if(!nodes.length)return;const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&(document.activeElement===first||!bench.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||!bench.contains(document.activeElement))){e.preventDefault();first.focus();}}};
  expand.onclick=()=>setExpanded(true);exit.onclick=()=>setExpanded(false);document.addEventListener('keydown',escape);
  anatomyWorkbenchCleanup=()=>{document.removeEventListener('keydown',escape);restoreBackground();if(expanded){document.body.style.overflow=previousOverflow;expanded=false;}};
  document.querySelector('#show-anatomy-details').onclick=()=>{document.querySelector('#anatomy-selection').hidden=false;bench.classList.remove('details-hidden');document.querySelector('#show-anatomy-details').setAttribute('aria-expanded','true');if(window.matchMedia?.('(max-width:700px)').matches)setExpanded(true);const heading=document.querySelector('#anatomy-inspector-title');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}};
  document.querySelector('#anatomy-quick-select').onchange=e=>select(e.target.value);
  document.querySelector('#anatomy-system').onchange=e=>{disposeAnatomy();anatomyReady=false;anatomySystem=e.target.value;anatomyRegion='';anatomyTerm='';anatomySelected=null;anatomySide='all';renderAnatomy(area);document.querySelector('#anatomy-system').focus();};
  document.querySelector('#anatomy-clinical-region').onchange=e=>chooseGuide(e.target.value);
  document.querySelector('#anatomy-side').onchange=e=>{anatomySide=e.target.value;applyFilters();};
  document.querySelector('#anatomy-query').oninput=e=>{anatomyTerm=e.target.value;drawList();};
  document.querySelector('#anatomy-region').onchange=e=>{anatomyRegion=e.target.value;applyFilters();};
  document.querySelector('#anatomy-structure').onchange=e=>select(e.target.value);
  document.querySelector('#restore-anatomy').onclick=()=>{anatomyViewer?.restoreStructures();document.querySelector('#anatomy-context').checked=true;anatomyViewer?.showContext(true);document.querySelector('#anatomy-hidden-status').textContent='Hidden structures restored within the current region.';};
  document.querySelector('#anatomy-context').onchange=e=>anatomyViewer?.showContext(e.target.checked);
  let practice=null;
  const drawPractice=()=>{const panel=document.querySelector('#anatomy-practice-panel'),card=practice?.card;if(!card){panel.innerHTML='<p>No reference cards are available for these filters and this exercise. Choose another exercise or broaden the selection.</p>';return;}const progress=practice.progress;panel.innerHTML=`<h3 tabindex="-1" id="anatomy-practice-heading">${esc(card.question)}</h3><p>Card ${practice.position} of ${practice.total} · ${progress.rated} self-rated · ${progress.recalled} recalled</p><p class="subtle">Draft reference · independent review pending · version ${esc(card.version)}</p>${practice.revealed?`<p>${esc(card.answer)}</p>${card.sources.map(source=>`<p><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a></p>`).join('')}<div class="button-row"><button class="button secondary" id="anatomy-rate-again">Again</button><button class="button secondary" id="anatomy-rate-recalled">Recalled</button></div>`:'<button class="button secondary" id="reveal-anatomy-answer">Reveal reference</button>'}<div class="button-row"><button class="text-button" id="next-anatomy-card">Skip to next</button><button class="text-button" id="retry-anatomy-cards">Practise Again cards</button><button class="text-button" id="end-anatomy-practice">End practice</button></div>`;panel.querySelector('#reveal-anatomy-answer')?.addEventListener('click',()=>{practice.reveal();drawPractice();panel.querySelector('#anatomy-rate-again').focus();});for(const rating of ['again','recalled'])panel.querySelector(`#anatomy-rate-${rating}`)?.addEventListener('click',()=>{practice.rate(rating);practice.next();drawPractice();panel.querySelector('#anatomy-practice-heading')?.focus();});panel.querySelector('#next-anatomy-card').onclick=()=>{practice.next();drawPractice();panel.querySelector('#anatomy-practice-heading')?.focus();};panel.querySelector('#retry-anatomy-cards').onclick=()=>{practice=practice.retry();drawPractice();};panel.querySelector('#end-anatomy-practice').onclick=()=>{practice=null;panel.innerHTML='<p>Practice ended. No learning time was recorded.</p>';document.querySelector('#start-anatomy-practice').focus();};};
  document.querySelector('#start-anatomy-practice').onclick=()=>{practice=createAnatomyPractice(anatomyPracticeCards(anatomySystem,found().map(s=>s.id),document.querySelector('#anatomy-practice-mode').value));drawPractice();document.querySelector('#anatomy-practice-heading')?.focus();};
  const enable=value=>{document.querySelectorAll('[data-anatomy-view],#anatomy-zoom-in,#anatomy-zoom-out,#restore-anatomy').forEach(b=>b.disabled=!value);};
  document.querySelector('#load-anatomy').onclick=async()=>{anatomyViewer?.dispose();anatomyViewer=null;anatomyReady=false;enable(false);const version=++anatomyLoadVersion,button=document.querySelector('#load-anatomy');button.disabled=true;document.querySelector('#anatomy-stage').innerHTML='';status('Loading the 3D viewer…');try{const module=await import('./anatomy-viewer.js');if(version!==anatomyLoadVersion)return;anatomyViewer=module.createSkeletonViewer(document.querySelector('#anatomy-stage'),{catalog,model,onSelect:id=>select(id,true),onStatus:(message,type)=>{if(version!==anatomyLoadVersion)return;status(message,type==='error');if(type==='error'){anatomyReady=false;enable(false);drawSelection();button.disabled=false;button.textContent='Reload 3D viewer';}}});await anatomyViewer.ready;if(version!==anatomyLoadVersion)return;anatomyReady=true;applyFilters();anatomyViewer.showContext(document.querySelector('#anatomy-context').checked);document.querySelector('#anatomy-hidden-status').textContent='';enable(true);drawSelection();button.disabled=false;button.textContent='Reload 3D viewer';}catch(e){if(version!==anatomyLoadVersion)return;status(e.message,true);anatomyViewer?.dispose();anatomyViewer=null;button.disabled=false;button.textContent='Retry 3D viewer';}};
  document.querySelectorAll('[data-anatomy-view]').forEach(b=>b.onclick=()=>anatomyViewer?.view(b.dataset.anatomyView));document.querySelector('#anatomy-zoom-in').onclick=()=>anatomyViewer?.zoom(0.8);document.querySelector('#anatomy-zoom-out').onclick=()=>anatomyViewer?.zoom(1.25);
  document.querySelector('#reset-anatomy').onclick=()=>{anatomyTerm='';anatomyRegion='';anatomyGuideId='';anatomySide='all';anatomySelected=null;document.querySelector('#anatomy-query').value='';document.querySelector('#anatomy-region').value='';document.querySelector('#anatomy-clinical-region').value='';document.querySelector('#anatomy-side').value='all';anatomyViewer?.reset();document.querySelector('#anatomy-context').checked=true;document.querySelector('#anatomy-hidden-status').textContent='';drawList();drawGuide();};drawList();drawGuide();
}

function learn() {
  learningTabsCleanup?.();learningTabsCleanup=null;
  disposeAnatomy(); anatomyReady=false;
  main.innerHTML = `${intro('LEARN WITH INTENTION', 'Understand more. Keep questioning.', 'Review a topic, practise recall or check how you read evidence.')}<div class="learning-tab-help"><p id="learn-tabs-hint" hidden>More learning areas are available sideways. Swipe the tab row or use the tab-scroll buttons.</p><div class="button-row" id="learn-tab-controls" hidden><button class="button secondary" id="learn-tabs-earlier" type="button" aria-label="Earlier tabs">Earlier tabs</button><button class="button secondary" id="learn-tabs-more" type="button" aria-label="More tabs">More tabs</button></div></div><div class="tabs learning-area-tabs" role="tablist" aria-label="Learning areas">${[['units', 'Starter units'], ['revision', 'My revision'], ['appraisal', 'Critical appraisal'], ['anatomy', 'Anatomy'], ['sources', 'Research sources']].map(([id, label]) => `<button class="tab ${learnTab === id ? 'active' : ''}" role="tab" tabindex="${learnTab===id?0:-1}" aria-selected="${learnTab === id}" data-learn-tab="${id}" id="tab-${id}" aria-controls="learning-content">${label}</button>`).join('')}</div><section id="learning-content" role="tabpanel" aria-labelledby="tab-${learnTab}"></section>`;
  const tabs=document.querySelector('[role=tablist]');
  learningTabsCleanup=setupScrollableTabs({tablist:tabs,selected:document.querySelector(`#tab-${learnTab}`),previous:document.querySelector('#learn-tabs-earlier'),next:document.querySelector('#learn-tabs-more'),controls:document.querySelector('#learn-tab-controls'),hint:document.querySelector('#learn-tabs-hint')});
  tabs.onkeydown=e=>{const ids=['units','revision','appraisal','anatomy','sources'],index=ids.indexOf(learnTab);let next;if(e.key==='ArrowRight')next=(index+1)%ids.length;else if(e.key==='ArrowLeft')next=(index+ids.length-1)%ids.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=ids.length-1;else return;e.preventDefault();learnTab=ids[next];learn();document.querySelector(`#tab-${learnTab}`).focus({preventScroll:true});};
  const area = document.querySelector('#learning-content');
  if (learnTab === 'units') renderStudentUnits(area);
  else if (learnTab === 'revision') { renderStudySets(area); }
  else if (learnTab === 'anatomy') { if(isPlus())renderAnatomy(area);else area.innerHTML=`<article class="card"><span class="eyebrow">PRIVATE REVIEW ONLY</span><h2>Anatomy is not part of the planned paid launch.</h2><p>Research, revision, appraisal and CPD remain part of your learning workspace. The anatomy prototype is separate and has not been independently reviewed for release.</p></article>`; }
  else if (learnTab === 'sources') area.innerHTML = `<h2 class="visually-hidden">Research sources</h2><div class="resource-grid">${resources.filter(r => r.area === 'research').map(resourceCard).join('')}</div>`;
  else { area.innerHTML = `<div class="two-col"><section class="card" id="quiz-area"></section><article class="card resource-card"><span class="badge">Start a useful habit</span><h3>Read. Question. Reflect.</h3><p>A summary is a starting point. Check the original source, write down what remains uncertain and decide what you need to learn next.</p><a href="#cpd" class="text-button">Capture a reflection</a><div class="notice">These short learning checks are introductory exercises, not accredited training or a clinical competency assessment.</div><a class="text-button" href="${resources[3].url}" target="_blank" rel="noopener noreferrer">Explore CASP appraisal checklists</a></article></div>`; renderQuiz(); }
}
function bookmarkStorage(){try{return localStorage;}catch{return null;}}
function bookmarkButtons(root,kind,items,open){
  const account=sync?.mode==='trial'?null:sync?.account?.id;
  if(!account)return;
  const ids=items.map(item=>item.id);
  const allowed=id=>isPlus()||freeLearningAccess(kind,items.find(item=>item.id===id));
  const status=root.querySelector('[data-bookmark-status]');
  const shelf=root.querySelector('[data-bookmark-shelf]');
  const buttons=root.querySelectorAll('[data-bookmark]');
  const disable=(button,value,reason='Access to this resource is required before bookmarking. Sidekick+ includes the current draft library.')=>{
    button.disabled=value;
    const id=`bookmark-reason-${kind}-${button.dataset.bookmark}`;
    let hint=root.querySelector(`[id="${id}"]`);
    if(!hint){hint=document.createElement('span');hint.id=id;hint.className='subtle bookmark-availability';button.parentElement.append(hint);}
    hint.hidden=!value;hint.textContent=value?reason:'';
    if(value)button.setAttribute('aria-describedby',id);else button.removeAttribute('aria-describedby');
  };

  const draw=values=>{
    buttons.forEach(button=>button.setAttribute('aria-pressed',String(values.includes(button.dataset.bookmark))));
    const links=values.map(id=>items.find(item=>item.id===id)).filter(Boolean);
    shelf.replaceChildren();
    if(!links.length){shelf.textContent='No bookmarks yet.';return;}
    const list=document.createElement('ul');
    for(const item of links){
      const row=document.createElement('li'),button=document.createElement('button');
      button.type='button';button.className='text-button';
      button.textContent=item.title+(allowed(item.id)?'':' (requires Sidekick+)');
      button.onclick=()=>{if(sync?.account?.id===account)open(item.id);};
      row.append(button);list.append(row);
    }
    shelf.append(list);
  };
  const local=learningBookmarks(bookmarkStorage(),account,kind,ids);
  if(currentLearningPreferenceClient()){
    const container=shelf.closest('section'), copy=container.querySelector('[data-import-bookmarks]');
    const key=kind==='unit'?'unitBookmarks':'packBookmarks';
    let current=null;
    const save=wireAccountLearning(container,value=>{
      current=value;copy.hidden=!value||!local.some(id=>allowed(id)&&!value[key].includes(id));
      if(!value){
        shelf.textContent='Account bookmarks are not loaded.';
        buttons.forEach(button=>disable(button,true,'Account bookmarks are not available yet. Check the account bookmark status above.'));
        return;
      }
      draw(value[key]);
      buttons.forEach(button=>disable(button,!allowed(button.dataset.bookmark)&&!value[key].includes(button.dataset.bookmark)));
    });
    copy.onclick=()=>{if(current)void save?.({[key]:[...new Set([...current[key],...local.filter(allowed)])]});};
    buttons.forEach(button=>button.onclick=()=>{
      const id=button.dataset.bookmark,list=current?.[key];
      if(!list || (!allowed(id)&&!list.includes(id)))return;
      // Keep the control operable by keyboard even if it becomes locked
      // after removing a bookmarked premium resource.
      const fallback=button.parentElement.querySelector('[data-open-pack],[data-open-unit]');
      if(!allowed(id))fallback?.focus();
      void save?.({[key]:list.includes(id)?list.filter(value=>value!==id):[id,...list]});
    });
    return;
  }
  draw(local);
  for(const button of buttons){
    disable(button,!allowed(button.dataset.bookmark)&&button.getAttribute('aria-pressed')!=='true');
    button.onclick=()=>{
      if(sync?.account?.id!==account||(!allowed(button.dataset.bookmark)&&button.getAttribute('aria-pressed')!=='true'))return;
      const values=toggleLearningBookmark(bookmarkStorage(),account,kind,button.dataset.bookmark,ids);
      if(!values){status.textContent='This browser could not change the bookmark.';return;}
      draw(values);status.textContent=values.includes(button.dataset.bookmark)?'Bookmarked on this browser.':'Bookmark removed.';
      // Keep focus when removing a locked bookmark; do not allow adding it again.
      if(!allowed(button.dataset.bookmark)&&!values.includes(button.dataset.bookmark)){
        const openButton=button.parentElement.querySelector('[data-open-pack],[data-open-unit]');
        openButton?.focus();disable(button,true);
      }
    };
  }
}
const showLearningBookmarks=()=>sync?.mode!=='trial'&&!!sync?.account;
const bookmarkShelf=()=>showLearningBookmarks()?`<section class="card" aria-label="Learning bookmarks"><h3>Bookmarked for later</h3><p class="subtle">${currentLearningPreferenceClient()?'Saved to your account in this pilot. Existing browser bookmarks are kept separately.':'Saved on this browser for this account.'} A bookmark does not track course completion or unlock a resource.</p><div data-bookmark-shelf></div>${currentLearningPreferenceClient()?`${accountLearningTools()}<button type="button" class="text-button" data-import-bookmarks hidden>Copy eligible bookmarks from this browser</button>`:'<p data-bookmark-status role="status"></p>'}</section>`:'';
const bookmarkButton=item=>showLearningBookmarks()?`<button type="button" class="text-button" data-bookmark="${esc(item.id)}" aria-pressed="false" aria-label="Bookmark ${esc(item.title)}">Bookmark</button>`:'';
function renderStudentUnits(area) {
  const counts=studentUnitCounts();
  area.innerHTML=`<section class="card"><span class="eyebrow">FROM FINDING TO UNDERSTANDING</span><h2>Student starter units</h2><p>${counts.units} units · ${counts.questions} source-linked questions · ${counts.reviewed} units with a completed independent review</p><p>Try each question before revealing its explanation. The numbered path builds from finding a paper to using anatomy thoughtfully. Examples labelled fictional are learning exercises, not published results.</p><div class="notice">Independent content review pending. These introductory exercises do not award a qualification, competency score or CPD time. Your personal revision answers remain separate.</div></section>${bookmarkShelf()}<div class="resource-grid student-units">${studentUnits.map((u,i)=>`<article class="card"><span class="eyebrow">UNIT ${i+1} · ${u.questions.length} QUESTIONS</span><h2>${esc(u.title)}</h2><p>${esc(u.objective)}</p><div class="button-row"><button class="button" data-open-unit="${u.id}" aria-label="Open unit: ${esc(u.title)}">${freeLearningAccess('unit',u)||isPlus()?'Open unit':'View Sidekick+ access'}</button>${bookmarkButton(u)}</div></article>`).join('')}</div>`;
  area.querySelectorAll('[data-open-unit]').forEach(b=>b.onclick=()=>openStudentUnit(b.dataset.openUnit));
  bookmarkButtons(area,'unit',studentUnits,openStudentUnit);
}
async function loadLibraryItem(kind,id){
 const epoch=workspaceEpoch,hash=location.hash,generation=dialogGeneration;
 try{toast('Loading learning material…');const response=await fetch(`/api/learning/${kind}/${encodeURIComponent(id)}`,{credentials:'same-origin'}),data=await response.json();if(!response.ok)throw Error(data.error||'Learning material could not be loaded.');if(epoch!==workspaceEpoch||hash!==location.hash||generation!==dialogGeneration)return null;return data.item;}
 catch(error){toast(error.message);return null;}
}
async function openStudentUnit(id) {
  let u=studentUnits.find(u=>u.id===id); if(!u)return;
  if(!freeLearningAccess('unit',u)&&!isPlus()){showUpgrade('This unit is not in the currently available Free selection. Sidekick+ includes the draft learning library.');return;}
  u=id===sampleUnit.id?sampleUnit:await loadLibraryItem('unit',id);if(!u)return;
  openDialog(`<span class="eyebrow">STUDENT STARTER UNIT · ${esc(u.version)}</span><h2 id="dialog-title">${esc(u.title)}</h2><p>${esc(u.objective)}</p><div class="notice">Independent content review pending. No score, accreditation or automatic CPD credit. Source-location dates and editions are shown with the references; check current versions. Explanations are original introductory teaching notes, not source quotations or clinical guidance.</div><h3>Try, then check</h3><p>Answer aloud or in your own notes before opening each explanation. Nothing in this unit is marked as completed or saved automatically.</p><ol class="student-questions">${u.questions.map(q=>{const s=studentSources[q.sourceId];return `<li id="student-q-${q.id}"><h3>${esc(q.question)}</h3><details><summary>Show explanation and source</summary><p>${esc(q.explanation)}</p><p class="subtle">Source location: ${esc(q.location)}. Located ${esc(s.locatedAt)}${s.edition?` · ${esc(s.edition)}`:''}</p><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a></details></li>`;}).join('')}</ol><section class="card"><h3>Apply it with a paper</h3><p>${esc(u.task)}</p><p>Start a personal revision draft using the prompt below. The set and first card save together when you choose Save card. Cancelling this draft uses no revision-set allowance. Choose a real saved paper and write your own checked answer. The supplied explanation is not copied into your answer.</p><p class="reflection-content">${esc(u.revisionPrompt)}</p><div class="button-row"><button class="button" id="unit-revision">Start revision draft</button><button class="button secondary" id="unit-pdf">Unit · PDF</button><button class="button secondary" id="unit-word">Unit · Word</button><button class="text-button" id="unit-research">Find a paper</button>${u.id==='anatomy-evidence'?'<button class="text-button" id="unit-anatomy">Explore anatomy</button>':''}</div></section>`);
  document.querySelector('#unit-pdf').onclick=()=>exportResourceDocument(u.title,u.id,studentUnitMarkdown(u),'pdf');
  document.querySelector('#unit-word').onclick=()=>exportResourceDocument(u.title,u.id,studentUnitMarkdown(u),'docx');
  document.querySelector('#unit-research').onclick=()=>{dialog.close();navigate('research');};
  if(u.id==='anatomy-evidence')document.querySelector('#unit-anatomy').onclick=()=>{dialog.close();learnTab='anatomy';navigate('learn');};
  document.querySelector('#unit-revision').onclick=()=>{
    if(!sync?.account || sync.combining || sync.status==='loading'){toast('Wait for the account connection before creating a draft.');return;}
    if(studyDraft?.dirty){dialog.close();activeStudy=studyDraft.setId;navigate('study');toast('Save or cancel your current revision card first.');return;}
    if(!canCreate('studySets'))return;
    const prompt=studentRevisionPrompt(u),set=newStudySet();set.title=prompt.title;
    activeStudy=set.id;studyPractice=null;learnTab='revision';
    studyDraft={setId:set.id,pendingSet:set,ownerId:sync.account.id,question:prompt.question,answer:'',sourceId:'',dirty:true};dialog.close();navigate('study');
  };
}
function renderStudySets(area) {
  const rows=revisionReturn(workspace.studySets);
  const suggestions=scheduledRevision(workspace.studySets);
  const due=suggestions.filter(row=>row.due.length);
  const schedule=`<section class="card"><h2>Spaced revision</h2><p>Suggestions use your last saved self-rating: another look after 1 day, recalled after 3 days. No notifications, automatic CPD time or grade.</p>${due.length?due.map(({set,due:ids})=>`<p><button type="button" class="button secondary" data-scheduled-study="${esc(set.id)}">Review ${ids.length} due in ${esc(set.title||'Untitled study set')}</button></p>`).join(''):suggestions.length?`<p>Nothing due now. Next suggestion: ${esc(new Date(suggestions[0].next).toLocaleDateString('en-GB'))}.</p>`:'<p>Rate a saved card to start getting suggestions.</p>'}</section>`;
  const day=value=>new Date(value).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  area.innerHTML = `${schedule}<div class="card"><div class="split-heading"><h2>Your revision sets</h2><button class="button" data-new-study>New study set</button></div><p>Sets with cards you marked for another look appear first. Ratings come from your own recall practice, not a test of competence.</p>${rows.length ? rows.map(({set,again,unrated,last,attempts})=>`<article class="teaching-summary"><h3>${esc(set.title || 'Untitled study set')}</h3><p class="subtle">${set.cards.length} ${set.cards.length===1?'card':'cards'} · ${again} marked for another look · ${unrated} not rated</p><p class="subtle">${last?'Last rated '+esc(day(last)):'No current recall rating date'} · ${attempts} ratings on saved cards</p><div class="button-row"><button class="button secondary" data-open-study="${esc(set.id)}">Open study set</button>${again?`<button type="button" class="text-button" data-review-study="${esc(set.id)}" aria-label="Practise again: ${esc(set.title || 'Untitled study set')}">Practise again (${again})</button>`:''}</div></article>`).join('') : '<p class="subtle">Create a set, choose a saved paper and write a question and answer. You can also bring in your own appraisal notes.</p>'}</div>`;
  for(const button of area.querySelectorAll('[data-review-study],[data-scheduled-study]'))button.onclick=()=>{
    if(studyDraft?.dirty){toast('Save or cancel your current revision card before practising.');return;}
    const set=workspace.studySets.find(item=>item.id===(button.dataset.reviewStudy||button.dataset.scheduledStudy));
    const ids=button.dataset.scheduledStudy?scheduledRevision(set?[set]:[])[0]?.due:set?.cards.filter(card=>card.rating==='again').map(card=>card.id);
    if(!ids?.length)return;
    activeStudy=set.id;studyPractice={setId:set.id,ids,at:0,revealed:false};navigate('study');
  };
}
function studyEditor() {
  const set = workspace.studySets.find(set => set.id === activeStudy)||(studyDraft?.pendingSet?.id===activeStudy&&studyDraft.ownerId===sync?.account?.id?studyDraft.pendingSet:null);
  const transient=!!set&&studyDraft?.pendingSet===set;
  if (!set) { learnTab = 'revision'; learn(); return; }
  if (studyPractice?.setId === set.id) { renderStudyPractice(set); return; }
  if(studyFilters.setId!==set.id)studyFilters={setId:set.id,term:'',rating:'all'};
  const visibleCards=filterStudyCards(set.cards,studyFilters);
  main.innerHTML = `${intro('FROM READING TO RECALL', 'Make the learning stick.', transient?'Your set title and first card are an unsaved draft. Choose Save card to save them together; downloading a draft does not save it to your account.':'Create your own source-linked questions. Set titles and practice ratings save automatically; use Save card to keep a new or edited card.')}<div class="button-row" style="margin-bottom:20px"><a class="text-button" href="#learn">All study sets</a></div><section class="card"><div class="field"><label for="study-title">Study set title</label><input id="study-title" maxlength="180" value="${esc(editDrafts.view(editKey('studySets',set),set).title)}"></div><div class="button-row"><button class="button" id="new-study-card">Add revision card</button><button class="button secondary" id="practise-study" ${set.cards.length ? '' : 'disabled'}>Practise all cards</button><button class="text-button" id="practise-again" ${set.cards.some(c => c.rating === 'again') ? '' : 'disabled'}>Practise cards marked again</button></div><p class="subtle">${set.cards.length} ${set.cards.length === 1 ? 'card' : 'cards'} · ${set.cards.filter(c => c.rating === 'unrated').length} unrated · ${set.cards.filter(c => c.rating === 'again').length} marked again · ${set.cards.filter(c => c.rating === 'recalled').length} recalled on last attempt</p></section><form id="study-filters" class="card"><h2>Find cards in this set</h2><div class="form-row"><div class="field"><label for="study-filter-term">Question, answer, source, PMID or DOI</label><input id="study-filter-term" type="search" maxlength="250" value="${esc(studyFilters.term)}"></div><div class="field"><label for="study-filter-rating">Recall rating</label><select id="study-filter-rating">${[['all','All cards'],['unrated','Not rated'],['again','Needs another look'],['recalled','Recalled (self-rated)']].map(([value,label])=>`<option value="${value}" ${studyFilters.rating===value?'selected':''}>${label}</option>`).join('')}</select></div></div><div class="button-row"><button class="button secondary" type="submit">Find cards</button><button class="text-button" type="button" id="reset-study-filters">Show all cards</button><button class="button secondary" type="button" id="practise-filtered" ${visibleCards.length?'':'disabled'}>Practise filtered cards</button></div><p role="status">${visibleCards.length} of ${set.cards.length} cards shown. Exports contain the full set.</p></form><div id="study-card-form"></div>${visibleCards.length?'':set.cards.length?'<p class="notice">No cards match these filters. Choose Show all cards or change your search.</p>':'<p class="notice">No revision cards yet. Choose Add revision card to begin.</p>'}<div class="paper-list">${visibleCards.map(card => `<article class="card" data-study-card="${esc(card.id)}"><span class="badge">${card.rating === 'again' ? 'Another look' : card.rating === 'recalled' ? 'Recalled · self-rated' : 'Not rated'}</span><h2>${esc(card.question)}</h2><details><summary>Show my saved answer</summary><p class="reflection-content">${esc(card.answer)}</p></details><p class="subtle">Source: ${esc(card.source.title)} · ${esc(readingLabels[card.source.readingBasis])}</p>${card.source.retracted ? '<div class="notice error">Source marked as retracted. Check the retraction notice.</div>' : ''}<div class="button-row"><a href="${esc(learningSourceURL(card.source))}" target="_blank" rel="noopener noreferrer">Open original paper record</a><button class="text-button" data-edit-card="${esc(card.id)}">Edit card</button><button class="danger-button" data-remove-card="${esc(card.id)}">Remove card</button></div></article>`).join('')}</div><div class="notice">Recall ratings are self-reported and apply to these personal notes. They do not verify the answer or assess clinical competence. No study time is automatically added to CPD.</div><button class="danger-button" id="remove-study">Remove study set</button>`;
  mountLearningExports('revision',()=>set,'#study-filters',()=>{if(!allowEditorExport('studySets',set))return false;if(studyDraft?.dirty){toast('Save or cancel your card draft before exporting.');return false;}return true;});
  document.querySelector('#study-filters').onsubmit=e=>{e.preventDefault();studyFilters={setId:set.id,term:document.querySelector('#study-filter-term').value,rating:document.querySelector('#study-filter-rating').value};studyEditor();};
  document.querySelector('#reset-study-filters').onclick=()=>{studyFilters={setId:set.id,term:'',rating:'all'};studyEditor();};
  document.querySelector('#practise-filtered').onclick=()=>{if(studyDraft?.dirty){toast('Save or cancel your card draft before practising.');return;}if(!visibleCards.length)return;studyPractice={setId:set.id,ids:visibleCards.map(c=>c.id),at:0,revealed:false};studyEditor();};
  const editable = () => sync?.account && !sync.combining && sync.status !== 'loading';
  if(!transient)editorDraftPanel('studySets',set,document.querySelector('#study-title').closest('section'));
  else{for(const id of ['new-study-card','remove-study'])document.querySelector('#'+id).disabled=true;}
  document.querySelector('#study-title').oninput = e => { if (!editable()) return; if(transient){set.title=e.target.value;studyDraft.dirty=true;}else saveEditorFields('studySets',set,{title:e.target.value}); };
  document.querySelector('#new-study-card').onclick = () => { if (!editable()) return; if(!isPlus()&&set.cards.length>=freeLimits.cards){showUpgrade(freeLimitMessage('cards'));return;} if (set.cards.length >= 100) { toast('A study set can hold up to 100 cards.'); return; } if (studyDraft?.dirty) { toast('Save or cancel the current card first.'); return; } studyDraft = { setId: set.id, question: '', answer: '', sourceId: '', dirty: false }; renderStudyCardForm(set); };
  const practise = onlyAgain => { if (studyDraft?.dirty) { toast('Save or cancel the current card before practising.'); return; } studyPractice = { setId: set.id, ids: set.cards.filter(c => !onlyAgain || c.rating === 'again').map(c => c.id), at: 0, revealed: false }; studyEditor(); };
  document.querySelector('#practise-study').onclick = () => practise(false); document.querySelector('#practise-again').onclick = () => practise(true);
  document.querySelectorAll('[data-edit-card]').forEach(button => button.onclick = () => {
    if (!editable()) return; if (studyDraft?.dirty) { toast('Save or cancel the current card first.'); return; }
    const c = set.cards.find(c => c.id === button.dataset.editCard); studyDraft = { setId: set.id, cardId: c.id, question: c.question, answer: c.answer, sourceId: learningSourceID(c.source), dirty: false }; renderStudyCardForm(set);
  });
  document.querySelectorAll('[data-remove-card]').forEach(button => button.onclick = () => {
    if (!editable()) return;
    if(studyDraft?.dirty){toast('Save or cancel your card draft before removing cards.');return;}
    openDialog('<h2 id="dialog-title">Remove this revision card?</h2><p>The card and its recall rating will be removed. Its saved paper and appraisal remain.</p><button class="button" id="confirm-card-remove">Remove card</button>');
    document.querySelector('#confirm-card-remove').onclick = () => { if (!editable()) return; const next={...set,cards:set.cards.filter(c=>c.id!==button.dataset.removeCard),updatedAt:new Date().toISOString()}; if(!queueRecordChanges({studySets:workspace.studySets.map(s=>s.id===set.id?next:s)}))return; dialog.close(); studyDraft = null; studyEditor(); };
  });
  document.querySelector('#remove-study').onclick = () => {
    if(!allowEditorExport('studySets',set))return;
    if (!editable()) return;
    if(studyDraft?.dirty){toast('Save or cancel your card draft before removing the set.');return;}
    openDialog('<h2 id="dialog-title">Remove this study set?</h2><p>This removes its cards and recall ratings from your account workspace. Export it first to keep a copy. Papers, appraisals and CPD records remain.</p><button class="button" id="confirm-study-remove">Remove study set</button>');
    document.querySelector('#confirm-study-remove').onclick = () => { if (!editable()) return; if(!queueRecordChanges({studySets:workspace.studySets.filter(s=>s.id!==set.id)}))return; activeStudy = null; studyDraft = null; dialog.close(); learnTab = 'revision'; navigate('learn'); };
  };
  if (studyDraft?.setId === set.id) renderStudyCardForm(set);
}
function renderStudyCardForm(set) {
  const d = studyDraft, existing = set.cards.find(c => c.id === d.cardId);
  if(d.ownerId===undefined)d.ownerId=sync?.account?.id;
  const sourceID=learningSourceID(existing?.source);
  const retainedSource=!!sourceID&&(sourceID.startsWith('DOI:')||!workspace.saved.some(p=>p.id===sourceID));
  const hasRevisionSource=!!existing||workspace.saved.some(p=>!!p.pmid);
  document.querySelector('#study-card-form').innerHTML = `<form id="revision-card-form" class="card form-card" style="margin-top:20px"><h2>${existing ? 'Edit revision card' : 'Write a revision card'}</h2><p>Write an answer you have checked. Bringing in appraisal notes creates an editable draft, not an AI answer.</p><p class="notice"><strong>Save card when ready.</strong> Card edits are not automatically saved. Download a draft to keep your words before leaving.</p><p class="subtle">Revision cards currently use papers with a PubMed ID. DOI-only papers can still be appraised and linked to CPD.</p><div class="field"><label for="revision-source">Source paper</label><select id="revision-source" required ${d.origin?'disabled aria-describedby="revision-source-lock"':''}><option value="">Choose a saved paper</option>${retainedSource ? `<option value="${esc(sourceID)}">${esc(existing.source.title)} · retained source snapshot</option>` : ''}${workspace.saved.filter(p=>p.pmid).map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select>${d.origin?'<p id="revision-source-lock" role="status">Source locked to imported notes. Cancel this draft to choose another paper; your wording remains editable.</p>':''}</div><div class="button-row"><button class="button secondary" type="button" id="notes-to-card" ${hasRevisionSource?'':'disabled'}>Use my appraisal notes</button><a class="text-button" href="#research">Find papers</a></div><div class="field"><label for="revision-question">Question</label><textarea id="revision-question" maxlength="1000" required>${esc(d.question)}</textarea></div><div class="field"><label for="revision-answer">Answer in your own words</label><textarea id="revision-answer" maxlength="6000" required>${esc(d.answer)}</textarea></div><p class="subtle">Editing a question, answer or source resets its last recall rating. Your previous review count is retained.</p><div class="button-row"><button class="button" type="submit" ${hasRevisionSource?'':'disabled'}>Save card</button><button class="button secondary" type="button" id="cancel-study-card">Cancel card edit</button></div></form>`;
  document.querySelector('#revision-source').value = d.sourceId;
  const downloadCardDraft=document.createElement('button');downloadCardDraft.type='button';downloadCardDraft.className='button secondary';downloadCardDraft.id='download-card-draft';downloadCardDraft.textContent='Download card draft (.txt)';
  downloadCardDraft.onclick=()=>{const sourceId=d.origin?.paperId||document.querySelector('#revision-source').value;download('physiosidekick-card-draft.txt',studyCardDraftText({setTitle:document.querySelector('#study-title')?.value||set.title,sourceId,existingSource:existing?.source,origin:d.origin,sourceRetracted:d.ownerId===sync?.account?.id&&hasSourceWarning(workspace,sourceId),question:document.querySelector('#revision-question').value,answer:document.querySelector('#revision-answer').value}),'text/plain');};document.querySelector('#revision-card-form .button-row:last-child').append(downloadCardDraft);
  const capture = () => { d.question = document.querySelector('#revision-question').value; d.answer = document.querySelector('#revision-answer').value; d.sourceId = d.origin?.paperId||document.querySelector('#revision-source').value; d.dirty = true; };
  document.querySelector('#revision-card-form').oninput = capture;
  document.querySelector('#revision-source').onchange = capture;
  document.querySelector('#notes-to-card').onclick = () => {
    const sourceId = document.querySelector('#revision-source').value;
    const a = workspace.appraisals.filter(a => a.paperId === sourceId).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    if (document.querySelector('#revision-answer').value.trim() || document.querySelector('#revision-question').value.trim()) { toast('This card already has text. Start a new card to bring in appraisal notes.'); return; }
    try {
      const paper=workspace.saved.find(p=>p.id===sourceId&&p.pmid);
      if(!paper||!a||d.ownerId!==sync?.account?.id)throw Error('Choose a saved PubMed paper with your own appraisal notes.');
      const notes=cardFromNotes(a),snapshot=teachingSource(paper,a);
      if(workspace.appraisals.some(row=>row.paperId===sourceId&&row.sourceRetracted===true))snapshot.retracted=true;
      if(learningSourceID(snapshot)!==sourceId)throw Error('The source changed. Reopen this card.');
      d.origin={paperId:sourceId,appraisalId:a.id,appraisalUpdatedAt:a.updatedAt,sourceSnapshot:structuredClone(snapshot)};
      d.question=notes.question;d.answer=notes.answer;d.sourceId=sourceId;d.dirty=true;
      renderStudyCardForm(set);document.querySelector('#revision-answer').focus();
    } catch(e) { toast(e.message); }
  };
  document.querySelector('#cancel-study-card').onclick = () => { const discard=()=>{const pending=!!d.pendingSet;studyDraft = null;if(pending){activeStudy=null;learnTab='revision';navigate('learn');return;}document.querySelector('#study-card-form').innerHTML = ''; document.querySelector('#new-study-card').focus();}; if(d.dirty)confirmDraftDiscard('revision card',discard);else discard(); };
  document.querySelector('#revision-card-form').onsubmit = e => {
    e.preventDefault(); if (!sync?.account || sync.combining || sync.status === 'loading') return;
    if(d.ownerId!==sync.account.id){toast('The signed-in account changed. Download this draft before reopening your original account.');return;}
    const selected=document.querySelector('#revision-source').value;capture();
    if(d.origin&&selected!==d.origin.paperId){toast('Source locked to imported notes. Restore the original source or cancel this draft.');return;}
    if((!d.pendingSet&&workspace.studySets.find(s=>s.id===set.id)!==set)||(d.cardId&&!existing)){toast('The saved card or set changed. Download your draft before reopening the current account record.');return;}
    const paper = workspace.saved.find(p => p.id === d.sourceId);
    const a = workspace.appraisals.filter(a => a.paperId === d.sourceId).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    try {
      if(d.origin&&!paper)throw Error('The imported source was removed. Download your draft before restoring the original paper.');
      const source = d.origin?.sourceSnapshot||(existing && d.sourceId === sourceID ? existing.source : undefined);
      const warningAppraisal=a&&workspace.appraisals.some(row=>row.paperId===d.sourceId&&row.sourceRetracted===true)?{...a,sourceRetracted:true}:a;
      const card = saveStudyCard({ question: d.question, answer: d.answer, paper, appraisal: warningAppraisal, source, existing });
      if(!existing&&!isPlus()&&set.cards.length>=freeLimits.cards){showUpgrade(freeLimitMessage('cards'));return;}
      if(d.pendingSet){
        if(!canCreate('studySets'))return;
        const next={...set,cards:[card],updatedAt:new Date().toISOString()};
        if(!queueRecordChanges({studySets:[next,...workspace.studySets]})){toast('The set and card could not be queued. Your draft is still open.');return;}
        studyDraft=null;studyEditor();toast('Revision set and first card queued together');return;
      }
      const previousCards=set.cards, previousUpdatedAt=set.updatedAt;
      set.cards = existing ? set.cards.map(c => c.id === existing.id ? card : c) : [...set.cards,card];
      set.updatedAt = new Date().toISOString();
      if(!persist()){set.cards=previousCards;set.updatedAt=previousUpdatedAt;toast('The card could not be queued. Your draft is still open; check the save status before retrying.');return;}
      studyDraft = null; studyEditor(); toast('Revision card queued for saving');
    } catch(e) { toast(e.message); }
  };
  document.querySelector('#revision-source').focus();
}
function renderStudyPractice(set) {
  const session = studyPractice, card = set.cards.find(c => c.id === session.ids[session.at]);
  main.innerHTML = `${intro('TRY BEFORE YOU REVEAL', 'Recall in your own words.', 'Think of your answer first, then reveal your saved notes and rate your recall.')}<button class="text-button" id="end-study-practice">Back to study set</button><section class="card recall-card" style="margin-top:20px">${card ? `${card.source.retracted ? '<div class="notice error">Source marked as retracted. Check the original record before studying these notes.</div>' : ''}<span class="eyebrow">CARD ${session.at+1} OF ${session.ids.length}</span><h2 id="recall-question" tabindex="-1">${esc(card.question)}</h2>${session.revealed ? `<h3 id="recall-answer" tabindex="-1">Your saved answer</h3><p class="reflection-content">${esc(card.answer)}</p><p class="subtle">${esc(card.source.title)} · ${esc(readingLabels[card.source.readingBasis])}</p><a href="${esc(learningSourceURL(card.source))}" target="_blank" rel="noopener noreferrer">Check original source</a>${card.source.retracted ? '<div class="notice error">Source marked as retracted. Investigate the retraction notice.</div>' : ''}<div class="button-row" style="margin-top:20px"><button class="button secondary" id="rate-again">Needs another look</button><button class="button" id="rate-recalled">I recalled it</button></div>` : '<button class="button" id="reveal-study-answer">Reveal my answer</button>'}` : '<h2 id="recall-question" tabindex="-1">This round is complete.</h2><p>Your recall ratings have been queued for account saving. You can return to cards marked for another look.</p>'}</section><div class="notice">This compares your recall with your own notes. It does not verify the answer, establish competence or log CPD time.</div>`;
  document.querySelector('#end-study-practice').onclick = () => { studyPractice = null; studyEditor(); };
  document.querySelector('#reveal-study-answer')?.addEventListener('click', () => { session.revealed = true; renderStudyPractice(set); document.querySelector('#recall-answer')?.focus(); });
  const rate = rating => {
    if (!session.revealed || !card || !sync?.account || sync.combining || sync.status === 'loading') return;
    const next={...set,cards:set.cards.map(c=>c.id===card.id?rateStudyCard(c,rating):c),updatedAt:new Date().toISOString()};
    if(!queueRecordChanges({studySets:workspace.studySets.map(s=>s.id===set.id?next:s)}))return;
    session.at++; session.revealed = false; renderStudyPractice(next); document.querySelector('#recall-question')?.focus();
  };
  document.querySelector('#rate-again')?.addEventListener('click', () => rate('again'));
  document.querySelector('#rate-recalled')?.addEventListener('click', () => rate('recalled'));
}

function renderQuiz() {
  const area=document.querySelector('#quiz-area');
  if(quizFinished){
    area.innerHTML='<span class="eyebrow">CRITICAL APPRAISAL</span><h2 id="quiz-question" tabindex="-1">Learning checks complete</h2><p>This practice does not record CPD time or count as a competency assessment.</p><button class="button secondary" type="button" id="restart-quiz">Try the checks again</button>';
    area.querySelector('#restart-quiz').onclick=()=>{quizFinished=false;quizIndex=0;renderQuiz();area.querySelector('#quiz-question').focus();};
    return;
  }
  quizAnswered = false; const q = questions[quizIndex],last=quizIndex===questions.length-1;
  area.innerHTML = `<span class="eyebrow">A MOMENT TO THINK · ${quizIndex + 1} OF ${questions.length}</span><h2 id="quiz-question" tabindex="-1" style="margin:18px 0;font-size:1.2rem;line-height:1.5">${q.question}</h2><div>${q.options.map((o, i) => `<button class="quiz-option" data-answer="${i}">${o}</button>`).join('')}</div><div id="quiz-feedback" tabindex="-1"></div><button class="text-button" id="next-question" hidden>${last?'Finish learning checks':'Next learning check'}</button>`;
  area.querySelector('#next-question').onclick = () => { if(!quizAnswered)return;if(last)quizFinished=true;else quizIndex++;renderQuiz();area.querySelector('#quiz-question').focus(); };
}
function practice() {
  main.innerHTML = `${intro('PRACTICE RESOURCES', 'Go straight to the source.', 'A starting shelf of original professional resources. Always check scope, currency and local pathways.')}<h2 class="visually-hidden">Professional resource shelf</h2><div class="resource-grid">${resources.filter(r => r.area === 'practice').map(resourceCard).join('')}<article class="card resource-card"><span class="badge">Research in context</span><h3>Find the evidence behind a question</h3><p>Look up original publications, examine their limitations and save the ones relevant to your learning.</p><a class="text-button" href="#research">Search research</a></article></div><div class="notice">Validated outcome measures and assessment resources will be added after their exact versions, scoring methods and permissions are verified. No generic assessment scores are used here.</div>`;
}
function beginAppraisal(paperId) {
  let p=workspace.saved.find(p=>p.id===paperId)||paperMap.get(paperId);if(!p)return;
  const existing=matchingPaperID(workspace.saved,p);
  if(existing&&existing!==paperId){p=workspace.saved.find(p=>p.id===existing);paperId=existing;}
  if (!sync?.account || sync.combining) { toast('Connect to your account before starting an appraisal.'); return; }
  let a = workspace.appraisals.filter(a => a.paperId === paperId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (!a) {
    if (!canCreate('appraisals')) return;
    const needsPaper = !workspace.saved.some(saved => saved.id === paperId);
    if (needsPaper && !canCreate('saved')) return;
    a = newAppraisal(p);
    if (!queueRecordChanges({appraisals:[a,...workspace.appraisals], ...(needsPaper ? {saved:[{...p,notes:'',collection:'',savedAt:new Date().toISOString()},...workspace.saved]} : {})})) return;
  }
  if (p.retracted && !a.sourceRetracted) { a.sourceRetracted = true; persist(); }
  activeAppraisal = a.id; if (dialog.open) dialog.close(); navigate('appraisal');
}
function appraisal() {
  const a = workspace.appraisals.find(a => a.id === activeAppraisal);
  if (!a) {
    main.innerHTML = `${intro('READ. QUESTION. REFLECT.', 'Your paper appraisals.', 'Keep your reasoning beside the source, then decide what you want to learn next.')}<div class="button-row"><a class="button secondary" href="#library">Saved papers</a><a class="button" href="#research">Find a paper</a></div><div class="paper-list">${workspace.appraisals.length ? workspace.appraisals.map(entry => `<article class="card"><span class="badge">${esc(basisLabels[entry.basis])}</span><h2>${esc(entry.title)}</h2><p class="subtle">${entry.pmid?'PMID '+esc(entry.pmid):'DOI record'} · Last edited ${esc(new Date(entry.updatedAt).toLocaleString('en-GB'))}</p><button class="button secondary" data-open-appraisal="${esc(entry.id)}">Open appraisal</button></article>`).join('') : '<div class="empty"><h2>Start with a real paper</h2><p>Open a paper record or a saved paper and choose “Appraise this paper”.</p></div>'}</div>`;
    return;
  }
  const draft=editDrafts.view(editKey('appraisals',a),a);
  const reading=appraisalReadingLinks(a,workspace.saved.find(p=>p.id===a.paperId)||paperMap.get(a.paperId));
  const resources=[
    reading.original?'<a href="'+esc(reading.original)+'" target="_blank" rel="noopener noreferrer">'+reading.label+' (new tab)</a>':'',
    reading.fullText?'<a href="'+esc(reading.fullText)+'" target="_blank" rel="noopener noreferrer">Open indexed full-text link (new tab)</a>':'',
    reading.linked?'<a id="appraisal-paper-access" data-paper-link data-detail="'+esc(a.paperId)+'" href="'+esc(paperHref(a.paperId))+'">Paper and library access</a>':''
  ].filter(Boolean).join('');
  main.innerHTML = `${intro('YOUR REASONING, BESIDE THE SOURCE', 'Appraise this paper.', 'Notes save as you type to your current workspace. Check the save status above for confirmation.')}<div class="button-row" style="margin-bottom:20px"><button class="text-button" id="all-appraisals">All appraisals</button><a class="text-button" href="#library">Saved papers</a></div><article class="card appraisal-source"><h2>${esc(a.title)}</h2><p>${esc(a.citation)}</p>${resources?`<div class="button-row">${resources}</div>`:'<p>Original source link unavailable.</p>'}${(a.sourceRetracted || paperMap.get(a.paperId)?.retracted) ? '<div class="notice error">This indexed paper is marked as retracted. Investigate the retraction notice before using its findings.</div>' : ''}</article><form id="appraisal-form" class="card form-card" style="margin-top:20px"><h2>What have you reviewed?</h2><div class="form-row"><div class="field"><label for="appraisal-basis">Reading basis</label><select id="appraisal-basis" data-appraisal-field="basis">${Object.entries(basisLabels).map(([key,label]) => `<option value="${key}" ${key === draft.basis ? 'selected' : ''}>${label}</option>`).join('')}</select></div><div class="field"><label for="appraisal-design">Study design (your assessment)</label><input id="appraisal-design" data-appraisal-field="design" maxlength="200" value="${esc(draft.design)}" placeholder="e.g. Trial, review, cohort; unsure is fine"></div></div><div class="notice" id="appraisal-basis-note"></div><details class="appraisal-checklists"><summary>Choose a study-specific appraisal checklist</summary><p>Check the methods in the original paper before choosing a tool. The index label alone may not identify the study design.</p><ul><li>Randomised trial: select a randomised controlled trial checklist.</li><li>Systematic review: select a review checklist appropriate to the included studies.</li><li>Cohort, case-control or cross-sectional study: select the corresponding design-specific tool.</li><li>Diagnostic accuracy, qualitative study, economic evaluation or clinical prediction: use the corresponding specialist tool.</li></ul><p>If the design is unclear or combines methods, consult the paper and a supervisor before choosing a tool. Completion of a checklist is not an automatic evidence grade.</p><div class="button-row"><a class="text-button" href="https://casp-uk.net/casp-tools-checklists/" target="_blank" rel="noopener noreferrer">CASP appraisal tools (new tab)</a></div></details>${appraisalFields.map(([key,label,hint]) => `<div class="field"><label for="appraisal-${key}">${label}</label><p class="subtle" id="hint-${key}">${hint}</p><textarea id="appraisal-${key}" data-appraisal-field="${key}" maxlength="5000" aria-describedby="hint-${key}">${esc(draft[key])}</textarea></div>`).join('')}<div class="notice">These are general learning prompts, not a validated appraisal instrument or an automatic quality score. Use a study-specific checklist when appropriate. Keep patient information out of your notes.</div><div class="button-row"><button class="button" type="button" id="appraisal-reflect" aria-describedby="appraisal-reflect-status">${workspace.reflections.some(r => r.appraisalId === a.id) ? 'Open linked CPD reflection' : 'Create CPD reflection'}</button></div><p id="appraisal-reflect-status" role="status">To create a reflection, record what you read, your findings and a next learning step. You will enter actual learning time separately.</p></form>`;
  const basisNote = () => { document.querySelector('#appraisal-basis-note').textContent = editDrafts.view(editKey('appraisals',a),a).basis === 'abstract' ? 'Abstract only: important methods, harms and limitations may be missing. Record those gaps and read the full text before drawing conclusions that need it.' : editDrafts.view(editKey('appraisals',a),a).basis === 'fullText' ? 'Full text recorded as read. Consider the methods, results, harms, uncertainty and relevance; reading the full text does not itself establish quality.' : 'Not yet read. Keep questions here as a draft; record what you have actually read before creating a CPD reflection.'; };
  basisNote();
  document.querySelector('#appraisal-form').onsubmit = e => e.preventDefault();
  document.querySelector('#appraisal-form').addEventListener('input', e => {
    const key = e.target.dataset.appraisalField; if (!key) return;
    if (!sync?.account || sync.combining || sync.status === 'loading') return;
    saveEditorFields('appraisals',a,{[key]:e.target.value});document.querySelector('#appraisal-reflect-status').textContent='';if(key==='basis')basisNote();
  });
  editorDraftPanel('appraisals',a,document.querySelector('#appraisal-form'));
  mountLearningExports('appraisal',()=>({...a,sourceRetracted:a.sourceRetracted===true || paperMap.get(a.paperId)?.retracted===true}),'#appraisal-form',()=>allowEditorExport('appraisals',a));
  document.querySelector('#all-appraisals').onclick = () => { activeAppraisal = null; appraisal(); };
  const remove=document.createElement('button');remove.type='button';remove.className='danger-button';remove.id='remove-appraisal';remove.textContent='Remove this appraisal';document.querySelector('#appraisal-form').append(remove);
  remove.onclick=()=>{
    if(!allowEditorExport('appraisals',a))return;
    openDialog('<h2 id="dialog-title">Remove this appraisal?</h2><p>Export a copy first if you want to keep these appraisal notes. Your saved paper, CPD reflections, teaching references and revision cards remain. Their saved snapshots will not be rewritten.</p><div class="button-row"><button class="danger-button" id="confirm-remove-appraisal">Remove appraisal</button><button class="button secondary" id="cancel-remove-appraisal">Keep appraisal</button></div>');
    document.querySelector('#cancel-remove-appraisal').onclick=()=>dialog.close();
    document.querySelector('#confirm-remove-appraisal').onclick=()=>{
      if(!queueRecordChanges({appraisals:workspace.appraisals.filter(entry=>entry.id!==a.id)}))return;
      activeAppraisal=null;dialog.close();appraisal();main.focus({preventScroll:true});toast('Appraisal removal queued for saving. Linked learning records are kept.');
    };
  };
  document.querySelector('#appraisal-reflect').onclick = () => {
    if(!allowEditorExport('appraisals',a))return;
    if(cpdFormOpen){navigate('cpd');toast('Save or cancel your existing reflection draft first.');return;}
    try {
      const existing = workspace.reflections.find(r => r.appraisalId === a.id);
      if(!existing&&!canCreate('reflections'))return;
      reflectionDraft = existing ? null : reflectionFromAppraisal(a); reflectionEditing = existing?.id || null;
      cpdFormOpen = true; navigate('cpd');
    } catch (e) {
      document.querySelector('#appraisal-reflect-status').textContent=e.message;
      const missing=a.basis==='notRead'?'basis':!a.findings.trim()?'findings':!a.nextStep.trim()?'nextStep':null;
      if(missing){const field=document.querySelector(`#appraisal-${missing}`);field?.focus();field?.scrollIntoView?.({block:'center'});}
      toast(e.message);
    }
  };
}

function focusReflectionCard(id) {
  const card=[...main.querySelectorAll('[data-reflection]')].find(node=>node.dataset.reflection===id);
  const heading=card?.querySelector('h3');
  if(!heading)return;
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  heading.scrollIntoView?.({block:'center'});
}
function displayLearningDate(value){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 const date=new Date(value+'T00:00:00Z');
 return Number.isFinite(date.getTime())?date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):value;
}
function cpd(savedReflectionId='',change='reflection') {
  if (portfolioDownloadURL) { URL.revokeObjectURL(portfolioDownloadURL); portfolioDownloadURL = null; }
  let records = [], filterError = '';
  try { records = filterReflections(workspace.reflections, portfolioFilters); } catch (e) { filterError = e.message; }
  const hiddenSavedReflection=savedReflectionId&&workspace.reflections.some(r=>r.id===savedReflectionId)&&!records.some(r=>r.id===savedReflectionId);
  const stats = portfolioSummary(records);
  const followUps = followUpSummary(workspace.reflections);
  const kinds = [...new Set(workspace.reflections.map(r => r.kind))].sort();
  main.innerHTML = `${intro('YOUR DEVELOPMENT', 'See where your learning leads.', 'Review your reflections, record follow-up outcomes and build a personal portfolio with traceable sources.', '<button class="button" id="new-reflection">'+icon('plus')+'Add reflection</button>')}<section class="card"><h2>Your CPD portfolio</h2><section class="learning-followups"><h3>Your review dates</h3><p>${followUps.due} due today or earlier · ${followUps.upcoming} future dates · ${followUps.undated} without a date</p><div class="button-row"><button class="button" id="set-review-date" ${workspace.reflections.length?'':'disabled'}>Set review date</button><button class="button secondary" id="show-due-reviews">Due reviews</button><button class="button secondary" id="show-future-reviews">Future reviews</button><button class="button secondary" id="show-undated-reviews">No review date</button></div><p class="subtle">Set a date on a saved reflection. Future dates appear under Future review dates.</p><p class="subtle">Date-based view only. An outcome note does not automatically close a review, and no reminder is scheduled.</p></section><p id="portfolio-selection" tabindex="-1" ${filterError ? 'class="notice error"' : ''}>${filterError ? esc(filterError) + ' ' : ''}${records.length} of ${workspace.reflections.length} reflections selected. Only recorded learning time is included.</p>${records.length?'<div class="button-row"><button class="button secondary" type="button" id="jump-portfolio-records" aria-controls="portfolio-records">Jump to selected reflections</button></div>':''}<form id="portfolio-filters"><h3>Filter your portfolio</h3><p class="subtle">These controls filter existing records; they do not set a reflection’s review date.</p><div class="form-row"><div class="field"><label for="portfolio-from">Learning date from</label><input id="portfolio-from" name="from" type="date" value="${esc(portfolioFilters.from)}"></div><div class="field"><label for="portfolio-to">Learning date to</label><input id="portfolio-to" name="to" type="date" value="${esc(portfolioFilters.to)}"></div></div><div class="form-row"><div class="field"><label for="portfolio-kind">Activity type</label><select id="portfolio-kind" name="kind"><option value="">All activities</option>${kinds.map(kind => `<option value="${esc(kind)}" ${portfolioFilters.kind === kind ? 'selected' : ''}>${esc(kind)}</option>`).join('')}</select></div><div class="field"><label for="portfolio-followup">Follow-up record</label><select id="portfolio-followup" name="followUp"><option value="">All reflections</option><option value="recorded" ${portfolioFilters.followUp === 'recorded' ? 'selected' : ''}>Outcome recorded</option><option value="missing" ${portfolioFilters.followUp === 'missing' ? 'selected' : ''}>No outcome recorded</option></select></div></div><div class="field"><label for="portfolio-review">Filter by review date</label><select id="portfolio-review" name="review">${[['','All review dates'],['due','Due today or earlier'],['upcoming','Future review dates'],['undated','No review date']].map(([value,label])=>`<option value="${value}" ${portfolioFilters.review===value?'selected':''}>${label}</option>`).join('')}</select></div><div class="field"><label for="portfolio-term">Search reflections</label><input id="portfolio-term" name="term" type="search" maxlength="250" value="${esc(portfolioFilters.term)}" placeholder="Title, learning, next step, outcome or source"></div><div class="button-row"><button class="text-button" type="button" id="portfolio-current-month">Use this month</button><button class="text-button" type="button" id="portfolio-current-year">Use this calendar year</button></div><p id="portfolio-draft-status" class="subtle" role="status" aria-atomic="true"></p><div class="button-row"><button class="button secondary" type="submit" id="apply-portfolio-filters">Apply portfolio filters</button><button class="text-button" type="button" id="discard-portfolio-filter-edits" hidden>Discard filter edits</button><button class="text-button" type="button" id="reset-portfolio">Show all records</button></div></form><div class="stat-line portfolio-stats"><div><strong>${stats.count}</strong><span>Selected reflections</span></div><div><strong>${stats.minutes}</strong><span>Recorded minutes</span></div><div><strong>${stats.activities}</strong><span>Activity types</span></div><div><strong>${stats.followedUp}</strong><span>Outcomes recorded</span></div></div><div class="button-row portfolio-main-exports"><button class="button" id="export-portfolio-pdf" ${!records.length || filterError ? 'disabled' : ''}>Export PDF (.pdf)</button><button class="button secondary" id="export-portfolio-word" ${!records.length || filterError ? 'disabled' : ''}>Export Word (.docx)</button></div><p class="subtle">PDF is ready to print or share. Word is editable. Choose a format, then tap Save file when it is ready. Files are generated on this device from the selected reflections and their linked evidence.</p><p id="portfolio-export-status" role="status">${!records.length ? 'Select or add a reflection to enable exports.' : ''}</p><div id="portfolio-download"></div><details class="portfolio-additional"><summary>Additional export formats</summary><div class="button-row"><button class="button secondary" id="export-portfolio-print" ${!records.length || filterError ? 'disabled' : ''}>Printable webpage (.html)</button></div><p class="subtle">The webpage can also be printed from a browser. <a href="/export-third-party.txt" target="_blank" rel="noopener noreferrer">Export software and font licences</a></p></details></section><div class="notice">This is your personal learning log. Time logged does not establish accreditation or regulatory approval. Outcomes are your own account of what happened. Keep entries free of identifiable patient information.</div><div class="button-row" style="margin-bottom:20px"><a class="button secondary" href="#appraisal" data-all-appraisals>My paper appraisals</a></div><div id="reflection-form-area"></div>${hiddenSavedReflection?`<div class="notice"><p id="hidden-saved-reflection">${change==='review-date'?'The review date change was queued, but the current filters hide the reflection.':'The reflection was queued for saving, but the current filters hide it.'} Your filters have not changed.</p><button class="button secondary" type="button" id="reveal-saved-reflection" aria-describedby="hidden-saved-reflection">Clear filters and show the reflection</button></div>`:''}<section id="portfolio-records" aria-labelledby="portfolio-records-heading"><div class="section-heading"><h2 id="portfolio-records-heading" tabindex="-1">Selected reflections</h2><button class="text-button" type="button" id="jump-portfolio-filters">Back to portfolio filters</button></div><div class="paper-list">${records.length ? records.map(r => `<article class="card" data-reflection="${esc(r.id)}"><div class="reflection-meta"><span>${esc(displayLearningDate(r.date))}</span><span>· ${Number(r.minutes)} minutes</span><span class="badge">${esc(r.kind)}</span></div><h3>${esc(r.title)}</h3><p class="reflection-content">${esc(r.learning)}</p><h3>My intended next step</h3><p class="reflection-content">${esc(r.action)}</p><h3>Outcome / follow-up</h3><p class="reflection-content">${esc(r.outcome || 'No outcome recorded yet.')}</p><p><button type="button" class="text-button" data-edit-outcome="${esc(r.id)}" aria-label="${r.outcome?'Edit outcome':'Record an outcome'}: ${esc(r.title)}">${r.outcome?'Edit outcome':'Record an outcome'}</button></p>${r.followUpDate ? `<p class="subtle">Review date: ${esc(displayLearningDate(r.followUpDate))}</p>` : ''}${r.sourceRetracted ? '<p class="notice error">Warning: source marked as retracted. Check the original record and retraction notice.</p>' : ''}${r.source ? `<p class="identifier">Source: ${esc(r.source)}</p>` : ''}${r.appraisalId ? `<p class="subtle">Reading basis at reflection: ${esc(basisLabels[r.basis] || 'Not recorded')}</p>${workspace.appraisals.some(a=>a.id===r.appraisalId)?`<button class="text-button" data-open-appraisal="${esc(r.appraisalId)}">Open linked appraisal</button>`:'<span class="subtle">Original appraisal removed; this reflection keeps its saved learning and source.</span>'}` : ''}<div class="reflection-actions"><button class="text-button" data-set-review-date="${esc(r.id)}">${r.followUpDate?'Change review date':'Set review date'}</button><button class="text-button" data-edit-reflection="${esc(r.id)}">Edit reflection & follow-up</button><button class="danger-button" data-delete-reflection="${esc(r.id)}">Remove</button></div></article>`).join('') : `<div class="empty">${icon('cpd')}<h3>${workspace.reflections.length ? 'No reflections match these filters' : 'A useful thought is worth keeping'}</h3><p>${workspace.reflections.length ? (portfolioFilters.review==='due' ? 'Reflections without a review date, or with a future date, do not appear in this view. Use Set review date to link a date to a saved reflection, or choose Show all records.' : 'Your saved records are hidden by these filters. Choose Show all records, or use Set review date to update a saved reflection.') : 'Start with a paper, a teaching session or a question that changed your understanding.'}</p>${!workspace.reflections.length ? '<button class="button secondary" id="first-reflection">Write your first reflection</button>' : ''}</div>`}</div></section>`;
  const focusPortfolioTarget=id=>{const target=main.querySelector(id);target?.focus({preventScroll:true});target?.scrollIntoView?.({block:'center'});};
  main.querySelector('#jump-portfolio-records')?.addEventListener('click',()=>focusPortfolioTarget('#portfolio-records-heading'));
  main.querySelector('#jump-portfolio-filters').onclick=()=>focusPortfolioTarget('#portfolio-from');
  main.querySelector('#reveal-saved-reflection')?.addEventListener('click',()=>{
    portfolioFilters={from:'',to:'',kind:'',term:'',followUp:'',review:''};
    cpd();focusReflectionCard(savedReflectionId);announcePortfolioStatus('Filters cleared. The reflection is now shown.');
  });
  document.querySelector('#new-reflection').onclick = () => { if(!cpdFormOpen&&!canCreate('reflections'))return; if (cpdFormOpen) { toast('Save or cancel the current reflection first.'); return; } reflectionEditing = null; reflectionDraft = null; cpdFormOpen = true; renderReflectionForm(); };
  document.querySelector('#first-reflection')?.addEventListener('click', () => { if(!cpdFormOpen&&!canCreate('reflections'))return; if (cpdFormOpen) return; reflectionEditing = null; reflectionDraft = null; cpdFormOpen = true; renderReflectionForm(); });
  document.querySelector('#set-review-date').onclick=e=>reviewDateDialog('',e.currentTarget);
  document.querySelectorAll('[data-set-review-date]').forEach(button=>button.onclick=()=>reviewDateDialog(button.dataset.setReviewDate,button));
  // Restore the equivalent control without scrolling, and speak the result
  // through a persistent status outside the part of the page that is rebuilt.
  const filteredView = (selector,action) => {
    cpd();
    (main.querySelector(selector)||main.querySelector('#portfolio-selection'))?.focus({preventScroll:true});
    const summary=main.querySelector('#portfolio-selection')?.textContent||'';
    announcePortfolioStatus(action+' '+summary);
  };
  for(const [id,review,label] of [['show-due-reviews','due','Due reviews.'],['show-future-reviews','upcoming','Future reviews.'],['show-undated-reviews','undated','No review date.']]) document.querySelector('#'+id).onclick=()=>{portfolioFilters={from:'',to:'',kind:'',term:'',followUp:'',review};filteredView('#'+id,label);};
  document.querySelector('#portfolio-filters').onsubmit = e => { e.preventDefault(); portfolioFilters = Object.fromEntries(new FormData(e.currentTarget)); filteredView('#apply-portfolio-filters','Filters applied.'); };
  document.querySelector('#reset-portfolio').onclick = () => { portfolioFilters = { from:'', to:'', kind:'', term:'', followUp:'' }; filteredView('#reset-portfolio','Filters cleared.'); };
  const filterForm=main.querySelector('#portfolio-filters');
  const draftStatus=main.querySelector('#portfolio-draft-status'),discardFilterEdits=main.querySelector('#discard-portfolio-filter-edits');
  const exports=Array.from(main.querySelectorAll('#export-portfolio-pdf,#export-portfolio-word,#export-cpd,#export-portfolio-print'));
  let filterDraftDirty=false, exportGeneration=0;
  const clearPreparedFile=()=>{
    ++exportGeneration;
    if(portfolioDownloadURL){URL.revokeObjectURL(portfolioDownloadURL);portfolioDownloadURL=null;}
    main.querySelector('#portfolio-download')?.replaceChildren();
    const outputStatus=main.querySelector('#portfolio-export-status');
    if(outputStatus)outputStatus.textContent='';
  };
  const updateExportControls=()=>{
    for(const button of exports)button.disabled=!!(filterDraftDirty||filterError||!records.length||
      portfolioExportBusy&&(button.id==='export-portfolio-pdf'||button.id==='export-portfolio-word'));
  };
  const trackFilterDraft=()=>{
    const dirty=[...filterForm.querySelectorAll('[name]')].some(field=>field.value!==(portfolioFilters[field.name]||''));
    if(dirty&&!filterDraftDirty)clearPreparedFile();
    filterDraftDirty=dirty;discardFilterEdits.hidden=!dirty;
    const message=dirty?'Filter edits have not been applied. Apply or discard them before exporting. The list still shows the last applied filters.':'';
    if(draftStatus.textContent!==message)draftStatus.textContent=message;
    updateExportControls();
  };
  filterForm.addEventListener('input',trackFilterDraft);
  filterForm.addEventListener('change',trackFilterDraft);
  discardFilterEdits.onclick=()=>{
    for(const field of filterForm.querySelectorAll('[name]'))field.value=portfolioFilters[field.name]||'';
    trackFilterDraft();main.querySelector('#apply-portfolio-filters')?.focus({preventScroll:true});
  };
  function stageDates(start,end){
    main.querySelector('#portfolio-from').value=localDay(start);
    main.querySelector('#portfolio-to').value=localDay(end);
    trackFilterDraft();main.querySelector('#apply-portfolio-filters')?.focus({preventScroll:true});
  }
  main.querySelector('#portfolio-current-month').onclick=()=>{
    const now=new Date(),year=now.getFullYear(),month=now.getMonth();
    stageDates(new Date(year,month,1),new Date(year,month+1,0));
  };
  main.querySelector('#portfolio-current-year').onclick=()=>{
    const year=new Date().getFullYear();
    stageDates(new Date(year,0,1),new Date(year,11,31));
  };
  const exportPortfolio = printable => {
    trackFilterDraft();if(filterDraftDirty||filterError||!records.length)return;
    if (cpdFormOpen) { toast('Save or cancel the reflection draft before exporting.'); return; }
    if (printable) download('physiosidekick-cpd-portfolio.html', portfolioHTML(workspace, portfolioFilters), 'text/html');
    else download('physiosidekick-cpd-portfolio.md', portfolioMarkdown(workspace, portfolioFilters), 'text/markdown');
  };
  document.querySelector('#export-portfolio-print').onclick = () => exportPortfolio(true);
  const exportDocument = async format => {
    trackFilterDraft();if (filterDraftDirty||filterError||portfolioExportBusy) return;
    if (cpdFormOpen) { toast('Save or cancel the reflection draft before exporting.'); return; }
    const selected = filterReflections(workspace.reflections,portfolioFilters);
    if (!selected.length) { toast('Select or add a reflection before exporting.'); return; }
    const snapshot = structuredClone(workspace), scope = {...portfolioFilters}, now = new Date();
    const status = document.querySelector('#portfolio-export-status'), area = document.querySelector('#portfolio-download');
    const generation=exportGeneration;
    portfolioExportBusy = true;updateExportControls();
    if (portfolioDownloadURL) { URL.revokeObjectURL(portfolioDownloadURL); portfolioDownloadURL = null; }
    area.replaceChildren(); status.textContent = `Preparing ${format === 'pdf' ? 'PDF' : 'Word'} file…`;
    try {
      const exporter = await import('./portfolio-exports.js');
      const bytes = await (format === 'pdf' ? exporter.portfolioPDF : exporter.portfolioWord)(snapshot,scope,now);
      if (!area.isConnected || workspaceEpoch !== epoch || generation!==exportGeneration) return;
      const type = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      portfolioDownloadURL = URL.createObjectURL(new Blob([bytes],{type}));
      const link = document.createElement('a'); link.className='button'; link.href=portfolioDownloadURL;
      link.download=`physiosidekick-cpd-portfolio-${now.toISOString().replace(/[:.]/g,'-')}.${format}`;
      link.textContent=`Save file (${format === 'pdf' ? 'PDF' : 'Word .docx'})`; area.append(link);
      status.textContent='File ready. Tap Save file to download it, then open or share it from your browser’s downloads.';
      link.focus();
    } catch { if (status.isConnected&&generation===exportGeneration) status.textContent='The file could not be prepared. Retry, or choose a format under Additional export formats. Your records have not been changed.'; }
    finally { portfolioExportBusy=false; if(area.isConnected)updateExportControls(); }
  };
  const epoch = workspaceEpoch;
  document.querySelector('#export-portfolio-pdf').onclick = () => exportDocument('pdf');
  document.querySelector('#export-portfolio-word').onclick = () => exportDocument('docx');
  if (cpdFormOpen) renderReflectionForm();
  if(savedReflectionId){
    if(hiddenSavedReflection){const reveal=main.querySelector('#reveal-saved-reflection');reveal?.focus({preventScroll:true});reveal?.scrollIntoView?.({block:'center'});}
    else focusReflectionCard(savedReflectionId);
  }
}
let portfolioStatusTimer;
function announcePortfolioStatus(message) {
  let status=document.querySelector('#portfolio-live-status');
  if(!status){
    status=document.createElement('div');status.id='portfolio-live-status';
    status.className='sr-only';status.setAttribute('role','status');
    status.setAttribute('aria-live','polite');status.setAttribute('aria-atomic','true');
    document.body.append(status);
  }
  clearTimeout(portfolioStatusTimer);
  status.textContent='';
  // Allow the empty, already-mounted region to be registered before updating.
  portfolioStatusTimer=setTimeout(()=>{if(route==='cpd')status.textContent=message;},80);
}

function reviewDateDialog(id='', opener=null) {
  if(hasOpenDraft()){toast('Save or cancel your open draft before setting a review date.');return;}
  if(!sync?.account||sync.status==='loading'||sync.combining||sync.replacing){toast('Wait for your account connection before setting a review date.');return;}
  const accountId=sync.account.id;
  const selected=id || (workspace.reflections.length===1?workspace.reflections[0].id:'');
  openDialog(`<h2 id="dialog-title" tabindex="-1" autofocus>Set a reflection’s review date</h2><p>Choose the saved reflection and when you want to review that learning. This updates its review date; it does not schedule a notification.</p><form id="review-date-form"><div class="field"><label for="review-reflection">Saved reflection</label><select id="review-reflection" required><option value="">Choose a reflection</option>${workspace.reflections.map(r=>`<option value="${esc(r.id)}" ${r.id===selected?'selected':''}>${esc(r.title)} · ${esc(r.date)}</option>`).join('')}</select></div><div class="field"><label for="review-date-value">Review date</label><input id="review-date-value" type="date" required><p id="review-date-hint" class="subtle"></p></div><p class="subtle">A future date is shown under Future review dates. Saving keeps your current portfolio filters. If they hide the reflection, you can choose to reveal it.</p><p id="review-date-status" role="status"></p><div class="button-row"><button class="button" type="submit">Save review date</button><button class="button secondary" type="button" id="clear-review-date" disabled>Remove review date</button><button class="button secondary" type="button" id="cancel-review-date">Cancel</button></div></form>`,opener);
  const picker=document.querySelector('#review-reflection'),date=document.querySelector('#review-date-value'),status=document.querySelector('#review-date-status');
  picker.value=selected;
  const clearButton=document.querySelector('#clear-review-date');
  const fill=()=>{const record=workspace.reflections.find(r=>r.id===picker.value);clearButton.disabled=!record?.followUpDate;date.value=record?.followUpDate||'';date.min=record?.date||'';document.querySelector('#review-date-hint').textContent=record?`Learning date: ${record.date}. Choose that date or later.`:'Choose a saved reflection first.';status.textContent='';};
  fill();picker.onchange=fill;document.querySelector('#cancel-review-date').onclick=()=>dialog.close();
  const applyDateChange=(remove=false)=>{
    if(sync?.account?.id!==accountId||sync.status==='loading'||sync.combining||sync.replacing){status.textContent='Your account changed or is loading. Close this window and try again after connecting.';return;}
    try{
      const reflectionId=picker.value,chosenDate=date.value;
      const record=workspace.reflections.find(r=>r.id===reflectionId);
      if(record&&!remove&&chosenDate&&record.followUpDate===chosenDate){status.textContent='This reflection already has that review date. No change was made.';return;}
      const next=remove?clearReviewDate(workspace.reflections,reflectionId):assignReviewDate(workspace.reflections,reflectionId,chosenDate);
      validateWorkspace({...workspace,reflections:next});
      const previous=workspace.reflections;workspace.reflections=next;
      if(!persist()){workspace.reflections=previous;status.textContent='The date could not be queued. Your existing reflection is unchanged.';return;}
      const title=workspace.reflections.find(r=>r.id===reflectionId).title;
      dialog.close();cpd(reflectionId,'review-date');
      const message=remove?`Review date removed from “${title}”. Your learning and outcome are unchanged.`:`Review date linked to “${title}”.`;toast(message+(sync.mode==='trial'?' Export a backup to keep your trial.':' Wait for Account saved before switching devices.'));
    }catch(error){status.textContent=error.message;}
  };
  document.querySelector('#review-date-form').onsubmit=e=>{e.preventDefault();applyDateChange();};
  clearButton.onclick=()=>applyDateChange(true);
}

function focusReflectionInput(outcome=false){
  const input=main.querySelector(outcome?'#reflection-outcome':'#reflection-title');
  if(outcome){
    input?.focus({preventScroll:true});input?.scrollIntoView?.({block:'center'});
  }else input?.focus();
}
function openReflectionEditor(id,outcome=false){
  if(!workspace.reflections.some(r=>r.id===id))return;
  if(cpdFormOpen){
    if(reflectionEditing===id){focusReflectionInput(outcome);return;}
    toast('Finish or cancel the open reflection before editing another.');
    focusReflectionInput();return;
  }
  reflectionDraft=null;reflectionEditing=id;cpdFormOpen=true;renderReflectionForm(outcome);
}
function renderReflectionForm(focusOutcome=false) {
  const r = reflectionDraft || workspace.reflections.find(r => r.id === reflectionEditing) || {};
  const draftOwnerId=sync?.account?.id,warningAtOpen=r.sourceRetracted===true||hasSourceWarning(workspace,r.paperId);
  const area = document.querySelector('#reflection-form-area');
  area.innerHTML = `<form id="reflection-form" class="card form-card" style="margin-bottom:20px"><h2>${r.id ? 'Edit your reflection' : 'Capture a reflection'}</h2><p class="notice"><strong>Save reflection when ready.</strong> This draft is not automatically saved. You can download a draft to keep your words before leaving.</p>${warningAtOpen?'<p id="reflection-source-warning" class="notice error" role="status" aria-label="Source warning">An attached source is marked as retracted. Investigate the original notice before using these notes.</p>':''}${r.appraisalId ? `<div class="notice">Draft from your own appraisal notes · ${esc(basisLabels[r.basis] || 'Reading basis not recorded')}. Check the wording and enter the time actually spent before saving. Later appraisal edits do not rewrite this reflection.</div>` : r.fromTeaching ? '<p class="notice">Teaching snapshot reference copied with its ID and edit time. This is not a live link. Download the source snapshot and add original evidence if needed. Record what you actually learned and the time you actually spent. A planned session is not a completed activity.</p>' : ''}<div class="field"><label for="reflection-title">Learning title</label><input id="reflection-title" name="title" value="${esc(r.title || '')}" maxlength="180" required></div><div class="form-row"><div class="field"><label for="reflection-date">Date</label><input id="reflection-date" name="date" type="date" value="${esc(r.date || localDay())}" required></div><div class="field"><label for="reflection-minutes">Learning time in minutes</label><input id="reflection-minutes" name="minutes" type="number" min="1" max="1440" value="${esc(r.minutes || '')}" required></div></div><div class="field"><label for="reflection-kind">Activity</label><select id="reflection-kind" name="kind"><option>Research reading</option><option>Teaching</option><option>Course or learning</option><option>Professional reflection</option></select></div><div class="field"><label for="reflection-learning">What did you learn, and why does it matter?</label><textarea id="reflection-learning" name="learning" maxlength="10000" required>${esc(r.learning || '')}</textarea></div><div class="field"><label for="reflection-action">What will you do next?</label><textarea id="reflection-action" name="action" maxlength="10000" required>${esc(r.action || '')}</textarea></div><div class="field"><label for="reflection-outcome">Outcome / follow-up (optional)</label><textarea id="reflection-outcome" name="outcome" maxlength="6000" placeholder="What happened after the learning action? Record what you observed and what remains uncertain.">${esc(r.outcome || '')}</textarea></div><div class="field"><label for="reflection-followup">Review date (optional)</label><input id="reflection-followup" name="followUpDate" type="date" value="${esc(r.followUpDate || '')}"><p class="subtle">Your chosen review date. This field does not create a reminder.</p></div><div class="field"><label for="reflection-source">Source or reference (optional)</label><input id="reflection-source" name="source" value="${esc(r.source || '')}" maxlength="1000" placeholder="Paper DOI, guideline or session title"></div><p id="reflection-form-error" class="subtle" role="status" aria-atomic="true"></p><div class="button-row"><button class="button" type="submit">Save reflection</button><button class="button secondary" type="button" id="cancel-reflection">Cancel</button></div></form>`;
  if(r.fromTeaching&&r.teachingSnapshot){const b=document.createElement('button');b.type='button';b.className='button secondary';b.id='download-teaching-snapshot';b.textContent='Download teaching source snapshot (.txt)';b.onclick=()=>download('physiosidekick-teaching-source-snapshot.txt',r.teachingSnapshot,'text/plain');document.querySelector('#reflection-form .button-row').append(b);}
  if (r.kind) document.querySelector('#reflection-kind').value = r.kind;
  const downloadReflectionDraft=document.createElement('button');downloadReflectionDraft.type='button';downloadReflectionDraft.className='button secondary';downloadReflectionDraft.id='download-reflection-draft';downloadReflectionDraft.textContent='Download reflection draft (.txt)';
  downloadReflectionDraft.onclick=()=>download('physiosidekick-reflection-draft.txt',reflectionDraftText({fields:[...new FormData(document.querySelector('#reflection-form'))],paperId:r.paperId,appraisalId:r.appraisalId,basis:r.basis,sourceRetracted:warningAtOpen||(draftOwnerId===sync?.account?.id&&hasSourceWarning(workspace,r.paperId)),teachingSnapshot:r.teachingSnapshot}),'text/plain');document.querySelector('#reflection-form .button-row').append(downloadReflectionDraft);
  const reflectionFields=()=>JSON.stringify([...document.querySelectorAll('#reflection-form [name]')].map(el=>[el.name,el.value]));
  const initialFields=reflectionFields();
  const formError=area.querySelector('#reflection-form-error');
  let invalidField=null;
  const clearError=()=>{
    if(invalidField){invalidField.removeAttribute('aria-invalid');invalidField.removeAttribute('aria-describedby');invalidField=null;}
    formError.textContent='';
  };
  const showError=(message,selector)=>{
    clearError();formError.textContent=message;
    invalidField=selector?area.querySelector(selector):null;
    if(invalidField){
      invalidField.setAttribute('aria-invalid','true');invalidField.setAttribute('aria-describedby',formError.id);
      invalidField.focus({preventScroll:true});invalidField.scrollIntoView?.({block:'center'});
    }
  };
  const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
  const captureReflection = e => {
    if(e.target===invalidField)clearError();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    reflectionDraft = { ...r, ...data, ...(r.id ? { id: r.id } : {}) };
  };
  document.querySelector('#reflection-form').addEventListener('input',captureReflection);
  document.querySelector('#reflection-form').addEventListener('change',captureReflection);
  document.querySelector('#cancel-reflection').onclick = () => {
    const discard=()=>{cpdFormOpen=false;reflectionEditing=null;reflectionDraft=null;area.innerHTML='';document.querySelector('#new-reflection').focus();};
    if(reflectionFields()!==initialFields || reflectionDraft)confirmDraftDiscard('reflection',discard);else discard();
  };
  document.querySelector('#reflection-form').onsubmit = e => {
    e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget));
    if(r.id&&!workspace.reflections.some(entry=>entry.id===r.id)){captureReflection(e);toast('This saved reflection is no longer available. Download your draft before reopening the account records.');return;}
    const minutes=Number(data.minutes);
    const issue=[
      [!data.title?.trim(),'#reflection-title','Enter a learning title.'],
      [!validDate(data.date),'#reflection-date','Choose a valid learning date.'],
      [!Number.isInteger(minutes)||minutes<1||minutes>1440,'#reflection-minutes','Enter learning time between 1 and 1,440 minutes.'],
      [!data.kind?.trim(),'#reflection-kind','Choose an activity type.'],
      [!data.learning?.trim(),'#reflection-learning','Enter what you learned and why it matters.'],
      [!data.action?.trim(),'#reflection-action','Enter your intended next step.'],
      [!!data.followUpDate&&(!validDate(data.followUpDate)||data.followUpDate<data.date),'#reflection-followup','Choose a review date on or after the learning date.']
    ].find(([found])=>found);
    if(issue){showError(issue[2],issue[1]);return;}
    clearError();
    const entry = { ...data, ...(r.appraisalId ? { appraisalId: r.appraisalId, paperId: r.paperId, basis: r.basis } : {}), ...(r.sourceRetracted ? { sourceRetracted: true } : {}), id: r.id || crypto.randomUUID(), minutes };
    try { validateWorkspace({ ...workspace, reflections: [entry] }); } catch (e) { showError(e.message); return; }
    if(!r.id&&!canCreate('reflections'))return;
    const previous=workspace.reflections;
    workspace.reflections = r.id ? workspace.reflections.map(old => old.id === r.id ? entry : old) : [entry, ...workspace.reflections];
    if(!persist()){workspace.reflections=previous;captureReflection(e);toast('The reflection could not be queued. Your draft is still open; check the save status before retrying.');return;}
    cpdFormOpen = false; reflectionEditing = null; reflectionDraft = null; cpd(entry.id); toast('Reflection queued for saving');
  };
  focusReflectionInput(focusOutcome);
}
function fcp() {
  main.innerHTML = `${intro('FIRST CONTACT PRACTICE', 'Teach with a purpose.', 'A dedicated space for FCP learning, reflection and team teaching.')}<div class="notice fcp-scope"><strong>Draft teaching materials.</strong> Make your own plan or start from a source-linked pack. Review it before teaching.</div><section class="card" style="margin-bottom:20px"><div class="split-heading"><h2>Your teaching sessions</h2><button class="button" data-new-teaching>New session</button></div><p>Plans and paper references save to your current workspace. Return here to continue or adapt a session.</p>${teachingAllowance()}${workspace.teachingPlans.length ? workspace.teachingPlans.map(t => `<article class="teaching-summary"><h3>${esc(t.title || 'Untitled teaching session')}</h3><p class="subtle">${esc(t.audience || 'Audience not recorded')} · ${t.minutes} minutes · ${t.sources.length} attached papers · Draft</p><div class="button-row"><button class="text-button" data-open-teaching="${esc(t.id)}">Open session</button><button class="text-button" data-copy-teaching="${esc(t.id)}">Duplicate session</button></div></article>`).join('') : '<p class="subtle">Start a blank session or use one of the frameworks below.</p>'}</section><section class="card" style="margin-bottom:20px"><span class="eyebrow">TEACHING MATERIALS · DRAFT</span><h2>FCP learning packs</h2><p>${learningPackCounts().drafts} source-linked drafts you can adapt for a teaching session. ${learningPackCounts().reviewed} packs have a recorded completed review. Review status is shown on each pack.</p> ${bookmarkShelf()}${learningPacks.map(pack=>`<article class="teaching-summary"><h3>${esc(pack.title)}</h3><p>${esc(pack.summary)}</p><p class="subtle">${esc(pack.status)} · Version ${pack.version} · ${pack.minutes} planned minutes</p><div class="button-row"><button class="button secondary" data-open-pack="${pack.id}" aria-label="Open learning pack: ${esc(pack.title)}">${freeLearningAccess('pack',pack)||isPlus()?'Open learning pack':'View Sidekick+ access'}</button>${bookmarkButton(pack)}</div></article>`).join('')}</section><div class="resource-grid">${teachingTopics.map((t, i) => `<article class="card resource-card"><span class="badge">Teaching framework · 15 minutes</span><h3>${t.title}</h3><p>${t.summary}</p><button class="text-button" data-teaching="${i}">Create teaching outline</button></article>`).join('')}<article class="card resource-card"><span class="badge">Source shelf</span><h3>Start from the current guidance</h3><p>Use the original recommendation, check its scope and add your local pathway before delivering a session.</p><a class="text-button" href="#practice">Open practice resources</a></article></div><div class="notice">These are editable planning frameworks, not reviewed clinical teaching packs, prescribing advice, accredited training or competency sign-off. Clinical teaching content needs professional review before use.</div>`;
  bookmarkButtons(main,'pack',learningPacks,openLearningPack);
}
async function openLearningPack(id) {
  if(!freeLearningAccess('pack',learningPacks.find(pack=>pack.id===id))&&!isPlus()){showUpgrade('This pack is not in the currently available Free selection. Sidekick+ includes the draft learning library.');return;}
  const pack=id===samplePack.id?samplePack:await loadLibraryItem('pack',id);if(!pack)return;
  openDialog(`<span class="eyebrow">SUPPLIED FCP LEARNING DRAFT</span><h2 id="dialog-title">${esc(pack.title)}</h2><p><strong>${esc(pack.status)}</strong><br>Version ${pack.version} · ${pack.minutes} planned teaching minutes</p><p>${esc(pack.summary)}</p>${[['Learning objectives',pack.objectives],['Timed agenda',pack.agenda],['Fictional case and discussion',pack.discussion],['Facilitator preparation and source checkpoints',pack.preparation],['Take-home activity',pack.takeaways]].map(([title,text])=>`<section class="pack-section"><h3>${title}</h3><p class="pack-text">${esc(text)}</p></section>`).join('')}${pack.checks?.length ? `<section class="pack-section"><h3>Learner self-checks</h3><p>Compare your reasoning with these draft facilitator points and the original source. These are discussion prompts, not a scored competency test.</p>${pack.checks.map(check=>`<details class="pack-check"><summary>${esc(check.question)}</summary><p>${esc(check.points)}</p><p class="subtle"><a href="${esc(pack.sources[check.sourceIndex].url)}" target="_blank" rel="noopener noreferrer">${esc(pack.sources[check.sourceIndex].title)}</a> · ${esc(check.section)}</p></details>`).join('')}</section>` : ''}<section><h3>Original source map</h3><ul>${pack.sources.map(source=>`<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a> · ${esc(source.sections)}</li>`).join('')}</ul></section><p>Check the original sources and local context, then obtain clinical review before delivery. This pack has no accreditation or competency sign-off. The teaching duration does not populate your CPD time.</p><div class="button-row"><button class="button" id="use-learning-pack">Create my editable session</button><button class="button secondary" id="pack-pdf">Pack · PDF</button><button class="button secondary" id="pack-word">Pack · Word</button></div>`);
  document.querySelector('#pack-pdf').onclick=()=>exportResourceDocument(pack.title,pack.id,learningPackMarkdown(pack),'pdf');
  document.querySelector('#pack-word').onclick=()=>exportResourceDocument(pack.title,pack.id,learningPackMarkdown(pack),'docx');
  document.querySelector('#use-learning-pack').onclick=()=>{
    if(!sync?.account||sync.combining||sync.status==='loading'){toast('Connect to your account before saving a session.');return;}
    if(!canCreate('teachingPlans'))return;
    const plan=teachingFromPack(pack);try{validateWorkspace({...workspace,teachingPlans:[...workspace.teachingPlans,plan]});}catch(error){toast(error.message);return;}
    if(!queueRecordChanges({teachingPlans:[plan,...workspace.teachingPlans]}))return;
    activeTeaching=plan.id;dialog.close();navigate('teaching');
  };
}
function teaching(index) {
  const topic = teachingTopics[index]; if (!topic) return;
  createTeaching(topic);
}
function createTeaching(topic) {
  if (!sync?.account || sync.combining || sync.status === 'loading') { toast('Connect to your account before creating a session.'); return; }
  if(!canCreate('teachingPlans'))return;
  const plan = newTeachingPlan(topic);
  if(!queueRecordChanges({teachingPlans:[plan,...workspace.teachingPlans]}))return;
  activeTeaching = plan.id; navigate('teaching');
}
function teachingEditor() {
  const t = workspace.teachingPlans.find(t => t.id === activeTeaching);
  if (!t) { fcp(); return; }
  const draft=editDrafts.view(editKey('teachingPlans',t),t);
  const fields = [['objectives','Learning objectives','What should learners be able to explain, question or do after the session?'],['agenda','Agenda','Check that the timings in your edited agenda fit the planned session length.'],['discussion','Fictional case or discussion question','Use a fictional scenario or general question. Do not enter identifiable patient information.'],['preparation','Facilitator preparation','What do you need to read, check or prepare before teaching?'],['takeaways','Takeaways and next action','What should the group take away, and what uncertainty or follow-up remains?'],['guidance','Guidance or other references to check','Record guideline titles, versions, URLs and any local pathway you need to verify.']];
  main.innerHTML = `${intro('FROM EVIDENCE TO TEACHING', 'Build a useful session.', 'Your plan saves as you type. Check the save status above for confirmation.')}<div class="button-row" style="margin-bottom:20px"><a class="text-button" href="#fcp">All teaching sessions</a><button class="button secondary" type="button" id="teaching-reflect">Start CPD reflection</button></div><div class="notice">Draft planning workspace. Source attachment does not verify clinical content or establish study quality. Review the original papers and complete the plan before delivery.</div><form id="saved-teaching-form" class="card form-card"><div class="field"><label for="session-title">Session title</label><input id="session-title" data-session-field="title" maxlength="180" value="${esc(draft.title)}"></div><div class="form-row"><div class="field"><label for="session-audience">Audience</label><input id="session-audience" data-session-field="audience" maxlength="120" value="${esc(draft.audience)}" placeholder="e.g. FCP team or student journal club"></div><div class="field"><label for="session-minutes">Planned duration in minutes</label><input id="session-minutes" data-session-field="minutes" type="number" min="5" max="480" value="${draft.minutes}" aria-describedby="session-time-hint"><p class="subtle" id="session-time-hint">5–480 minutes. Learning time is not automatically added to CPD.</p></div></div>${fields.map(([key,label,hint]) => `<div class="field"><label for="session-${key}">${label}</label><p class="subtle" id="session-hint-${key}">${hint}</p><textarea id="session-${key}" data-session-field="${key}" maxlength="6000" aria-describedby="session-hint-${key}">${esc(draft[key])}</textarea></div>`).join('')}</form><section class="card" style="margin-top:20px"><h2>Attach real paper references</h2><p>Choose a paper saved in your library. Citations and original links are retained with this plan, even if you later remove the paper from your library.</p><div class="field"><label for="session-paper">Saved PubMed paper</label><select id="session-paper"><option value="">Choose a saved paper</option>${workspace.saved.filter(p=>p.pmid).map(p => `<option value="${esc(p.id)}">${esc(p.title)} · PMID ${esc(p.pmid)}</option>`).join('')}</select></div><div class="button-row"><button class="button secondary" id="attach-session-paper" ${workspace.saved.some(p=>p.pmid) ? '' : 'disabled'}>Attach selected paper</button><a class="text-button" href="#research">Find more papers</a></div><div id="session-sources"></div></section><div class="button-row" style="margin-top:20px"><button class="danger-button" id="remove-teaching">Remove this session</button></div>`;
  const doiPapers=workspace.saved.filter(p=>!p.pmid&&paperReference(p.id)?.doi);
  if(doiPapers.length){
    const alternatives=document.createElement('section');
    alternatives.className='card';
    alternatives.innerHTML=`<h2>DOI-only papers</h2><p>Add a paper to the guidance notes. This keeps the DOI for checking later; it does not record that the paper was read, or attach it as a PubMed reference.</p><div class="field"><label for="session-doi-paper">Saved DOI-only paper</label><select id="session-doi-paper"><option value="">Choose a paper</option>${doiPapers.map(p=>`<option value="${esc(p.id)}">${esc(p.title)} · ${esc(p.doi)}</option>`).join('')}</select></div><button class="button secondary" type="button" id="add-session-doi-note">Add to guidance notes</button>`;
    main.querySelector('#session-sources').closest('section').after(alternatives);
    alternatives.querySelector('#add-session-doi-note').onclick=()=>{
      const selected=alternatives.querySelector('#session-doi-paper').value;
      const p=workspace.saved.find(p=>p.id===selected);
      const notes=main.querySelector('#session-guidance');
      if(workspace.teachingPlans.find(plan=>plan.id===t.id)!==t){toast('The session changed. Reopen it before adding a reference.');return;}
      try{
        const existingMarker=p&&notes.value.split(/\r\n|\r|\n/).some(line=>line.trim()==='Original DOI: '+paperReference(p.id)?.url);
        const next=teachingDOINote(notes.value,p,{retracted:workspace.appraisals.some(a=>a.paperId===selected&&a.sourceRetracted===true)});
        if(next===notes.value){toast('That DOI is already in the guidance notes.');return;}
        const previous=notes.value,start=notes.selectionStart,end=notes.selectionEnd;
        let insertion=0;while(insertion<previous.length&&previous[insertion]===next[insertion])insertion++;
        notes.value=next;
        const queued=saveEditorFields('teachingPlans',t,{guidance:next});
        const caret=value=>existingMarker&&Number.isInteger(value)?value+(value>=insertion?next.length-previous.length:0):next.length;
        notes.focus();notes.setSelectionRange(caret(start),caret(end));
        toast(existingMarker?(queued?'Retraction warning queued for saving.':'Retraction warning kept in this tab. Check the save status.'):(queued?'DOI note queued for saving.':'DOI note kept in this tab. Check the save status.'));
      }catch(error){toast(error.message);}
    };
  }
  document.querySelector('#saved-teaching-form').onsubmit = e => e.preventDefault();
  const durationInput=document.querySelector('#session-minutes');
  const durationStatus=document.createElement('p');durationStatus.id='session-duration-status';durationStatus.setAttribute('role','status');durationInput.after(durationStatus);
  const durationValidity=()=>{
    const invalid=teachingDurationDrafts.has(t.id);
    durationInput.setCustomValidity(invalid?'Use a whole number from 5 to 480 minutes.':'');
    durationInput.setAttribute('aria-invalid',String(invalid));
    durationStatus.textContent=invalid?'This duration has not been saved. Enter 5–480 whole minutes, or restore the saved duration. The other fields keep saving.':'';
    document.querySelector('#restore-session-duration').hidden=!invalid;updateAutosaveCues();
  };
  const restore=document.createElement('button');restore.id='restore-session-duration';restore.type='button';restore.className='text-button';restore.textContent='Restore saved duration';durationStatus.after(restore);
  restore.onclick=()=>{teachingDurationDrafts.delete(t.id);durationInput.value=t.minutes;durationValidity();durationInput.focus();};
  if(teachingDurationDrafts.has(t.id))durationInput.value=teachingDurationDrafts.get(t.id);
  durationValidity();
  document.querySelector('#saved-teaching-form').addEventListener('input', e => {
    const key = e.target.dataset.sessionField; if (!key || !sync?.account || sync.combining || sync.status === 'loading') return;
    if (key === 'minutes') {
      const minutes = Number(e.target.value); if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) { teachingDurationDrafts.set(t.id,e.target.value);durationValidity();return; }
      teachingDurationDrafts.delete(t.id);durationValidity();
      const fields={minutes};
      if(t.agenda===suggestedAgenda(t.minutes)){fields.agenda=suggestedAgenda(minutes);document.querySelector('#session-agenda').value=fields.agenda;}
      saveEditorFields('teachingPlans',t,fields);
    } else saveEditorFields('teachingPlans',t,{[key]:e.target.value});
  });
  editorDraftPanel('teachingPlans',t,document.querySelector('#saved-teaching-form'));
  mountLearningExports('teaching',()=>t,'#saved-teaching-form',()=>allowEditorExport('teachingPlans',t)&&document.querySelector('#session-minutes').reportValidity());
  document.querySelector('#teaching-reflect').onclick = () => {
    if (!allowEditorExport('teachingPlans',t)) return;
    if (cpdFormOpen) { navigate('cpd'); toast('Save or cancel your existing reflection draft first.'); return; }
    if (!canCreate('reflections')) return;
    // Copy the title, never the planned minutes or fictional case text.
    reflectionDraft={ title:t.title, source:teachingReflectionReference(t), kind:'Teaching', fromTeaching:true, sourceRetracted:t.sources.some(s=>s.retracted===true), teachingSnapshot:teachingMarkdown(t) };
    reflectionEditing=null; cpdFormOpen=true; navigate('cpd');
  };
  document.querySelector('#attach-session-paper').onclick = () => {
    if (!sync?.account || sync.combining || sync.status === 'loading') return;
    const paper = workspace.saved.find(p => p.pmid && p.id === document.querySelector('#session-paper').value);
    if (!paper) { toast('Choose a saved paper first.'); return; }
    if (t.sources.some(s => learningSourceID(s) === paper.id)) { toast('That paper is already attached.'); return; }
    if (t.sources.length >= 20) { toast('A session can have up to 20 attached papers.'); return; }
    const appraisal = workspace.appraisals.filter(a => a.paperId === paper.id).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    if(!queueObjectChanges(t,{sources:[...t.sources,teachingSource(paper,appraisal)],updatedAt:new Date().toISOString()}))return;
    renderTeachingSources(t);toast('Reference attachment queued for saving');
  };
  document.querySelector('#remove-teaching').onclick = () => {
    if(!allowEditorExport('teachingPlans',t))return;
    openDialog('<h2 id="dialog-title">Remove this teaching session?</h2><p>The session plan and its attached reference snapshots will be removed from your account workspace. Saved papers, appraisals and CPD reflections remain. Export a copy first if you want to keep it.</p><button class="button" id="confirm-remove-teaching">Remove session</button>');
    document.querySelector('#confirm-remove-teaching').onclick = () => {
      if (!sync?.account || sync.combining || sync.status === 'loading') return;
      if(!queueRecordChanges({teachingPlans:workspace.teachingPlans.filter(p => p.id !== t.id)}))return;
      teachingDurationDrafts.delete(t.id);
      activeTeaching = null; dialog.close(); navigate('fcp');
    };
  };
  renderTeachingSources(t);
}
function renderTeachingSources(t) {
  const area = document.querySelector('#session-sources');
  area.innerHTML = t.sources.length ? t.sources.map((s,index) => `<article class="teaching-summary"><h3>${esc(s.title)}</h3><p>${esc(s.citation)}</p><a href="${esc(learningSourceURL(s))}" target="_blank" rel="noopener noreferrer">Open original paper record</a>${s.retracted ? '<div class="notice error">Marked as retracted in the attached index record. Investigate the retraction notice before teaching from it.</div>' : ''}<div class="field" style="margin-top:15px"><label for="session-basis-${index}">Reading basis for this session</label><select id="session-basis-${index}" data-session-basis="${esc(learningSourceID(s))}">${Object.entries(readingLabels).map(([key,label]) => `<option value="${key}" ${key === s.readingBasis ? 'selected' : ''}>${label}</option>`).join('')}</select><p class="subtle">Initially copied from the latest saved appraisal when present. Confirm what you actually reviewed. This is your declaration, not an app quality check.</p></div><button class="text-button" data-remove-source="${esc(learningSourceID(s))}">Detach reference</button></article>`).join('') : '<p class="subtle" style="margin-top:20px">No papers attached yet.</p>';
  area.onchange = e => {
    if (!sync?.account || sync.combining || sync.status === 'loading') return;
    const source = t.sources.find(s => learningSourceID(s) === e.target.dataset.sessionBasis); if (!source) return;
    const value=e.target.value;
    if(!Object.hasOwn(readingLabels,value)){e.target.value=source.readingBasis;return;}
    if(!queueObjectChanges(t,{sources:t.sources.map(s=>s===source?{...s,readingBasis:value}:s),updatedAt:new Date().toISOString()})){e.target.value=source.readingBasis;return;}
    toast('Reading basis queued for saving');
  };
  area.onclick = e => {
    if (!sync?.account || sync.combining || sync.status === 'loading') return;
    const button = e.target.closest('[data-remove-source]'); if (!button) return;
    if(!queueObjectChanges(t,{sources:t.sources.filter(s=>learningSourceID(s)!==button.dataset.removeSource),updatedAt:new Date().toISOString()}))return;
    renderTeachingSources(t);document.querySelector('#session-paper').focus({preventScroll:true});toast('Reference detachment queued for saving');
  };
}

function mountLearningExports(kind,getRecord,anchor,allowed=()=>true) {
  const section=document.createElement('section'); section.className='card learning-exports';
  section.innerHTML=`<h2>Export ${kind==='revision'?'full revision set':kind==='teaching'?'teaching plan':'appraisal'}</h2><div class="button-row"><button type="button" class="button" data-document-format="pdf">Export PDF (.pdf)</button><button type="button" class="button secondary" data-document-format="docx">Export Word (.docx)</button></div><p class="subtle">Includes your saved text and source references. Choose a format, then tap Save file when ready. Files are generated on this device. ${kind==='revision'?'The full set, including answers, is exported regardless of list filters.':''}</p>`;
  document.querySelector(anchor).after(section);
  const emptyRevision=kind==='revision'&&!getRecord()?.cards?.length;
  if(emptyRevision){const hint=document.createElement('p');hint.className='subtle';hint.textContent='Add a revision card before exporting this set.';section.append(hint);}
  section.querySelectorAll('[data-document-format]').forEach(button=>{button.disabled=emptyRevision;button.onclick=async()=>{
    if(!allowed())return;
    if(kind==='revision'&&!getRecord()?.cards?.length){toast('Add a revision card before exporting this set.');return;}
    const record=structuredClone(getRecord()),format=button.dataset.documentFormat,epoch=workspaceEpoch,now=new Date();
    openDialog(`<h2 id="dialog-title">Preparing ${format==='pdf'?'PDF':'Word'} export</h2><p id="learning-export-status" role="status">Preparing your file on this device…</p><div id="learning-export-download"></div>`);
    const status=document.querySelector('#learning-export-status'),area=document.querySelector('#learning-export-download');
    try{
      const exporter=await import('./portfolio-exports.js');
      const bytes=await(format==='pdf'?exporter.learningPDF:exporter.learningWord)(kind,record,now);
      if(!status.isConnected||!dialog.open||epoch!==workspaceEpoch)return;
      const type=format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      learningDownloadURL=URL.createObjectURL(new Blob([bytes],{type}));
      const link=document.createElement('a');link.className='button';link.href=learningDownloadURL;link.download=`physiosidekick-${kind}-${now.toISOString().replace(/[:.]/g,'-')}.${format}`;link.textContent=`Save file (${format==='pdf'?'PDF':'Word .docx'})`;area.append(link);document.querySelector('#dialog-title').textContent=`${format==='pdf'?'PDF':'Word'} export ready`;status.textContent='File ready. Tap Save file, then open or share it from your browser’s downloads.';link.focus();
    }catch{if(status.isConnected)status.textContent='The export could not be prepared. Close this window and retry, or use your workspace backup from Your data & privacy. Your records have not been changed.';}
  };});
}

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function exportResourceDocument(title,id,markdown,format) {
 const sections=resourceDocumentSections(markdown,title),epoch=workspaceEpoch;
 openDialog(`<h2 id="dialog-title">Preparing learning resource</h2><p id="resource-export-status" role="status">Preparing your ${format==='pdf'?'PDF':'Word'} file on this device…</p><div id="resource-download"></div>`);
 const status=document.querySelector('#resource-export-status'),area=document.querySelector('#resource-download');
 try{const exporter=await import('./portfolio-exports.js');const bytes=await(format==='pdf'?exporter.documentPDF:exporter.documentWord)(sections,title);if(!status.isConnected||!dialog.open||epoch!==workspaceEpoch)return;
 learningDownloadURL=URL.createObjectURL(new Blob([bytes],{type:format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));const a=document.createElement('a');a.className='button';a.href=learningDownloadURL;a.download=`physiosidekick-${id}.${format}`;a.textContent='Save learning resource ('+(format==='pdf'?'PDF':'Word')+')';area.append(a);status.textContent='File ready. Choose Save learning resource; draft review status is retained.';a.focus();
 }catch{if(status.isConnected)status.textContent='This file could not be prepared. Your learning records are unchanged. Close this window and reopen the resource to retry.';}
}
async function exportReferenceDocument(papers,style,format) {
 const items=structuredClone(papers.map(referencePaper)).map((p,i)=>({p,id:i,included:true})),epoch=workspaceEpoch;
 if(!items.length)return;
 const metadata=new Map(structuredClone([...referenceMetadata])),dates=new Map(),formatted=format!=='ris',numeric=formatted&&['ama','vancouver'].includes(style);
 openDialog(`<h2 id="dialog-title">Review references before export</h2><p>${esc(formatted?referenceStyles[style]:'Reference manager transfer (RIS)')}. ${formatted?'Academic lists contain references and essential retraction identification; detailed checks are provided in a separate report.':'RIS transfers source metadata to Zotero, EndNote or Mendeley. Choose the citation style inside your manager; source warnings remain in its notes.'} Unresolved references are not verified for submission.</p><p id="reference-style-guidance">${!formatted?'Check the imported record types, author/editor roles and warning notes. No assignment numbering or year letters are imposed on RIS metadata.':numeric?'Arrange included sources in the order you first cite them in your document. The numbers below apply to this selection.':'Year letters apply only to this selection. They and the in-text citations must match your complete assignment. Independent sentence-case and metadata checks still apply.'}</p>${['harvard','harvard-ctr'].includes(style)&&formatted?'<div class="field"><label for="reference-bulk-date">Actual access date for selected online sources</label><input id="reference-bulk-date" type="date"><button type="button" class="button secondary" id="reference-apply-date">Apply this date to included online sources</button><p>Enter the date you actually accessed them. You can change individual dates below; none is invented or saved to your account.</p></div>':''}<div class="button-row"><button type="button" class="button secondary" id="reference-exclude-flagged">Exclude sources with warnings</button><button type="button" class="text-button" id="reference-select-all">Include all sources</button></div><p id="reference-review-summary" role="status" aria-live="polite"></p><div id="reference-export-alert" class="notice" role="alert" hidden></div><div id="reference-review-list"></div><label class="reference-ack"><input id="reference-review-ack" type="checkbox"> I have reviewed the issues and will match this list to my complete assignment. This export is not a submission-readiness certificate.</label><p>This form affects this export only. Your saved research records stay unchanged.</p><div class="button-row"><button type="button" class="button" id="reference-export-confirm" disabled>Prepare ${format==='ris'?'RIS and report':'academic list and report'}</button></div><p id="reference-export-status" role="status" aria-atomic="true"></p><div id="reference-download" class="button-row"></div>`);
 const list=document.querySelector('#reference-review-list'),alert=document.querySelector('#reference-export-alert'),summary=document.querySelector('#reference-review-summary'),ack=document.querySelector('#reference-review-ack'),confirm=document.querySelector('#reference-export-confirm'),status=document.querySelector('#reference-export-status'),area=document.querySelector('#reference-download');
 const ctr=style==='harvard-ctr'&&formatted,acceptedProfiles=new Set();const retainedKeys=new Set(),reviewedNoticeKeys=new Set(),readingMedia=new Map();let assignments=new Map();
 if(ctr){for(const item of items){const m=metadata.get(item.p.doi?.toLowerCase());item.p={...ctrRecord(m&&m.doi?.toLowerCase()===item.p.doi?.toLowerCase()?{...m,retracted:item.p.retracted===true||m.retracted===true,authorsTruncated:item.p.authorsTruncated===true||m.authorsTruncated===true}:item.p),ctrManual:true};}const add=document.createElement('button');add.type='button';add.className='button secondary';add.textContent='Add a source to this export';add.id='ctr-add-source';list.before(add);const risTransfer=document.createElement('button');risTransfer.type='button';risTransfer.className='button secondary';risTransfer.id='ctr-ris-transfer';risTransfer.textContent='Transfer included source metadata as RIS';list.before(risTransfer);risTransfer.onclick=()=>exportReferenceDocument(items.filter(x=>x.included).map(x=>x.p),style,'ris');add.onclick=()=>{items.push({id:Math.max(-1,...items.map(x=>x.id))+1,p:{ctrManual:true,recordId:crypto.randomUUID(),title:'New source',authors:[],editors:[]},included:true});ack.checked=false;draw();};}
 let currentReview,exportRevision=0;
 const active=()=>epoch===workspaceEpoch&&status.isConnected&&dialog.open;
 const snapshot=()=>({selected:items.filter(x=>x.included).map(x=>x.p),options:{metadata:ctr?undefined:metadata,accessDates:dates,readingMedia,managerTransfer:!formatted,acceptedProfiles:[...acceptedProfiles],retainedKeys,reviewedNoticeKeys,assignmentSuffixes:assignments,excludedPapers:items.filter(x=>!x.included).map(x=>x.p)}});
 const updateButton=()=>{confirm.disabled=!items.some(x=>x.included)||!ack.checked||formatted&&(currentReview?.missingAccessDates.length>0||currentReview?.missingReadingMedia.length>0)||ctr&&currentReview?.entries.some(r=>!r.canExport);};
 const invalidate=()=>{exportRevision++;area.replaceChildren();if(learningDownloadURL)URL.revokeObjectURL(learningDownloadURL);if(referenceReportDownloadURL)URL.revokeObjectURL(referenceReportDownloadURL);learningDownloadURL=referenceReportDownloadURL=null;};
 const draw=(focusId)=>{
  invalidate();
  if(ctr){const full=referenceReview(items.map(x=>x.p),style,{accessDates:dates});assignments=new Map(full.entries.filter(r=>r.yearSuffix).map(r=>[r.key,r.yearSuffix]));}
  const included=items.filter(x=>x.included),all=referenceReview(items.map(x=>x.p),style,{...snapshot().options,assignmentSuffixes:undefined});
  currentReview=included.length?referenceReview(included.map(x=>x.p),style,snapshot().options):null;
  const byItem=new Map((currentReview?.entries||[]).map(r=>[included[r.inputIndex],r])),allByItem=new Map(all.entries.map(r=>[items[r.inputIndex],r]));
  const flagged=currentReview?.entries.filter(r=>r.flagged).length||0,missing=formatted?currentReview?.missingAccessDates.length||0:0;
  summary.textContent=included.length+' of '+items.length+' sources included; '+flagged+' with warnings.';
  const missingMedia=formatted?currentReview?.missingReadingMedia.length||0:0;alert.hidden=!flagged&&!missing&&!missingMedia;alert.textContent=(flagged?'Publication-status or metadata issues need review. You may exclude affected sources. ':'')+(missing?'Enter actual access dates for '+missing+' included online sources before export. ':'')+(missingMedia?'Confirm the printed or online version you actually used for '+missingMedia+' journal sources before export.':'');
  list.innerHTML=items.map((item,i)=>{const r=byItem.get(item)||allByItem.get(item)||(ctr?all.entries.find(r=>r.key===ctrKey(item.p)):null),dateKey=referenceKey(item.p),dateValue=dates.get(dateKey)||(ctr?item.p.accessDate:'')||'';
   return `<section class="reference-review-item"><h3><label for="reference-include-${item.id}"><input type="checkbox" id="reference-include-${item.id}" ${item.included?'checked':''}> ${esc(item.p.title||'Untitled source')}</label></h3><p class="reference-preview">${esc((item.included&&numeric?r.number+'. ':'')+r.text)}</p>${r.issues.length?'<ul class="reference-issues">'+r.issues.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'<p>No missing-field or publication-status issue detected in this snapshot. Check the original source.</p>'}${style==='harvard'&&formatted&&r.mediumApplicable?`<div class="field"><label for="reference-medium-${item.id}">Version you actually used (this export only)</label><select id="reference-medium-${item.id}">${[['','Not confirmed'],['online','Online'],['print','Printed']].map(([v,l])=>`<option value="${v}" ${readingMedia.get(dateKey)===v?'selected':''}>${l}</option>`).join('')}</select></div>`:''}${['harvard','harvard-ctr'].includes(style)&&formatted&&(r.accessDateRequired||ctr&&r.accessDateNeeded||dateValue)?`<div class="field"><label for="reference-date-${item.id}">Actual access date</label><input type="date" id="reference-date-${item.id}" value="${esc(dateValue)}" ${item.included?'required':''}></div>`:''}${ctr?ctrSourceEditor(item.p,item.id)+(r.requiredProfile?`<label class="reference-ack"><input type="checkbox" id="ctr-profile-${item.id}" ${acceptedProfiles.has(r.requiredProfile)?'checked':''}> My assignment accepts the ${esc(ctrProfiles[r.requiredProfile].label)} profile. <a href="${esc(ctrProfiles[r.requiredProfile].url)}" target="_blank" rel="noopener noreferrer">Review university guidance</a></label>`:'')+(r.warningCodes?.includes('RETRACTED')?`<label class="reference-ack"><input type="checkbox" id="ctr-retain-${item.id}" ${retainedKeys.has(r.key)?'checked':''}> I explicitly retain this retracted source with its identification and separate notice report.</label>`:'')+(r.noticeReviewRequired?`<label class="reference-ack"><input type="checkbox" id="ctr-notice-${item.id}" ${reviewedNoticeKeys.has(r.key)?'checked':''}> I reviewed the publication notice and the source record.</label>`:''):''}${numeric?`<div class="button-row"><button type="button" class="text-button" id="reference-up-${item.id}" ${i===0?'disabled':''} aria-label="Move ${esc(item.p.title)} earlier">Move earlier</button><button type="button" class="text-button" id="reference-down-${item.id}" ${i===items.length-1?'disabled':''} aria-label="Move ${esc(item.p.title)} later">Move later</button></div>`:''}</section>`;
  }).join('');
  for(const item of items){const id='reference-include-'+item.id;document.getElementById(id).onchange=e=>{item.included=e.target.checked;ack.checked=false;draw(id);};const medium=document.getElementById('reference-medium-'+item.id);if(medium)medium.onchange=()=>{if(['online','print'].includes(medium.value))readingMedia.set(referenceKey(item.p),medium.value);else readingMedia.delete(referenceKey(item.p));ack.checked=false;draw(medium.id);};const date=document.getElementById('reference-date-'+item.id);if(date)date.onchange=()=>{dates.set(ctr?ctrKey(item.p):referenceKey(item.p),date.value);ack.checked=false;draw(date.id);};
   for(const [direction,delta]of [['up',-1],['down',1]]){const button=document.getElementById('reference-'+direction+'-'+item.id);if(button)button.onclick=()=>{const at=items.indexOf(item),next=at+delta;if(next<0||next>=items.length)return;[items[at],items[next]]=[items[next],items[at]];ack.checked=false;draw(id);};}
  }
  if(ctr)for(const item of items){const r=byItem.get(item)||allByItem.get(item)||all.entries.find(r=>r.key===ctrKey(item.p)),apply=document.getElementById('ctr-apply-source-'+item.id);if(apply){const editor=apply.closest('details');refreshCtrSourceEditor(editor);editor.querySelector('[data-source-field=type]').onchange=()=>refreshCtrSourceEditor(editor);apply.onclick=()=>{try{const next=readCtrSourceEditor(apply.closest('details'),item.p),oldKey=ctrKey(item.p);if(dates.has(oldKey))dates.set(ctrKey(next),dates.get(oldKey));item.p=next;ack.checked=false;draw('reference-include-'+item.id);}catch(error){document.getElementById('ctr-source-status-'+item.id).textContent=error.message;}};}for(const [name,change]of [['profile',checked=>checked?acceptedProfiles.add(r.requiredProfile):acceptedProfiles.delete(r.requiredProfile)],['retain',checked=>checked?retainedKeys.add(r.key):retainedKeys.delete(r.key)],['notice',checked=>checked?reviewedNoticeKeys.add(r.key):reviewedNoticeKeys.delete(r.key)]]){const box=document.getElementById('ctr-'+name+'-'+item.id);if(box)box.onchange=()=>{change(box.checked);ack.checked=false;draw(box.id);};}}
  updateButton();if(focusId)document.getElementById(focusId)?.focus({preventScroll:true});
 };
 ack.onchange=()=>{if(!ack.checked)invalidate();updateButton();};
 document.querySelector('#reference-select-all').onclick=()=>{for(const item of items)item.included=true;ack.checked=false;draw();};
 document.querySelector('#reference-exclude-flagged').onclick=()=>{const all=referenceReview(items.map(x=>x.p),style,snapshot().options);for(const r of all.entries)if(r.flagged)items[r.inputIndex].included=false;ack.checked=false;draw();};
 const bulk=document.querySelector('#reference-apply-date');if(bulk)bulk.onclick=()=>{const value=document.querySelector('#reference-bulk-date').value;if(!actualAccessDate(value)){status.textContent='Enter a valid actual access date, no later than today.';return;}const all=referenceReview(items.map(x=>x.p),style,snapshot().options);for(const r of all.entries)if(items[r.inputIndex].included&&(r.accessDateRequired||ctr&&r.accessDateNeeded||dates.has(r.key)))dates.set(r.key,value);ack.checked=false;status.textContent='Access date applied to included online sources. Check individual dates below.';draw();};
 confirm.onclick=async()=>{
  if(!active()||confirm.disabled)return;const {selected,options}=snapshot(),revision=exportRevision;confirm.disabled=true;status.textContent='Preparing files on this device…';area.replaceChildren();
  try{
   const report=referenceVerificationSections(selected,style,options),sections=formatted?referenceSections(selected,style,options):null;
   const binary=['pdf','docx'].includes(format),type=format==='pdf'?'application/pdf':format==='docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':format==='ris'?'application/x-research-info-systems':'text/plain';
   let bytes,reportBytes;
   if(binary){const exporter=await import('./portfolio-exports.js'),render=format==='pdf'?exporter.documentPDF:exporter.documentWord;bytes=await render(sections,'References');reportBytes=await render(report,'Reference verification report');}
   else{bytes=format==='ris'?toRIS(referenceManagerRecords(selected,metadata)):referenceListText(selected,style,options);reportBytes=referenceVerificationText(selected,style,options);}
   if(!active())return;
   if(revision!==exportRevision){status.textContent='Your export selection changed. Review it and prepare the files again.';return;}
   if(learningDownloadURL)URL.revokeObjectURL(learningDownloadURL);if(referenceReportDownloadURL)URL.revokeObjectURL(referenceReportDownloadURL);
   learningDownloadURL=URL.createObjectURL(new Blob([bytes],{type}));referenceReportDownloadURL=URL.createObjectURL(new Blob([reportBytes],{type:binary?type:'text/plain'}));
   for(const [url,name,label]of [[learningDownloadURL,`physiosidekick-references-${style}.${format}`,format==='ris'?'Save RIS':'Save academic reference list'],[referenceReportDownloadURL,`physiosidekick-reference-verification-${style}.${binary?format:'txt'}`,'Save detailed verification report']]){const a=document.createElement('a');a.className='button';a.href=url;a.download=name;a.textContent=label;area.append(a);}
   status.textContent='Files prepared. Retraction identification remains in the references; detailed checks are in the separate report. Review unresolved items before submission.';area.querySelector('a').focus();
  }catch{if(active())status.textContent='Files could not be prepared. Check access dates and metadata, or export RIS. Saved records are unchanged.';}
  finally{if(active())updateButton();}
 };
 draw();
}
async function copyCitation(id) {
  const saved=paperMap.get(id);if(!saved)return;const p=referencePaper(saved);
  let style=preferredReferenceStyle(referenceStorage);if(style==='harvard-ctr'&&document.documentElement.dataset.privateCtrReview!=='true')style='harvard';
  openDialog(`<h2 id="dialog-title">Reference this paper</h2><p>Choose the style requested by your university or journal. This does not change the saved paper.</p><div class="field"><label for="reference-style">Referencing style</label><select id="reference-style">${Object.entries(availableReferenceStyles(document.documentElement.dataset.privateCtrReview==='true')).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></div><p class="subtle" id="reference-style-info"></p><div class="field" id="reference-single-medium-field" hidden><label for="reference-single-medium">Version you actually used (this copy only)</label><select id="reference-single-medium" aria-describedby="reference-copy-hold"><option value="">Not confirmed</option><option value="online">Online</option><option value="print">Printed</option></select></div><p id="reference-copy-hold" class="subtle" role="status" aria-atomic="true"></p><div class="field" id="reference-access-date-field" hidden><label for="reference-access-date">Date you actually accessed the online source</label><input type="date" id="reference-access-date"><p>No access date is invented or saved to your account.</p></div><div class="field" id="reference-number-field" hidden><label for="reference-number">Reference number in your document</label><input id="reference-number" type="number" min="1" max="9999" value="1"><p class="subtle">Use first-citation order in your own document. This tool does not know the other references in your writing.</p></div><div id="reference-preview" class="reference-preview"></div><p id="reference-in-text" class="reference-preview"></p><ul id="reference-notes"></ul><div class="button-row"><button type="button" class="button" id="reference-copy">Copy full reference</button><button type="button" class="button secondary" id="reference-copy-text">Copy in-text citation</button><button type="button" class="button secondary" id="reference-ris">Export to a reference manager (.ris)</button></div><p id="reference-status" role="status"></p>`);
  const selector=document.querySelector('#reference-style');selector.value=style;
  let formatted;
  const draw=()=>{style=selector.value;const numeric=['ama','vancouver'].includes(style),number=Number(document.querySelector('#reference-number').value),valid=Number.isInteger(number)&&number>=1&&number<=9999;document.querySelector('#reference-number-field').hidden=!numeric;const decision=planSingleReferenceCopy(p,style,{metadata:referenceMetadata.get(p.doi?.toLowerCase()),number:valid?number:1,accessDate:document.querySelector('#reference-access-date').value,readingMedium:document.querySelector('#reference-single-medium').value});formatted=decision.formatted;document.querySelector('#reference-single-medium-field').hidden=!decision.mediumApplicable;document.querySelector('#reference-access-date-field').hidden=!decision.showDate;document.querySelector('#reference-copy-hold').textContent=({medium:'Choose whether you used the printed or online version before copying the full reference.',date:'Enter the date you actually accessed the online source, no later than today.',locator:'No safe DOI or source URL is available. Check the original before copying the online reference.',reference:'This reference needs review before it can be copied.'})[decision.hold]||'';document.querySelector('#reference-style-info').textContent=style==='harvard-ctr'?'Private review: use Reference list Word, PDF or text to confirm source details and conditional profiles. Held references cannot be copied.':style==='harvard'?'Leeds Harvard uses full journal titles and actual access dates for online sources. Check your institution’s variant.':style==='apa'?'APA 7: review title sentence case, proper nouns and abbreviations. Match year letters to your complete assignment.':'Use the named '+referenceStyles[style]+' variant and match numbers to first-citation order. Missing NLM abbreviations are not guessed.';document.querySelector('#reference-copy').disabled=decision.hold!==null;if(numeric&&!valid){formatted.inText='';formatted.notes.push('Enter a reference number from 1 to 9999 before copying an in-text citation.');}const preview=document.querySelector('#reference-preview');preview.replaceChildren();for(const run of formatted.runs){const node=document.createElement(run.italic?'em':'span');node.textContent=run.text;preview.append(node);}const notes=document.querySelector('#reference-notes');notes.replaceChildren();for(const note of formatted.notes){const li=document.createElement('li');li.textContent=note;notes.append(li);}document.querySelector('#reference-copy-text').disabled=!formatted.inText||formatted.canExport===false;document.querySelector('#reference-in-text').textContent=formatted.inText?'In-text citation: '+formatted.inText:'In-text citation unavailable until names are verified.';};
  document.querySelector('#reference-number').oninput=draw;document.querySelector('#reference-access-date').onchange=draw;document.querySelector('#reference-single-medium').onchange=draw;
  selector.onchange=()=>{draw();if(!rememberReferenceStyle(referenceStorage,style))document.querySelector('#reference-status').textContent='Style changed for this visit; this browser could not remember it.';};
  const status=document.querySelector('#reference-status');
  document.querySelector('#reference-copy').onclick=async()=>{try{const kind=await copyFormattedReference(formatted);if(status.isConnected)status.textContent=kind==='rich'?'Reference and checks copied with formatting. Review before submission.':'Reference and checks copied as plain text. Apply italics in your document.';}catch{if(status.isConnected)status.textContent='Clipboard unavailable. Select and copy the reference preview and checks instead.';}};
  document.querySelector('#reference-copy-text').onclick=async()=>{try{if(style==='harvard-ctr')await copyFormattedReference({...formatted,text:formatted.inText,runs:formatted.inTextRuns,notes:[]});else await navigator.clipboard.writeText(formatted.inText);if(status.isConnected)status.textContent='In-text citation copied. Review the publication warnings and resolve same-author/year ambiguity in your complete document.';}catch{if(status.isConnected)status.textContent='Clipboard unavailable. Select and copy the in-text citation in your reference manager.';}};
  document.querySelector('#reference-ris').onclick=()=>exportReferenceDocument([p],style,'ris');draw();
}

function downloadWorkspaceBackup(recovery = false) {
  const now = new Date();
  download(backupFilename(now, recovery || !!sync.invalidPending), workspaceBackup(sync.invalidPending || sync.pending || workspace, now), 'application/json');
  if(editDrafts.size)toast('Workspace backup prepared. Use Download all unsaved text separately to keep your unqueued drafts.');
}
const privacyRequestLabels={access:'Access my personal data',correction:'Correct my personal data',erasure:'Request erasure of personal data',account_closure:'Request help closing my account',restriction:'Restrict use of my personal data',objection:'Object to use of my personal data',portability:'Request a portable copy'};
async function privacyRequests(admin=false,preferredKind=''){
 const signed=!!sync?.account&&sync.mode!=='trial';
 const ownerTools=admin?`<section aria-labelledby="privacy-triage-heading"><h3 id="privacy-triage-heading">Review open requests</h3><div class="field"><label for="privacy-target-filter">Show cases</label><select id="privacy-target-filter"><option value="all">All loaded open cases</option><option value="target">App target today or earlier</option></select></div><p class="subtle">This filter applies only to loaded cases. App response targets are planning aids, not legal deadlines.</p><p id="privacy-triage-summary" class="subtle"></p><div class="button-row"><button class="button secondary" type="button" id="refresh-privacy-pages">Refresh open requests</button><button class="button secondary" type="button" id="purge-privacy">Review deleting expired closed requests</button></div></section>`:'';
 openDialog(`<h2 id="dialog-title">${admin?'Owner privacy inbox':'Privacy requests'}</h2><p>${admin?'Requests are verified through account sign-in. This inbox does not send email or erase learning records. Respond through the support mailbox; close a case only after completing and recording the response.':'You can request account closure, access, correction, erasure, restriction, portability or object to data use. This records your account reference, sign-in email, selected request type and date. No portfolio text or identity documents are requested. Submission does not itself erase records or cancel billing.'}</p><p><a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privacy notice</a> · <a href="mailto:support@physiosidekick.com?subject=PhysioSidekick%20privacy%20request">Email a privacy request instead</a></p><p class="subtle">Do not email patient information, passwords, verification codes or identity documents. If you already have a request reference, include it instead of private records.</p>${!signed?'<p>Sign in for an account-verified request. Email is available without signing in.</p><a class="button" href="'+accountSignInURL('/')+'" target="_top">Sign in</a>':admin?ownerTools:`<form id="privacy-request-form"><div class="field"><label for="privacy-kind">Request type</label><select id="privacy-kind" required><option value="">Choose a request</option>${Object.entries(privacyRequestLabels).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></div><button class="button" type="submit">Submit verified request</button></form><p>For an immediate copy, use Export workspace backup in Your data & privacy. For removal of active learning content, use its confirmed Clear saved learning records control. Those actions do not erase supplier backups or account/eligibility records.</p>`}<p id="privacy-request-status" role="status"></p>${admin&&signed?'<h3 id="privacy-admin-list-heading" tabindex="-1">Loaded open requests</h3><p id="privacy-page-status" role="status" aria-atomic="true"></p>':''}<div id="privacy-request-list"></div>${admin&&signed?'<button class="button secondary" type="button" id="load-more-privacy" hidden>Load more open requests</button>':''}${!admin&&membership().kind==='owner'?'<button class="text-button" id="privacy-owner-inbox">Open owner privacy inbox</button>':''}`);
 const status=document.querySelector('#privacy-request-status'),list=document.querySelector('#privacy-request-list');
 const endpoint=admin?'/api/privacy-admin':'/api/privacy-requests';
 const call=async(method='GET',body)=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);try{const response=await fetch(endpoint,{method,signal:controller.signal,credentials:'same-origin',...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});const data=await response.json();if(!response.ok)throw Error(data.error||'The request could not be confirmed. Email support instead.');return data;}catch(error){if(error.name==='AbortError')throw Error('The request took too long to confirm. Keep any reference and email support instead.');throw error;}finally{clearTimeout(timer);}};
 const requestDetails=r=>`<p>Reference: ${esc(r.id)}<br>Received: ${esc(new Date(r.receivedAt).toLocaleString('en-GB'))}<br>Initial response target: ${esc(r.respondBy)}</p>`;
 const requestTitle=r=>`${esc(privacyRequestLabels[r.kind]||'Privacy request')} · ${esc(r.status==='reviewing'?'In review':r.status)}`;
 const loadUser=async()=>{
  try{const data=await call();if(!list.isConnected)return;list.innerHTML=`<h3>Your most recent requests</h3>${data.requests.length?data.requests.map(r=>`<article class="teaching-summary"><h4>${requestTitle(r)}</h4>${requestDetails(r)}</article>`).join(''):'<p>No requests to show.</p>'}`;}
  catch(e){if(status.isConnected)status.textContent=e.message;}
 };
 if(!admin){
  const picker=document.querySelector('#privacy-kind');if(picker&&Object.hasOwn(privacyRequestLabels,preferredKind))picker.value=preferredKind;
 document.querySelector('#privacy-request-form')?.addEventListener('submit',async e=>{e.preventDefault();const kind=document.querySelector('#privacy-kind').value;if(!kind){status.textContent='Choose a request type.';return;}const button=e.currentTarget.querySelector('button');button.disabled=true;status.textContent='Submitting your request…';try{const data=await call('POST',{kind});if(!status.isConnected)return;status.textContent=`${data.alreadyOpen?'An existing request is already open':'Request recorded'}: ${data.request.id}. Initial response target ${data.request.respondBy}. No automatic email was sent. Email support with this reference if you need to add information.`;await loadUser();}catch(error){if(status.isConnected)status.textContent=error.message;}finally{if(button.isConnected)button.disabled=false;}});
  document.querySelector('#privacy-owner-inbox')?.addEventListener('click',()=>privacyRequests(true));
  if(signed)await loadUser();
  return;
 }
 if(!signed)return;
 const refresh=document.querySelector('#refresh-privacy-pages'),more=document.querySelector('#load-more-privacy');
 const purge=document.querySelector('#purge-privacy'),filter=document.querySelector('#privacy-target-filter');
 const pageStatus=document.querySelector('#privacy-page-status'),summary=document.querySelector('#privacy-triage-summary');
 const heading=document.querySelector('#privacy-admin-list-heading');
 let rows=new Map(),cursor=null,total=0,busy=false,modern=false;
 const isMarker=x=>!!x&&Number.isSafeInteger(x.receivedAt)&&x.receivedAt>=0&&typeof x.id==='string'&&/^privacy_[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(x.id);
 const compare=(a,b)=>a.receivedAt-b.receivedAt || (a.id===b.id?0:a.id<b.id?-1:1);
 const ukDay=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts().map(({type,value})=>[type,value]));return `${parts.year}-${parts.month}-${parts.day}`;};
 const syncOwnerControls=()=>{
  refresh.disabled=purge.disabled=filter.disabled=busy;
  more.disabled=busy;more.hidden=!cursor;
  list.querySelectorAll('[data-privacy-review],[data-privacy-close]').forEach(button=>{button.disabled=busy;});
 };
 const renderOwner=()=>{
  const today=ukDay(),all=[...rows.values()].sort(compare);
  const target=r=>typeof r.respondBy==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.respondBy)&&r.respondBy<=today;
  const due=all.filter(target),visible=filter.value==='target'?due:all;
  summary.textContent=`Showing ${visible.length} of ${rows.size} loaded open requests. ${due.length} loaded ${due.length===1?'case has':'cases have'} an app target today or earlier.`;
  list.innerHTML=visible.length?visible.map(r=>`<article class="teaching-summary" data-owner-privacy-case="${esc(r.id)}"><h4 tabindex="-1">${requestTitle(r)}</h4>${target(r)?'<p class="notice">App target today or earlier</p>':''}${requestDetails(r)}<p>Verified email: ${esc(r.email)}<br>Account reference: ${esc(r.owner)}</p><div class="button-row">${r.status==='reviewing'?'':`<button class="button secondary" type="button" data-privacy-review="${esc(r.id)}">Mark in review</button>`}<button class="button secondary" type="button" data-privacy-close="${esc(r.id)}">Review closing request</button></div></article>`).join(''):`<p>${rows.size?'None of the loaded cases has this app target. Use All loaded open cases or load more if available.':'No open requests to show.'}</p>`;
  list.querySelectorAll('[data-privacy-review]').forEach(button=>button.onclick=async()=>{
   if(busy)return;
   const id=button.dataset.privacyReview;
   busy=true;syncOwnerControls();
   try{
    const data=await call('POST',{id,status:'reviewing'});
    if(!list.isConnected)return;
    if(data.updated!==true)throw Error('The review status could not be confirmed. Refresh before retrying.');
    rows.get(id).status='reviewing';renderOwner();
    if(document.activeElement===document.body||document.activeElement===button)list.querySelector(`[data-owner-privacy-case="${id}"] h4`)?.focus({preventScroll:true});
    status.textContent='Marked in review. No email was sent.';
   }catch(e){if(status.isConnected)status.textContent=e.message;}
   finally{if(list.isConnected){busy=false;syncOwnerControls();}}
  });
  list.querySelectorAll('[data-privacy-close]').forEach(button=>button.onclick=()=>{
   if(busy)return;
   const id=button.dataset.privacyClose;
   openDialog('<h2 id="dialog-title">Close this privacy request?</h2><p>Only close after you have responded and recorded the outcome. Closing this register entry does not send email, erase workspace data, or cancel subscriptions. A minimal closed record is retained for three years.</p><button class="button" id="confirm-privacy-close">Response completed — close request</button>');
   document.querySelector('#confirm-privacy-close').onclick=async e=>{const control=e.currentTarget;control.disabled=true;try{await call('POST',{id,status:'closed'});privacyRequests(true);}catch(error){toast(error.message);control.disabled=false;}};
  });
  syncOwnerControls();
 };
 const loadOwner=async(append=false)=>{
  if(busy||append&&!cursor)return;
  const requested=append?cursor:null;
  busy=true;syncOwnerControls();
  pageStatus.textContent=append?'Loading more open requests…':'Loading open requests…';
  try{
   const data=append?await call('POST',{action:'list',cursor:requested}):await call();
   if(!list.isConnected)return;
   if(!Array.isArray(data.requests)||!Number.isSafeInteger(data.totalOpen)||data.totalOpen<0||
      data.requests.some(record=>!isMarker(record)||!['received','reviewing'].includes(record.status)))throw Error('The register page could not be confirmed.');
   const hasCursorField=Object.hasOwn(data,'nextCursor'),next=hasCursorField?data.nextCursor:null;
   if(next!==null&&(!isMarker(next)||next.id!==data.requests.at(-1)?.id||next.receivedAt!==data.requests.at(-1)?.receivedAt||requested&&compare(next,requested)<=0)){
    throw Error('The next page could not be confirmed.');
   }
   const merged=append?new Map(rows):new Map();
   let added=0;
   for(const r of data.requests){if(!merged.has(r.id)){merged.set(r.id,{...r});added++;}}
   if(append && next && added===0)throw Error('The next page did not add any open requests.');
   const returnFocus=append&&!next&&document.activeElement===more;
   rows=merged;cursor=next;total=data.totalOpen;modern=hasCursorField;
   pageStatus.textContent=`${rows.size} loaded · ${total} open at last refresh.${!cursor&&rows.size<total?(modern?' The register may have changed; refresh to recheck from the oldest case.':' This version only shows the first page; more open requests are not shown.'):' Oldest received first.'}`;
   renderOwner();
   if(returnFocus)heading.focus({preventScroll:true});
  }catch{
   if(list.isConnected)pageStatus.textContent=append?'More requests could not be confirmed. Previously loaded cases are kept. Retry or refresh.':'The register could not be refreshed. Previously loaded cases, if any, are kept.';
  }finally{if(list.isConnected){busy=false;syncOwnerControls();}}
 };
 filter.onchange=renderOwner;
 more.onclick=()=>loadOwner(true);
 refresh.onclick=()=>loadOwner();
 purge.onclick=()=>{openDialog('<h2 id="dialog-title">Delete expired privacy-register records?</h2><p>Permanently delete only records closed more than three years ago. Open and recently closed requests are kept. This does not erase learning records or emails.</p><button class="danger-button" id="confirm-privacy-purge">Delete expired register records</button>');document.querySelector('#confirm-privacy-purge').onclick=async e=>{const control=e.currentTarget;control.disabled=true;try{const data=await call('POST',{action:'purge_expired'});await privacyRequests(true);toast(`${data.removed} expired privacy-register records deleted.`);}catch(error){toast(error.message);control.disabled=false;}};};
 await loadOwner();
}

function trialPrivacy() {
  openDialog(`<span class="eyebrow">BROWSER TRIAL</span><h2 id="dialog-title">Backups & trial privacy</h2><p>Trial papers, appraisals, teaching plans, revision sets and reflections are kept only in this tab’s session storage. They are not uploaded to an account. Reloading this tab can retain them; closing it or clearing browser data can lose them. Export a backup before leaving. Do not enter patient-identifiable information.</p><p>Live research queries and paper lookups still contact the app server and external research providers. Exports and reports are generated on this device. This is a product trial with draft learning content, not a clinical service.</p><div class="button-row"><button class="button" id="trial-export">Export workspace backup</button><button class="button secondary" id="trial-import">Import a backup</button><input id="trial-file" type="file" accept="application/json,.json" class="file-input"></div><p id="trial-import-status" role="status"></p><h3>Clear this trial</h3><p>Export first if you want to keep it. Clearing removes the trial’s active records in this tab; downloaded copies remain.</p><button class="danger-button" id="trial-clear" ${sync.status !== 'saved' || sync.pending || sync.invalidPending ? 'disabled' : ''}>Review clearing trial records</button>`);
  document.querySelector('#trial-export').onclick=()=>downloadWorkspaceBackup();
  document.querySelector('#trial-import').onclick=()=>document.querySelector('#trial-file').click();
  document.querySelector('#trial-file').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try { if(file.size>backupLimit)throw new Error('Use a backup no larger than 4 MB.'); reviewImport(parseWorkspaceBackup(await file.text())); }
    catch(error){document.querySelector('#trial-import-status').textContent=`Import not started: ${error.message}`;}
  };
  document.querySelector('#trial-clear').onclick=()=>{
    if(hasOpenDraft()){toast('Save or cancel your open draft before clearing.');return;}
    const confirmation={revision:sync.revision,sequence:sync.sequence};
    openDialog('<h2 id="dialog-title">Clear this browser trial?</h2><p>All saved learning records in this tab’s trial will be removed. Export a backup first if you want to keep them. Your account records are unaffected.</p><button class="button secondary" id="keep-trial">Keep my trial</button><button class="danger-button" id="confirm-trial-clear">Clear trial records</button><p id="trial-clear-status" role="status"></p>');
    document.querySelector('#keep-trial').onclick=trialPrivacy;
    document.querySelector('#confirm-trial-clear').onclick=async()=>{
      const ok=await sync.replaceRecords('clear',confirmation);
      if(ok){resetOpenRecords();dialog.close();render();toast('Trial records cleared in this tab.');}
      else if(document.querySelector('#trial-clear-status'))document.querySelector('#trial-clear-status').textContent='Clearing was not confirmed. Keep your backup and retry after the save status settles.';
    };
  };
}
function startTrial() {
  if(sync?.account || !sync?.signInRequired)return;
  try {
    const storage=window.sessionStorage;
    const probe='physiosidekick.trial.storage-check';storage.setItem(probe,'ok');storage.removeItem(probe);
    resetOpenRecords();
    sync=new TrialWorkspaceSync({storage,onData:receiveWorkspace,onStatus:syncStatus});
    syncStatus(sync);sync.init();
  } catch { toast('This browser cannot store a trial in this tab. Enable browser storage or sign in; no account data has been changed.'); }
}
function privacy() {
  if (sync?.mode === 'trial') { trialPrivacy(); return; }
  openDialog(`<span class="eyebrow">YOUR ACCOUNT WORKSPACE</span><h2 id="dialog-title">Your data & privacy</h2><p>Your papers, notes, saved searches, appraisals, teaching plans, revision sets and reflections are stored in the app’s account database, tied to your signed-in identity. The app keeps an account-specific device copy of pending changes so interrupted saves can be recovered.</p><p>For account saving, open PhysioSidekick on your iPhone or Mac and sign in with the same account. Data loads when you open the app; “Refresh from account” fetches newer changes. This is not live simultaneous editing.</p><p>Research keywords pass through the app server to Europe PMC, with PubMed (NCBI) as a backup. If the hosted connection fails, your browser can request Europe PMC directly without account cookies or identity. Problem-report text is prepared on this device for you to review and copy or download; it is not automatically submitted or stored in the account database. Publication metadata may be cached for five minutes. Opening a missing abstract can request that paper’s PMID from PubMed; a retrieved abstract and its source are kept when you save the paper. Your account identity is not forwarded to either research service. External resources use their own privacy policies. The app uses device fonts without requesting an external font service. Keep identifiable patient information out of this educational prototype.</p><div class="button-row"><button class="button" id="export-workspace">${icon('download')}Export workspace backup</button><button class="button secondary" id="choose-backup" type="button">Import a backup</button><input id="import-workspace" type="file" accept="application/json,.json" class="file-input"></div><p class="subtle" style="margin-top:15px">Import accepts a backup file up to 4 MB and a validated workspace up to the 2 MB account limit. It shows a summary before combining records, including pending device edits. It does not replace the account workspace. Conflicting notes are kept together and conflicting reflections become separate entries.</p>${sync?.pending ? '<div class="notice">This device has changes not yet confirmed by the account server. The export includes your current version.</div>' : ''}<p>${accountMode()==='multi'?'<button class="text-button" id="privacy-account-settings">Account settings & sign out</button>':'<a href="/signout-with-chatgpt?return_to=%2F" target="_top">Sign out of this app</a>'}</p>`);
  document.querySelector('#privacy-account-settings')?.addEventListener('click',accountDialog);
  document.querySelector('#export-workspace').onclick = () => downloadWorkspaceBackup();
  const section = document.createElement('section');
  section.innerHTML = `<h3>Clear saved learning records</h3><p>Remove all papers, notes, searches, appraisals, CPD reflections, teaching plans and revision sets from the active account workspace. Export a backup first if you want to keep a copy.</p><p>Clearing records does not close your PhysioSidekick account or any platform account, or erase supplier logs, provider backups, downloaded files or copies on other devices. A revision marker remains to prevent older tabs silently restoring cleared records. For a wider erasure or account-closure request, use Privacy requests or email support. Supplier backup/log expiry still requires confirmation; see the privacy notice.</p><button class="danger-button" id="clear-records" ${!sync?.account || sync.status !== 'saved' || sync.pending || sync.invalidPending ? 'disabled' : ''}>Review clearing all records</button><p class="subtle">Wait for Account saved and save or cancel open drafts before clearing. Close older tabs and refresh other devices afterwards. An explicit backup import or conflict merge can restore removed records.</p>`;
  document.querySelector('.dialog-body').append(section);
  const rights=document.createElement('button');rights.className='button secondary';rights.textContent='Privacy requests';rights.onclick=()=>privacyRequests();section.before(rights);
  document.querySelector('#clear-records').onclick = reviewClearRecords;
  document.querySelector('#choose-backup').onclick=()=>document.querySelector('#import-workspace').click();
  document.querySelector('#import-workspace').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try { if (file.size > backupLimit) throw new Error('Use a workspace export file no larger than 4 MB.'); reviewImport(parseWorkspaceBackup(await file.text()), false); }
    catch (error) { toast(`Import not started: ${error.message}`); }
  };
}
function resetOpenRecords() {
  clearOpenAlexState();
  teachingDurationDrafts.clear();editDrafts.clear();draftReviewFocus='';
  libraryFilter=libraryCollection='';libraryUnfiled=false;librarySort='saved';libraryProgress='';quizFinished=false;quizIndex=0;quizAnswered=false;
  workspaceQuery='';workspaceType='all';workspaceResultReturn=null;
  updateEditorDrafts();
  problemReportDraft=emptyProblemReport();
  activeAppraisal = null; activeTeaching = null; activeStudy = null; studyDraft = null; studyPractice = null;
  reflectionDraft = null; reflectionEditing = null; cpdFormOpen = false; workspaceFocus = null; workspaceMatches = [];
}
function hasOpenDraft() { return cpdFormOpen || studyDraft?.dirty || teachingDurationDrafts.size>0 || editDrafts.size>0; }
function reviewClearRecords() {
  if(hasOpenDraft()){toast('Save or discard your open drafts before clearing records.');return;}
  if (!sync?.account || sync.status !== 'saved' || sync.pending || sync.invalidPending) { toast('Wait for Account saved before clearing records.'); return; }
  const confirmation = { revision: sync.revision, sequence: sync.sequence };
  openDialog(`<h2 id="dialog-title">Clear all saved learning records?</h2><p>This clears <strong>${workspace.saved.length} papers, ${workspace.searches.length} searches, ${workspace.appraisals.length} appraisals, ${workspace.reflections.length} reflections, ${workspace.teachingPlans.length} teaching plans and ${workspace.studySets.length} revision sets</strong>, including their notes and cards.</p><p>There is no undo button. Download a workspace backup before proceeding if you may need these records again. Other devices and downloaded backups need separate attention.</p><div class="field"><label for="clear-confirmation">Type CLEAR to confirm</label><input id="clear-confirmation" autocomplete="off" spellcheck="false"></div><p id="clear-status" role="status"></p><div class="button-row"><button class="danger-button" id="confirm-clear" disabled>Clear all records</button><button class="button secondary" id="cancel-clear">Keep my records</button></div>`);
  const input = document.querySelector('#clear-confirmation'), button = document.querySelector('#confirm-clear');
  input.oninput = () => { button.disabled = input.value !== 'CLEAR'; };
  document.querySelector('#cancel-clear').onclick = privacy;
  button.onclick = async () => {
    if (input.value !== 'CLEAR') return;
    button.disabled = true; input.disabled = true; document.querySelector('#cancel-clear').disabled = true;
    document.querySelector('#clear-status').textContent = 'Clearing account records…';
    const ok = await sync.replaceRecords('clear', confirmation);
    if (!ok) { if (document.querySelector('#clear-status')) document.querySelector('#clear-status').textContent = 'Clearing was not confirmed. Close this window and refresh your account before reviewing again. Your device version has been kept.'; return; }
    resetOpenRecords(); legacyWorkspace = null;
    controller?.abort(); requestNumber++; searchState = {term:'',papers:[],total:0,nextCursor:'*',error:'',searched:false,loading:false};
    paperMap.clear(); abstractErrors.clear(); dialog.close(); navigate('home');
    toast(sync.cacheFailed ? 'Account records cleared. This browser could not confirm local cleanup; clear its site data separately.' : 'Saved learning records cleared. Refresh your other devices.');
  };
}
function reviewImport(data, legacy = false) {
  if (hasOpenDraft()) { toast('Save or cancel your draft, or restore the saved teaching duration before importing records.'); return; }
  if(!isPlus()){const violation=freeWorkspaceViolation(mergeWorkspaces(workspace,data),workspace);if(violation){showUpgrade(violation+' Your original backup has not been changed.');return;}}
  openDialog(`<span class="eyebrow">REVIEW IMPORT</span><h2 id="dialog-title">${sync.mode === 'trial' ? 'Import records into this trial' : 'Bring your records into your account'}</h2><p>This ${legacy ? 'browser' : 'backup'} contains <strong>${data.saved.length} papers, ${data.reflections.length} reflections and ${data.searches.length} searches and ${data.appraisals.length} appraisals and ${data.teachingPlans.length} teaching plans and ${data.studySets.length} study sets</strong>.</p><p>These will be combined with ${sync.mode === 'trial' ? 'this tab’s trial records' : 'your account records'}. Duplicate papers stay as one paper; different notes are kept together. Conflicting reflections, appraisals, teaching plans and study sets become separate entries. Different collection names are recorded in the paper’s notes.</p><p>The original ${legacy ? 'browser records' : 'backup file'} will remain intact. Imports may restore a record you previously removed from the account.</p><button class="button" id="confirm-import" ${!sync?.account || sync?.inflight ? 'disabled' : ''}>${sync.mode === 'trial' ? 'Combine with trial records' : 'Combine with my account records'}</button>`);
  document.querySelector('#confirm-import').onclick = async () => { dialog.close(); await sync.combine(data, true, legacy);  };
}
function syncStatus(state) {
  updateAutosaveCues(state);
  main.inert = state.recoveryRequired === true;
  document.querySelectorAll('[data-note],[data-collection]').forEach(el => { el.readOnly = state.status === 'loading' || state.combining; });
  const labels = { loading: 'Connecting…', saved: 'Account saved', pending: 'Changes pending', saving: 'Saving…', offline: 'Save interrupted', conflict: 'Changes need review', unavailable: 'Account unavailable', error: 'Save needs attention', capacity:'Capacity reached — changes pending' };
  document.querySelector('#sync-status').textContent = state.mode === 'trial' ? ({saved:'Trial saved in this tab',pending:'Trial changes pending',saving:'Saving trial…',loading:'Loading trial…',offline:'Trial save interrupted',unavailable:'Trial storage unavailable'}[state.status] || labels[state.status]) : state.signInRequired ? 'Choose how to save' : labels[state.status] || state.status;
  const saveControl=document.querySelector('#sync-status');
  saveControl.setAttribute('aria-label',saveControl.textContent+'. Open saving details');
  saveControl.dataset.saved=String(state.status==='saved'&&state.mode!=='trial');
  const banner = document.querySelector('#sync-banner');
  let html = '';
  if (state.status === 'unavailable') html = `<div class="notice ${state.signInRequired ? '' : 'error'}">${state.signInRequired ? 'Browse freely. Sign in to save across devices, or start a trial in this tab.' : esc(state.error) + ' No account records are shown until your identity is confirmed.'} ${state.signInRequired ? '<button class="button secondary" id="start-trial">Try without an account</button><p>Trial work stays in this browser tab. Export a backup before closing it; it does not sync or upload to an account.</p>' : ''} <a href="${accountSignInURL('/')}" target="_top">Sign in</a> <button class="text-button" id="retry-account">Retry connection</button></div>`;
  else if (state.status === 'conflict') html = `<div class="notice error">${esc(state.error)} <button class="text-button" id="review-conflict">Review recovery options</button></div>`;
  else if (state.cacheReadBlocked) html = `<div class="notice error">${esc(state.error)} <button class="text-button" id="retry-account">Retry device storage check</button></div>`;
  else if(state.status==='capacity')html=`<div class="notice error" role="status">${esc(state.error)} <button class="button secondary" id="capacity-backup">Backups & privacy</button></div>`;
  else if (['offline', 'error'].includes(state.status)) html = `<div class="notice error">${esc(state.error)} ${state.invalidPending ? '<button class="text-button" id="review-invalid-copy">Review recovery options</button>' : '<button class="text-button" id="retry-account">Retry saving</button>'}</div>`;
  else if (state.needsImport) html = '<div class="notice">You have records saved by an earlier version in this browser. <button class="text-button" id="review-local-import">Review and import them</button></div>';
  if(state.mode!=='trial'&&state.account){
    const usage=workspaceCapacity(state.pending||workspace);
    if(usage.level!=='normal'&&state.status!=='capacity')html+=`<div class="notice" role="status">Workspace storage: ${usage.percent}% of the normal account capacity (${usage.bytes.toLocaleString('en-GB')} of ${usage.limit.toLocaleString('en-GB')} bytes). ${usage.level==='full'?'Existing larger records can be edited without growth. New work may need more room.':'Export a backup and plan room for future learning.'} <button class="text-button" id="capacity-backup">Backups & privacy</button></div>`;
  }
  if(state.signInRequired)html+='<p class="notice">Account saving uses your sign-in identity and learning records. <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Read the privacy notice</a>. No card or payment is required to browse or start the no-card trial.</p>';
  if (state.cacheFailed) html += '<div class="notice error">This browser cannot retain a recovery copy. Export your workspace if account saving is interrupted.</div>';
  if (state.mode === 'trial') html = '<div class="notice"><strong>Browser trial</strong> · Work is saved only in this tab, including across reloads. Closing the tab, clearing browser data or using another device can lose it. Export a workspace backup to keep it. No trial records are uploaded to an account. <a href="'+accountSignInURL('/')+'" target="_top">Sign in for account saving</a>; use backup import if you later want to transfer your trial.</div>' + html;
  banner.innerHTML = html;
  document.querySelector('#capacity-backup')?.addEventListener('click',privacy);
  document.querySelector('#start-trial')?.addEventListener('click', startTrial);
  document.querySelector('#review-local-import')?.addEventListener('click', () => reviewImport(legacyWorkspace, true));
  document.querySelector('#review-conflict')?.addEventListener('click', conflictDialog);
  document.querySelector('#review-invalid-copy')?.addEventListener('click', conflictDialog);
  document.querySelector('#retry-account')?.addEventListener('click', () => {if(state.cacheReadBlocked)return state.init();if(state.account&&!state.pending&&hasOpenDraft()){toast('Save or discard your drafts before refreshing account records. Download unsaved text first if needed.');return;}return state.account ? state.pending ? state.flush() : state.refresh() : state.init();});
  if (state.account) document.querySelector('.profile strong').textContent = state.account.name;
}
function conflictDialog() {
  openDialog(`<h2 id="dialog-title">Keep both versions safe</h2><p>${sync.invalidPending ? 'A device copy could not be validated. Editing is paused to keep it safe. Export the original, then import a corrected workspace backup or explicitly load the account version.' : 'Your device has pending changes and the account has a newer version. No automatic overwrite has taken place.'}</p><p>You can combine both sets of records. Different notes are kept together and different versions of reflections, appraisals, teaching plans and study sets become separate entries. Removed records may return during a merge.</p><div class="button-row"><button class="button" id="merge-conflict" ${sync.invalidPending ? 'disabled' : ''}>Combine both versions</button><button class="button secondary" id="export-pending">Export this device’s version</button>${sync.invalidPending ? '<button class="button secondary" id="import-corrected">Import corrected backup</button>' : ''}</div>`);
  document.querySelector('#merge-conflict').onclick = async () => { if (hasOpenDraft()) { toast('Save or cancel your open draft before combining records.'); return; } dialog.close(); await sync.combine(); };
  document.querySelector('#import-corrected')?.addEventListener('click', privacy);
  document.querySelector('#export-pending').onclick = () => downloadWorkspaceBackup(true);
  const button = document.createElement('button'); button.className = 'danger-button'; button.textContent = 'Review discarding this device’s changes';
  document.querySelector('.dialog-body').append(button);
  button.onclick = () => {
    const confirmation = {revision:sync.revision,sequence:sync.sequence};
    if (hasOpenDraft()) { toast('Save or cancel your open draft before discarding device changes.'); return; }
    openDialog('<h2 id="dialog-title">Use the account version instead?</h2><p>This discards this device’s pending or invalid changes after the account version loads successfully. Export this device’s version first if you want to keep it. The account records will not be overwritten.</p><button class="button secondary" id="cancel-discard">Keep reviewing</button><button class="danger-button" id="confirm-discard">Discard device changes and load account</button><p id="discard-status" role="status"></p>');
    document.querySelector('#cancel-discard').onclick = conflictDialog;
    document.querySelector('#confirm-discard').onclick = async e => {
      e.currentTarget.disabled = true;
      const ok = await sync.replaceRecords('account',confirmation);
      if(ok){resetOpenRecords();dialog.close();render();toast('Account version loaded. Device changes discarded.');}
      else if(document.querySelector('#discard-status')) document.querySelector('#discard-status').textContent = 'The account version was not loaded. Your device changes remain; close this window and review recovery again.';
    };
  };
}
function syncDialog() {
  if (sync.mode === 'trial') { openDialog('<h2 id="dialog-title">Your browser trial</h2><p>Your work is saved in this tab’s session storage, not an account. It can survive a reload here, but closing the tab or clearing browser data can lose it. It does not sync to another device.</p><p>Export a backup before leaving. Signing in does not automatically upload or merge trial records; review and import your backup when signed in.</p><button class="button" id="trial-backups">Backups & trial privacy</button>'); document.querySelector('#trial-backups').onclick=privacy; return; }
  openDialog(`<h2 id="dialog-title">Account saving</h2><p><strong>${esc(document.querySelector('#sync-status').textContent)}</strong>${sync.updatedAt ? ` · last confirmed ${esc(new Date(sync.updatedAt).toLocaleString('en-GB'))}` : ''}</p><p>Changes save automatically after a short pause. Open PhysioSidekick with the same account on another device, then refresh its account copy.</p><div class="button-row"><button class="button" id="refresh-account" ${!sync.account || sync.inflight ? 'disabled' : ''}>${sync.pending ? 'Retry pending save' : 'Refresh from account'}</button><button class="button secondary" id="account-privacy">Backups & privacy</button></div>`);
  document.querySelector('#refresh-account').onclick = async () => { dialog.close(); if (sync.status === 'conflict') conflictDialog(); else if (sync.pending) await sync.flush(); else if (!hasOpenDraft()) await sync.refresh(); else toast('Save or cancel your draft, or restore the saved teaching duration before refreshing account records.'); };
  document.querySelector('#account-privacy').onclick = privacy;
}
async function accountRequest(path, body) {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: { accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'The account request could not be completed.');
  return data;
}
function accountSessionExpiry(info) {
  return info?.session?.expiresAt ? new Date(info.session.expiresAt).toLocaleString('en-GB') : 'Unknown';
}
async function accountDialog() {
  let info;
  try { info = await loadAccount(); } catch { info = { mode: 'single' }; }
  if (info.mode !== 'multi') {
    const preview = info.preview === true;
    openDialog(`<h2 id="dialog-title">Account</h2><p>${preview ? 'This private preview uses the fixed owner identity.' : 'This deployment uses platform sign-in.'} Individual PhysioSidekick accounts are not enabled here.</p><p class="subtle">Workspace identity: ${esc(sync?.account?.id || 'not connected')}</p><div class="button-row"><button class="button secondary" id="account-sync">Account saving status</button>${preview ? '<a class="button secondary" href="/__preview/logout">Sign out of preview</a>' : ''}</div>`);
    document.querySelector('#account-sync').onclick = syncDialog;
    return;
  }
  if (!info.account) {
    openDialog(`<h2 id="dialog-title">Sign in to your account</h2><p>Your account session has ended or you have not signed in. Use your invite-only preview account to continue.</p><a class="button" href="${accountSignInURL('/')}">Sign in</a>`);
    return;
  }
  const account = info.account;
  openDialog(`<h2 id="dialog-title">Your account</h2><p><strong>${esc(account.name)}</strong><br>${esc(account.email)} · ${account.role === 'owner' ? 'Preview owner' : 'Reviewer'}</p><p class="subtle">Session expires ${esc(accountSessionExpiry(info))}. Sessions last up to seven days; signing out revokes this session.</p><div class="button-row"><button class="button secondary" id="account-export">Export account data</button><button class="button secondary" id="account-password">Change password</button><button class="button secondary" id="account-sync">Account saving status</button></div>
<p class="subtle">Account export contains confirmed server records, not unsaved text or pending device changes. Use Your data &amp; privacy to keep a device copy.</p>
<p id="account-export-status" role="status"></p>
<h3>Security &amp; recovery</h3>
<p>Keep your account password and recovery credentials secure.</p>
${info.preview && account.role === 'owner' && account.id === 'preview-owner' ? `
<div class="button-row">
<a class="button secondary" id="account-recovery-setup" href="/__preview/account/recovery-setup">Generate emergency recovery code</a>
<a class="button secondary" id="account-recovery-email" href="/__preview/account/recovery-email">Email me a recovery code</a>
</div>
<p class="subtle">Generating a new emergency code replaces the previous one. Changing or resetting your password invalidates existing recovery codes. Store your emergency code securely.</p>
<p class="subtle">Email recovery codes expire after 15 minutes.</p>
` : '<p class="subtle">If you cannot access your account, contact the preview owner.</p>'}
<h3>Sign out</h3><p>Signing out revokes this browser session. The private preview gate stays signed in on this device.</p><button class="button secondary" id="account-signout">Sign out of this account</button><h3>Close your account</h3><p>Closing removes your workspace and account rows. Export first. Billing records are reviewed separately; closing is not cancellation. This does not erase supplier backups or downloaded copies.</p><button class="danger-button" id="account-delete">Review closing my account</button>${account.role === 'owner' ? `<h3>Invite a reviewer</h3><p>Registration is invite-only. The code is shown once; share the link privately. Reviewer accounts cannot see your workspace or the owner inbox.</p><form id="invite-form"><div class="field"><label for="invite-email">Email (optional)</label><input id="invite-email" type="email" autocomplete="email" maxlength="254" placeholder="Restrict the invite to one email"></div><div class="field"><label for="invite-hours">Invite lifetime</label><select id="invite-hours"><option value="24">24 hours</option><option value="72" selected>3 days</option><option value="168">7 days</option></select></div><button class="button" type="submit">Create invite</button></form><p id="invite-status" role="status"></p><div id="invite-list"></div><div id="account-list"></div>` : ''}`);
  document.querySelector('#account-sync').onclick = syncDialog;
  document.querySelector('#account-export').onclick = async event => {
    const button=event.currentTarget,status=document.querySelector('#account-export-status');
    button.disabled=true;status.textContent='Preparing your account export…';
    try {
      const data = await accountRequest('/api/account/export');
      if (!button.isConnected || !dialog.open) return;
      if (data.account?.id !== account.id) throw new Error('The signed-in account changed. Reopen Account settings to export.');
      download(`physiosidekick-account-${new Date().toISOString().slice(0,10)}.json`, JSON.stringify(data, null, 2), 'application/json');
      status.textContent = data.privacyRequestsTruncated
        ? 'Download requested. It includes the latest 100 privacy requests. Contact privacy support if you need earlier entries.'
        : 'Download requested. Check your browser downloads.';
    } catch (error) { if(status.isConnected)status.textContent=error.message; }
    finally { if(button.isConnected)button.disabled=false; }
  };
  document.querySelector('#account-password').onclick = accountPasswordDialog;
  for (const id of ['account-recovery-setup', 'account-recovery-email']) {
    const link = document.querySelector('#' + id);
    if (link) link.addEventListener('click', event => {
      if (hasOpenDraft() || sync?.pending || sync?.invalidPending || sync?.status !== 'saved' || sync?.combining || sync?.replacing) {
        event.preventDefault();
        toast('Save or cancel open drafts and wait for Account saved before opening recovery settings.');
      }
    });
  }

  document.querySelector('#account-signout').onclick = async () => {
    if(hasOpenDraft()||((sync?.pending||sync?.invalidPending)&&sync?.cacheFailed)){toast('Keep or discard your open drafts and export unsaved device changes before signing out.');return;}
    const button = document.querySelector('#account-signout');
    button.disabled = true;
    try { await accountLogout(); location.assign('/__preview/account/login'); }
    catch (error) { toast(error.message); button.disabled = false; }
  };
  document.querySelector('#account-delete').onclick = accountDeleteDialog;
  if (account.role === 'owner') { accountInvites(); accountUsers(account.id); }
}
async function accountInvites() {
  const form = document.querySelector('#invite-form');
  const status = document.querySelector('#invite-status');
  const list = document.querySelector('#invite-list');
  if (!form || !status || !list) return;
  const load = async () => {
    try {
      const data = await accountRequest('/api/account/invites');
      if (!list.isConnected) return;
      list.innerHTML = `<h4>Open invites</h4>${data.invites.length ? data.invites.map(invite => `<article class="teaching-summary"><p><strong>${esc(invite.email || 'Any email')}</strong><br>Expires ${esc(new Date(invite.expiresAt).toLocaleString('en-GB'))}</p><button class="text-button" data-revoke-invite="${esc(invite.id)}">Revoke invite</button></article>`).join('') : '<p>No open invites.</p>'}`;
      list.querySelectorAll('[data-revoke-invite]').forEach(button => {
        button.onclick = async () => {
          button.disabled = true;
          try { await accountRequest('/api/account/invites/revoke', { id: button.dataset.revokeInvite }); toast('Invite revoked.'); await load(); }
          catch (error) { if (button.isConnected) { button.disabled = false; status.textContent = error.message; } }
        };
      });
    } catch (error) { if (status.isConnected) status.textContent = error.message; }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = 'Creating invite…';
    try {
      const data = await accountRequest('/api/account/invites', { email: document.querySelector('#invite-email').value.trim(), expiresInHours: Number(document.querySelector('#invite-hours').value) });
      const link = `${location.origin}${data.invite.registerPath}`;
      status.innerHTML = `Invite created. Share this link privately:<br><input id="invite-link" readonly value="${esc(link)}"><button class="button secondary" id="copy-invite" type="button">Copy invite link</button>`;
      document.querySelector('#copy-invite').onclick = async () => {
        try { await navigator.clipboard.writeText(link); toast('Invite link copied.'); }
        catch { const input = document.querySelector('#invite-link'); input?.select(); toast('Select the invite link and copy it.'); }
      };
      await load();
    } catch (error) { if (status.isConnected) status.textContent = error.message; }
    finally { if (button.isConnected) button.disabled = false; }
  };
  await load();
}
async function accountUsers(currentId) {
  const list = document.querySelector('#account-list');
  if (!list) return;
  const load = async () => {
    try {
      const data = await accountRequest('/api/account/accounts');
      if (!list.isConnected) return;
      const others = data.accounts.filter(account => account.id !== currentId);
      list.innerHTML = `<h4>Reviewer accounts</h4>${others.length ? others.map(account => `<article class="teaching-summary"><p><strong>${esc(account.name)}</strong><br>${esc(account.email)} · ${account.disabledAt ? 'Disabled' : 'Active'}</p><div class="button-row"><button class="text-button" data-toggle-account="${esc(account.id)}" data-disabled="${account.disabledAt ? 'true' : 'false'}">${account.disabledAt ? 'Enable reviewer' : 'Disable reviewer'}</button><button class="text-button" data-remove-account="${esc(account.id)}">Remove reviewer</button></div></article>`).join('') : '<p>No reviewer accounts yet. Create an invite above.</p>'}`;
      list.querySelectorAll('[data-toggle-account]').forEach(button => {
        button.onclick = async () => {
          const currentlyDisabled = button.dataset.disabled === 'true';
          button.disabled = true;
          try {
            await accountRequest('/api/account/admin/disable', { accountId: button.dataset.toggleAccount, disabled: !currentlyDisabled });
            toast(currentlyDisabled ? 'Reviewer enabled.' : 'Reviewer disabled and signed out.');
            await load();
          } catch (error) { toast(error.message); if (button.isConnected) button.disabled = false; }
        };
      });
      list.querySelectorAll('[data-remove-account]').forEach(button => {
        button.onclick = () => accountRemoveDialog(button.dataset.removeAccount);
      });
    } catch (error) { if (list.isConnected) list.innerHTML = `<p>${esc(error.message)}</p>`; }
  };
  await load();
}
function accountRemoveDialog(accountId) {
  openDialog(`<h2 id="dialog-title">Remove reviewer account?</h2><p>This permanently removes the reviewer's workspace, account, sessions and membership row. Ask them to export first. It cannot be undone. Accounts with linked billing need separate review before removal.</p><div class="field"><label for="remove-confirm">Type DELETE to confirm</label><input id="remove-confirm" type="text" autocomplete="off" required></div><button class="danger-button" id="remove-account">Permanently remove account</button><p id="remove-status" role="status"></p>`);
  document.querySelector('#remove-account').onclick = async () => {
    const status = document.querySelector('#remove-status');
    const confirm = document.querySelector('#remove-confirm').value;
    if (confirm !== 'DELETE') { status.textContent = 'Type DELETE exactly to confirm.'; return; }
    const button = document.querySelector('#remove-account');
    button.disabled = true;
    status.textContent = 'Removing account…';
    try {
      await accountRequest('/api/account/admin/delete', { accountId, confirm });
      toast('Reviewer account removed.');
      await accountDialog();
    } catch (error) { if (status.isConnected) status.textContent = error.message; button.disabled = false; }
  };
}
function accountPasswordDialog() {
  openDialog(`<h2 id="dialog-title">Change password</h2><p>Use at least 12 characters. Changing the password signs out other sessions and rotates this one.</p><form id="password-form"><div class="field"><label for="current-password">Current password</label><input id="current-password" type="password" autocomplete="current-password" required></div><div class="field"><label for="new-password">New password</label><input id="new-password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></div><div class="field"><label for="confirm-password">Confirm new password</label><input id="confirm-password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></div><button class="button" type="submit">Update password</button></form><p id="password-status" role="status"></p>`);
  document.querySelector('#password-form').onsubmit = async event => {
    event.preventDefault();
    const status = document.querySelector('#password-status');
    const currentPassword = document.querySelector('#current-password').value;
    const newPassword = document.querySelector('#new-password').value;
    if (newPassword !== document.querySelector('#confirm-password').value) { status.textContent = 'The new passwords did not match.'; return; }
    const button = event.currentTarget.querySelector('button');
    button.disabled = true;
    status.textContent = 'Updating password…';
    try { await accountRequest('/api/account/password', { currentPassword, newPassword }); toast('Password updated. Other sessions were signed out.'); await accountDialog(); }
    catch (error) { if (status.isConnected) status.textContent = error.message; button.disabled = false; }
  };
}
function accountDeleteDialog() {
  if(hasOpenDraft()||sync?.pending||sync?.invalidPending){toast('Keep or discard your pending changes before closing the account.');return;}
  openDialog(`<h2 id="dialog-title">Close your account?</h2><p>This removes your workspace, account, sessions and membership row. It cannot be undone. Export your account data first. Supplier backups and downloaded copies are outside this action. Accounts with linked billing need a separate review; this does not cancel a subscription.</p><div class="field"><label for="delete-password">Password</label><input id="delete-password" type="password" autocomplete="current-password" required></div><div class="field"><label for="delete-confirm">Type DELETE to confirm</label><input id="delete-confirm" type="text" autocomplete="off" required></div><button class="danger-button" id="delete-account">Permanently close my account</button><p id="delete-status" role="status"></p><button class="button secondary" id="request-closure-help" type="button">Request help closing my account</button>`);
  document.querySelector('#request-closure-help').onclick=()=>privacyRequests(false,'account_closure');
  document.querySelector('#delete-account').onclick = async () => {
    const status = document.querySelector('#delete-status');
    const password = document.querySelector('#delete-password').value;
    const confirm = document.querySelector('#delete-confirm').value;
    if (confirm !== 'DELETE') { status.textContent = 'Type DELETE exactly to confirm.'; return; }
    const button = document.querySelector('#delete-account');
    button.disabled = true;
    status.textContent = 'Closing account…';
    try { await accountRequest('/api/account/delete', { password, confirm }); location.assign('/__preview/account/login?deleted=1'); }
    catch (error) { if (status.isConnected) status.textContent = error.message; button.disabled = false; }
  };
}
function about() { openDialog('<span class="eyebrow">YOUR LIFELONG PHYSIOTHERAPY COMPANION</span><h2 id="dialog-title">From your first lecture to your final day in practice.</h2><p>This is a working review prototype of a career companion for physiotherapists and students.</p><h3>Working now</h3><ul><li>Live publication search from Europe PMC’s indexed PubMed records.</li><li>Original paper links, indexed abstracts and source access information.</li><li>Saved papers, notes, collections and reference exports.</li><li>Five source-linked student starter units with 25 questions and explanations (independent review pending), plus personal revision cards with self-test practice and saved recall ratings.</li><li>Saved teaching sessions with attached paper references and editable exports.</li><li>Structured paper appraisals linked to editable CPD reflections.</li><li>Filtered CPD portfolios with follow-up outcomes, printable exports and linked evidence appendices.</li><li>Personal learning reflections and editable FCP teaching outlines.</li><li>Account saving across devices, backup import and conflict recovery.</li></ul><h3>Remaining release checks</h3><p>Independent review of supplied learning content, remaining device and accessibility checks, and final privacy, commercial and billing approvals remain separate release gates. Anatomy development is on hold; this protected release does not establish commercial launch readiness. The existing web app can be used from a Home Screen; native App Store distribution is a separate decision and approval process.</p><p>PhysioSidekick is a working name pending trademark clearance. This prototype is for product testing, not patient-specific decision support.</p>'); }
function render() {
  if(referenceReportDownloadURL){URL.revokeObjectURL(referenceReportDownloadURL);referenceReportDownloadURL=null;}
  if(learningDownloadURL){URL.revokeObjectURL(learningDownloadURL);learningDownloadURL=null;}
  if (portfolioDownloadURL) { URL.revokeObjectURL(portfolioDownloadURL); portfolioDownloadURL = null; }
  learningTabsCleanup?.();learningTabsCleanup=null;
  disposeAnatomy(); anatomyReady=false;
  route = paperIDFromHash(location.hash) ? 'paper' : (['appraisal','teaching','study','workspace-search'].includes(location.hash.slice(1)) || nav.some(([id]) => id === location.hash.slice(1))) ? location.hash.slice(1) : 'home';
  updateNav(); ({ plans, home, research, library, learn, practice, cpd, fcp, appraisal, paper:paperPage, teaching: teachingEditor, study: studyEditor, 'workspace-search': workspaceSearchPage }[route])();
  document.title = `${(nav.find(([id]) => id === route)?.[1] || (route === 'paper' ? (document.querySelector('#paper-heading')?.textContent || 'Paper details') : route === 'teaching' ? 'Teaching session' : route === 'study' ? 'My revision' : route === 'workspace-search' ? 'Search workspace' : 'Paper appraisal'))} · PhysioSidekick`;
  updateEditorDrafts();
  if (workspaceFocus) requestAnimationFrame(applyWorkspaceFocus);
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el)return;
 let key='';
 if(el.matches('[data-new-study],#unit-revision,#guide-revision'))key='studySets';
 if(el.matches('[data-new-teaching],[data-copy-teaching],[data-teaching],#use-learning-pack'))key='teachingPlans';
 if(el.matches('#new-reflection,#first-reflection')&&!cpdFormOpen)key='reflections';
 if(el.dataset.appraise&&!workspace.appraisals.some(a=>a.paperId===el.dataset.appraise))key='appraisals';
 if(el.dataset.save&&!workspace.saved.some(p=>p.id===el.dataset.save))key='saved';
 if(key&&!canCreate(key)){e.preventDefault();e.stopImmediatePropagation();return;}
 if(el.dataset.appraise&&!workspace.saved.some(p=>p.id===el.dataset.appraise)&&!canCreate('saved')){e.preventDefault();e.stopImmediatePropagation();return;}
 if(el.id==='new-study-card'&&!isPlus()&&(workspace.studySets.find(s=>s.id===activeStudy)?.cards.length||0)>=freeLimits.cards){e.preventDefault();e.stopImmediatePropagation();showUpgrade(freeLimitMessage('cards'));}
},true);
document.addEventListener('click', e => {
  const el = e.target.closest('[data-new-study],[data-open-study],[data-new-teaching],[data-copy-teaching],[data-open-teaching],[data-teaching],[data-appraise],[data-open-appraisal],[data-save],[data-save-notes],[data-delete-reflection],[data-edit-reflection],[data-remove-search],#save-search,#new-reflection,#first-reflection');
  if (el && (!sync?.account || sync.combining || sync.status === 'loading')) { e.preventDefault(); e.stopImmediatePropagation(); toast('Wait for the account connection before editing records.'); }
}, true);
document.addEventListener('submit', e => {
  if (e.target.id === 'reflection-form' && (!sync?.account || sync.combining)) { e.preventDefault(); e.stopImmediatePropagation(); toast('Connect to your account before saving a reflection.'); }
}, true);
document.addEventListener('click', e => {
  if (e.target.closest('[data-all-appraisals]')) activeAppraisal = null;
  const target = e.target.closest('button'); if (!target) return;
  if ((('newStudy' in target.dataset) || target.dataset.openStudy) && studyDraft?.dirty) { activeStudy = studyDraft.setId; navigate('study'); toast('Save or cancel the current card first.'); return; }
  if ('workspaceSearch' in target.dataset) navigate('workspace-search');
  if ('startGuide' in target.dataset) gettingStarted();
  if ('readingSetup' in target.dataset) readingAndInstall();
  if ('newStudy' in target.dataset) { if(!canCreate('studySets'))return; const set = newStudySet(); if(!queueRecordChanges({studySets:[set,...workspace.studySets]}))return; activeStudy = set.id; studyPractice = null; studyDraft = null; navigate('study'); }
  if (target.dataset.openStudy) { activeStudy = target.dataset.openStudy; studyPractice = null; studyDraft = null; navigate('study'); }
  if ('newTeaching' in target.dataset) createTeaching();
  if (target.dataset.openTeaching) { activeTeaching = target.dataset.openTeaching; navigate('teaching'); }
  if (target.dataset.copyTeaching) {
    const source = workspace.teachingPlans.find(t => t.id === target.dataset.copyTeaching);
    if (source) { if(!canCreate('teachingPlans'))return; const copy = structuredClone(source); copy.id = crypto.randomUUID(); copy.title = (source.title + ' (copy)').slice(0,180); copy.updatedAt = new Date().toISOString(); if(!queueRecordChanges({teachingPlans:[copy,...workspace.teachingPlans]}))return; activeTeaching = copy.id; navigate('teaching'); }
  }
  if (target.dataset.loadAbstract) retrieveAbstract(target.dataset.loadAbstract);
  if (target.dataset.appraise) beginAppraisal(target.dataset.appraise);
  if (target.dataset.openAppraisal) { activeAppraisal = target.dataset.openAppraisal; navigate('appraisal'); }
  if (target.dataset.search) startSearch(target.dataset.search);
  if ('runSearch' in target.dataset) {
    const entry = workspace.searches[Number(target.dataset.runSearch)];
    if (entry) startSearch(entry.term,entry.filters);
  }
  if ('removeSearch' in target.dataset) confirmRemoveSavedSearch(Number(target.dataset.removeSearch),target);
  if (target.dataset.openPack) openLearningPack(target.dataset.openPack);
  if (target.dataset.detail) paperDetail(target.dataset.detail, target);
  if (target.dataset.save) toggleSave(target.dataset.save,target);
  if (target.dataset.copy) copyCitation(target.dataset.copy);
  if (target.dataset.saveNotes) {
    const card = target.closest('[data-paper]');
    const p = workspace.saved.find(p => p.id === target.dataset.saveNotes);
    if (p) {
      const fields={collection:card.querySelector('[data-collection]').value.trim(),notes:card.querySelector('[data-note]').value};
      stageEditorFields('saved',p,fields);
      if(!editDrafts.has(editKey('saved',p))){if(route==='library')library(p.id);updateEditorDrafts();toast('No new changes to queue');return;}
      if(retryEditorFields('saved',p)){paperMap.set(p.id,p);if(route==='library')library(p.id);toast('Collection and notes queued for saving');}
    }
  }
  if (target.dataset.learnTab) { learnTab = target.dataset.learnTab; learn(); document.querySelector(`#tab-${learnTab}`).focus({preventScroll:true}); }
  if ('answer' in target.dataset && !quizAnswered) {
    quizAnswered = true; const q = questions[quizIndex]; const answer = Number(target.dataset.answer);
    document.querySelectorAll('[data-answer]').forEach((b, i) => { b.disabled = true; if (i === q.correct) b.classList.add('correct'); else if (i === answer) b.classList.add('incorrect'); });
    document.querySelector('#quiz-feedback').innerHTML = `<div class="notice">${answer === q.correct ? 'That’s right. ' : 'A useful distinction: '}${esc(q.explanation)}${resources[q.resource]&&safeURL(resources[q.resource].url)?`<p><a href="${esc(resources[q.resource].url)}" target="_blank" rel="noopener noreferrer">Check the source: ${esc(resources[q.resource].name)}</a></p>`:''}</div>`;
    document.querySelector('#next-question').hidden = false;
    document.querySelector('#quiz-feedback').focus();
  }
  if ('teaching' in target.dataset) teaching(Number(target.dataset.teaching));
  if (target.dataset.editReflection && cpdFormOpen) { toast('Save or cancel the current reflection first.'); return; }
  if (target.dataset.editReflection) openReflectionEditor(target.dataset.editReflection);
  if (target.dataset.editOutcome) openReflectionEditor(target.dataset.editOutcome,true);
  if (target.dataset.deleteReflection) {
    if(cpdFormOpen){toast('Save or cancel the open reflection draft before removing a reflection.');return;}
    const id = target.dataset.deleteReflection; openDialog('<h2 id="dialog-title">Remove this reflection?</h2><p>This removes the reflection from your account workspace. Export a copy first if you want to keep it.</p><button class="button" id="confirm-delete">Remove reflection</button>');
    document.querySelector('#confirm-delete').onclick = () => { if(!queueRecordChanges({reflections:workspace.reflections.filter(r => r.id !== id)}))return; dialog.close(); cpd();main.focus({preventScroll:true}); toast('Reflection removal queued for saving'); };
  }
});
function handlePaperNoteInput(e){
  const id=e.target.dataset.note||e.target.dataset.collection;if(!id)return;
  const p=workspace.saved.find(p=>p.id===id);if(!p)return;
  const field='note' in e.target.dataset?'notes':'collection',raw=e.target.value;
  const key=editKey('saved',p);
  if(e.isComposing){
    stageEditorFields('saved',p,{[field]:raw});updateEditorDrafts();return;
  }
  const fields={[field]:field==='collection'?raw.trim():raw};
  if(saveEditorFields('saved',p,fields))paperMap.set(id,p);
}
document.addEventListener('input',handlePaperNoteInput);
document.addEventListener('compositionend',handlePaperNoteInput);
document.querySelector('.skip').onclick = e => { e.preventDefault(); main.focus({preventScroll:true}); window.scrollTo(0,0); };
document.querySelector('.dialog-close').onclick = () => dialog.close();
dialog.addEventListener('close',()=>{
  // Native close events are queued. A previous dialog may have been replaced
  // before its event arrives; keep the new dialog's opener and download intact.
  if(dialog.open)return;
  const opener=dialogReturnFocus;dialogReturnFocus=null;
  // The browser may already have restored focus, or the user/action may have
  // moved to another control since close(). Do not steal that newer focus.
  if(document.activeElement===document.body || dialog.contains(document.activeElement)){
    if(opener?.isConnected && !opener.closest('dialog'))opener.focus({preventScroll:true});
    else main.focus({preventScroll:true});
  }
  if(referenceReportDownloadURL){URL.revokeObjectURL(referenceReportDownloadURL);referenceReportDownloadURL=null;}
  if(learningDownloadURL){URL.revokeObjectURL(learningDownloadURL);learningDownloadURL=null;}
});
// Close through explicit controls or native Escape. Assistive activation may have no pointer coordinates; never treat that as a backdrop tap.
document.querySelector('#readiness-button').onclick=betaReadiness;
document.querySelector('#guide-button').onclick=gettingStarted;
document.querySelector('#report-button').onclick=problemReport;
document.querySelector('#about-button').onclick = about;
const releaseLabel=document.createElement('span');releaseLabel.id='app-release';releaseLabel.className='app-release';releaseLabel.textContent=`App release: ${appRelease}`;document.querySelector('.app-footer').append(releaseLabel);
document.querySelector('#data-button').onclick = privacy;
document.querySelector('#privacy-requests-button').onclick=()=>privacyRequests();
document.querySelector('#plans-button').onclick=()=>navigate('plans');
document.querySelector('#reading-button').onclick = readingAndInstall;
document.querySelector('#open-workspace-search').innerHTML = icon('research');
document.querySelector('#open-workspace-search').onclick = () => navigate('workspace-search');
document.querySelector('#open-library').innerHTML = icon('library');
document.querySelector('#open-library').onclick = () => navigate('library');
function diagnosticControl(target) {
  const el=target?.closest?.('a,button,h1,main');if(!el)return '';
  if(el.id==='paper-back'||el.id==='paper-back-top')return 'paper-return';
  if(el.matches('a[data-paper-link]'))return el.classList.contains('paper-title')?'paper-title':'paper-record';
  if(el.id==='paper-heading')return 'paper-heading';
  if(el.id==='main')return 'main';
  if(el.closest('#desktop-nav,#mobile-nav'))return 'workspace-navigation';
  if(el.matches('a[target="_blank"]') && el.closest('.paper-record'))return 'external-source';
  return '';
}
document.addEventListener('click',e=>{
  const section=e.target.closest('#desktop-nav a,#mobile-nav a,.more-destinations a');
  if(section&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&!(e.button>0)){
    const next=section.getAttribute('href')?.slice(1);
    if(nav.some(([id])=>id===next)||next==='account-settings'){e.preventDefault();navigateSection(next);return;}
  }
  const control=diagnosticControl(e.target);if(control)navigationDiagnostics.record({kind:'activate',route:location.hash,control,activation:e.detail===0?'no-pointer-count':e.detail>0?'pointer-click':'unknown'});
  const link=e.target.closest('a[data-paper-link]');if(link && route!=='paper')paperReturn={route,id:link.dataset.detail,scrollY:window.scrollY || 0,openAlex:Boolean(link.dataset.openalexReturn)};
},true);
document.addEventListener('focusin',e=>{const control=diagnosticControl(e.target);if(control)navigationDiagnostics.record({kind:'focus',route:location.hash,control});});
function handleRouteChange(){
  navigationDiagnostics.record({kind:'route',from:route,to:location.hash});
  const previousRoute=route,wasPaper=previousRoute==='paper';
  if(dialog.open)dialog.close();render();const freshSection=sectionNavigation===route;sectionNavigation=null;if(location.hash==='#account-settings')accountDialog();
  if(focusDraftReview())return;
  if(!freshSection&&workspaceResultReturn&&route==='workspace-search'&&previousRoute===workspaceResultReturn.route){
    const {key,scrollY}=workspaceResultReturn;workspaceResultReturn=null;
    window.scrollTo(0,scrollY);
    const opener=[...main.querySelectorAll('[data-workspace-result-key]')].find(el=>el.dataset.workspaceResultKey===key);
    (opener||main.querySelector('#workspace-query')||main).focus({preventScroll:true});
    return;
  }
  if(workspaceResultReturn&&route!==workspaceResultReturn.route)workspaceResultReturn=null;
  if(!freshSection && wasPaper && route===paperReturn.route){
    window.scrollTo(0,paperReturn.scrollY);
    const opener=route==='workspace-search'
      ?[...main.querySelectorAll('[data-workspace-paper-return]')].find(el=>el.dataset.workspacePaperReturn===paperReturn.id)
      :[...main.querySelectorAll(route==='appraisal'?'#appraisal-paper-access':paperReturn.openAlex?'[data-openalex-return]':'.paper-title')].find(el=>el.dataset.detail===paperReturn.id);
    (opener||(route==='workspace-search'?main.querySelector('#workspace-query'):null)||main).focus({preventScroll:true});
  }
  else{window.scrollTo(0,0);if(route==='paper')focusPaperHeading();else focusPageHeading();}
}
window.addEventListener('hashchange',handleRouteChange);
document.querySelector('#sync-status').onclick = syncDialog;
document.querySelector('#account-button').onclick = accountDialog;
render();
let researchOwner;
function receiveWorkspace(data) { schedulePlanExpiry();workspaceEpoch++;
 const incoming=sync?.account?.id||null;
 if(researchOwner!==undefined&&researchOwner!==incoming){
  if(!incoming)careerPreferences.forgetVisit();
  if(dialog.querySelector('#career-pathway-form'))dialog.close();
  referenceMetadata.clear();indexedRetractions.clear();clearOpenAlexState();controller?.abort();requestNumber++;
  searchState={term:'',papers:[],total:0,nextCursor:'*',error:'',searched:false,loading:false};
  researchDraftTerm=null;filters={...defaultFilters};paperLookup?.controller?.abort();paperLookup=null;
  abstractErrors.clear();paperReturn={route:'research',id:'',scrollY:0};
 }
 if(careerPreferenceOwner!==sync?.account){careerPreferenceClient?.dispose();careerPreferenceOwner=null;careerPreferenceClient=null;careerPreferenceError='';}
 if(learningPreferenceOwner!==sync?.account){learningPreferenceOwner=null;learningPreferenceClient=null;}
 researchOwner=incoming; if (sync && !sync.account) { resetOpenRecords(); dialog.close(); } workspace = data; paperMap = new Map([...searchState.papers, ...workspace.saved].map(p => [p.id,p])); if(openAlexState?.owner===incoming&&openAlexState.papers)indexOpenAlexCards(openAlexState);render(); }
sync = new WorkspaceSync({
  legacy: legacyWorkspace,
  onData: receiveWorkspace,
  onStatus: syncStatus
});
syncStatus(sync);
loadAccount().finally(async () => {await sync.init();if(location.hash==='#account-settings')accountDialog();});
registerPendingSaveLifecycle({document,window,getSync:()=>sync});

window.addEventListener('beforeunload', e => { if (sync?.pending || sync?.invalidPending || sync?.replacing || editDrafts.size>0 || teachingDurationDrafts.size>0 || studyDraft?.dirty || (cpdFormOpen && reflectionDraft)) { e.preventDefault(); e.returnValue = ''; } });

installInformationNavigation(document,window);
