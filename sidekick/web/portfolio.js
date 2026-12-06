import { appraisalMarkdown, appraisalReadingLinks, basisLabels } from './appraisal.js';
import { workspaceIdentifier } from './workspace-search.js';
import { doiURL, paperReference } from './research.js';
export const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
export const localDay = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
// The same date validity drives the counters, filters and all export formats.
export const portfolioReviewDate = reflection => validDate(reflection.followUpDate||'') &&
  (!validDate(reflection.date||'') || reflection.followUpDate>=reflection.date) ? reflection.followUpDate : '';
function dateState(reflection,today) {
  const date=portfolioReviewDate(reflection);
  return !date?'undated':date<=today?'due':'upcoming';
}
export function followUpSummary(reflections,now=new Date()) {
  const today=localDay(now),counts={today,due:0,upcoming:0,undated:0};
  for(const record of reflections)counts[dateState(record,today)]++;
  return counts;
}
const searchable = text => String(text??'').normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('en-GB');
export function filterReflections(reflections, filters = {}, now = new Date()) {
  const { from = '', to = '', kind = '', term = '', followUp = '', review = '' } = filters;
  if(!['','due','upcoming','undated'].includes(review))throw new Error('Choose a valid review-date filter.');
  const today=localDay(now);
  if ((from && !validDate(from)) || (to && !validDate(to))) throw new Error('Choose valid portfolio dates.');
  if (from && to && from > to) throw new Error('The start date must be on or before the end date.');
  const tokens=searchable(term).trim().split(/\s+/).filter(Boolean);
  return reflections.filter(r=>{
    if((from&&r.date<from)||(to&&r.date>to)||(kind&&r.kind!==kind))return false;
    if((followUp==='recorded'&&!r.outcome?.trim())||(followUp==='missing'&&r.outcome?.trim()))return false;
    if(review&&dateState(r,today)!==review)return false;
    if(!tokens.length)return true;
    const fields=searchable([r.title,r.learning,r.action,r.outcome,r.source,r.kind].join(' '));
    return tokens.every(token=>fields.includes(token));
  }).sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title));
}
export function portfolioSummary(reflections) {
  return { count: reflections.length, minutes: reflections.reduce((n,r) => n+r.minutes,0), activities: new Set(reflections.map(r=>r.kind)).size, followedUp: reflections.filter(r=>r.outcome?.trim()).length };
}
// These descriptive views always receive the filtered reflections, never all saved work.
export function portfolioActivityBreakdown(reflections) {
  const byKind = new Map();
  for (const reflection of reflections) {
    const kind = reflection.kind || 'Not recorded';
    const row = byKind.get(kind) || { kind, count: 0, minutes: 0 };
    row.count++;
    row.minutes += reflection.minutes;
    byKind.set(kind,row);
  }
  return [...byKind.values()].sort((a,b)=>b.minutes-a.minutes || a.kind.localeCompare(b.kind,'en-GB'));
}
export const portfolioActivityLine = ({kind,count,minutes}) =>
  `${kind} · ${count} ${count===1?'reflection':'reflections'} · ${minutes} recorded ${minutes===1?'minute':'minutes'}`;

export function portfolioReviewChecklist(reflections, now = new Date()) {
  const today = localDay(now);
  return reflections.flatMap(r=>{
    const date=portfolioReviewDate(r);
    return date?[{title:r.title,date,when:date<=today?'Due by export date':'Future review date'}]:[];
  })
    .sort((a,b)=>a.date.localeCompare(b.date) || a.title.localeCompare(b.title,'en-GB'));
}
export const portfolioReviewLine = ({date,title,when}) => `${date} · ${title} · ${when}`;
export const portfolioReviewNotice = 'These are saved review dates, not scheduled reminders or a record of completed actions. Status is relative to the export date.';

export function portfolioSourceLink(text) {
  const identifier = workspaceIdentifier(text);
  if (!identifier) return null;
  if (identifier.type === 'pmid') return `https://pubmed.ncbi.nlm.nih.gov/${identifier.value}/`;
  // Trust only the identifier grammar and fixed resolver; notes or other
  // pasted URLs remain text. Dot segments would change the intended path.
  if (identifier.value.split('/').some(part=>part==='.' || part==='..')) return null;
  try { return doiURL(identifier.value); } catch { return null; }
}

const linkedReference = reflection => paperReference(reflection.paperId);
const sameAppraisalReference = (appraisal,reflection) => {
  const reference=linkedReference(reflection);
  return Boolean(appraisal&&reference&&appraisal.id===reflection.appraisalId&&(appraisal.pmid||'')===reference.pmid&&appraisal.paperId===reflection.paperId);
};
export const portfolioAppraisalLabel = (reflection,appraisals) => appraisals.some(a=>sameAppraisalReference(a,reflection))
  ? 'Linked appraisal' : 'Linked appraisal unavailable';

export function portfolioEvidence(workspace, reflections) {
  const ids=new Set(),verified=new Set();
  const byId=new Map(workspace.appraisals.map(a=>[a.id,a]));
  for(const reflection of reflections){
    if(!reflection.appraisalId)continue;
    ids.add(reflection.appraisalId);
    const appraisal=byId.get(reflection.appraisalId);
    if(sameAppraisalReference(appraisal,reflection))verified.add(appraisal.id);
  }
  const appraisals=workspace.appraisals.filter(a=>verified.has(a.id));
  const saved=new Map(workspace.saved.map(p=>[p.id||`MED:${p.pmid}`,p]));
  const byDOI=new Map();
  for(const [id,p] of saved){
    const identifier=workspaceIdentifier(p.doi||'');
    if(identifier?.type!=='doi')continue;
    byDOI.set(identifier.value,byDOI.has(identifier.value)?null:id);
  }
  const references=new Map();
  for(const r of reflections){
    const linked=linkedReference(r);
    const source=linked?null:workspaceIdentifier(r.source||'');
    const id=linked?r.paperId:source?.type==='pmid'?`MED:${source.value}`:source?.type==='doi'?byDOI.get(source.value):null;
    if(id && paperReference(id))references.set(id,references.get(id)===true||r.sourceRetracted===true);
  }
  const papers=[...references].map(([id,flagged])=>{
    const ref=paperReference(id),paper=saved.get(id),a=appraisals.find(a=>a.paperId===id);
    return {pmid:ref.pmid,...(ref.doi?{doi:ref.doi}:{}), title:paper?.title||a?.title||(ref.pmid?`PubMed record ${ref.pmid}`:`DOI ${ref.doi}`),citation:a?.citation||'',url:ref.url,retracted:paper?.retracted===true||a?.sourceRetracted===true||flagged};
  });
  return {appraisals,papers,missingAppraisals:[...ids].filter(id=>!verified.has(id))};
}
export function portfolioScope(filters = {}, now = new Date()) {
  return `Dates: ${filters.from || 'any start'} to ${filters.to || 'any end'}; activity: ${filters.kind || 'all'}; text: ${filters.term || 'any'}; follow-up: ${filters.followUp === 'recorded' ? 'recorded' : filters.followUp === 'missing' ? 'not recorded' : 'all'}${filters.review ? `; review dates: ${{due:'due today or earlier',upcoming:'future dates',undated:'no date'}[filters.review] || filters.review} (evaluated ${localDay(now)})` : ''}`;
}
const sourceMarkdown = text => {
  const url = portfolioSourceLink(text);
  return `${text || 'Not recorded'}${url ? `
Open source: <${url}>` : ''}`;
};
export function portfolioMarkdown(workspace, filters = {}, now = new Date()) {
  const reflections = filterReflections(workspace.reflections,filters,now), stats = portfolioSummary(reflections), evidence = portfolioEvidence(workspace,reflections);
  const activity = portfolioActivityBreakdown(reflections);
  const reviews = portfolioReviewChecklist(reflections,now);
  const activitySection = activity.length ? ['## Time by activity type','',...activity.map(row=>'- '+portfolioActivityLine(row)),'',''].join('\n') : '';
  const reviewSection = reviews.length ? ['## Review-date checklist','',portfolioReviewNotice,'',...reviews.map(row=>'- '+portfolioReviewLine(row)),'',''].join('\n') : '';
  return `# My personal CPD portfolio\n\nExported: ${now.toISOString()}\n${portfolioScope(filters,now)}\n\n${stats.count} reflections · ${stats.minutes} recorded minutes · ${stats.activities} activity types · ${stats.followedUp} with follow-up recorded\n\nPersonal records and self-reported time, not accreditation or regulatory approval. Plans and revision ratings are not counted as completed learning.\n\n${activitySection}${reflections.map(r=>`## ${r.title}\n${r.date} · ${r.minutes} minutes · ${r.kind}${r.sourceRetracted ? '\n\nWARNING: source marked as retracted. Check the original record and retraction notice.' : ''}\n\n### What I learned\n${r.learning}\n\n### Intended next step\n${r.action}\n\n### Outcome / follow-up\n${r.outcome || 'Not recorded'}\nReview date: ${portfolioReviewDate(r) || 'Not recorded'}\n\nSource: ${sourceMarkdown(r.source)}${r.appraisalId ? `\n${portfolioAppraisalLabel(r,evidence.appraisals)}: ${r.appraisalId}\nReading basis at reflection: ${basisLabels[r.basis] || 'Not recorded'}` : ''}`).join('\n\n---\n\n')}\n\n${reviewSection}# Evidence appendix\n\nAppraisals below are the current saved notes at export and may have changed since the reflection. They are reader-authored notes, not an app quality assessment.\n\n${evidence.papers.map(p=>`- ${p.title}\n  ${p.url}${p.retracted ? '\n  WARNING: source marked as retracted in the saved index record.' : ''}`).join('\n')}\n\n${evidence.appraisals.map(a=>appraisalMarkdown(a)).join('\n\n---\n\n')}${evidence.missingAppraisals.length ? `\nLinked appraisal notes unavailable: ${evidence.missingAppraisals.join(', ')}. The reflection text above is retained.\n` : ''}`;
}
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const block = text => `<p class="notes">${esc(text || 'Not recorded')}</p>`;
const sourceHTML = text => {
  const url = portfolioSourceLink(text);
  return url ? `<p class="notes"><a href="${esc(url)}">${esc(text)}</a></p>` : block(text);
};
const appraisalSourceHTML = appraisal => {
  const link=appraisalReadingLinks(appraisal);
  return link.original ? `<p><a href="${esc(link.original)}">${esc(link.label)}</a></p>` : '<p>Original source unavailable</p>';
};
export function portfolioHTML(workspace, filters = {}, now = new Date()) {
  const reflections = filterReflections(workspace.reflections,filters,now), stats = portfolioSummary(reflections), evidence = portfolioEvidence(workspace,reflections);
  const activity = portfolioActivityBreakdown(reflections);
  const reviews = portfolioReviewChecklist(reflections,now);
  const printAnchor = index => `psk-reflection-${index+1}`;
  const jumps = reflections.length>1 ? `<nav class="no-print" aria-label="Jump to a reflection"><h3>Jump to a reflection</h3><ol>${reflections.map((r,index)=>`<li><a href="#${printAnchor(index)}">${esc(r.date)} · ${esc(r.title)}</a></li>`).join('')}</ol></nav>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>My CPD portfolio · PhysioSidekick</title><style>body{font:16px/1.65 system-ui,sans-serif;color:#173550;max-width:900px;margin:40px auto;padding:0 24px}h1,h2,h3{line-height:1.35}h1{font-size:2rem}h2{font-size:1.4rem}h3{font-size:1rem;margin-bottom:6px}.muted{color:#52677c}.notes{white-space:pre-wrap;overflow-wrap:anywhere;margin-top:0}article{border-top:1px solid #ccd8e3;margin-top:30px;padding-top:20px}table{border-collapse:collapse;width:100%;font-size:.95rem}td,th{text-align:left;border-bottom:1px solid #ccd8e3;padding:9px;vertical-align:top}a{color:#175ca4;overflow-wrap:anywhere}.notice{padding:14px;background:#eef4fc}.warning{color:#9b3423}@media print{body{margin:0;max-width:none;padding:0;color:#111}a{color:#111;text-decoration:none}h2,h3{break-after:avoid}.no-print{display:none}.notice{background:none;border:1px solid #aaa}article{break-inside:auto}tr{break-inside:avoid}thead{display:table-header-group}@page{margin:18mm}</style></head><body><h1>My personal CPD portfolio</h1><p class="muted">PhysioSidekick · Exported ${esc(now.toISOString())}</p><p>${esc(portfolioScope(filters,now))}</p><p class="no-print">Open your browser’s Print option to print this portfolio or save it as a PDF.</p><div class="notice">Personal records and self-reported time. This export does not establish accreditation, regulatory approval or competence. Planned sessions and revision ratings are not counted as completed learning.</div><h2>Selected learning</h2><p>${stats.count} reflections · ${stats.minutes} recorded minutes · ${stats.activities} activity types · ${stats.followedUp} with follow-up recorded</p>${activity.length ? `<h3>Time by activity type</h3><ul>${activity.map(row=>`<li>${esc(portfolioActivityLine(row))}</li>`).join('')}</ul>` : ''}<table><thead><tr><th>Date</th><th>Activity</th><th>Learning title</th><th>Minutes</th></tr></thead><tbody>${reflections.map(r=>`<tr><td>${esc(r.date)}</td><td>${esc(r.kind)}</td><td>${esc(r.title)}</td><td>${r.minutes}</td></tr>`).join('')}</tbody></table>${jumps}${reflections.map((r,index)=>`<article${jumps?` id="${printAnchor(index)}" tabindex="-1"`:''}><h2>${esc(r.title)}</h2><p class="muted">${esc(r.date)} · ${r.minutes} minutes · ${esc(r.kind)}</p>${r.sourceRetracted ? '<p class="warning"><strong>WARNING: source marked as retracted. Check the original record and retraction notice.</strong></p>' : ''}<h3>What I learned</h3>${block(r.learning)}<h3>Intended next step</h3>${block(r.action)}<h3>Outcome / follow-up</h3>${block(r.outcome)}<p>Review date: ${esc(portfolioReviewDate(r) || 'Not recorded')}</p><h3>Source</h3>${sourceHTML(r.source)}${r.appraisalId ? `<p>${portfolioAppraisalLabel(r,evidence.appraisals)}: ${esc(r.appraisalId)} · Reading basis at reflection: ${esc(basisLabels[r.basis] || 'Not recorded')}</p>` : ''}</article>`).join('')}${reviews.length ? `<section><h2>Review-date checklist</h2><p>${esc(portfolioReviewNotice)}</p><ul>${reviews.map(row=>`<li>${esc(portfolioReviewLine(row))}</li>`).join('')}</ul></section>` : ''}<section><h2>Evidence appendix</h2><p>Appraisals below are current saved notes at export and may have changed since the reflection. They are reader-authored notes, not an app quality assessment.</p>${evidence.papers.map(p=>`<p>${esc(p.title)}<br><a href="${p.url}">${p.url}</a>${p.retracted ? '<br><strong class="warning">WARNING: marked as retracted in the saved index record.</strong>' : ''}</p>`).join('')}${evidence.appraisals.map(a=>`<article><h2>${esc(a.title)}</h2>${block(a.citation)}<p>Appraisal ID: ${esc(a.id)} · Last edited: ${esc(a.updatedAt)}<br>Reading basis: ${esc(basisLabels[a.basis])}</p>${appraisalSourceHTML(a)}${a.sourceRetracted ? '<p class="warning"><strong>WARNING: source marked as retracted.</strong></p>' : ''}<h3>Study design (recorded by me)</h3>${block(a.design)}${[['question','Question'],['findings','Findings'],['strengths','Methods and strengths'],['limitations','Limitations'],['applicability','Relevance'],['uncertainties','Uncertainty'],['nextStep','Next learning step']].map(([key,label])=>`<h3>${label}</h3>${block(a[key])}`).join('')}</article>`).join('')}${evidence.missingAppraisals.length ? `<p>Linked appraisal notes unavailable: ${esc(evidence.missingAppraisals.join(', '))}. Reflection text is retained above.</p>` : ''}</section></body></html>`;
}

export function assignReviewDate(reflections,id,date) {
  const record=reflections.find(r=>r.id===id);
  if(!record)throw new Error('Choose a saved reflection.');
  if(!validDate(date))throw new Error('Choose a valid review date.');
  if(date<record.date)throw new Error('The review date must be on or after the learning date.');
  return reflections.map(r=>r.id===id?{...r,followUpDate:date}:r);
}

// Removing a scheduled review must never remove the reflection or its outcome.
export function clearReviewDate(reflections,id) {
  const record=reflections.find(r=>r.id===id);
  if(!record)throw new Error('Choose a saved reflection.');
  return reflections.map(r=>r.id===id?{...r,followUpDate:''}:r);
}

export const monthlyGoalOptions=Object.freeze([30,60,120,240,480]);
function monthlyGoalKey(accountId) {
  return typeof accountId==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(accountId)
    ?'physiosidekick-cpd-monthly-goal:v1:'+accountId:null;
}
export function readMonthlyGoal(storage,accountId) {
  const key=monthlyGoalKey(accountId);
  if(!key)return 0;
  try{const value=Number(storage.getItem(key));return monthlyGoalOptions.includes(value)?value:0;}
  catch{return 0;}
}
export function saveMonthlyGoal(storage,accountId,minutes) {
  const key=monthlyGoalKey(accountId);
  if(!key||(minutes!==0&&!monthlyGoalOptions.includes(minutes)))return false;
  try{if(minutes)storage.setItem(key,String(minutes));else storage.removeItem(key);return true;}
  catch{return false;}
}

export function dashboardLearningMonth(reflections,now=new Date()) {
  const to=localDay(now),from=to.slice(0,7)+'-01';
  const records=reflections.filter(r=>validDate(r.date)&&r.date>=from&&r.date<=to);
  return {from,to,...portfolioSummary(records)};
}
export function dashboardLibrary(saved) {
  const groups=new Map();
  for(const p of saved) {
    const name=p.collection;
    if(typeof name==='string'&&name.trim())groups.set(name,(groups.get(name)??0)+1);
  }
  const collections=[...groups].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'en-GB')).slice(0,3);
  const recent=[...saved].filter(p=>Number.isFinite(Date.parse(p.savedAt??'')))
    .sort((a,b)=>Date.parse(b.savedAt)-Date.parse(a.savedAt)).slice(0,3);
  return {collections,recent};
}
