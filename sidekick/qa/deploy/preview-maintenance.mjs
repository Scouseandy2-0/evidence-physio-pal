// <define:PHYSIOSIDEKICK_EMBEDDED_ASSETS>
var define_PHYSIOSIDEKICK_EMBEDDED_ASSETS_default = { "/research.js": { type: "text/javascript; charset=utf-8", body: "// Publication metadata comes only from Europe PMC's indexed PubMed records.\nexport const API = '/api/research';\nexport function plain(value = '') {\n  return String(value).replace(/<\\/?[a-z][a-z0-9]*(?:\\s[^<>]*)?\\s*\\/?>/gi, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '\"').replace(/&#39;|&apos;/g, \"'\").replace(/&#(\\d+);/g, (_, n) => Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : '').replace(/\\s+/g, ' ').trim();\n}\nexport function safeURL(value) {\n  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }\n}\nexport function identifyPaper(term = '') {\n  const text = term.trim();\n  const pmid = text.match(/^(?:PMID\\s*:?\\s*)?([1-9]\\d{0,8})$/i);\n  if (pmid) return { kind: 'PMID', value: pmid[1] };\n  const doi = text.match(/^(?:DOI\\s*:?\\s*|https:\\/\\/(?:dx\\.)?doi\\.org\\/)?(10\\.\\d{4,9}\\/[^\\s\"<>\\\\]+)$/i);\n  if (doi) return { kind: 'DOI', value: doi[1] };\n  try {\n    const u = new URL(text);\n    if (u.protocol === 'https:' && u.hostname === 'pubmed.ncbi.nlm.nih.gov' && /^\\/\\d{1,9}\\/?$/.test(u.pathname)) return { kind: 'PMID', value: u.pathname.replaceAll('/', '') };\n  } catch { /* Ordinary keywords are not URLs. */ }\n  return null;\n}\nexport const defaultFilters = { type: 'all', years: '', openAccess: false, sort: 'relevance', match: 'all', field: 'titleAbstract', author: '' };\nconst wordsFor = text => String(text).normalize('NFKC').replace(/[^\\p{L}\\p{N}\\s'-]/gu, ' ').trim().split(/\\s+/).filter(Boolean);\nexport function buildQuery(term, filters = {}, now = new Date()) {\n  if (term.length > 250) throw new Error('Use up to 250 characters for your search.');\n  const identifier = identifyPaper(term);\n  // Exact lookups intentionally bypass discovery filters so a known paper is not hidden.\n  if (identifier) return identifier.kind === 'PMID' ? `EXT_ID:${identifier.value} AND SRC:MED` : `DOI:\"${identifier.value}\" AND SRC:MED`;\n  if (/^(https?:\\/\\/|doi\\s*(?::|\\s|$)|pmid\\s*(?::|\\s|$)|10\\.\\d{4,9}\\/)/i.test(term.trim())) throw new Error('Enter a complete DOI, PMID or HTTPS PubMed link. For topics, use keywords instead of a website address.');\n  const words = wordsFor(term);\n  const author = wordsFor(filters.author || '').join(' ');\n  if (!words.length && !author) throw new Error('Enter a topic, paper title, author, DOI or PMID.');\n  if (words.length > 35 || author.length > 100) throw new Error('Please shorten your keywords or author name.');\n  const prefix = filters.field === 'title' ? 'TITLE:' : filters.field === 'all' ? '' : 'TITLE_ABS:';\n  const expression = filters.match === 'phrase' ? `${prefix}\"${words.join(' ')}\"` : words.map(w => `${prefix}\"${w}\"`).join(filters.match === 'any' ? ' OR ' : ' AND ');\n  let query = `${words.length ? `(${expression}) AND ` : ''}SRC:MED`;\n  if (author) query += ` AND AUTH:\"${author}\"`;\n  if (filters.type === 'review') query += ' AND PUB_TYPE:\"systematic review\"';\n  if (filters.type === 'trial') query += ' AND PUB_TYPE:\"randomized controlled trial\"';\n  if (filters.openAccess) query += ' AND OPEN_ACCESS:y';\n  if (['2', '5'].includes(String(filters.years))) {\n    const since = new Date(now); since.setUTCFullYear(now.getUTCFullYear() - Number(filters.years));\n    query += ` AND FIRST_PDATE:[${since.toISOString().slice(0, 10)} TO ${now.toISOString().slice(0, 10)}]`;\n  }\n  if (filters.sort === 'newest') query += ' sort_date:y';\n  return query;\n}\nexport function doiURL(doi) {\n  if (typeof doi !== 'string' || !/^10\\.\\d{4,9}\\/[^\\s\"<>\\\\]+$/i.test(doi)) return null;\n  return `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`;\n}\nexport function normalizePaper(p) {\n  if (p.source !== 'MED' || !/^[1-9]\\d{0,8}$/.test(String(p.id)) || !p.title) return null;\n  const links = (p.fullTextUrlList?.fullTextUrl || []).filter(l => l.availabilityCode === 'OA' && safeURL(l.url));\n  const uniqueLinks = [...new Map(links.map(l => [safeURL(l.url), { url: safeURL(l.url), style: l.documentStyle || 'full text', provider: plain(l.site || 'Indexed source') }])).values()];\n  const fullText = uniqueLinks.find(l => l.style === 'html') || uniqueLinks[0];\n  return {\n    id: `MED:${p.id}`, pmid: String(p.id), title: plain(p.title), authors: plain(p.authorString || ''),\n    authorList: (p.authorList?.author || []).map(a => plain(a.fullName || a.collectiveName)).filter(Boolean),\n    journal: plain(p.journalInfo?.journal?.title || p.journalTitle || ''),\n    year: plain(p.pubYear || ''), date: plain(p.firstPublicationDate || ''),\n    volume: plain(p.journalInfo?.volume || ''), issue: plain(p.journalInfo?.issue || ''), pages: plain(p.pageInfo || ''),\n    doi: doiURL(p.doi) ? p.doi : '',\n    abstract: plain(p.abstractText || ''), types: (p.pubTypeList?.pubType || []).map(plain),\n    openAccess: p.isOpenAccess === 'Y', fullText: fullText?.url || null, fullTextLinks: uniqueLinks,\n    retracted: p.isRetracted === 'Y' || (p.pubTypeList?.pubType || []).some(t => /retracted publication/i.test(t)),\n    recordURL: `https://pubmed.ncbi.nlm.nih.gov/${p.id}/`,\n    indexedURL: `https://europepmc.org/article/MED/${p.id}`,\n    retrievedAt: new Date().toISOString()\n  };\n}\nexport function europePMCSearchURL(term, filters = {}, cursor = '*') {\n  if (typeof cursor !== 'string' || !cursor || cursor.length > 2048 || cursor.startsWith('ncbi:')) throw new Error('Start a new Europe PMC search.');\n  const url = new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');\n  Object.entries({ query: buildQuery(term, filters), format: 'json', resultType: 'core', pageSize: '8', cursorMark: cursor }).forEach(([k,v])=>url.searchParams.set(k,v));\n  return url;\n}\nexport function validPublicationData(data, term = '') {\n  const records=data?.resultList?.result;\n  if (!Number.isSafeInteger(data?.hitCount) || data.hitCount < 0 || !Array.isArray(records) || records.length > 8 || records.length > data.hitCount || (data.hitCount > 0 && !records.length) || new Set(records.map(p=>String(p?.id))).size !== records.length) return false;\n  if (!records.every(p=>p?.source==='MED' && /^[1-9]\\d{0,8}$/.test(String(p.id)) && typeof p.title==='string' && plain(p.title))) return false;\n  const exact=identifyPaper(term);\n  if (exact?.kind === 'PMID' && data.hitCount > 1) return false;\n  return !exact || records.every(p=>exact.kind==='PMID' ? String(p.id)===exact.value : typeof p.doi==='string' && p.doi.toLowerCase()===exact.value.toLowerCase());\n}\nexport function publicationCursor(data, current = '*') {\n  const next=data.nextCursorMark;\n  return typeof next==='string' && next && next.length <= 2048 && next !== current ? next : null;\n}\nexport function externalResearchLinks(term, filters = {}) {\n  const query=buildQuery(term,filters);\n  return { europePMC: `https://europepmc.org/search?query=${encodeURIComponent(query)}` };\n}\nexport async function searchPapers(term, filters, cursor = '*', signal, { timeoutMs = 50000, directTimeoutMs = 20000 } = {}) {\n  const query = buildQuery(term, filters);\n  const request = new AbortController();\n  let timedOut = false;\n  const cancel = () => request.abort();\n  if (signal?.aborted) request.abort();\n  signal?.addEventListener('abort', cancel, { once: true });\n  const timer = setTimeout(() => { timedOut = true; request.abort(); }, timeoutMs);\n  try {\n    if(request.signal.aborted)throw new DOMException('Aborted','AbortError');\n    let data;\n    try {\n      const response = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ term, filters, cursor }), signal: request.signal, credentials: 'same-origin' });\n      if ([400,401,403,413,415,429].includes(response.status)) {\n        const body=await response.json().catch(()=>({}));\n        const error=new Error(body.error || 'Sign in again or check your search before retrying.'); error.noDirectFallback=true; throw error;\n      }\n      data = await response.json().catch(() => { throw new Error(`The publication service is unavailable (${response.status}). Please try again.`); });\n      if (!response.ok && data.code === 'PUBLICATION_LIMIT_UNAVAILABLE') {\n        const error = new Error(data.error || 'Research request limits could not be verified. Retry shortly.');\n        error.noDirectFallback = true; throw error;\n      }\n      if (!response.ok) throw new Error(data.error || `The publication service is unavailable (${response.status}). Please try again.`);\n      if (!validPublicationData(data, term)) throw new Error('The publication service returned an unexpected response. Please try again.');\n    } catch (error) {\n      if (error.noDirectFallback || request.signal.aborted || cursor.startsWith('ncbi:')) throw error;\n      // Independent browser connection to the same public index. Never send identity or cookies.\n      const direct = new AbortController();\n      const cancelDirect=()=>direct.abort(); request.signal.addEventListener('abort',cancelDirect,{once:true});\n      const directTimer=setTimeout(()=>direct.abort(),directTimeoutMs);\n      try {\n        const response=await fetch(europePMCSearchURL(term,filters,cursor),{method:'GET',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{accept:'application/json'},signal:direct.signal});\n        if(!response.ok)throw new Error('The direct publication connection is unavailable.');\n        data=await response.json();\n        if(!validPublicationData(data, term))throw new Error('The direct publication connection returned an unexpected response.');\n        data={...data,executedQuery:query,provider:'Europe PMC / PubMed (direct connection)',note:'The hosted search connection was unavailable. These are live Europe PMC records loaded directly, with the same search filters.'};\n      } catch (directError) {\n        if(request.signal.aborted)throw new DOMException('Aborted','AbortError');\n        throw new Error('Research could not be loaded in the app. Open the same search on Europe PMC below, or retry shortly. No result count was returned.');\n      } finally {clearTimeout(directTimer);request.signal.removeEventListener('abort',cancelDirect);}\n    }\n    if(request.signal.aborted)throw new DOMException('Aborted','AbortError');\n    return { papers: data.resultList.result.map(normalizePaper).filter(Boolean), total: data.hitCount, nextCursor: publicationCursor(data,cursor), query: data.executedQuery || query, provider: data.provider || 'Europe PMC / PubMed', note: data.note || '', identifier: identifyPaper(term) };\n  } catch (error) {\n    if (timedOut) throw new Error('The publication service took too long. Open the same search on Europe PMC below, or retry shortly; no result count was returned.');\n    if(request.signal.aborted)throw new DOMException('Aborted','AbortError');\n    throw error;\n  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }\n}\nexport function citation(p) {\n  return `${p.authors || '[Authors unavailable]'} (${p.year || 'date unavailable'}). ${p.title} ${p.journal || '[Journal unavailable]'}${p.volume ? `, ${p.volume}` : ''}${p.pages ? `, ${p.pages}` : ''}. ${doiURL(p.doi) || p.recordURL}`;\n}\nexport function toRIS(papers) {\n  const clean = v => String(v || '').replace(/[\\r\\n]/g, ' ');\n  return papers.map(p => ['TY  - JOUR', `TI  - ${clean(p.title)}`, ...(p.authorList?.length ? p.authorList : [p.authors]).filter(Boolean).map(a => `AU  - ${clean(a)}`), `JO  - ${clean(p.journal)}`, `PY  - ${clean(p.year)}`, ...(p.doi ? [`DO  - ${clean(p.doi)}`] : []), `UR  - ${p.recordURL}`, `AN  - ${p.pmid}`, 'ER  - '].join('\\r\\n')).join('\\r\\n\\r\\n') + '\\r\\n';\n}\n" }, "/help.js": { type: "text/javascript; charset=utf-8", body: "import {formatNavigationDiagnostics} from './navigation-diagnostics.js';\nexport const appRelease = '2026-12-03-password-security';\nexport const guideKey = 'physiosidekick.guide.hidden.v1';\nexport function guideProgress(workspace = {}) {\n  return [\n    {title:'Keep a real paper',route:'research',done:!!workspace.saved?.length,detail:'Search a topic or PMID, open the original source and save a paper.'},\n    {title:'Question what you read',route:'appraisal',done:!!workspace.appraisals?.length,detail:'Open a saved paper and choose Appraise. Record your reading basis and your own findings.'},\n    {title:'Capture your learning',route:'cpd',done:!!workspace.reflections?.length,detail:'Write your reflection, next step and the time you actually spent learning.'}\n  ];\n}\nexport function guideHidden(storage) { try {return storage.getItem(guideKey)==='yes';}catch{return false;} }\nexport function setGuideHidden(storage,hidden) { try {storage.setItem(guideKey,hidden?'yes':'no');return true;}catch{return false;} }\nexport const reportCategories = {research:'Research search or paper links',saving:'Saving or syncing',anatomy:'Anatomy viewer',accessibility:'Reading or accessibility',other:'Something else'};\nexport function buildProblemReport(input, context = {}, now = new Date()) {\n  if(!Object.hasOwn(reportCategories,input.category))throw new Error('Choose a problem area.');\n  const description=String(input.description||'').trim(),expected=String(input.expected||'').trim();\n  if(description.length<10||description.length>2000)throw new Error('Describe what happened in 10\u20132,000 characters.');\n  if(expected.length>1000)throw new Error('Use up to 1,000 characters for what you expected.');\n  const route=['home','research','learn','library','cpd','fcp','practice','appraisal','study','teaching','workspace-search','paper'].includes(context.route)?context.route:'unknown';\n  const status=['loading','saved','pending','saving','offline','conflict','unavailable','error'].includes(context.syncStatus)?context.syncStatus:'unknown';\n  const device=['iPhone or iPad','Mac','Other','Not specified'].includes(input.device)?input.device:'Not specified';\n  return `PhysioSidekick problem report\\nCreated: ${now.toISOString()}\\nApp release: ${appRelease}\\nArea: ${reportCategories[input.category]}\\nPage: ${route}\\nDevice (chosen by me): ${device}\\nStorage: ${context.mode === 'trial' ? 'Browser trial (this tab only)' : context.mode === 'browse' ? 'Browsing without account saving' : 'Account workspace'}\\n${context.mode === 'browse' ? 'Account saving: not enabled' : `${context.mode === 'trial' ? 'Trial' : 'Account'} save status: ${status}`}\\nUnconfirmed device changes: ${context.pending===true?'yes':'no'}\\n\\nWhat happened / steps to reproduce:\\n${description}\\n\\nWhat I expected:\\n${expected||'Not provided'}\\n\\n${formatNavigationDiagnostics(context.navigation)}\\n\\nReport prepared on this device. It has not been sent. Review for private information before sharing.\\n`;\n}\n\nexport const versionReviewSteps = [\n {title:'Follow a research question',route:'research',detail:'Search a topic or exact PMID/DOI, open the original record and abstract, then save a paper. Check that retry and Stop search are understandable.'},\n {title:'Connect appraisal and CPD',route:'appraisal',detail:'From a saved paper, record your reading basis and own appraisal notes. Create a reflection, enter actual learning time and choose a review date. Try PDF and Word exports.'},\n {title:'Explore student learning',route:'learn',detail:'Open a supplied unit, follow its sources and try a personal revision card. Check that draft material and your own answers stay distinct.'},\n {title:'Inspect anatomy',route:'learn',anatomy:true,detail:'Choose Anatomy, then tap or select a muscle/bone. Inspect the docked facts, orientation and reset. Check the disclosed coverage gaps; the full atlas is still outstanding.'},\n {title:'Prepare a teaching session',route:'fcp',detail:'Read a supplied FCP draft, follow the source checkpoints and make an editable personal copy. Check attached references and export the plan.'},\n {title:'Check your saved work',route:'cpd',detail:'Wait for Account saved, reload, and check your reflection and review date. On another device, use the same account and Refresh from account. Export a backup from Your data & privacy.'}\n];\nexport function buildVersionReview(input, now = new Date()) {\n const notes=String(input.notes||'').trim(),device=String(input.device||'Not specified');\n if(notes.length>8000)throw new Error('Keep review notes within 8,000 characters.');\n if(!['Not specified','iPhone or iPad','Mac','Other'].includes(device))throw new Error('Choose a review device.');\n return `PhysioSidekick owner review\\nApp release: ${appRelease}\\nPrepared: ${now.toISOString()}\\nDevice: ${device}\\n\\nMy review notes:\\n${notes||'No observations entered yet.'}\\n\\nSuggested areas to cover:\\n${versionReviewSteps.map((step,i)=>`${i+1}. ${step.title}: ${step.detail}`).join('\\n\\n')}\\n\\nOutstanding product gates: comprehensive licensed anatomy, independent clinical/anatomical review, full real-device/VoiceOver verification and final public-launch data/support arrangements. This is an owner-review build, not clinical approval, a complete V1 sign-off or an App Store release.\\n\\nPrepared on this device; not submitted automatically. Avoid patient-identifiable information.\\n`;\n}\n" }, "/privacy.html": { type: "text/html; charset=utf-8", body: `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Privacy notice \xB7 PhysioSidekick</title><link rel="stylesheet" href="/styles.css"></head><body><main class="support-page"><a href="/">Back to PhysioSidekick</a><h1>Privacy notice</h1><nav class="button-row" aria-label="Business and privacy information"><a href="/privacy.html" aria-current="page">Privacy notice</a><a href="/storage.html">Cookies and device storage</a><a href="/terms.html">Terms of use</a><a href="/cancellation.html">Cancellation and refund policy</a> <a href="/support.html">Support</a></nav>
<p>Prepared 3 December 2026 \xB7 version 2026-12-03.1. Private-preview arrangements remain under review. This notice covers the current PhysioSidekick web app.</p>
<h2>Who is responsible?</h2><p>Andrew Lockhart operates the current PhysioSidekick prototype and is responsible for the personal information collected through it. Correspondence can be sent to Andrew Lockhart trading as PhysioSidekick at 7 Bowfell Close, Davenham, Northwich, Cheshire, CW9 8XE, United Kingdom. Contact <a href="mailto:theconfidentphysio@gmail.com">theconfidentphysio@gmail.com</a>. This is an educational workspace for adult physiotherapists and students, not a patient-record or clinical consultation service. Do not enter identifiable patient information, confidential case records, payment-card details or unnecessary health information.</p>
<h2>Information and purposes</h2><table><caption>How we use information</caption><thead><tr><th>Information</th><th>Purpose and lawful basis</th></tr></thead><tbody>
<tr><td>Account identifier, email and display name; in the independent private preview, password salt/versioned hash, hashed session tokens, invite and recovery records</td><td>Authenticate access, separate accounts and provide requested saving. Performance of the service arrangement with you. Email/name are processed for sign-in; the learning-workspace table is keyed by account identifier. Preview passwords are stored as salted hashes and can be strengthened automatically after a correct sign-in without changing your password. Readable passwords are not stored. Session and recovery tokens are stored as hashes. Account security also serves our legitimate interests in preventing unauthorised access.</td></tr>
<tr><td>Saved publication records, notes, collections, searches, appraisals, reflections, review dates, teaching plans and revision cards</td><td>Save, organise, synchronise, recover and export your learning at your request. Performance of the service arrangement. Saving is optional; browsing and the tab-only demo are available without an account.</td></tr>
<tr><td>Trial dates, plan entitlement, minimum payment-provider identifiers and risk flags where applicable</td><td>Administer access, avoid duplicate subscriptions and misuse, and handle billing when launched. Service performance and our legitimate interests in service security and fair trial use. The app does not collect card numbers.</td></tr>
<tr><td>Research terms, paper identifiers and technical request information</td><td>Retrieve research, prevent abuse and diagnose availability. Service performance and legitimate interests in operating a secure, reliable app. Never include patient details in a query.</td></tr>
<tr><td>Support emails, voluntarily shared reports and verified privacy requests</td><td>Answer questions, resolve faults and handle rights/complaints. Service performance for account support; legitimate interests for general enquiries; legal obligations for data-rights handling.</td></tr></tbody></table>
<p>We do not sell personal information, use learning notes for advertising, or make automated decisions with legal or similarly significant effects about you. Recall ratings and reading-basis declarations are your own learning records, not competence or employment decisions. This app does not send your notes to an AI model to generate answers. Hosting providers still process hosted data to operate and secure their services.</p>
<h2>Providers, recipients and transfers</h2><ul><li><strong>Hosting depends on the deployment:</strong> the independent protected preview at physiosidekick-preview.theconfidentphysio.workers.dev uses operator-managed Cloudflare Workers and D1 with invite-only PhysioSidekick accounts. It does not use ChatGPT platform sign-in. Cloudflare processes account, workspace and technical request data for hosting/security. Account-specific contractual, regional, log and backup arrangements remain to be verified before wider release. The separate ChatGPT Sites deployment uses OpenAI platform sign-in and hosting; OpenAI's <a href="https://openai.com/policies/chatgpt-sites-data-processing-addendum/">Sites data-processing addendum</a> describes the Sites hosted-data terms, and its <a href="https://openai.com/policies/sub-processor-list/">subprocessor list</a> describes hosting/infrastructure suppliers. The Sites DPA describes transfer safeguards; its applicability does not establish the independent preview\u2019s direct Cloudflare arrangements. Processing may take place outside the UK, including the US; we do not promise UK-only or EU-only storage.</li><li><strong>Resend (private-preview owner recovery only):</strong> receives the owner recipient email, sender and recovery message containing a temporary code. The app does not send the account password or learning workspace to Resend. The testing sender is restricted to the owner; general user recovery emails and public registration are not open. Provider terms, message/log retention, subprocessors and transfer arrangements require verification before wider use.</li><li><strong>Europe PMC / EMBL-EBI and NCBI/PubMed:</strong> research terms and paper identifiers are sent to obtain public records. Our server does not forward your sign-in identity or learning notes. The direct browser fallback to Europe PMC exposes your connecting IP and normal browser/network request information to that provider.</li><li><strong>Google/Gmail:</strong> the support mailbox processes messages you choose to send. Do not email your full portfolio or identity documents unless we first explain why a particular item is necessary. Google's <a href="https://policies.google.com/privacy">privacy information</a> applies to its service.</li><li><strong>Stripe, when paid billing opens:</strong> hosted payment and subscription management under <a href="https://stripe.com/privacy">Stripe's privacy policy</a>. It receives payment/account details you provide to it; the app keeps minimum customer, subscription-session and entitlement references. Paid subscriptions are currently off.</li><li>Original-paper and other external sites receive requests when you open their links and operate under their own notices. We may share information where required by law or to resolve a genuine security issue or legal claim.</li></ul>
<h2>Retention and removal</h2><ul><li><strong>Learning records:</strong> kept to provide the workspace until you remove them, clear it or ask for erasure. There is no automatic inactivity expiry. Keep your own backups for long-term CPD needs.</li><li><strong>Cleared workspace:</strong> active learning content is removed; a minimal account/revision marker remains to stop older tabs restoring it. Trial/billing eligibility and rights-request records are separate. Clearing is not complete account closure.</li><li><strong>Support:</strong> routine correspondence is reviewed for deletion 12 months after resolution. A genuine dispute or legal duty can justify a longer, restricted copy; we record the reason and review date.</li><li><strong>Rights register:</strong> account reference, sign-in email, request type, receipt time and handling status are retained while the request is open and reviewed for deletion three years after closure. No portfolio text or identity-document upload is requested by the form.</li><li><strong>Technical data:</strong> our publication cache has a five-minute reuse lifetime in memory; expired allocations may remain until overwritten or the process ends. Anonymous publication counters and navigation diagnostics are temporary memory data. Signed-in research limits use a hashed account reference, counters and window timestamps in the account database; they do not store the query, email, IP address or learning notes. Search and abstract requests share limits of 30 per minute and 300 per 24 hours, including cached results and failed provider attempts. Counters older than two days are removed in bounded batches during later research requests; this is not an exact deletion deadline. Account closure removes the active research counter. Sign-in abuse counters use a hashed normalised email reference and are cleaned in bounded batches on successful session creation after they are over one day old; inactivity may delay cleanup. Platform logs, traffic metrics and backups follow the hosting provider's arrangements. Exact per-Site backup/log expiry has not been confirmed, so we do not promise a particular purge date; a wider erasure request includes supplier follow-up.</li><li><strong>Private-preview account security:</strong> account sessions expire after up to seven days and can be revoked earlier. Email recovery codes expire after 15 minutes and are single-use; an emergency code remains usable until replaced or invalidated by a password change. Expiry prevents use but does not itself guarantee deletion of timestamps, provider delivery records or backups. Account closure removes active account/workspace rows; supplier backups and downloaded copies need separate handling.</li><li><strong>Future payment records:</strong> only what is needed for access, accounting, refunds, disputes and applicable legal duties will be retained. Paid launch requires the final accounting-retention and supplier arrangements to be recorded.</li></ul>
<h2>On your device</h2><p>Account recovery copies use local storage, the browser demo uses this tab's session storage, and reading/setup preferences are remembered when used. Unqueued editor drafts, report drafts and recent navigation events stay in memory for the current visit. Exports/downloads stay wherever you save them and are not removed by clearing the app. See the <a href="/storage.html">storage notice</a> for details and cleanup choices.</p>
<h2>Your rights and choices</h2><p>You can ask for access, correction, erasure, restriction or a portable copy where applicable. You can also <strong>object to processing based on legitimate interests</strong>; we will assess your circumstances. These rights are not absolute. If we rely on consent for a future optional use, you can withdraw it without affecting earlier lawful use. No marketing consent is currently requested.</p><p>Open Your data & privacy \u2192 Privacy requests in the app to submit an account-verified request, or email <a href="mailto:theconfidentphysio@gmail.com">theconfidentphysio@gmail.com</a>. Email is available even without signing in. A request reference alone is not proof of identity. We ask only for proportionate verification and do not routinely require photo ID. We normally respond within one calendar month; if a lawful extension is needed, we explain within that initial period.</p><h2>Data protection complaints</h2><p>If you are unhappy with how we use your personal information, email <a href="mailto:theconfidentphysio@gmail.com">theconfidentphysio@gmail.com</a>. You do not need to sign in or use legal terms. We aim to acknowledge data protection complaints within five UK working days and will acknowledge them no later than 30 calendar days after receipt. We investigate promptly, keep you informed where needed and explain the outcome without undue delay. You can complain to the <a href="https://ico.org.uk/make-a-complaint/data-protection-complaints/">ICO</a>. A separate data rights request retains its own legal response deadline.</p><h2>Changes and contact</h2><p>Material changes will be explained in the app. You can download this notice below. The app is not designed for children. If you believe inappropriate personal information has been entered, contact us so we can restrict and remove it appropriately.</p><p><a href="/privacy.html" download>Download this page (.html)</a></p></main></body></html>` }, "/storage.html": { type: "text/html; charset=utf-8", body: `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Cookies and device storage \xB7 PhysioSidekick</title><link rel="stylesheet" href="/styles.css"></head><body><main class="support-page"><a href="/">Back to PhysioSidekick</a><h1>Cookies and device storage</h1><nav class="button-row" aria-label="Business and privacy information"><a href="/privacy.html">Privacy notice</a><a href="/storage.html" aria-current="page">Cookies and device storage</a><a href="/terms.html">Terms of use</a><a href="/cancellation.html">Cancellation and refund policy</a> <a href="/support.html">Support</a></nav>
<p>Updated 29 November 2026. PhysioSidekick does not add advertising cookies, marketing pixels, session replay or a third-party analytics SDK. The hosting/sign-in platform can collect operational, security and traffic data under its own published arrangements.</p><h2>What the app stores</h2><table><caption>Storage used by current features</caption><thead><tr><th>Storage</th><th>Purpose and duration</th></tr></thead><tbody><tr><td>Account recovery: physiosidekick.account.*</td><td>Pending/invalid changes and a revision reference for a signed-in workspace. Retained on this browser until confirmed save, explicit cleanup/recovery, or browser site-data removal; an empty recovery envelope may remain.</td></tr><tr><td>Tab demo: physiosidekick.trial.*</td><td>Records/recovery in this tab's session storage. Can survive a reload; normally cleared when the tab/browser session ends. Browser session restoration can retain it longer.</td></tr><tr><td>Reading and guide preferences</td><td>Text size, reading choices and setup-guide visibility, kept in local storage until changed or browser site data is cleared.</td></tr><tr><td>Legacy workspace/import marker</td><td>Earlier browser records and an import fingerprint needed to recover or avoid repeatedly importing the same records. Explicit clearing removes this device's relevant legacy/recovery copies where browser access succeeds.</td></tr><tr><td>Current-visit memory</td><td>Unqueued editor/form/report drafts, display/search state and up to 20 allowlisted navigation/control events. Reload/close/workspace reset clears these; download drafts first.</td></tr><tr><td>Sign-in/platform cookies</td><td>Managed by the authentication/hosting service for access and service operation. The app does not set their expiry or receive your password.</td></tr></tbody></table>
<p>These app storage uses support saving/recovery or choices you request; they are not used for advertising. We do not ask you to accept unnecessary tracking to use the app. Any future optional tracking would need its own notice and appropriate choice before it is enabled.</p><h2>Control and cleanup</h2><ol><li>Export a workspace backup and download unqueued drafts before removing browser data.</li><li>Use Clear saved learning records for the active account workspace, or Clear this trial for the tab demo. Clearing learning records does not close your PhysioSidekick account or a separate platform account. It also does not cancel a future subscription.</li><li>Use your browser's site-data controls to remove remaining preferences/recovery copies. Repeat on other devices; this may sign you out.</li><li>Delete downloaded exports separately from your Files/downloads location if you no longer need them.</li></ol><p>Blocking storage can stop recovery/demo saving from working. The app warns when it cannot confirm storage. <a href="/privacy.html">Read the privacy notice</a> or contact <a href="mailto:theconfidentphysio@gmail.com">theconfidentphysio@gmail.com</a>.</p><p><a href="/storage.html" download>Download this page (.html)</a></p></main></body></html>` } };

// worker/security.js
var securityHeaders = {
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://www.ebi.ac.uk; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  "strict-transport-security": "max-age=31536000",
  "x-frame-options": "DENY",
  "cross-origin-opener-policy": "same-origin",
  "cross-origin-resource-policy": "same-origin",
  "x-permitted-cross-domain-policies": "none",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin"
};
function withSecurityHeaders(response) {
  const headers2 = new Headers(response.headers);
  for (const [key, value] of Object.entries(securityHeaders)) headers2.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: headers2 });
}

// worker/operations.js
function serviceFailure(request, response) {
  if (response.status < 500) return null;
  const path = new URL(request.url).pathname;
  const service = path === "/api/workspace" ? "workspace" : ["/api/research", "/api/paper"].includes(path) ? "publications" : path === "/api/account" || path.startsWith("/api/account/") || path.startsWith("/__preview/account/") ? "accounts" : ["/api/privacy-requests", "/api/privacy-admin"].includes(path) ? "privacy" : path === "/__preview/login" ? "preview_gate" : null;
  return service ? { service, status: response.status } : null;
}
function recordServiceFailure(request, response) {
  const signal = serviceFailure(request, response);
  if (signal) console.warn("service_unavailable", JSON.stringify(signal));
  return response;
}

// web/plans.js
var freeLimits = Object.freeze({ saved: 10, appraisals: 3, reflections: 3, teachingPlans: 1, studySets: 1, cards: 10 });
var planLabels = { saved: "saved papers", appraisals: "paper appraisals", reflections: "CPD reflections", teachingPlans: "teaching plans", studySets: "revision sets", cards: "cards per revision set" };
function plusAccess(membership, now = Date.now()) {
  return !!membership && (membership.kind === "owner" || ["trial", "paid"].includes(membership.kind) && Number(membership.expiresAt) > now);
}
function freeWorkspaceViolation(next, prior = {}) {
  for (const key of ["saved", "appraisals", "reflections", "teachingPlans", "studySets"]) {
    const before = prior[key] || [], after = next[key] || [];
    if (after.length > freeLimits[key] && after.some((x) => !before.some((y) => y.id === x.id))) return `Free includes ${freeLimits[key]} ${planLabels[key]}. Keep your existing records or choose PhysioSidekick+ to add more.`;
  }
  for (const set of next.studySets || []) {
    const before = (prior.studySets || []).find((s) => s.id === set.id)?.cards || [];
    if (set.cards.length > freeLimits.cards && set.cards.some((c) => !before.some((old) => old.id === c.id))) return "Free includes 10 cards per revision set. Save your existing work or choose PhysioSidekick+ to add more.";
  }
  return "";
}

// worker/membership.js
var memberHeaders = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, private", "vary": "Cookie", "x-content-type-options": "nosniff" };
var memberJSON = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: memberHeaders });
var signedOwner = (request) => request.headers.get("oai-authenticated-user-id") && request.headers.get("oai-authenticated-user-email") ? request.headers.get("oai-authenticated-user-id") : null;
var sameOrigin = (request) => request.headers.get("origin") === new URL(request.url).origin && request.headers.get("sec-fetch-site") !== "cross-site";
async function memberRow(env, owner) {
  return owner && env.DB ? env.DB.prepare("SELECT * FROM memberships WHERE owner_id = ?").bind(owner).first() : null;
}
function billingConfigured(env) {
  return ["test", "live"].includes(env.STRIPE_MODE) && !!env.STRIPE_ACCOUNT_ID && ["rk_", "sk_"].some((prefix) => env.STRIPE_SECRET_KEY?.startsWith(`${prefix}${env.STRIPE_MODE}_`)) && !!env.STRIPE_WEBHOOK_SECRET && !!env.STRIPE_PLUS_MONTHLY_PRICE && !!env.STRIPE_PLUS_ANNUAL_PRICE && !!env.STRIPE_PORTAL_CONFIGURATION;
}
function billingReady(env) {
  return billingConfigured(env) && env.PLUS_BILLING_ENABLED === "true" && env.PLUS_MERCHANT_READY === "true";
}
async function membershipFor(request, env, now = Date.now()) {
  const owner = signedOwner(request), email = request.headers.get("oai-authenticated-user-email")?.toLowerCase();
  const admin = (env.PLUS_OWNER_EMAILS || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  const row = await memberRow(env, owner);
  let membership = { kind: "free", expiresAt: null };
  if (owner && (env.ACCOUNT_MODE === "multi" ? owner === env.PREVIEW_OWNER_ID : admin.includes(email))) membership = { kind: "owner", expiresAt: null };
  else if (!row?.risk_hold) {
    if (Number(row?.paid_until) > now) membership = { kind: "paid", expiresAt: Number(row.paid_until) };
    else if (Number(row?.trial_ends_at) > now) membership = { kind: "trial", expiresAt: Number(row.trial_ends_at) };
  }
  return { ...membership, canStartTrial: !!owner && !row?.trial_started_at && !row?.stripe_customer_id && !row?.risk_hold && membership.kind === "free", trialUsed: !!row?.trial_started_at, billingEnabled: billingReady(env), billingManageable: billingConfigured(env), hasBillingAccount: !!row?.stripe_customer_id };
}
async function membershipAPI(request, env) {
  const url = new URL(request.url), owner = signedOwner(request);
  if (url.pathname === "/api/membership" && request.method === "GET") {
    try {
      return memberJSON(await membershipFor(request, env));
    } catch {
      return memberJSON({ error: "Plan status could not be verified. Existing records are still available." }, 503);
    }
  }
  if (url.pathname !== "/api/membership/trial") return memberJSON({ error: "Not found" }, 404);
  if (request.method !== "POST") return memberJSON({ error: "Use POST" }, 405);
  if (!owner) return memberJSON({ error: "Sign in to start your 14-day PhysioSidekick+ trial." }, 401);
  if (!sameOrigin(request)) return memberJSON({ error: "Request origin does not match." }, 403);
  if (!env.DB) return memberJSON({ error: "Plan storage is unavailable." }, 503);
  try {
    const membership = await membershipFor(request, env);
    if (plusAccess(membership) || !membership.canStartTrial) return memberJSON({ error: "This account has already used its trial or has a membership." }, 409);
    const now = Date.now(), end = now + 14 * 864e5;
    await env.DB.prepare("INSERT INTO memberships (owner_id) VALUES (?) ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id").bind(owner).first();
    const row = await env.DB.prepare("UPDATE memberships SET trial_started_at = ?, trial_ends_at = ? WHERE owner_id = ? AND trial_started_at IS NULL AND stripe_customer_id IS NULL AND risk_hold = 0 RETURNING owner_id").bind(now, end, owner).first();
    if (!row) return memberJSON({ error: "This account has already used its trial." }, 409);
    return memberJSON(await membershipFor(request, env));
  } catch {
    return memberJSON({ error: "The trial could not be started. No payment was taken." }, 503);
  }
}
var protectedAnatomyAssets = /* @__PURE__ */ new Set(["/skeleton.glb", "/muscles.glb", "/anatomy-viewer.js", "/student-units.js", "/learning-packs.js"]);
async function anatomyAccess(request, env) {
  try {
    if (plusAccess(await membershipFor(request, env))) return null;
    return memberJSON({ error: "Interactive anatomy is included with PhysioSidekick+." }, 403);
  } catch {
    return memberJSON({ error: "Anatomy access could not be verified. Retry shortly." }, 503);
  }
}

// web/research.js
function plain(value = "") {
  return String(value).replace(/<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?\s*\/?>/gi, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => Number(n) <= 1114111 ? String.fromCodePoint(Number(n)) : "").replace(/\s+/g, " ").trim();
}
function safeURL(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}
function identifyPaper(term = "") {
  const text = term.trim();
  const pmid = text.match(/^(?:PMID\s*:?\s*)?([1-9]\d{0,8})$/i);
  if (pmid) return { kind: "PMID", value: pmid[1] };
  const doi = text.match(/^(?:DOI\s*:?\s*|https:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/[^\s"<>\\]+)$/i);
  if (doi) return { kind: "DOI", value: doi[1] };
  try {
    const u = new URL(text);
    if (u.protocol === "https:" && u.hostname === "pubmed.ncbi.nlm.nih.gov" && /^\/\d{1,9}\/?$/.test(u.pathname)) return { kind: "PMID", value: u.pathname.replaceAll("/", "") };
  } catch {
  }
  return null;
}
var defaultFilters = { type: "all", years: "", openAccess: false, sort: "relevance", match: "all", field: "titleAbstract", author: "" };
var wordsFor = (text) => String(text).normalize("NFKC").replace(/[^\p{L}\p{N}\s'-]/gu, " ").trim().split(/\s+/).filter(Boolean);
function buildQuery(term, filters = {}, now = /* @__PURE__ */ new Date()) {
  if (term.length > 250) throw new Error("Use up to 250 characters for your search.");
  const identifier = identifyPaper(term);
  if (identifier) return identifier.kind === "PMID" ? `EXT_ID:${identifier.value} AND SRC:MED` : `DOI:"${identifier.value}" AND SRC:MED`;
  if (/^(https?:\/\/|doi\s*(?::|\s|$)|pmid\s*(?::|\s|$)|10\.\d{4,9}\/)/i.test(term.trim())) throw new Error("Enter a complete DOI, PMID or HTTPS PubMed link. For topics, use keywords instead of a website address.");
  const words = wordsFor(term);
  const author = wordsFor(filters.author || "").join(" ");
  if (!words.length && !author) throw new Error("Enter a topic, paper title, author, DOI or PMID.");
  if (words.length > 35 || author.length > 100) throw new Error("Please shorten your keywords or author name.");
  const prefix = filters.field === "title" ? "TITLE:" : filters.field === "all" ? "" : "TITLE_ABS:";
  const expression = filters.match === "phrase" ? `${prefix}"${words.join(" ")}"` : words.map((w) => `${prefix}"${w}"`).join(filters.match === "any" ? " OR " : " AND ");
  let query = `${words.length ? `(${expression}) AND ` : ""}SRC:MED`;
  if (author) query += ` AND AUTH:"${author}"`;
  if (filters.type === "review") query += ' AND PUB_TYPE:"systematic review"';
  if (filters.type === "trial") query += ' AND PUB_TYPE:"randomized controlled trial"';
  if (filters.openAccess) query += " AND OPEN_ACCESS:y";
  if (["2", "5"].includes(String(filters.years))) {
    const since = new Date(now);
    since.setUTCFullYear(now.getUTCFullYear() - Number(filters.years));
    query += ` AND FIRST_PDATE:[${since.toISOString().slice(0, 10)} TO ${now.toISOString().slice(0, 10)}]`;
  }
  if (filters.sort === "newest") query += " sort_date:y";
  return query;
}
function europePMCSearchURL(term, filters = {}, cursor = "*") {
  if (typeof cursor !== "string" || !cursor || cursor.length > 2048 || cursor.startsWith("ncbi:")) throw new Error("Start a new Europe PMC search.");
  const url = new URL("https://www.ebi.ac.uk/europepmc/webservices/rest/search");
  Object.entries({ query: buildQuery(term, filters), format: "json", resultType: "core", pageSize: "8", cursorMark: cursor }).forEach(([k, v]) => url.searchParams.set(k, v));
  return url;
}
function validPublicationData(data, term = "") {
  const records = data?.resultList?.result;
  if (!Number.isSafeInteger(data?.hitCount) || data.hitCount < 0 || !Array.isArray(records) || records.length > 8 || records.length > data.hitCount || data.hitCount > 0 && !records.length || new Set(records.map((p) => String(p?.id))).size !== records.length) return false;
  if (!records.every((p) => p?.source === "MED" && /^[1-9]\d{0,8}$/.test(String(p.id)) && typeof p.title === "string" && plain(p.title))) return false;
  const exact = identifyPaper(term);
  if (exact?.kind === "PMID" && data.hitCount > 1) return false;
  return !exact || records.every((p) => exact.kind === "PMID" ? String(p.id) === exact.value : typeof p.doi === "string" && p.doi.toLowerCase() === exact.value.toLowerCase());
}

// web/workspace-data.js
var emptyWorkspace = () => ({ saved: [], reflections: [], searches: [], appraisals: [], teachingPlans: [], studySets: [] });
var fail = (message) => {
  throw new Error(message);
};
var str = (v, max, label, required = false) => {
  if (v == null && !required) return "";
  if (typeof v !== "string" || v.length > max || required && !v.trim()) fail(`Invalid ${label}.`);
  return v;
};
var list = (v, max, label) => {
  if (!Array.isArray(v) || v.length > max) fail(`Invalid ${label}; limit ${max}.`);
  return v;
};
function unique(items, key, label) {
  if (new Set(items.map(key)).size !== items.length) fail(`Duplicate ${label}.`);
  return items;
}
function validateWorkspace(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) fail("Invalid workspace.");
  const saved = list(input.saved, 500, "saved papers").map((p) => {
    if (!p || !/^\d{1,9}$/.test(p.pmid) || p.id !== `MED:${p.pmid}`) fail("Invalid paper identifier.");
    const doi = str(p.doi, 1e3, "DOI");
    if (doi && !/^10\.\d{4,9}\/[^\s"<>\\]+$/i.test(doi)) fail("Invalid DOI.");
    const link = (url) => {
      if (!safeURL(url)) fail("Invalid full-text URL.");
      return safeURL(url);
    };
    const paper = {
      id: p.id,
      pmid: p.pmid,
      title: str(p.title, 4e3, "paper title", true),
      authors: str(p.authors, 12e3, "authors"),
      authorList: list(p.authorList || [], 1e3, "author names").map((a) => str(a, 500, "author name")),
      journal: str(p.journal, 2e3, "journal"),
      year: str(p.year, 20, "year"),
      date: str(p.date, 30, "date"),
      volume: str(p.volume, 100, "volume"),
      issue: str(p.issue, 100, "issue"),
      pages: str(p.pages, 100, "pages"),
      doi,
      abstract: str(p.abstract, 8e4, "abstract"),
      types: list(p.types || [], 100, "publication types").map((t) => str(t, 200, "publication type")),
      openAccess: p.openAccess === true,
      retracted: p.retracted === true,
      fullText: p.fullText ? link(p.fullText) : null,
      fullTextLinks: list(p.fullTextLinks || [], 50, "full-text links").map((l) => ({ url: link(l.url), style: str(l.style, 100, "link style"), provider: str(l.provider, 200, "link provider") })),
      recordURL: `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`,
      indexedURL: `https://europepmc.org/article/MED/${p.pmid}`,
      retrievedAt: str(p.retrievedAt, 100, "retrieval time"),
      savedAt: str(p.savedAt, 100, "saved time"),
      notes: str(p.notes, 2e4, "paper notes"),
      collection: str(p.collection, 80, "collection")
    };
    if (p.abstractSource) {
      if (p.abstractSource !== "PubMed (NCBI)" || !["available", "notIndexed"].includes(p.abstractStatus) || !Number.isFinite(Date.parse(p.abstractRetrievedAt)) || p.abstractStatus === "available" !== Boolean(paper.abstract.trim())) fail("Invalid abstract provenance.");
      Object.assign(paper, { abstractSource: p.abstractSource, abstractStatus: p.abstractStatus, abstractRetrievedAt: str(p.abstractRetrievedAt, 100, "abstract retrieval time"), abstractCopyright: str(p.abstractCopyright, 1e4, "abstract copyright") });
    }
    return paper;
  });
  const reflections = list(input.reflections, 1e3, "reflections").map((r) => {
    if (!r || !/^[a-zA-Z0-9_-]{1,100}$/.test(r.id)) fail("Invalid reflection identifier.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !Number.isFinite(Date.parse(r.date)) || new Date(r.date).toISOString().slice(0, 10) !== r.date) fail("Invalid reflection date.");
    if (r.followUpDate && (!/^\d{4}-\d{2}-\d{2}$/.test(r.followUpDate) || !Number.isFinite(Date.parse(r.followUpDate)) || new Date(r.followUpDate).toISOString().slice(0, 10) !== r.followUpDate || r.followUpDate < r.date)) fail("Choose a valid review date on or after the activity date.");
    if (!Number.isInteger(r.minutes) || r.minutes < 1 || r.minutes > 1440) fail("Invalid learning time.");
    if (r.appraisalId && (!/^[a-zA-Z0-9_-]{1,100}$/.test(r.appraisalId) || !/^MED:\d{1,9}$/.test(r.paperId) || !["abstract", "fullText"].includes(r.basis))) fail("Invalid linked appraisal reflection.");
    return { id: r.id, date: r.date, minutes: r.minutes, title: str(r.title, 180, "reflection title", true), kind: str(r.kind, 100, "activity", true), learning: str(r.learning, 1e4, "learning", true), action: str(r.action, 1e4, "next step", true), source: str(r.source, 1e3, "source"), ...r.sourceRetracted === true || saved.some((p) => p.id === r.paperId && p.retracted) ? { sourceRetracted: true } : {}, outcome: str(r.outcome, 6e3, "follow-up outcome"), followUpDate: str(r.followUpDate, 10, "follow-up date"), ...r.appraisalId ? { appraisalId: str(r.appraisalId, 100, "linked appraisal"), paperId: str(r.paperId, 100, "linked paper"), basis: str(r.basis, 30, "reflection reading basis") } : {} };
  });
  const appraisals = list(input.appraisals || [], 1e3, "appraisals").map((a) => {
    if (!a || !/^[a-zA-Z0-9_-]{1,100}$/.test(a.id) || !/^\d{1,9}$/.test(a.pmid) || a.paperId !== `MED:${a.pmid}`) fail("Invalid appraisal identifier.");
    if (!Number.isFinite(Date.parse(a.updatedAt))) fail("Invalid appraisal time.");
    if (!["notRead", "abstract", "fullText"].includes(a.basis)) fail("Invalid appraisal reading basis.");
    const result = { id: a.id, paperId: a.paperId, pmid: a.pmid, sourceRetracted: a.sourceRetracted === true || saved.some((p) => p.id === a.paperId && p.retracted), basis: a.basis, title: str(a.title, 4e3, "appraisal paper title", true), citation: str(a.citation, 2e4, "appraisal citation"), design: str(a.design, 200, "study design"), updatedAt: str(a.updatedAt, 100, "appraisal time") };
    for (const key of ["question", "findings", "strengths", "limitations", "applicability", "uncertainties", "nextStep"]) result[key] = str(a[key], 5e3, "appraisal notes");
    return result;
  });
  const teachingPlans = list(input.teachingPlans || [], 200, "teaching plans").map((t) => {
    if (!t || !/^[a-zA-Z0-9_-]{1,100}$/.test(t.id) || !Number.isFinite(Date.parse(t.updatedAt))) fail("Invalid teaching plan identifier or time.");
    if (!Number.isInteger(t.minutes) || t.minutes < 5 || t.minutes > 480) fail("Invalid session length; use 5 to 480 minutes.");
    const plan = { id: t.id, title: str(t.title, 180, "session title"), audience: str(t.audience, 120, "session audience"), minutes: t.minutes, updatedAt: str(t.updatedAt, 100, "session time") };
    for (const key of ["objectives", "discussion", "agenda", "preparation", "takeaways", "guidance"]) plan[key] = str(t[key], 6e3, "teaching plan notes");
    plan.sources = unique(list(t.sources || [], 20, "session sources").map((source2) => {
      if (!source2 || !/^[1-9]\d{0,8}$/.test(source2.pmid) || !["notRead", "notRecorded", "abstract", "fullText"].includes(source2.readingBasis) || !Number.isFinite(Date.parse(source2.attachedAt))) fail("Invalid teaching source.");
      return { pmid: source2.pmid, title: str(source2.title, 4e3, "source title", true), citation: str(source2.citation, 2e4, "source citation", true), readingBasis: source2.readingBasis, retracted: source2.retracted === true, attachedAt: str(source2.attachedAt, 100, "source attachment time") };
    }), (source2) => source2.pmid, "session sources");
    return plan;
  });
  const studySets = list(input.studySets || [], 100, "study sets").map((set) => {
    if (!set || !/^[a-zA-Z0-9_-]{1,100}$/.test(set.id) || !Number.isFinite(Date.parse(set.updatedAt))) fail("Invalid study set identifier or time.");
    const cards = unique(list(set.cards || [], 100, "revision cards").map((card) => {
      if (!card || !/^[a-zA-Z0-9_-]{1,100}$/.test(card.id) || !Number.isFinite(Date.parse(card.updatedAt)) || !["unrated", "again", "recalled"].includes(card.rating) || !Number.isInteger(card.reviews) || card.reviews < 0 || card.reviews > 1e6) fail("Invalid revision card.");
      if (card.rating !== "unrated" && !Number.isFinite(Date.parse(card.reviewedAt))) fail("Invalid card review time.");
      const source2 = card.source;
      if (!source2 || !/^[1-9]\d{0,8}$/.test(source2.pmid) || !["notRead", "notRecorded", "abstract", "fullText"].includes(source2.readingBasis) || !Number.isFinite(Date.parse(source2.attachedAt))) fail("Invalid revision source.");
      return { id: card.id, question: str(card.question, 1e3, "revision question", true), answer: str(card.answer, 6e3, "revision answer", true), updatedAt: str(card.updatedAt, 100, "card edit time"), rating: card.rating, reviewedAt: str(card.reviewedAt, 100, "review time"), reviews: card.reviews, source: { pmid: source2.pmid, title: str(source2.title, 4e3, "card source title", true), citation: str(source2.citation, 2e4, "card citation", true), readingBasis: source2.readingBasis, retracted: source2.retracted === true, attachedAt: str(source2.attachedAt, 100, "card source time") } };
    }), (card) => card.id, "revision cards");
    return { id: set.id, title: str(set.title, 180, "study set title"), updatedAt: str(set.updatedAt, 100, "study edit time"), cards };
  });
  const searches = list(input.searches || [], 20, "saved searches").map((s) => {
    const f = s.filters || {};
    const filters = { ...defaultFilters };
    for (const [key, values] of Object.entries({ type: ["all", "trial", "review"], years: ["", "2", "5"], sort: ["relevance", "newest"], match: ["all", "any", "phrase"], field: ["titleAbstract", "title", "all"] })) {
      if (f[key] != null && !values.includes(f[key])) fail("Invalid saved search option.");
      if (f[key] != null) filters[key] = f[key];
    }
    filters.openAccess = f.openAccess === true;
    filters.author = str(f.author, 100, "search author");
    return { term: str(s.term, 250, "search term"), filters, savedAt: str(s.savedAt, 100, "search time") };
  });
  return { saved: unique(saved, (p) => p.id, "papers"), reflections: unique(reflections, (r) => r.id, "reflections"), searches, appraisals: unique(appraisals, (a) => a.id, "appraisals"), teachingPlans: unique(teachingPlans, (t) => t.id, "teaching plans"), studySets: unique(studySets, (set) => set.id, "study sets") };
}

// worker/api.js
var headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, private", "x-content-type-options": "nosniff", "vary": "Cookie" };
var json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
async function workspaceAPI(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/api/workspace") return json({ error: "Not found" }, 404);
  const owner = request.headers.get("oai-authenticated-user-id");
  if (!owner || !request.headers.get("oai-authenticated-user-email")) return json({ error: "Sign in to use your account workspace." }, 401);
  if (!env.DB) return json({ error: "Account storage is not available. Your browser copy has not been removed." }, 503);
  if (!["GET", "PUT"].includes(request.method)) return new Response(null, { status: 405, headers: { ...headers, allow: "GET, PUT" } });
  try {
    if (request.method === "GET") {
      const row = await env.DB.prepare("SELECT data, revision, updated_at FROM workspaces WHERE owner_id = ?").bind(owner).first();
      let name = request.headers.get("oai-authenticated-user-full-name") || "Your workspace";
      if (request.headers.get("oai-authenticated-user-full-name-encoding") === "percent-encoded-utf-8") {
        try {
          name = decodeURIComponent(name);
        } catch {
          name = "Your workspace";
        }
      }
      return json({ membership: await membershipFor(request, env), account: { id: owner, name }, workspace: row ? JSON.parse(row.data) : emptyWorkspace(), revision: row?.revision || 0, updatedAt: row?.updated_at || null });
    }
    if (request.headers.get("origin") !== url.origin || request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Request origin does not match." }, 403);
    if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "Expected JSON." }, 415);
    const limit = 2 * 1024 * 1024;
    if (Number(request.headers.get("content-length") || 0) > limit) return json({ error: "Workspace exceeds the 2 MB prototype limit. Export it before reducing saved records." }, 413);
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "Missing workspace." }, 400);
    let bytes = 0;
    const chunks = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        return json({ error: "Workspace exceeds the 2 MB prototype limit." }, 413);
      }
      chunks.push(value);
    }
    const buffer = new Uint8Array(bytes);
    let at = 0;
    for (const chunk of chunks) {
      buffer.set(chunk, at);
      at += chunk.byteLength;
    }
    let body, workspace;
    try {
      body = JSON.parse(new TextDecoder().decode(buffer));
      workspace = validateWorkspace(body.workspace);
    } catch (e) {
      return json({ error: e.message || "Invalid workspace." }, 400);
    }
    if (body.accountId !== void 0 && body.accountId !== owner) return json({ error: "The signed-in account changed. Reload before saving. Your pending changes remain on the original device." }, 409);
    if (!Number.isSafeInteger(body.revision) || body.revision < 0) return json({ error: "Invalid workspace revision." }, 400);
    const current = await env.DB.prepare("SELECT data FROM workspaces WHERE owner_id = ?").bind(owner).first();
    const prior = current ? JSON.parse(current.data) : null;
    const membership = await membershipFor(request, env);
    const violation = plusAccess(membership) ? "" : freeWorkspaceViolation(workspace, prior || {});
    if (violation) return json({ error: violation, code: "PLUS_REQUIRED" }, 402);
    if (!Array.isArray(body.workspace.appraisals) && prior?.appraisals?.length) return json({ error: "This app tab is out of date. Export pending changes, then reload before saving appraisal records." }, 409);
    if (!Array.isArray(body.workspace.teachingPlans) && prior?.teachingPlans?.length) return json({ error: "This app tab is out of date. Export pending changes, then reload before saving teaching plans." }, 409);
    if (!Array.isArray(body.workspace.studySets) && prior?.studySets?.length) return json({ error: "This app tab is out of date. Export pending changes, then reload before saving revision cards." }, 409);
    for (const reflection of workspace.reflections) {
      const raw = body.workspace.reflections.find((r) => r.id === reflection.id);
      const old = prior?.reflections?.find((r) => r.id === reflection.id);
      if (old?.followUpDate && !Object.hasOwn(raw, "followUpDate") && old.followUpDate < reflection.date) return json({ error: "This activity has a newer follow-up record. Reload the app before changing its date." }, 409);
      if (old?.sourceRetracted || prior?.saved?.some((p) => p.id === reflection.paperId && p.retracted) || prior?.appraisals?.some((a) => a.id === reflection.appraisalId && a.sourceRetracted)) reflection.sourceRetracted = true;
      if (old) {
        for (const key of ["outcome", "followUpDate"]) if (!Object.hasOwn(raw, key)) reflection[key] = old[key] || "";
      }
    }
    for (const appraisal of workspace.appraisals) {
      if (prior?.appraisals?.some((a) => a.id === appraisal.id && a.sourceRetracted) || prior?.saved?.some((p) => p.id === appraisal.paperId && p.retracted)) appraisal.sourceRetracted = true;
    }
    for (const paper of workspace.saved) {
      const old = prior?.saved?.find((p) => p.id === paper.id);
      if (!paper.abstractSource && old?.abstractSource && paper.abstract === old.abstract) {
        for (const key of ["abstractSource", "abstractStatus", "abstractRetrievedAt", "abstractCopyright"]) paper[key] = old[key];
      }
    }
    const data = JSON.stringify(workspace), updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    if (new TextEncoder().encode(data).length > limit) return json({ error: "Workspace exceeds the 2 MB prototype limit." }, 413);
    const result = body.revision === 0 ? await env.DB.prepare("INSERT INTO workspaces (owner_id, data, revision, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(owner_id) DO NOTHING RETURNING revision").bind(owner, data, updatedAt).first() : await env.DB.prepare("UPDATE workspaces SET data = ?, revision = revision + 1, updated_at = ? WHERE owner_id = ? AND revision = ? RETURNING revision").bind(data, updatedAt, owner, body.revision).first();
    if (!result) return json({ error: "This workspace changed on another device. Your pending changes have been kept." }, 409);
    return json({ revision: result.revision, updatedAt });
  } catch {
    return json({ error: "Account storage could not complete this request. Your local changes have been kept." }, 503);
  }
}

// worker/privacy.js
var privacyKinds = { access: "Access my personal data", correction: "Correct my personal data", erasure: "Request erasure / close my app workspace", restriction: "Restrict use of my personal data", objection: "Object to use of my personal data", portability: "Request a portable copy" };
function privacyDueDate(timestamp) {
  const date = new Date(timestamp), day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + 1);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
  return date.toISOString().slice(0, 10);
}
async function readBody(request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw Error("Expected JSON.");
  const reader = request.body?.getReader();
  if (!reader) throw Error("Missing request.");
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 2048) {
      await reader.cancel();
      throw Error("Request is too large.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
function requestList(row) {
  return JSON.parse(row?.items || "[]").map((r) => ({ ...r, respondBy: privacyDueDate(r.receivedAt) }));
}
async function privacyAPI(request, env) {
  const path = new URL(request.url).pathname, admin = path === "/api/privacy-admin";
  if (!["/api/privacy-requests", "/api/privacy-admin"].includes(path)) return memberJSON({ error: "Not found" }, 404);
  const owner = signedOwner(request), email = request.headers.get("oai-authenticated-user-email")?.trim().toLowerCase();
  if (!owner || !email) return memberJSON({ error: "Sign in to submit a verified privacy request. You can also email support without signing in." }, 401);
  if (admin && !(env.ACCOUNT_MODE === "multi" ? owner === env.PREVIEW_OWNER_ID : (env.PLUS_OWNER_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).includes(email))) return memberJSON({ error: "Not found" }, 404);
  if (!["GET", "POST"].includes(request.method)) return memberJSON({ error: "Use GET or POST" }, 405);
  if (request.method === "POST" && !sameOrigin(request)) return memberJSON({ error: "Request origin does not match." }, 403);
  if (!env.DB) return memberJSON({ error: "Privacy requests are unavailable here. Email theconfidentphysio@gmail.com instead." }, 503);
  try {
    if (request.method === "GET") {
      const row2 = admin ? await env.DB.prepare("SELECT json_group_array(json_object('id',id,'owner',owner_id,'email',contact_email,'kind',kind,'status',status,'receivedAt',received_at,'updatedAt',updated_at)) AS items FROM (SELECT * FROM privacy_requests WHERE status != 'closed' ORDER BY received_at LIMIT 50)").bind().first() : await env.DB.prepare("SELECT json_group_array(json_object('id',id,'kind',kind,'status',status,'receivedAt',received_at,'updatedAt',updated_at)) AS items FROM (SELECT * FROM privacy_requests WHERE owner_id = ? ORDER BY received_at DESC LIMIT 20)").bind(owner).first();
      return memberJSON({ requests: requestList(row2), ...admin ? { totalOpen: (await env.DB.prepare("SELECT count(*) AS count FROM privacy_requests WHERE status != 'closed'").bind().first()).count } : {} });
    }
    let body;
    try {
      body = await readBody(request);
    } catch {
      return memberJSON({ error: "Use a valid JSON request no larger than 2 KB." }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return memberJSON({ error: "Use a valid request object." }, 400);
    const now = Date.now();
    if (admin) {
      if (body.action === "purge_expired") {
        const cutoff = new Date(now);
        cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 3);
        const count = (await env.DB.prepare("SELECT count(*) AS count FROM privacy_requests WHERE closed_at IS NOT NULL AND closed_at < ?").bind(cutoff.getTime()).first()).count;
        await env.DB.prepare("DELETE FROM privacy_requests WHERE closed_at IS NOT NULL AND closed_at < ? RETURNING id").bind(cutoff.getTime()).first();
        return memberJSON({ removed: count });
      }
      if (!["reviewing", "closed"].includes(body.status) || typeof body.id !== "string" || !/^privacy_[a-f0-9-]{36}$/.test(body.id)) return memberJSON({ error: "Choose a valid request and status." }, 400);
      const row2 = await env.DB.prepare("UPDATE privacy_requests SET status = ?, updated_at = ?, closed_at = ?, open_key = CASE WHEN ? = 'closed' THEN NULL ELSE open_key END WHERE id = ? AND status != 'closed' RETURNING id").bind(body.status, now, body.status === "closed" ? now : null, body.status, body.id).first();
      return row2 ? memberJSON({ updated: true }) : memberJSON({ error: "The request is no longer open. Refresh the inbox." }, 409);
    }
    if (!Object.hasOwn(privacyKinds, body.kind) || Object.keys(body).some((k) => k !== "kind")) return memberJSON({ error: "Choose a supported request type. Do not include notes or identity documents." }, 400);
    if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email)) return memberJSON({ error: "Your sign-in email could not be verified. Email support instead." }, 400);
    const id = "privacy_" + crypto.randomUUID(), key = owner + ":" + body.kind;
    const inserted = await env.DB.prepare("INSERT INTO privacy_requests (id, owner_id, contact_email, kind, status, received_at, updated_at, open_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(open_key) DO NOTHING RETURNING id").bind(id, owner, email, body.kind, "received", now, now, key).first();
    const row = await env.DB.prepare("SELECT id, kind, status, received_at AS receivedAt FROM privacy_requests WHERE open_key = ? AND owner_id = ?").bind(key, owner).first();
    if (!row) throw Error();
    return memberJSON({ request: { ...row, respondBy: privacyDueDate(row.receivedAt) }, alreadyOpen: !inserted }, inserted ? 201 : 200);
  } catch {
    return memberJSON({ error: "Your request could not be confirmed. Keep any existing reference and email theconfidentphysio@gmail.com; no automatic email has been sent." }, 503);
  }
}

// web/student-units.js
var source = (title, url, edition = "") => ({ title, url, locatedAt: "2026-11-28", ...edition ? { edition } : {} });
var studentSources = {
  pubmed: source("NLM \xB7 PubMed User Guide", "https://pubmed.ncbi.nlm.nih.gov/help/", "User Guide last updated 30 September 2026"),
  design: source("CASP \xB7 Study Designs", "https://casp-uk.net/study-designs/"),
  appraisal: source("CASP \xB7 What is Critical Appraisal?", "https://casp-uk.net/what-is-critical-appraisal/"),
  trialReporting: source("CASP \xB7 Randomised Controlled Trials checklist (original PDF)", "https://casp-uk.net/casp-checklists/CASP-checklist-randomised-controlled-trials-RCT-2024.pdf", "2024; external source, not reproduced in this app"),
  checklists: source("CASP \xB7 Critical Appraisal Checklists", "https://casp-uk.net/casp-tools-checklists/"),
  review: source("Cochrane \xB7 What are systematic reviews?", "https://www.cochrane.org/evidence/what-are-systematic-reviews"),
  pico: source("Cochrane Handbook \xB7 Chapter 3", "https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-03", "Handbook 6.5 (2024); chapter updated August 2023"),
  results: source("Cochrane Handbook \xB7 Chapter 15", "https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-15", "Handbook 6.5.1 (2026); chapter updated November 2026"),
  certainty: source("Cochrane Handbook \xB7 Chapter 14", "https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-14", "Handbook 6.5 (2024); chapter updated August 2023"),
  movement: source("OpenStax \xB7 Anatomy and Physiology 2e, 9.5", "https://openstax.org/books/anatomy-and-physiology-2e/pages/9-5-types-of-body-movements"),
  model: source("PhysioSidekick \xB7 Model coverage and source notes", "https://physiosidekick-workspace.andrew-lockhart.chatgpt.site/anatomy-coverage.md")
};
var q = (id, question, explanation, sourceId, location) => ({ id, question, explanation, sourceId, location });
var unit = (id, title, objective, task, revisionPrompt, questions) => ({ id, title, objective, task, revisionPrompt, questions, version: "2026-11-28.1", review: { state: "pending", reviewer: "", reviewedAt: "" } });
var studentUnits = [
  unit("finding-papers", "Finding real research papers", "Build a repeatable search and verify the paper you actually found.", "Find one paper on a topic you are studying. Open its original record, compare the citation and note whether you read the abstract or full text.", "What search found this paper, how did I verify its identity, and what have I actually read?", [
    q("find-concepts", "Practice: a long assignment title returns little. What would you change first?", "Start with its key concepts. Try alternative terms and remove unnecessary restrictions; keep a record of changes.", "pubmed", "How do I search PubMed?; I retrieved too few citations. How can I expand my search?"),
    q("find-identity", "Practice: a suggested reference looks convincing. How would you check it?", "Search its title or identifying details. Compare the returned title, authors, journal and year before using it. A plausible citation is only a lead.", "pubmed", "Find a specific citation; Understanding your search results"),
    q("find-fulltext", "Does an indexed record mean you have read the whole paper?", "No. PubMed records and abstracts are distinct from full text. Follow the publisher or archive link and state your actual reading basis.", "pubmed", "Finding the full text article; Display an abstract"),
    q("find-filters", "Practice: you selected several filters and now see no results. What next?", "Check and relax filters deliberately. Some depend on indexing and can omit relevant records. No matches in a filtered search is not proof that no research exists.", "pubmed", "Filters; Article type; I retrieved too few citations. How can I expand my search?"),
    q("find-ranking", "Can the first result alone justify your conclusion?", "In PubMed, Best Match sorts citations by relevance. Relevance rankings in an index or this app do not grade study quality; examine the methods, results and fit with your question.", "pubmed", "How do I search PubMed?; Sorting your results: Best Match")
  ]),
  unit("study-design", "Understanding study design", "Match a research question to the methods needed to answer it.", "Choose one saved paper. Identify its question and design from the methods, rather than relying only on its title or index label.", "What design did this paper use, why does it fit the question, and what can it not establish?", [
    q("design-treatment", "Practice: you want to compare two rehabilitation programmes. Which design is a useful starting point?", "A randomised controlled trial can address treatment effectiveness. Check how it was actually conducted; its label does not settle its reliability.", "design", "Type of question / Study design table: Effectiveness; introductory reliability discussion"),
    q("design-experience", "Practice: you want to understand why students avoid a service. Would a treatment trial answer that fully?", "Qualitative work, such as interviews, can explore experiences. Choose methods for the question rather than treating one design as best for everything.", "design", "Type of question / Study design table: Patient experience"),
    q("design-prognosis", "Practice: you want to know how a group changes over a year. What design might help?", "A cohort followed over time can examine prognosis. Check who was included, follow-up and how outcomes were measured.", "design", "Type of question / Study design table: Prognosis"),
    q("design-review", "What makes a systematic review more than a collection of favourite papers?", "It addresses a defined question through explicit searching, selection and assessment. Combining studies statistically is one possible step, not a substitute for those methods.", "review", "Video transcript: question, search, selection and extraction"),
    q("design-pico", "Practice: \u201CDoes exercise work?\u201D is too broad. What would make the question clearer?", "Specify the population, intervention, comparator and outcomes (PICO). For example, define who, which programme, what comparison and which outcome at what time.", "pico", "3.2 Articulating the review and comparison PICO")
  ]),
  unit("interpreting-results", "Interpreting results", "Explain the size and uncertainty of a result without turning it into a promise.", "Write a two-sentence result summary from a saved paper. Include the outcome, comparison, follow-up, effect estimate and uncertainty when reported.", "What is the effect estimate, its uncertainty and time point, and what would make it meaningful?", [
    q("results-absolute", "Fictional arithmetic: 20 of 100 versus 10 of 100 experience an event over one year. What is the absolute difference?", "Ten percentage points: 20% minus 10%. State the event and time period. These invented numbers are an arithmetic exercise, not treatment evidence.", "results", "15.4.1 Relative and absolute risk reductions"),
    q("results-relative", "Using the same fictional numbers, how could \u201C50% lower\u201D and \u201C10 percentage points lower\u201D both be correct?", "The relative reduction is (20\u221210)/20 = 50%; the absolute reduction is 10 percentage points. Baseline risk changes the absolute impact.", "results", "15.4.1 Relative and absolute risk reductions"),
    q("results-ci", "Fictional result: mean difference \u22122, 95% CI \u22125 to +1. What should you avoid claiming?", "Avoid declaring a definite benefit or no effect. The interval includes zero and effects in both directions; explain the outcome scale and uncertainty.", "results", "15.3.1 Confidence intervals; 15.3.2 P values"),
    q("results-importance", "Fictional result: a tiny difference has p=0.01. Does that establish an important benefit?", "No. Consider effect size, uncertainty, harms and what matters to people. A P-value threshold does not establish practical importance.", "results", "15.3.2; 15.5 Interpreting continuous outcomes"),
    q("results-outcomes", "A paper reports improved pain. Can you assume function and harms improved too?", "No. Examine each important outcome and its evidence. A Summary of findings table separates outcomes, effects and certainty; missing information remains missing.", "certainty", "14.1.1\u201314.1.2 Summary of findings and selecting outcomes")
  ]),
  unit("appraisal-uncertainty", "Appraisal and uncertainty", "Record what supports a conclusion and what still limits it.", "Use the appraisal editor with one saved paper. Record your reading basis and at least one unresolved question, rather than filling gaps with guesses.", "What supports this paper\u2019s conclusion, what limitations remain, and how applicable is it to my question?", [
    q("appraisal-checklist", "Would you use exactly the same checklist for an interview study and a trial?", "Choose a checklist suited to the design. CASP offers separate resources for qualitative studies, trials and other designs; use them to structure reasoning.", "checklists", "Critical Appraisal Checklists: design-specific resources"),
    q("appraisal-prestige", "Practice: a famous author publishes in a major journal. Is your appraisal finished?", "No. Assess the question, methods, findings and relevance. Reputation alone cannot establish trustworthiness.", "appraisal", "Why is Critical Appraisal important?"),
    q("appraisal-missing", "Practice: a trial abstract omits follow-up losses. Can you treat follow-up as complete?", "Record that you cannot establish this from the material read. Seek the methods and results before judging the issue; do not convert missing detail into reassurance.", "trialReporting", "2024 PDF: page 1 introduction; page 2, question 3 (participant follow-up)"),
    q("appraisal-certainty", "What kinds of concern can reduce confidence in a body of evidence?", "GRADE considers risk of bias, inconsistency, indirectness, imprecision and publication bias. This exercise introduces the domains; it does not generate a GRADE rating.", "certainty", "14.2.2 Domains that can decrease certainty"),
    q("appraisal-transfer", "Practice: a result concerns a different population and setting. What should your conclusion acknowledge?", "Check applicability to the people and context of your question. Explain differences and remaining uncertainty before suggesting the finding transfers.", "results", "15.2 Issues of indirectness and applicability")
  ]),
  unit("anatomy-evidence", "Connecting anatomy to evidence", "Use anatomical learning to form a research question while respecting the model\u2019s limits.", "Explore a region in Anatomy, check its source and scope, then search for an intervention paper. Separate what the model shows from what the paper investigated.", "Which anatomical concept helps me understand this paper, and which clinical claims require separate evidence?", [
    q("anatomy-position", "When describing a movement, what reference position makes your wording reproducible?", "Use anatomical position: upright, arms at the sides and palms forward. Movement descriptions refer to that position rather than the viewer\u2019s screen angle.", "movement", "9.5: anatomical position, before Figure 9.12"),
    q("anatomy-flexion", "Practice: you straighten a bent elbow. What movement term applies?", "Extension increases the joint angle here; flexion bends it. Check the joint and movement in the textbook rather than guessing from a rotated model.", "movement", "9.5: Flexion and Extension"),
    q("anatomy-scope", "Can you use the skeletal model to inspect a muscle or peripheral nerve?", "No. Choose the separate muscle model for grouped muscles. Nerve notes are available, but nerves have no 3D paths. Check each model\u2019s coverage before using it.", "model", "Model coverage: separate skeletal and muscle assets; nerve notes"),
    q("anatomy-mechanism", "Practice: an anatomical explanation sounds plausible. Does that alone demonstrate a rehabilitation benefit?", "An intervention question needs evidence about the relevant people, comparison and outcomes. Describe the proposed mechanism separately from a measured clinical effect.", "pico", "3.2: participants, interventions, comparisons and outcomes"),
    q("anatomy-question", "Practice: you know the region but cannot decide what research to search for. What is the next step?", "Write a focused question. Decide whether you need evidence about treatment, diagnosis, prognosis or experience, then seek an appropriate study design.", "design", "Type of question / Study design table")
  ])
];

// web/learning-packs.js
var learningPacks = [
  {
    id: "knee-oa-evidence",
    version: "2026-11-28.1",
    title: "Knee OA: an exercise and evidence discussion",
    status: "Source-linked draft \xB7 clinical review pending",
    minutes: 30,
    summary: "A prepared session with a fictional case, discussion questions and facilitator source checkpoints. Adapt and review it before delivery.",
    audience: "FCP team or supervised physiotherapy students",
    objectives: "Find the relevant NICE sections and distinguish a guideline recommendation from an individual study.\nDiscuss how information and exercise conversations relate to a person\u2019s goals and circumstances.\nIdentify missing case information and record uncertainty rather than inventing a treatment protocol.\nChoose one source to read and one learning action to follow up.",
    agenda: "5 min: Introduce the learning question and what the fictional case does not tell us\n8 min: Read the mapped NICE recommendations and rationale\n10 min: Discuss the case and explain how each proposed message is supported\n5 min: Identify uncertainty and check one original paper or evidence review\n2 min: Record a learning action and what will be checked before teaching again",
    discussion: "Fictional learning case: Alex, 62, has an established knee OA diagnosis following an appropriate clinical assessment. Alex wants to walk to local shops more comfortably and worries that exercise might damage the joint. No real patient information is used.\n\nWhat else would you need to know before discussing an individual plan? Do not treat this short case as a sufficient assessment.\nWhich source sections address accessible information, the person\u2019s symptoms/function, exercise tailoring and participation?\nHow would you explain the source in ordinary language and check understanding without promising an outcome?\nWhat could affect participation, and what local support would need to be checked?\nWhat evidence would you seek if your proposed message goes beyond the linked guideline? Keep those claims unresolved until checked.",
    preparation: "Draft version 2026-11-28.1. Clinical reviewer and approval date: NOT RECORDED.\nRead NICE NG226 recommendations 1.2.1\u20131.2.3 and 1.3.1\u20131.3.4, then the corresponding rationale. Check the current page and applicable local pathway before delivery.\nFacilitator source checkpoints (brief paraphrases; read the originals):\n\u2022 1.2.1\u20131.2.3: explore accessible information, shared understanding and the person\u2019s symptoms/function.\n\u2022 1.3.1\u20131.3.2: exercise is tailored to individual needs; discuss whether supervision could help participation.\n\u2022 1.3.3: explain that discomfort can increase initially and discuss continued participation and longer-term benefit. Do not turn this into a universal pain threshold or an instruction to ignore new symptoms.\n\u2022 1.3.4: consider how education or behaviour-change support could fit alongside exercise.\n\u2022 Rationale: separate the committee\u2019s evidence discussion from a claim about a particular individual\u2019s likely outcome.\nRecord the exact section supporting each message. If a claim is not supported there, do not present it as a guideline statement.\nThe case and prompts provide no exercise dose, prescribing instruction, diagnosis, referral threshold or universal pain rule. The teaching clinician checks safety, scope and local context.",
    takeaways: "Learner task: write one plain-language explanation supported by an exact source section, one uncertainty and one question for further reading. Compare the explanation with the original wording before using it.\nFacilitator follow-up: identify which claims need another source or local clarification and revise the session.\nPersonal CPD: record only learning actually completed and actual time spent. This planned session duration is not automatic CPD credit.",
    sources: [
      { title: "NICE NG226 recommendations", url: "https://www.nice.org.uk/guidance/ng226/chapter/Recommendations", sections: "1.2.1\u20131.2.3 and 1.3.1\u20131.3.4" },
      { title: "NICE NG226 rationale and impact", url: "https://www.nice.org.uk/guidance/ng226/chapter/rationale-and-impact", sections: "Information and support; therapeutic exercise" }
    ]
  },
  {
    "id": "low-back-pain-evidence",
    "title": "Low back pain: reassessment and supported activity",
    "summary": "A source-led discussion of changing presentations, person-centred information and activity, with a fictional return consultation.",
    "objectives": "Recognise when a previous MSK description needs reconsideration.\nLocate the scope and relevant recommendations in NICE NG59.\nExplain how a person\u2019s needs and capabilities affect a supported activity discussion.\nSeparate a learning exercise from a diagnostic or treatment protocol.",
    "discussion": "Fictional learning case: Priya, 41, has returned after an earlier consultation for low back pain. She is worried about moving and has stopped several usual activities. The referral note contains an earlier MSK label but does not describe today\u2019s symptoms or examination.\n\nWhat needs to be established afresh, including any new or changed features?\nWhich details are missing before advice can be individualised?\nHow could you explore what Priya understands and what activity matters to her?\nWhere does the source support information and activity, and what does it leave to clinical judgement?\nWhat would you do if the current presentation suggests a cause outside the routine pathway? Locate the applicable guidance and local route rather than deciding from this short case.",
    "preparation": "Draft version 2026-11-28.1. Clinical reviewer and approval date: NOT RECORDED.\nRead NG59 sections 1.1.1 and 1.2.1\u20131.2.2 in full; check amendments and local pathways.\nFacilitator source checkpoints:\n\u2022 1.1.1 prompts reconsideration of alternative causes when the presentation changes. The linked condition-specific guidance is needed if serious pathology is suspected.\n\u2022 1.2.1 supports information matched to the person and encouragement of usual activity. This is a conversation after assessment, not permission to disregard new symptoms.\n\u2022 1.2.2 concerns considering an NHS group exercise programme for a specific episode or flare-up; the type of exercise takes account of needs, preferences and capabilities.\nAsk learners to identify what information they actually have, what still needs examination and which proposed statements are supported by the source.\nBring the current local escalation/referral route. This pack does not provide an emergency-screening rule, an exercise dose or a medication recommendation.",
    "takeaways": "Learner task: draft a brief, source-mapped explanation of supported activity and one question that must be clarified before individual advice.\nFacilitator follow-up: record unresolved source or pathway questions and who will verify them.\nRecord CPD only for learning completed and time actually spent; the planned session length is not automatic credit.",
    "sources": [
      {
        "title": "NICE NG59 recommendations",
        "url": "https://www.nice.org.uk/guidance/ng59/chapter/Recommendations",
        "sections": "1.1.1; 1.2.1\u20131.2.2"
      }
    ],
    "checks": [
      {
        "question": "Does the earlier MSK label remove the need to consider a changed presentation?",
        "points": "No. Reassess the current presentation and consider alternative causes rather than relying on the previous label.",
        "sourceIndex": 0,
        "section": "1.1.1"
      },
      {
        "question": "What should shape the information and activity discussion?",
        "points": "The person\u2019s needs, capabilities and understanding. The cited exercise recommendation concerns a group programme for an episode or flare-up, with exercise type chosen in the context of needs, preferences and capabilities.",
        "sourceIndex": 0,
        "section": "1.2.1\u20131.2.2"
      },
      {
        "question": "Can this short vignette determine that ordinary MSK advice is appropriate today?",
        "points": "No. Current assessment and any applicable condition-specific or local pathway checks are missing.",
        "sourceIndex": 0,
        "section": "1.1.1; facilitator case limitation"
      }
    ],
    "version": "2026-11-28.1",
    "status": "Source-linked draft \xB7 clinical review pending",
    "minutes": 30,
    "audience": "FCP team or supervised physiotherapy students",
    "agenda": "5 min: Introduce the fictional case and identify missing information\n8 min: Examine the mapped original sources and their scope\n10 min: Discuss the case and compare proposed statements with the source checkpoints\n5 min: Complete the learner self-checks and identify unresolved questions\n2 min: Record a learning action and review requirement",
    "review": {
      "state": "pending",
      "reviewer": "",
      "reviewedAt": "",
      "sourceLocatedAt": "2026-11-27",
      "currencyCheck": "Confirm the current published source and applicable local pathway before delivery."
    }
  },
  {
    "id": "shoulder-pain-reasoning",
    "title": "Shoulder pain: source-led assessment and shared decisions",
    "summary": "A source-led shoulder discussion using the BESS 2025 subacromial pain pathway, with the 2021 summary retained for historical comparison.",
    "objectives": "Locate the BESS 2025 subacromial pain pathway and distinguish publication year from evidence-search date.\nIdentify the assessment information needed before considering that pathway.\nDiscuss uncertainty and individual goals.\nCompare national guidance with current local arrangements.",
    "discussion": "Fictional learning case: Daniel, 49, describes shoulder pain while reaching at work and difficulty sleeping. He asks whether an MRI would identify the problem. No complete examination, trauma history, systemic review or current pathway information is supplied.\n\nWhat further information would change your interpretation?\nWhich examination findings would you need to interpret in context, and what can a single finding not establish by itself?\nHow would Daniel\u2019s goals, work and concerns shape the conversation?\nCompare the source\u2019s assessment discussion with its investigation discussion. What needs checking in current local guidance before making a recommendation?\nWhere would you look for urgent-referral criteria if the actual assessment raised concern? The vignette has not excluded those conditions.",
    "preparation": "Draft version 2026-12-02.1. Clinical reviewer and approval date: NOT RECORDED.\nRead the BESS 2025 pathway: Definition; Shared decision-making; Methodology; Aims of treatment; Primary care/community triage services (journal pp. 713\u2013715).\nFacilitator checkpoints:\n\u2022 This concerns subacromial pain, not every shoulder presentation. The short case does not establish that diagnosis.\n\u2022 Assessment requires a history and competent examination; symptoms alone do not settle the differential.\n\u2022 Goals should reflect what matters to the individual.\n\u2022 Publication in 2025 does not mean the evidence search ran in 2025: the stated search date is 6 December 2023.\nCompare the 2021 summary as historical context and verify the applicable local pathway. No source figure, treatment protocol, injection schedule or universal imaging rule is reproduced.",
    "takeaways": "Learner task: record the remaining assessment questions, an individual goal and the exact source section supporting the discussion.\nFacilitator follow-up: compare source scope, publication/search dates and current local arrangements before delivery.\nTeaching attendance does not establish competence or actual CPD time.",
    "sources": [
      {
        "title": "BESS Patient Care Pathway: Subacromial Pain (2025), Pandey and Singh; DOI 10.1177/17585732251374282",
        "url": "https://bess.ac.uk/download/1419/patient-care-pathways/30245/subacromial-shoulder-pain-2025.pdf",
        "sections": "Definition; Shared decision-making; Methodology; Aims of treatment; Primary care/community triage services (journal pp. 713\u2013715)"
      },
      {
        "title": "BESS/BOA primary/intermediate-care shoulder summary (2021) \u2014 historical comparison",
        "url": "https://bess.ac.uk/bess-boa-primary-intermediate-care-shoulder-pain-guidelines/",
        "sections": "Dated summary and linked resources; compare scope with the 2025 pathway"
      }
    ],
    "checks": [
      {
        "question": "Does the source support making a shoulder diagnosis from the short symptom description alone?",
        "points": "No. Its assessment discussion requires history and examination in the wider clinical context.",
        "sourceIndex": 0,
        "section": "Primary care/community triage services (pp. 714\u2013715)"
      },
      {
        "question": "Does the pathway\u2019s publication year establish when its evidence was searched?",
        "points": "No. Distinguish its 2025 publication from the stated 6 December 2023 evidence search, and check for later evidence and local changes.",
        "sourceIndex": 0,
        "section": "Methodology (p. 714)"
      },
      {
        "question": "Where should patient expectations and preferences enter the discussion?",
        "points": "They are part of assessment and shared decision making, rather than an afterthought to a predetermined plan.",
        "sourceIndex": 0,
        "section": "Shared decision-making; Aims of treatment (pp. 713\u2013714)"
      }
    ],
    "version": "2026-12-02.1",
    "status": "Source-linked draft \xB7 clinical review pending",
    "minutes": 30,
    "audience": "FCP team or supervised physiotherapy students",
    "agenda": "5 min: Introduce the fictional case and identify missing information\n8 min: Examine the mapped original sources and their scope\n10 min: Discuss the case and compare proposed statements with the source checkpoints\n5 min: Complete the learner self-checks and identify unresolved questions\n2 min: Record a learning action and review requirement",
    "review": {
      "state": "pending",
      "reviewer": "",
      "reviewedAt": "",
      "sourceLocatedAt": "2026-12-02",
      "currencyCheck": "BESS 2025 source located and source-mapped by the implementation assistant; owner authorised source replacement. Independent clinical approval and current local-pathway checks remain required."
    }
  },
  {
    "id": "inflammatory-presentations",
    "title": "Possible inflammatory presentations: recognition and referral sources",
    "summary": "A discussion of persistent joint symptoms and potentially inflammatory features using NICE rheumatoid arthritis and spondyloarthritis guidance.",
    "objectives": "Locate the relevant NICE recognition/referral sections.\nDistinguish observed swelling or synovitis from an unconfirmed label.\nExplain why test results must be interpreted alongside the clinical presentation.\nUse the full condition-specific criteria and local route rather than a homemade screening score.",
    "discussion": "Fictional learning case: Leila, 38, reports several weeks of hand symptoms, morning difficulty and intermittent visible swelling. She was told that an earlier blood test was normal. The case gives no confirmed examination findings.\n\nWhat would you clarify and examine before describing synovitis as present or absent?\nWhere would you find the referral requirements for persistent synovitis of uncertain cause?\nWhat assumptions could the phrase normal bloods encourage, and which exact test/result/date would you need?\nIf a different person describes persistent back or tendon-insertion symptoms with other associated features, which recognition guidance would you check? Do not combine the RA and spondyloarthritis criteria into one score.\nWhat would your referral or advice-seeking message need to communicate, including uncertainty and the basis for urgency?",
    "preparation": "Draft version 2026-11-28.1. Clinical reviewer and approval date: NOT RECORDED.\nRead NICE NG100 1.1.1 and its investigation preamble, and NICE NG65 1.1 recognition/referral guidance in full. Verify current local referral arrangements.\nFacilitator source checkpoints:\n\u2022 NG100 1.1.1 concerns suspected persistent synovitis of undetermined cause. Its urgent-referral conditions are not cancelled by normal inflammatory markers or negative antibodies; investigations should not postpone the indicated referral.\n\u2022 NG65 covers associated presentations and specific referral criteria. Use the complete pathway; one absent feature or one nonspecific symptom is not a substitute for it.\nThe source-linked exercise asks learners to find and apply the published criteria to a sufficiently assessed case; it does not supply a diagnosis, a new threshold or a prescribing plan.\nClarify which facts are reported, directly observed, tested or still unknown.",
    "takeaways": "Learner task: prepare a fictional referral summary with the observed/reported features, duration, relevant results, uncertainty and the exact source criteria being considered. Leave unknown findings marked as unknown.\nFacilitator follow-up: obtain professional review of any locally adapted referral teaching before delivery.\nUse personal CPD to record actual learning and follow-up, not a diagnostic competency award.",
    "sources": [
      {
        "title": "NICE NG100 rheumatoid arthritis recommendations",
        "url": "https://www.nice.org.uk/guidance/ng100/chapter/Recommendations",
        "sections": "1.1.1 and investigations preamble"
      },
      {
        "title": "NICE NG65 spondyloarthritis recommendations",
        "url": "https://www.nice.org.uk/guidance/ng65/chapter/recommendations",
        "sections": "1.1 Recognition and referral in non-specialist care settings"
      }
    ],
    "checks": [
      {
        "question": "Is a previous normal blood result enough to dismiss the referral requirements for suspected persistent synovitis?",
        "points": "No. NG100 specifies that relevant normal/negative tests do not remove its urgent-referral indications. Identify the actual examination and full criteria.",
        "sourceIndex": 0,
        "section": "1.1.1"
      },
      {
        "question": "Should investigations delay an otherwise indicated specialist referral in this source?",
        "points": "No. The investigation preamble says that they should not delay referral.",
        "sourceIndex": 0,
        "section": "1.1 investigation preamble"
      },
      {
        "question": "How should the NG65 recognition/referral material be used in this session?",
        "points": "Read its full criteria in context and check the relevant pathway; do not construct a combined RA/spondyloarthritis score.",
        "sourceIndex": 1,
        "section": "1.1; facilitator scope limitation"
      }
    ],
    "version": "2026-11-28.1",
    "status": "Source-linked draft \xB7 clinical review pending",
    "minutes": 30,
    "audience": "FCP team or supervised physiotherapy students",
    "agenda": "5 min: Introduce the fictional case and identify missing information\n8 min: Examine the mapped original sources and their scope\n10 min: Discuss the case and compare proposed statements with the source checkpoints\n5 min: Complete the learner self-checks and identify unresolved questions\n2 min: Record a learning action and review requirement",
    "review": {
      "state": "pending",
      "reviewer": "",
      "reviewedAt": "",
      "sourceLocatedAt": "2026-11-27",
      "currencyCheck": "Confirm the current published source and applicable local pathway before delivery."
    }
  },
  {
    "id": "diagnostic-uncertainty",
    "title": "Diagnostic uncertainty: revisiting an MSK explanation",
    "summary": "A facilitated reasoning and documentation exercise for a changing presentation, linked to alternative-diagnosis guidance and professional scope/record standards.",
    "objectives": "Separate the current findings from an inherited diagnostic label.\nIdentify what is known, untested or beyond the available information.\nLocate source guidance and appropriate advice when a routine MSK explanation is uncertain.\nDocument a proportionate reasoning and follow-up plan without invented negatives.",
    "discussion": "Fictional learning case: Morgan, 56, returns with back-region pain after an earlier MSK consultation. The symptom pattern has changed. A copied note contains several normal findings, but it is unclear when they were assessed. Morgan asks whether the original explanation still fits.\n\nWhich previous information can be used, and what needs reassessment now?\nList observations, the person\u2019s report, previous results and assumptions separately.\nWhich alternative explanations would require additional assessment or a different pathway? The vignette does not contain enough information to assign urgency or rule those explanations out.\nWhen does uncertainty require discussion with another practitioner or referral outside your scope?\nDraft a short fictional record that states the evidence for the working explanation, important uncertainty, agreed next action and who will follow it up.",
    "preparation": "Draft version 2026-11-28.1. Clinical reviewer and approval date: NOT RECORDED.\nRead NICE NG59 1.1.1 and HCPC conduct standards 3.1\u20133.3 and 10.1\u201310.3. Use the relevant current condition guidance and local route for any concern that emerges in the teaching case.\nFacilitator source checkpoints:\n\u2022 NG59 prompts consideration of alternative causes when examining or reviewing a changed back-pain presentation.\n\u2022 HCPC scope standards require practice within appropriate knowledge/skills and referral when needed care is beyond that scope.\n\u2022 HCPC record standards support clear, accurate and timely documentation. Do not add an untested normal finding just to complete a template.\nUse two columns during discussion: information supporting the working explanation; information still required or inconsistent with it. This is an educational reasoning aid, not a validated risk tool.\nThe supplied material does not offer an exhaustive masquerader list, emergency exclusion rule or fixed follow-up interval.",
    "takeaways": "Learner task: replace one vague statement in the fictional note with the finding actually available, its uncertainty and a named next action.\nFacilitator follow-up: compare the reasoning with appropriate current guidance and have the case professionally reviewed.\nRecord the source or advice obtained rather than treating an app prompt as a clinical decision.",
    "sources": [
      {
        "title": "NICE NG59 recommendations",
        "url": "https://www.nice.org.uk/guidance/ng59/chapter/Recommendations",
        "sections": "1.1.1 Alternative diagnoses"
      },
      {
        "title": "HCPC standards of conduct, performance and ethics",
        "url": "https://www.hcpc-uk.org/standards/standards-of-conduct-performance-and-ethics/",
        "sections": "3.1\u20133.3 scope; 10.1\u201310.3 records (effective September 2024)"
      }
    ],
    "checks": [
      {
        "question": "Can an earlier MSK label establish that a changed presentation needs no reassessment?",
        "points": "No. NG59 specifically asks clinicians to consider alternative diagnoses when a presentation changes.",
        "sourceIndex": 0,
        "section": "1.1.1"
      },
      {
        "question": "What is the source-supported action when the person needs care beyond the practitioner\u2019s scope?",
        "points": "Refer to an appropriate practitioner with suitable knowledge, skills and experience; the case still needs a clinically appropriate route.",
        "sourceIndex": 1,
        "section": "3.3"
      },
      {
        "question": "What should happen to an old normal finding that was not checked in today\u2019s consultation?",
        "points": "Do not present it as a finding elicited today. Make the source/date and current uncertainty clear in an accurate record.",
        "sourceIndex": 1,
        "section": "10.1\u201310.2; facilitator application"
      }
    ],
    "version": "2026-11-28.1",
    "status": "Source-linked draft \xB7 clinical review pending",
    "minutes": 30,
    "audience": "FCP team or supervised physiotherapy students",
    "agenda": "5 min: Introduce the fictional case and identify missing information\n8 min: Examine the mapped original sources and their scope\n10 min: Discuss the case and compare proposed statements with the source checkpoints\n5 min: Complete the learner self-checks and identify unresolved questions\n2 min: Record a learning action and review requirement",
    "review": {
      "state": "pending",
      "reviewer": "",
      "reviewedAt": "",
      "sourceLocatedAt": "2026-11-27",
      "currencyCheck": "Confirm the current published source and applicable local pathway before delivery."
    }
  },
  {
    "id": "safety-netting-referral",
    "title": "Safety-netting and referral: making follow-up explicit",
    "summary": "A communication and handover workshop using a fictional referral, professional standards and the explicitly limited suspected-cancer safety-netting context.",
    "objectives": "Distinguish an assessed clinical plan from generic reassurance or a template phrase.\nMake the action, route, responsibility and review arrangements understandable.\nIdentify who checks and acts on test/referral outcomes.\nKeep disease-specific guidance within its stated scope and use the applicable local pathway.",
    "discussion": "Fictional learning case: Rowan has been referred after a clinician\u2019s assessment and is awaiting an investigation. The supplied scenario intentionally does not specify a diagnosis, clinical urgency or a test type. Rowan is unsure who will communicate the result and what to do if an appointment message never arrives.\n\nWhat must be clarified from the actual clinical plan before giving advice?\nWhat would Rowan need to know about the next step, expected contact, responsibility and help if the plan is not progressing?\nWho will review the result, and how is any transfer of that responsibility explicit?\nHow would you check that the explanation is understood and accessible?\nDraft a fictional handover with a named receiving role, a clear clinical question and outstanding actions. Clinical escalation criteria and timing must be supplied by the appropriate current pathway and reviewer, not inferred from this vignette.",
    "preparation": "Draft version 2026-11-28.1. Clinical reviewer and approval date: NOT RECORDED.\nRead HCPC conduct standards on understandable communication, information sharing and accurate records. Read NICE NG12 safety-netting material within its suspected-cancer scope; check the current published recommendations and local arrangements.\nFacilitator source checkpoints:\n\u2022 HCPC communication standards require information the person can understand and attention to communication needs. Record the plan accurately.\n\u2022 NG12 discusses explicit responsibility for reviewing/acting on investigations and planned or patient-initiated review in its defined suspected-cancer context.\nUse that example to examine follow-up ownership; obtain condition-specific clinical criteria from the applicable pathway. This workshop does not set an emergency triage rule or a universal review deadline.\nFacilitator communication scaffold: current uncertainty; agreed next step; responsible role; how/when contact is expected; what to do if that contact fails; how to seek reassessment under the clinician\u2019s actual plan. This scaffold is an original discussion aid, not a validated checklist.\nA named action is not complete merely because a referral letter has been drafted: discuss how its transmission and follow-up are checked locally.",
    "takeaways": "Learner task: write a short fictional patient explanation and a separate professional handover. Ask a colleague to identify any unclear owner, action or contact route.\nFacilitator follow-up: check the teaching against the current local pathway and review it professionally before use.\nKeep the explanation specific to the assessed situation. Do not copy a reassuring statement or time interval into unrelated cases.",
    "sources": [
      {
        "title": "HCPC standards of conduct, performance and ethics",
        "url": "https://www.hcpc-uk.org/standards/standards-of-conduct-performance-and-ethics/",
        "sections": "2.2\u20132.7 communication; 10.1\u201310.3 records (effective September 2024)"
      },
      {
        "title": "NICE NG12 recommendations \u2014 safety netting and diagnostic process",
        "url": "https://www.nice.org.uk/guidance/ng12/chapter/recommendations-on-patient-support-safety-netting-and-the-diagnostic-process",
        "sections": "1.14\u20131.16; suspected-cancer scope; verify current published version"
      },
      {
        "title": "NICE NG12 evidence: full guideline",
        "url": "https://www.nice.org.uk/guidance/ng12/evidence/full-guideline-pdf-2676000277",
        "sections": "Safety-netting evidence/committee discussion; historical evidence document, not a substitute for current recommendations"
      }
    ],
    "checks": [
      {
        "question": "What should be explicit when responsibility for investigation follow-up moves between clinicians?",
        "points": "Who will review and act on the result, with responsibility accepted or passed on explicitly under the actual clinical pathway.",
        "sourceIndex": 1,
        "section": "1.15.1"
      },
      {
        "question": "Does the NG12 example set a universal MSK follow-up interval or referral threshold?",
        "points": "No. It has a suspected-cancer scope; the applicable condition and local pathway determine the clinical plan.",
        "sourceIndex": 1,
        "section": "1.14\u20131.16; scope limitation"
      },
      {
        "question": "What should be checked when communicating the plan to Rowan?",
        "points": "That the explanation meets Rowan\u2019s needs and is understood, and that responsibility and the agreed actions are recorded accurately.",
        "sourceIndex": 0,
        "section": "2.2\u20132.4; 10.1\u201310.2"
      }
    ],
    "version": "2026-11-28.1",
    "status": "Source-linked draft \xB7 clinical review pending",
    "minutes": 30,
    "audience": "FCP team or supervised physiotherapy students",
    "agenda": "5 min: Introduce the fictional case and identify missing information\n8 min: Examine the mapped original sources and their scope\n10 min: Discuss the case and compare proposed statements with the source checkpoints\n5 min: Complete the learner self-checks and identify unresolved questions\n2 min: Record a learning action and review requirement",
    "review": {
      "state": "pending",
      "reviewer": "",
      "reviewedAt": "",
      "sourceLocatedAt": "2026-11-27",
      "currencyCheck": "Confirm the current published source and applicable local pathway before delivery."
    }
  }
];
learningPacks[0].review = { state: "pending", reviewer: "", reviewedAt: "", sourceLocatedAt: "2026-11-28", currencyCheck: "Developer source comparison completed; professional review and current local-pathway checks remain required before delivery." };
learningPacks[0].checks = [
  { question: "What should shape how information is given to Alex?", points: "Accessible information should fit the individual\u2019s communication and other needs, with active participation and shared decisions. Check rather than assume understanding.", sourceIndex: 0, section: "1.2.1" },
  { question: "Does an initial increase in joint discomfort make the source a universal rule to ignore new symptoms?", points: "No. The recommendation discusses initial discomfort and continued participation in therapeutic exercise; it does not supply an individual pain threshold or replace reassessment of a changed presentation.", sourceIndex: 0, section: "1.3.3; facilitator scope limitation" },
  { question: "Can the planned 30-minute session tell you which exercise dose to prescribe to Alex?", points: "No. The source supports exercise tailored to individual needs, possible supervision and education or behaviour-change support. This short case and agenda do not determine an individual prescription.", sourceIndex: 0, section: "1.3.1\u20131.3.4; facilitator case limitation" }
];
for (const pack of learningPacks) {
  const checkedAt = pack.id === "shoulder-pain-reasoning" ? "2026-12-02" : "2026-11-28";
  pack.review.sourceLocatedAt = checkedAt;
  pack.review.sourceCheck = { kind: "developer-source-comparison", checkedAt, clinicalApproval: false, note: "Cited source locations compared with published primary material. Independent clinical review and applicable local-pathway checks remain open." };
}

// worker/learning-library.js
async function learningLibraryAPI(request, env) {
  if (request.method !== "GET") return memberJSON({ error: "Use GET" }, 405);
  const match = new URL(request.url).pathname.match(/^\/api\/learning\/(unit|pack)\/([a-z0-9-]+)$/);
  if (!match) return memberJSON({ error: "Not found" }, 404);
  const items = match[1] === "unit" ? studentUnits : learningPacks, item = items.find((x) => x.id === match[2]);
  if (!item) return memberJSON({ error: "Not found" }, 404);
  try {
    if (item !== items[0] && !plusAccess(await membershipFor(request, env))) return memberJSON({ error: "This learning draft is included with PhysioSidekick+." }, 403);
    return memberJSON({ item });
  } catch {
    return memberJSON({ error: "Learning access could not be verified. Retry shortly." }, 503);
  }
}

// worker/publication-budget.js
var PUBLICATION_MINUTE_LIMIT = 30;
var PUBLICATION_DAY_LIMIT = 300;
var MINUTE = 6e4;
var DAY = 864e5;
async function publicationSubject(owner) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`physiosidekick-publications:v1:${owner}`));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function denied(status, retryAfter) {
  console.warn("publication_budget", JSON.stringify({ status }));
  return Response.json(
    { code: status === 429 ? "PUBLICATION_LIMIT_REACHED" : "PUBLICATION_LIMIT_UNAVAILABLE", error: status === 429 ? "Your research request limit has been reached. Search and abstract requests share this limit. Retry later; your saved work and exports remain available." : "Research request limits could not be verified. Retry shortly; your saved work and exports remain available." },
    { status, headers: { "cache-control": "no-store, private", "x-content-type-options": "nosniff", ...retryAfter ? { "retry-after": String(retryAfter) } : {} } }
  );
}
async function publicationBudget(request, env = {}, now = Date.now()) {
  const owner = request.headers.get("oai-authenticated-user-id");
  if (!owner || !request.headers.get("oai-authenticated-user-email")) return null;
  try {
    if (!Number.isSafeInteger(now) || now < 0 || !env.DB?.prepare) throw new Error("Storage unavailable");
    const key = await publicationSubject(owner);
    await env.DB.prepare("DELETE FROM publication_budgets WHERE subject_hash IN (SELECT subject_hash FROM publication_budgets WHERE updated_at < ? LIMIT 100)").bind(now - 2 * DAY).run();
    const row = await env.DB.prepare(`INSERT INTO publication_budgets
      (subject_hash, minute_started_at, minute_requests, day_started_at, day_requests, updated_at)
      VALUES (?, ?, 1, ?, 1, ?)
      ON CONFLICT(subject_hash) DO UPDATE SET
        minute_requests = CASE WHEN minute_started_at <= excluded.minute_started_at - ${MINUTE} THEN 1 ELSE minute_requests + 1 END,
        minute_started_at = CASE WHEN minute_started_at <= excluded.minute_started_at - ${MINUTE} THEN excluded.minute_started_at ELSE minute_started_at END,
        day_requests = CASE WHEN day_started_at <= excluded.day_started_at - ${DAY} THEN 1 ELSE day_requests + 1 END,
        day_started_at = CASE WHEN day_started_at <= excluded.day_started_at - ${DAY} THEN excluded.day_started_at ELSE day_started_at END,
        updated_at = excluded.updated_at
      WHERE (minute_started_at <= excluded.minute_started_at - ${MINUTE} OR minute_requests < ${PUBLICATION_MINUTE_LIMIT})
        AND (day_started_at <= excluded.day_started_at - ${DAY} OR day_requests < ${PUBLICATION_DAY_LIMIT})
      RETURNING minute_requests, day_requests`).bind(key, now, now, now).first();
    if (row) {
      if (!Number.isInteger(row.minute_requests) || row.minute_requests < 1 || row.minute_requests > PUBLICATION_MINUTE_LIMIT || !Number.isInteger(row.day_requests) || row.day_requests < 1 || row.day_requests > PUBLICATION_DAY_LIMIT) throw new Error("Invalid counter");
      return null;
    }
    const current = await env.DB.prepare("SELECT minute_started_at, minute_requests, day_started_at, day_requests FROM publication_budgets WHERE subject_hash = ?").bind(key).first();
    if (!current) throw new Error("Missing counter");
    const reset = Math.max(
      now + 1e3,
      current.minute_requests >= PUBLICATION_MINUTE_LIMIT ? current.minute_started_at + MINUTE : now,
      current.day_requests >= PUBLICATION_DAY_LIMIT ? current.day_started_at + DAY : now
    );
    return denied(429, Math.ceil((reset - now) / 1e3));
  } catch {
    return denied(503);
  }
}

// worker/publication-access.js
var budgets = /* @__PURE__ */ new Map();
function publicationAccess(request, now = Date.now()) {
  if (request.headers.get("oai-authenticated-user-id") && request.headers.get("oai-authenticated-user-email")) return null;
  if (request.headers.get("sec-fetch-site") !== "same-origin") return Response.json({ error: "Open PhysioSidekick to search or load publication details." }, { status: 401 });
  const key = request.headers.get("cf-connecting-ip") || "anonymous-preview";
  let budget = budgets.get(key);
  if (!budget || budget.reset <= now) {
    if (budgets.size >= 1e3) {
      for (const [id, item] of budgets) if (item.reset <= now) budgets.delete(id);
      if (budgets.size >= 1e3 && !budget) return limited();
    }
    budget = { count: 0, reset: now + 6e4 };
    budgets.set(key, budget);
  }
  if (budget.count >= 30) return limited();
  budget.count++;
  return null;
}
function limited() {
  return Response.json({ error: "The browser trial has reached its research request limit. Wait a minute, then retry." }, { status: 429, headers: { "retry-after": "60", "cache-control": "no-store" } });
}

// worker/research.js
var PAGE_SIZE = 8;
var cache = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var json2 = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store, private", "x-content-type-options": "nosniff" } });
function pubmedQuery(term, filters = {}, now = /* @__PURE__ */ new Date()) {
  buildQuery(term, filters, now);
  const exact = identifyPaper(term);
  if (exact) return exact.kind === "PMID" ? `${exact.value}[UID]` : `${exact.value}[DOI]`;
  const words = (value) => String(value || "").normalize("NFKC").replace(/[^\p{L}\p{N}\s'-]/gu, " ").trim().split(/\s+/).filter(Boolean);
  const terms = words(term), author = words(filters.author).join(" ");
  const field = filters.field === "title" ? "Title" : filters.field === "all" ? "All Fields" : "Title/Abstract";
  const expression = filters.match === "phrase" ? `"${terms.join(" ")}"[${field}]` : terms.map((w) => `"${w}"[${field}]`).join(filters.match === "any" ? " OR " : " AND ");
  const clauses = terms.length ? [`(${expression})`] : [];
  if (author) clauses.push(`"${author}"[Author]`);
  if (filters.type === "review") clauses.push('"systematic review"[Publication Type]');
  if (filters.type === "trial") clauses.push('"randomized controlled trial"[Publication Type]');
  if (["2", "5"].includes(String(filters.years))) {
    const since = new Date(now);
    since.setUTCFullYear(now.getUTCFullYear() - Number(filters.years));
    clauses.push(`("${since.toISOString().slice(0, 10)}"[Date - Publication] : "${now.toISOString().slice(0, 10)}"[Date - Publication])`);
  }
  return clauses.join(" AND ");
}
var MAX_PUBLICATION_JSON_BYTES = 4 * 1024 * 1024;
async function readPublicationJSON(response) {
  const length = response.headers.get("content-length");
  if (length && /^\d+$/.test(length) && Number(length) > MAX_PUBLICATION_JSON_BYTES) {
    await response.body?.cancel();
    throw new Error("Publication response too large");
  }
  if (!response.body) throw new SyntaxError("Missing publication response");
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_PUBLICATION_JSON_BYTES) {
        await reader.cancel();
        throw new Error("Publication response too large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function upstream(url, fetcher, ms) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    const response = await fetcher(url, { signal: abort.signal, headers: { accept: "application/json" }, credentials: "omit" });
    if (!response.ok) {
      console.warn("publication_upstream", JSON.stringify({ host: new URL(url).hostname, status: response.status }));
      throw new Error("Publication provider unavailable");
    }
    return await readPublicationJSON(response);
  } catch (error) {
    console.warn("publication_connection", JSON.stringify({ host: new URL(url).hostname, kind: abort.signal.aborted ? "timeout" : error.name === "SyntaxError" ? "invalid_json" : "connection_failed" }));
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
async function lookupPublications({ term, filters = {}, cursor = "*" }, { fetcher = globalThis.fetch, primaryTimeout = 15e3, backupTimeout = 6e3 } = {}) {
  const query = buildQuery(term, filters);
  const exact = identifyPaper(term);
  const isBackup = cursor.startsWith("ncbi:");
  if (!isBackup) {
    try {
      const url = europePMCSearchURL(term, filters, cursor);
      const data2 = await upstream(url, fetcher, primaryTimeout);
      if (!validPublicationData(data2, term)) throw new Error("Invalid publication response");
      return { ...data2, executedQuery: query, provider: "Europe PMC / PubMed" };
    } catch {
      if (cursor !== "*" || filters.openAccess && !exact) throw new Error(filters.openAccess && !exact ? "The open-access index is unavailable. Retry shortly, or untick \u201COpen access only\u201D to search PubMed." : "The publication service could not load this page. Please retry.");
    }
  }
  if (isBackup && !/^ncbi:\d{1,4}$/.test(cursor)) throw new Error("Invalid publication page. Start a new search.");
  if (isBackup && filters.openAccess && !exact) throw new Error("Start a new open-access search.");
  const offset = isBackup ? Number(cursor.slice(5)) : 0;
  if (offset > 9992) throw new Error("PubMed\u2019s pagination limit has been reached. Narrow your search.");
  const executedQuery = pubmedQuery(term, filters);
  const searchURL = new URL("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi");
  Object.entries({ db: "pubmed", term: executedQuery, retmode: "json", retmax: String(PAGE_SIZE), retstart: String(offset), sort: filters.sort === "newest" && !exact ? "pub date" : "relevance", tool: "PhysioSidekick" }).forEach(([k, v]) => searchURL.searchParams.set(k, v));
  const data = await upstream(searchURL, fetcher, backupTimeout);
  const result = data.esearchresult;
  if (data.error || result?.ERROR || result?.errorlist || !/^\d+$/.test(String(result?.count)) || !Array.isArray(result?.idlist) || result.idlist.length > PAGE_SIZE || new Set(result.idlist).size !== result.idlist.length || result.idlist.some((id) => !/^[1-9]\d{0,8}$/.test(id))) throw new Error("Invalid PubMed search response");
  const count = Number(result.count), ids = result.idlist;
  if (count > offset && !ids.length) throw new Error("PubMed did not return the requested records");
  let records = [];
  if (ids.length) {
    const summaryURL = new URL("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi");
    Object.entries({ db: "pubmed", id: ids.join(","), retmode: "json", tool: "PhysioSidekick" }).forEach(([k, v]) => summaryURL.searchParams.set(k, v));
    const summary = await upstream(summaryURL, fetcher, backupTimeout);
    records = ids.map((id) => {
      const p = summary.result?.[id];
      if (!p || p.error || String(p.uid) !== id || !p.title) throw new Error("PubMed returned incomplete records");
      return { source: "MED", id, title: p.title, authorString: (p.authors || []).map((a) => a.name).join(", "), authorList: { author: (p.authors || []).map((a) => ({ fullName: a.name })) }, journalTitle: p.fulljournalname || p.source, pubYear: p.pubdate?.match(/\d{4}/)?.[0] || "", journalInfo: { volume: p.volume, issue: p.issue }, pageInfo: p.pages, doi: (p.articleids || []).find((a) => a.idtype === "doi")?.value || "", pubTypeList: { pubType: p.pubtype || [] } };
    });
  }
  if (!validPublicationData({ hitCount: count, resultList: { result: records } }, term)) throw new Error("PubMed records do not match the requested publication.");
  return { hitCount: count, resultList: { result: records }, nextCursorMark: offset + ids.length < Math.min(count, 9993) ? `ncbi:${offset + ids.length}` : null, executedQuery, provider: "PubMed (NCBI backup)", note: "Europe PMC is unavailable. These records come directly from PubMed. Search results omit abstracts and open-access labels. Open a record to load its original PubMed abstract, or follow its source link." };
}
async function researchAPI(request, env = {}) {
  const denied2 = publicationAccess(request);
  if (denied2) return denied2;
  if (request.method !== "POST") return json2({ error: "Use POST." }, 405);
  if (request.headers.get("origin") !== new URL(request.url).origin || request.headers.get("sec-fetch-site") === "cross-site") return json2({ error: "Request origin does not match." }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json2({ error: "Expected JSON." }, 415);
  let input;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error();
    const chunks = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        return json2({ error: "Search request is too large." }, 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    input = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof input.term !== "string" || input.filters != null && (typeof input.filters !== "object" || Array.isArray(input.filters))) throw new Error();
    input.filters ||= {};
    input.cursor ??= "*";
    if (typeof input.cursor !== "string" || !input.cursor || input.cursor.length > 2048) throw new Error();
    buildQuery(input.term, input.filters);
  } catch (e) {
    return json2({ error: e.message || "Invalid search request." }, 400);
  }
  const budgetDenied = await publicationBudget(request, env);
  if (budgetDenied) return budgetDenied;
  const key = JSON.stringify([buildQuery(input.term, input.filters), input.filters.sort, input.cursor]);
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return json2(cached.data);
  try {
    if (!pending.has(key)) {
      const task = lookupPublications(input).then((data) => {
        if (cache.size >= 50) cache.delete(cache.keys().next().value);
        cache.set(key, { data, expires: Date.now() + 5 * 60 * 1e3 });
        return data;
      }).finally(() => pending.delete(key));
      pending.set(key, task);
    }
    return json2(await pending.get(key));
  } catch (e) {
    return json2({ error: e.message.startsWith("The ") || e.message.startsWith("PubMed") || e.message.startsWith("Start ") || e.message.startsWith("Invalid publication page") ? e.message : "Both publication connections are unavailable. Your search has not returned a result count. Please retry shortly." }, 503);
  }
}

// worker/paper.js
var cache2 = /* @__PURE__ */ new Map();
var pending2 = /* @__PURE__ */ new Map();
var json3 = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store, private", "x-content-type-options": "nosniff" } });
function parsePubmedRecord(text, pmid) {
  const fields = /* @__PURE__ */ new Map();
  let current;
  for (const line of text.replaceAll("\r\n", "\n").split("\n")) {
    const tag = line.match(/^([A-Z0-9]{2,4})\s*- (.*)$/);
    if (tag) {
      current = { tag: tag[1], parts: [tag[2]] };
      const values = fields.get(current.tag) || [];
      values.push(current);
      fields.set(current.tag, values);
    } else if (/^ {6}/.test(line) && current) current.parts.push(line.slice(6));
    else if (line.trim()) throw new Error("Unexpected PubMed record format.");
  }
  const get = (tag) => (fields.get(tag) || []).map((f) => f.parts.join(" ").trim());
  if (get("PMID").length !== 1 || get("PMID")[0] !== pmid || get("TI").length !== 1 || !get("TI")[0]) throw new Error("PubMed did not return the requested paper.");
  if (get("AB").length > 1) throw new Error("Unexpected PubMed abstract format.");
  const abstract = get("AB")[0] || "", copyright = get("CI").join("\n");
  if (abstract.length > 8e4 || copyright.length > 1e4) throw new Error("The indexed abstract exceeds this prototype\u2019s record limit. Open PubMed to read it.");
  return { pmid, title: get("TI")[0], abstract, abstractStatus: abstract ? "available" : "notIndexed", abstractSource: "PubMed (NCBI)", abstractURL: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`, abstractCopyright: copyright, abstractRetrievedAt: (/* @__PURE__ */ new Date()).toISOString(), retracted: get("PT").some((t) => /^Retracted Publication$/i.test(t)) };
}
async function retrievePubmedRecord(pmid, { fetcher = globalThis.fetch, timeoutMs = 12e3 } = {}) {
  if (!/^[1-9]\d{0,8}$/.test(pmid)) throw new Error("Enter a valid PMID.");
  const url = new URL("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi");
  Object.entries({ db: "pubmed", id: pmid, rettype: "medline", retmode: "text", tool: "PhysioSidekick" }).forEach(([key, value]) => url.searchParams.set(key, value));
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetcher(url, { signal: abort.signal, credentials: "omit", headers: { accept: "text/plain" } });
    if (!response.ok) throw new Error("PubMed is temporarily unavailable.");
    const reader = response.body?.getReader();
    if (!reader) throw new Error("Empty PubMed response.");
    const chunks = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 512 * 1024) {
        await reader.cancel();
        throw new Error("PubMed record is too large.");
      }
      chunks.push(value);
    }
    const buffer = new Uint8Array(bytes);
    let offset = 0;
    for (const value of chunks) {
      buffer.set(value, offset);
      offset += value.length;
    }
    return parsePubmedRecord(new TextDecoder().decode(buffer), pmid);
  } catch (error) {
    if (error.name === "AbortError") throw new Error("PubMed took too long to return the abstract. Please retry.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
async function paperAPI(request, env = {}) {
  const denied2 = publicationAccess(request);
  if (denied2) return denied2;
  if (request.method !== "GET") return json3({ error: "Use GET." }, 405);
  if (request.headers.get("sec-fetch-site") === "cross-site") return json3({ error: "Use the app to load publication details." }, 403);
  const pmid = new URL(request.url).searchParams.get("pmid") || "";
  if (!/^[1-9]\d{0,8}$/.test(pmid)) return json3({ error: "Enter a valid PMID." }, 400);
  const budgetDenied = await publicationBudget(request, env);
  if (budgetDenied) return budgetDenied;
  const cached = cache2.get(pmid);
  if (cached?.expires > Date.now()) return json3(cached.record);
  try {
    if (!pending2.has(pmid)) pending2.set(pmid, retrievePubmedRecord(pmid).then((record) => {
      if (cache2.size >= 50) cache2.delete(cache2.keys().next().value);
      cache2.set(pmid, { record, expires: Date.now() + 5 * 60 * 1e3 });
      return record;
    }).finally(() => pending2.delete(pmid)));
    return json3(await pending2.get(pmid));
  } catch {
    return json3({ error: "The original abstract could not be retrieved from PubMed. This does not mean no abstract exists. Retry or open the PubMed record." }, 503);
  }
}

// worker/request-origin.js
function sameOrigin2(request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (site && !["same-origin", "none"].includes(site)) return false;
  return origin !== null ? origin === new URL(request.url).origin : site === "same-origin";
}

// worker/password-kdf.js
var PREFIX = "scrypt-v1$";
var SCRYPT_PARAMETERS = Object.freeze({ N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
var MAX_PARALLEL_PASSWORD_KDFS = 2;
var active = 0;
var PasswordKdfUnavailable = class extends Error {
  constructor() {
    super("Password verification is temporarily unavailable. Retry shortly.");
    this.name = "PasswordKdfUnavailable";
  }
};
var encode = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function decode(value, length) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const bytes = Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4)), (c) => c.charCodeAt(0));
    return bytes.length === length && encode(bytes) === value ? bytes : null;
  } catch {
    return null;
  }
}
function isScryptRecord(row) {
  return typeof row?.password_hash === "string" && row.password_hash.startsWith(PREFIX);
}
async function derive(password, salt) {
  if (active >= MAX_PARALLEL_PASSWORD_KDFS) throw new PasswordKdfUnavailable();
  active++;
  try {
    const { scrypt } = await import("node:crypto");
    return await new Promise((resolve, reject) => scrypt(new TextEncoder().encode(password), salt, 32, SCRYPT_PARAMETERS, (error, key) => error ? reject(error) : resolve(new Uint8Array(key))));
  } catch {
    throw new PasswordKdfUnavailable();
  } finally {
    active--;
  }
}
async function hashScryptPassword(password) {
  if (typeof password !== "string" || password.length < 1 || password.length > 128) throw new TypeError("Invalid password length");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { hash: PREFIX + encode(await derive(password, salt)), salt: encode(salt), iterations: 0 };
}
async function verifyScryptPassword(password, row) {
  if (typeof password !== "string" || password.length < 1 || password.length > 128 || !isScryptRecord(row) || row.password_iterations !== 0) return false;
  const salt = decode(row.password_salt, 16), expected = decode(row.password_hash.slice(PREFIX.length), 32);
  if (!salt || !expected) return false;
  const actual = await derive(password, salt);
  let difference = 0;
  for (let i = 0; i < 32; i++) difference |= actual[i] ^ expected[i];
  return difference === 0;
}

// worker/accounts.js
var ACCOUNT_COOKIE = "__Host-psk_account";
var SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var MAX_BODY_BYTES = 8 * 1024;
var encoder = new TextEncoder();
var escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);
function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  try {
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}
async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}
function equalBytes(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}
function normalizeEmail(value) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}
function cleanDisplayName(value) {
  if (typeof value !== "string") return null;
  const name = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (name.length < 1 || name.length > 80) return null;
  return name;
}
function passwordProblem(password, email = "") {
  if (typeof password !== "string") return "Enter a password.";
  if (password.length < 12) return "Use at least 12 characters.";
  if (password.length > 128) return "Use no more than 128 characters.";
  if (email && password.toLowerCase() === email.toLowerCase()) return "The password must differ from the email address.";
  if (new Set(password).size < 4) return "Use a less repetitive password.";
  return "";
}
async function derive2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, key, 256));
}
async function hashPassword(password, iterations) {
  if (iterations === void 0) return hashScryptPassword(password);
  if (typeof password !== "string" || password.length < 1 || password.length > 128 || !Number.isSafeInteger(iterations) || iterations < 1e5 || iterations > 1e6) throw new TypeError("Invalid legacy KDF parameters");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive2(password, salt, iterations);
  return { hash: base64url(hash), salt: base64url(salt), iterations };
}
async function verifyPassword(password, row) {
  if (typeof password !== "string" || password.length < 1 || password.length > 128 || !row?.password_hash || !row?.password_salt) return false;
  if (isScryptRecord(row)) return verifyScryptPassword(password, row);
  const salt = fromBase64url(row.password_salt);
  const expected = fromBase64url(row.password_hash);
  const iterations = Number(row.password_iterations);
  if (salt?.length !== 16 || expected?.length !== 32 || !Number.isSafeInteger(iterations) || iterations < 1e5 || iterations > 1e6) return false;
  let actual;
  try {
    actual = await derive2(password, salt, iterations);
  } catch {
    return false;
  }
  return equalBytes(actual, expected);
}
async function dummyPasswordCheck(password) {
  await hashScryptPassword(password);
}
function sessionToken() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}
function tokenHash(token) {
  return sha256(token).then(base64url);
}
function readCookie(request, name = ACCOUNT_COOKIE) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const equals = trimmed.indexOf("=");
    if (equals > 0 && trimmed.slice(0, equals) === name) return trimmed.slice(equals + 1);
  }
  return null;
}
function sessionCookie(token, maxAge = SESSION_TTL_MS / 1e3) {
  return `${ACCOUNT_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.floor(maxAge)}`;
}
function clearSessionCookie() {
  return `${ACCOUNT_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
function safeNext(value, origin) {
  if (typeof value !== "string" || !value) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin) return "/";
    if (target.pathname.startsWith("/__preview")) return "/";
    if (target.pathname.startsWith("//") || target.pathname.startsWith("/\\")) return "/";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}
async function readBody2(request, { form = false } = {}) {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY_BYTES)) return null;
  if (!request.body) return form ? new URLSearchParams() : {};
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0, text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    try {
      await reader.cancel();
    } catch {
    }
    return null;
  } finally {
    reader.releaseLock();
  }
  if (form) return new URLSearchParams(text);
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}
async function rateLimit(env, request, scope, extra = "") {
  if (typeof env.PREVIEW_LOGIN_LIMITER?.limit !== "function") return { ok: false, status: 503 };
  const address = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest2 = base64url(await sha256(`${address}:${extra}`));
  try {
    const result = await env.PREVIEW_LOGIN_LIMITER.limit({ key: `physiosidekick-account-${scope}:${digest2}` });
    if (result?.success === true) return { ok: true };
    return { ok: false, status: result?.success === false ? 429 : 503 };
  } catch {
    return { ok: false, status: 503 };
  }
}
async function accountLoginLimit(env, email, now) {
  const key = `physiosidekick-account-login-identity:${base64url(await sha256(email))}`;
  let status = 503;
  try {
    const result = await env.PREVIEW_LOGIN_LIMITER?.limit({ key });
    if (result?.success === true) {
      const row = await env.DB.prepare(`INSERT INTO account_login_budgets (identity_hash,window_started_at,attempts)
        VALUES (?, ?, 1)
        ON CONFLICT(identity_hash) DO UPDATE SET
          attempts = CASE WHEN window_started_at <= excluded.window_started_at - 60000 THEN 1 ELSE MIN(attempts + 1, 6) END,
          window_started_at = CASE WHEN window_started_at <= excluded.window_started_at - 60000 THEN excluded.window_started_at ELSE window_started_at END
        RETURNING attempts`).bind(key, now).first();
      if (Number.isInteger(row?.attempts) && row.attempts >= 1 && row.attempts <= 5) return { ok: true };
      if (row?.attempts === 6) status = 429;
    }
    if (result?.success === false) status = 429;
  } catch {
  }
  console.warn("account_login_guard", JSON.stringify({ scope: "account", status }));
  return { ok: false, status };
}
function apiJSON(data, status = 200, headers2 = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...memberHeaders, ...headers2 }
  });
}
async function accountByEmail(env, email) {
  return env.DB.prepare("SELECT * FROM accounts WHERE email = ?").bind(email).first();
}
async function accountById(env, id) {
  return env.DB.prepare("SELECT * FROM accounts WHERE id = ?").bind(id).first();
}
function publicAccount(row) {
  return row ? { id: row.id, email: row.email, name: row.display_name, role: row.role, createdAt: row.created_at } : null;
}
async function cleanupSessions(env, now) {
  await env.DB.prepare("DELETE FROM account_login_budgets WHERE identity_hash IN (SELECT identity_hash FROM account_login_budgets WHERE window_started_at < ? LIMIT 100)").bind(now - 864e5).run();
  await env.DB.prepare("DELETE FROM account_sessions WHERE expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < ?)").bind(now, now - 30 * 864e5).run();
}
async function createSession(env, accountId, request, now, expectedHash = null) {
  const token = sessionToken();
  const hash = await tokenHash(token);
  const userAgent = (request.headers.get("user-agent") || "").slice(0, 300);
  await cleanupSessions(env, now);
  if (expectedHash !== null) {
    const inserted = await env.DB.prepare(
      "INSERT INTO account_sessions (token_hash, account_id, created_at, expires_at, last_seen_at, user_agent) SELECT ?, ?, ?, ?, ?, ? FROM accounts WHERE id = ? AND password_hash = ? AND disabled_at IS NULL RETURNING token_hash"
    ).bind(hash, accountId, now, now + SESSION_TTL_MS, now, userAgent, accountId, expectedHash).first();
    if (!inserted) return null;
  } else {
    await env.DB.prepare("INSERT INTO account_sessions (token_hash, account_id, created_at, expires_at, last_seen_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)").bind(hash, accountId, now, now + SESSION_TTL_MS, now, userAgent).run();
  }
  return { token, hash, createdAt: now, expiresAt: now + SESSION_TTL_MS };
}
function sessionInfo(session) {
  return { createdAt: session.createdAt, expiresAt: session.expiresAt };
}
async function revokeSession(env, hash, now) {
  if (!hash) return;
  await env.DB.prepare("UPDATE account_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL").bind(now, hash).run();
}
async function clearAccountSession(request, env, now = Date.now()) {
  if (!accountMode(env) || !env.DB) return clearSessionCookie();
  const resolved = await resolveAccount(request, env, now);
  if (resolved.tokenHash) await revokeSession(env, resolved.tokenHash, now);
  return clearSessionCookie();
}
async function revokeAllSessions(env, accountId, now, exceptHash = "") {
  await env.DB.prepare("UPDATE account_sessions SET revoked_at = ? WHERE account_id = ? AND revoked_at IS NULL AND token_hash != ?").bind(now, accountId, exceptHash).run();
}
async function resolveAccount(request, env, now = Date.now()) {
  const token = readCookie(request);
  if (!token) return { account: null, session: null, present: false };
  if (!env.DB) return { account: null, session: null, present: true, invalid: true, error: "Account storage is unavailable." };
  const hash = await tokenHash(token);
  const row = await env.DB.prepare("SELECT s.token_hash, s.account_id, s.created_at, s.expires_at, s.last_seen_at, s.revoked_at, a.email, a.display_name, a.role, a.disabled_at FROM account_sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?").bind(hash).first();
  if (!row || row.revoked_at || Number(row.expires_at) <= now || row.disabled_at) {
    return { account: null, session: null, present: true, invalid: true, tokenHash: hash };
  }
  if (now - Number(row.last_seen_at) > 5 * 60 * 1e3) {
    await env.DB.prepare("UPDATE account_sessions SET last_seen_at = ? WHERE token_hash = ? AND revoked_at IS NULL").bind(now, hash).run();
  }
  return {
    account: { id: row.account_id, email: row.email, name: row.display_name, role: row.role },
    session: { createdAt: row.created_at, expiresAt: row.expires_at },
    present: true,
    tokenHash: hash
  };
}
function withAccountHeaders(request, account) {
  const headers2 = new Headers(request.headers);
  for (const name of ["oai-authenticated-user-id", "oai-authenticated-user-email", "oai-authenticated-user-full-name", "oai-authenticated-user-full-name-encoding"]) headers2.delete(name);
  headers2.set("oai-authenticated-user-id", account.id);
  headers2.set("oai-authenticated-user-email", account.email);
  headers2.set("oai-authenticated-user-full-name", account.name);
  return new Request(request, { headers: headers2 });
}
function accountMode(env) {
  return env.ACCOUNT_MODE === "multi";
}
function accountRequired(request, resolved = {}) {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) {
    return apiJSON({ error: resolved.invalid ? "Your account session has ended. Sign in again." : "Sign in to your PhysioSidekick account.", code: "ACCOUNT_SIGN_IN_REQUIRED", mode: "multi" }, 401);
  }
  const acceptsHTML = (request.headers.get("accept") || "").includes("text/html");
  if ((request.method === "GET" || request.method === "HEAD") && acceptsHTML) {
    const next = `${url.pathname}${url.search}`;
    return new Response(null, {
      status: 302,
      headers: { location: `${url.origin}/__preview/account/login?next=${encodeURIComponent(next)}`, "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" }
    });
  }
  return new Response("Account sign-in required.", { status: 401, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
}
function page({ title, body, status = 200, retryAfter = null }) {
  return new Response(`<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${escapeHTML(title)} \xB7 PhysioSidekick</title>
<style>
:root{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;color:#173653;background:#f1f6fc}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px}
main{width:100%;min-width:0;max-width:460px;background:#fff;border:1px solid #dce6f1;border-radius:16px;padding:32px;box-shadow:0 20px 60px #17273b14}
h1{overflow-wrap:anywhere;font-size:1.55rem;line-height:1.25;margin:0 0 12px}
p{line-height:1.6;margin:0 0 18px}
label{display:block;font-weight:600;margin-bottom:8px}
input{width:100%;min-height:48px;border:1px solid #b9c7d6;border-radius:8px;padding:11px 12px;font:inherit;background:#fff;color:#173653}
input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #4e729d;outline-offset:3px}
button{width:100%;min-height:48px;margin-top:16px;border:0;border-radius:8px;background:#1767ad;color:#fff;font:inherit;font-weight:700;cursor:pointer}
button:hover{background:#123c67}
.error{padding:11px 13px;border:1px solid #e3b9ac;border-radius:8px;background:#fff0eb;color:#84351f;margin:0 0 16px}
.small{font-size:.8125rem;color:#526579;margin:18px 0 0}
a{color:#175ca4}
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>`, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store, private",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "same-origin",
      ...retryAfter ? { "retry-after": String(retryAfter) } : {}
    }
  });
}
function loginPage({ error = "", notice = "", next = "/", status = error ? 401 : 200, retryAfter = null } = {}) {
  return page({
    title: "Sign in",
    status,
    retryAfter,
    body: `<h1>Sign in to PhysioSidekick</h1>
<p>This is a private, invite-only preview. Use the account details provided by the preview owner. Do not enter identifiable patient information.</p>
${notice ? `<p class="small" role="status">${escapeHTML(notice)}</p>` : ""}
${error ? `<p class="error" role="alert">${escapeHTML(error)}</p>` : ""}
<form method="post" action="/__preview/account/login">
<input type="hidden" name="next" value="${escapeHTML(next)}">
<label for="account-email">Email</label>
<input id="account-email" name="email" type="email" autocomplete="email" required autofocus>
<label for="account-password" style="margin-top:14px">Password</label>
<input id="account-password" name="password" type="password" autocomplete="current-password" required>
<button type="submit">Sign in</button>
</form>
<p class="small"><a href="/__preview/account/recovery">Forgot password?</a></p>
<p class="small">Have an invite code? <a href="/__preview/account/register">Create your account</a>.</p>
<p class="small">No public registration. Paid subscriptions remain closed.</p><form method="post" action="/__preview/logout"><button type="submit">Sign out of the preview gate</button></form>`
  });
}
function registerPage({ error = "", code = "", status = error ? 400 : 200, retryAfter = null } = {}) {
  return page({
    title: "Create account",
    status,
    retryAfter,
    body: `<h1>Create your preview account</h1>
<p>Registration is invite-only. Enter the one-time code from the preview owner. Your account is separate from every other reviewer account. Do not enter identifiable patient information.</p>
${error ? `<p class="error" role="alert">${escapeHTML(error)}</p>` : ""}
<form method="post" action="/__preview/account/register">
<label for="invite-code">Invite code</label>
<input id="invite-code" name="code" type="text" autocomplete="one-time-code" required value="${escapeHTML(code)}">
<label for="account-name" style="margin-top:14px">Name</label>
<input id="account-name" name="displayName" type="text" autocomplete="name" maxlength="80" required>
<label for="account-email" style="margin-top:14px">Email</label>
<input id="account-email" name="email" type="email" autocomplete="email" required>
<label for="account-password" style="margin-top:14px">Password</label>
<input id="account-password" name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
<label for="account-password-confirm" style="margin-top:14px">Confirm password</label>
<input id="account-password-confirm" name="confirmPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
<button type="submit">Create account</button>
</form>
<p class="small">Already have an account? <a href="/__preview/account/login">Sign in</a>.</p>`
  });
}
async function findInvite(env, code, now) {
  if (typeof code !== "string" || code.length < 16 || code.length > 128) return null;
  const hash = await tokenHash(code);
  return env.DB.prepare("SELECT * FROM account_invites WHERE code_hash = ? AND used_at IS NULL AND expires_at > ?").bind(hash, now).first();
}
async function registerAccount(env, { code, email, displayName, password }, now) {
  const normalized = normalizeEmail(email);
  if (!normalized) return { error: "Enter a valid email address." };
  const name = cleanDisplayName(displayName);
  if (!name) return { error: "Enter a name of up to 80 characters." };
  const problem = passwordProblem(password, normalized);
  if (problem) return { error: problem };
  const invite = await findInvite(env, code, now);
  if (!invite) return { error: "That invite code is invalid, used or expired. Ask the preview owner for a new code." };
  if (invite.email && invite.email !== normalized) return { error: "That invite code was issued for a different email address." };
  const existing = await accountByEmail(env, normalized);
  if (existing) return { error: "An account with that email already exists. Sign in instead." };
  const passwordRow = await hashPassword(password);
  const id = `acct_${crypto.randomUUID()}`;
  if (typeof env.DB.batch !== "function") return { error: "Registration storage is temporarily unavailable." };
  const claimedAt = Date.now();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO accounts (id, email, display_name, role, password_hash, password_salt, password_iterations, created_at, updated_at)
      SELECT ?, ?, ?, 'member', ?, ?, ?, ?, ? FROM account_invites
      WHERE id = ? AND used_at IS NULL AND expires_at > ? AND (email IS NULL OR email = ?)
      ON CONFLICT(email) DO NOTHING`).bind(id, normalized, name, passwordRow.hash, passwordRow.salt, passwordRow.iterations, claimedAt, claimedAt, invite.id, claimedAt, normalized),
    env.DB.prepare(`UPDATE account_invites SET used_at = ?, used_by = ?
      WHERE id = ? AND used_at IS NULL AND EXISTS (SELECT 1 FROM accounts WHERE id = ?)`).bind(claimedAt, id, invite.id, id)
  ]);
  if (!await accountById(env, id)) return { error: "That invite is no longer available or the email is already registered. Ask the preview owner for a new code, or sign in." };
  return { account: { id, email: normalized, name, role: "member" } };
}
async function loginAccount(env, { email, password }, request, now) {
  const normalized = normalizeEmail(email);
  if (!normalized) return { error: "Enter a valid email address.", status: 400 };
  if (typeof password !== "string" || password.length < 1) return { error: "Enter your password.", status: 400 };
  if (password.length > 128) return { error: "Use no more than 128 characters for your password.", status: 400 };
  const budget = await accountLoginLimit(env, normalized, now);
  if (!budget.ok) return { error: budget.status === 429 ? "Too many sign-in attempts. Try again shortly." : "Sign-in is temporarily unavailable.", status: budget.status };
  const row = await accountByEmail(env, normalized);
  if (!row) {
    await dummyPasswordCheck(password);
    return { error: "That email and password did not match.", status: 401 };
  }
  if (!await verifyPassword(password, row)) {
    if (!isScryptRecord(row)) await dummyPasswordCheck(password);
    return { error: "That email and password did not match.", status: 401 };
  }
  if (row.disabled_at) return { error: "This account is disabled. Contact the preview owner.", status: 403 };
  let expectedHash = row.password_hash;
  if (!isScryptRecord(row) && env.ACCOUNT_PASSWORD_UPGRADE !== "false") {
    const next = await hashPassword(password);
    const upgraded = await env.DB.prepare(`UPDATE accounts
      SET password_hash = ?, password_salt = ?, password_iterations = ?, password_rehash_only = 1, updated_at = ?
      WHERE id = ? AND password_hash = ? AND password_salt = ? AND password_iterations = ? AND disabled_at IS NULL
      RETURNING password_hash`).bind(next.hash, next.salt, next.iterations, Date.now(), row.id, row.password_hash, row.password_salt, row.password_iterations).first();
    if (!upgraded) return { error: "Credentials changed. Sign in again.", status: 409 };
    expectedHash = next.hash;
  }
  const session = await createSession(env, row.id, request, now, expectedHash);
  if (!session) return { error: "Sign in again.", status: 401 };
  return { account: publicAccount(row), session, token: session.token };
}
async function deleteAccountData(env, accountId, now) {
  const tombstone = `deleted:${crypto.randomUUID()}`;
  const subject = await publicationSubject(accountId);
  const statements = [
    env.DB.prepare("DELETE FROM publication_budgets WHERE subject_hash = ?").bind(subject),
    env.DB.prepare("DELETE FROM workspaces WHERE owner_id = ?").bind(accountId),
    env.DB.prepare("DELETE FROM memberships WHERE owner_id = ?").bind(accountId),
    env.DB.prepare("DELETE FROM account_sessions WHERE account_id = ?").bind(accountId),
    env.DB.prepare("DELETE FROM account_invites WHERE created_by = ? AND used_at IS NULL").bind(accountId),
    env.DB.prepare("UPDATE account_invites SET email = NULL, used_by = NULL WHERE used_by = ?").bind(accountId),
    // Keep used-invite audit rows but remove the deleted account's linkage.
    env.DB.prepare("UPDATE account_invites SET created_by = ? WHERE created_by = ? AND used_at IS NOT NULL").bind(tombstone, accountId),
    env.DB.prepare("UPDATE privacy_requests SET owner_id = ?, contact_email = '', status = 'closed', updated_at = ?, closed_at = COALESCE(closed_at, ?), open_key = NULL WHERE owner_id = ?").bind(tombstone, now, now, accountId),
    env.DB.prepare("DELETE FROM accounts WHERE id = ?").bind(accountId)
  ];
  if (typeof env.DB.batch === "function") await env.DB.batch(statements);
  else for (const statement of statements) await statement.run();
}
async function lastActiveOwner(env, account) {
  if (account.role !== "owner" || account.disabled_at) return false;
  const row = await env.DB.prepare("SELECT count(*) AS count FROM accounts WHERE role = 'owner' AND disabled_at IS NULL").bind().first();
  return Number(row?.count) <= 1;
}
async function inviteList(env, now) {
  const rows = await env.DB.prepare("SELECT id, email, role, created_at, expires_at, used_at, used_by FROM account_invites WHERE used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 50").bind(now).all();
  return (rows?.results || []).map((row) => ({ id: row.id, email: row.email, role: row.role, createdAt: row.created_at, expiresAt: row.expires_at }));
}
async function accountsAPI(request, env) {
  try {
    return await handleAccountsAPI(request, env);
  } catch (error) {
    if (error instanceof PasswordKdfUnavailable) return apiJSON({ error: "Sign-in is temporarily busy or unavailable. Retry shortly." }, 503, { "retry-after": "5" });
    if ([error?.message, error?.cause?.message].some((message) => String(message || "").includes("PSK_LAST_ACTIVE_OWNER"))) {
      return apiJSON({ error: "The last active owner account cannot be removed or disabled. Refresh the account list." }, 409);
    }
    return apiJSON({ error: "Account storage could not complete this request. Refresh your account before trying again." }, 503);
  }
}
async function handleAccountsAPI(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const now = Date.now();
  if (!path.startsWith("/api/account")) return apiJSON({ error: "Not found" }, 404);
  if (!accountMode(env)) {
    if (path === "/api/account" && request.method === "GET") return apiJSON({ mode: "single", preview: true });
    return apiJSON({ error: "Individual accounts are not enabled in this deployment.", mode: "single" }, 404);
  }
  if (!env.DB) return apiJSON({ error: "Account storage is unavailable." }, 503);
  if (request.method === "GET" && path === "/api/account") {
    const resolved2 = await resolveAccount(request, env, now);
    return apiJSON({ mode: "multi", preview: true, account: resolved2.account, session: resolved2.session, expired: !!resolved2.invalid });
  }
  if (request.method === "POST" && path === "/api/account/login") {
    if (!sameOrigin2(request)) return apiJSON({ error: "Request origin does not match." }, 403);
    const body = await readBody2(request);
    if (!body) return apiJSON({ error: "Use a valid JSON request no larger than 8 KB." }, 400);
    const limit = await rateLimit(env, request, "login");
    if (!limit.ok) return apiJSON({ error: limit.status === 429 ? "Too many sign-in attempts. Try again shortly." : "Sign-in is temporarily unavailable." }, limit.status);
    const result = await loginAccount(env, body, request, now);
    if (result.error) return apiJSON({ error: result.error }, result.status || 400, [429, 503].includes(result.status) ? { "retry-after": "60" } : {});
    return apiJSON({ account: result.account, session: sessionInfo(result.session) }, 200, { "set-cookie": sessionCookie(result.token) });
  }
  if (request.method === "POST" && path === "/api/account/logout") {
    if (!sameOrigin2(request)) return apiJSON({ error: "Request origin does not match." }, 403);
    const resolved2 = await resolveAccount(request, env, now);
    if (resolved2.tokenHash) await revokeSession(env, resolved2.tokenHash, now);
    return apiJSON({ signedOut: true }, 200, { "set-cookie": clearSessionCookie() });
  }
  if (request.method === "POST" && path === "/api/account/register") {
    if (!sameOrigin2(request)) return apiJSON({ error: "Request origin does not match." }, 403);
    const limit = await rateLimit(env, request, "register");
    if (!limit.ok) return apiJSON({ error: limit.status === 429 ? "Too many registration attempts. Try again shortly." : "Registration is temporarily unavailable." }, limit.status);
    const body = await readBody2(request);
    if (!body) return apiJSON({ error: "Use a valid JSON request no larger than 8 KB." }, 400);
    const result = await registerAccount(env, body, now);
    if (result.error) return apiJSON({ error: result.error }, 400);
    const session = await createSession(env, result.account.id, request, now);
    return apiJSON({ account: result.account, session: sessionInfo(session) }, 201, { "set-cookie": sessionCookie(session.token) });
  }
  const resolved = await resolveAccount(request, env, now);
  if (!resolved.account) return apiJSON({ error: resolved.invalid ? "Your account session has ended. Sign in again." : "Sign in to your PhysioSidekick account.", code: "ACCOUNT_SIGN_IN_REQUIRED", mode: "multi" }, 401);
  const account = resolved.account;
  if (request.method === "GET" && path === "/api/account/export") {
    const workspace = await env.DB.prepare("SELECT data, revision, updated_at FROM workspaces WHERE owner_id = ?").bind(account.id).first();
    const membership = await env.DB.prepare("SELECT trial_started_at, trial_ends_at, paid_until, risk_hold, checked_at FROM memberships WHERE owner_id = ?").bind(account.id).first();
    const requests = await env.DB.prepare("SELECT id, kind, status, received_at, updated_at, closed_at FROM privacy_requests WHERE owner_id = ? ORDER BY received_at DESC LIMIT 100").bind(account.id).all();
    return apiJSON({
      exportedAt: new Date(now).toISOString(),
      account,
      membership: membership || null,
      workspace: workspace ? JSON.parse(workspace.data) : null,
      revision: workspace?.revision || 0,
      updatedAt: workspace?.updated_at || null,
      privacyRequests: requests?.results || []
    }, 200, { "content-disposition": `attachment; filename="physiosidekick-account-${account.id}.json"` });
  }
  if (request.method === "POST" && path === "/api/account/password") {
    if (!sameOrigin2(request)) return apiJSON({ error: "Request origin does not match." }, 403);
    const limit = await rateLimit(env, request, "password", account.id);
    if (!limit.ok) return apiJSON({ error: "Too many password attempts. Try again shortly." }, limit.status);
    const body = await readBody2(request);
    if (!body) return apiJSON({ error: "Use a valid JSON request no larger than 8 KB." }, 400);
    const row = await accountById(env, account.id);
    if (!row || !await verifyPassword(body.currentPassword, row)) return apiJSON({ error: "The current password did not match." }, 403);
    const problem = passwordProblem(body.newPassword, row.email);
    if (problem) return apiJSON({ error: problem }, 400);
    const next = await hashPassword(body.newPassword);
    const changed = await env.DB.prepare(
      "UPDATE accounts SET password_hash = ?, password_salt = ?, password_iterations = ?, password_rehash_only = 0, updated_at = ?, recovery_code_hash = NULL WHERE id = ? AND password_hash = ? AND disabled_at IS NULL RETURNING id"
    ).bind(next.hash, next.salt, next.iterations, Date.now(), account.id, row.password_hash).first();
    if (!changed) return apiJSON({ error: "Credentials changed. Sign in again." }, 409);
    const session = await createSession(env, account.id, request, Date.now(), next.hash);
    if (!session) return apiJSON({ error: "Sign in again." }, 409);
    return apiJSON({ updated: true, session: sessionInfo(session) }, 200, { "set-cookie": sessionCookie(session.token) });
  }
  if (request.method === "POST" && path === "/api/account/delete") {
    if (!sameOrigin2(request)) return apiJSON({ error: "Request origin does not match." }, 403);
    const limit = await rateLimit(env, request, "delete", account.id);
    if (!limit.ok) return apiJSON({ error: "Too many account-deletion attempts. Try again shortly." }, limit.status);
    const body = await readBody2(request);
    if (!body) return apiJSON({ error: "Use a valid JSON request no larger than 8 KB." }, 400);
    if (body.confirm !== "DELETE") return apiJSON({ error: "Type DELETE to confirm account closure." }, 400);
    const row = await accountById(env, account.id);
    if (!row || !await verifyPassword(body.password, row)) return apiJSON({ error: "The password did not match. No account data was removed." }, 403);
    if (await lastActiveOwner(env, account)) return apiJSON({ error: "The last owner account cannot be deleted. Create or promote another owner first." }, 409);
    await deleteAccountData(env, account.id, now);
    return apiJSON({ deleted: true }, 200, { "set-cookie": clearSessionCookie() });
  }
  if (request.method === "GET" && path === "/api/account/accounts") {
    if (account.role !== "owner") return apiJSON({ error: "Not found" }, 404);
    const rows = await env.DB.prepare("SELECT id, email, display_name, role, created_at, updated_at, disabled_at FROM accounts ORDER BY created_at LIMIT 200").bind().all();
    return apiJSON({ accounts: (rows?.results || []).map((row) => ({ id: row.id, email: row.email, name: row.display_name, role: row.role, createdAt: row.created_at, updatedAt: row.updated_at, disabledAt: row.disabled_at })) });
  }
  if (request.method === "GET" && path === "/api/account/invites") {
    if (account.role !== "owner") return apiJSON({ error: "Not found" }, 404);
    return apiJSON({ invites: await inviteList(env, now) });
  }
  if (request.method === "POST" && path === "/api/account/invites") {
    if (account.role !== "owner") return apiJSON({ error: "Not found" }, 404);
    if (!sameOrigin2(request)) return apiJSON({ error: "Request origin does not match." }, 403);
    const body = await readBody2(request);
    if (!body) return apiJSON({ error: "Use a valid JSON request no larger than 8 KB." }, 400);
    const email = body.email ? normalizeEmail(body.email) : null;
    if (body.email && !email) return apiJSON({ error: "Enter a valid invite email, or leave it blank." }, 400);
    const hours = body.expiresInHours === void 0 ? 72 : Number(body.expiresInHours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) return apiJSON({ error: "Choose an invite lifetime from 1 to 168 hours." }, 400);
    const code = base64url(crypto.getRandomValues(new Uint8Array(24)));
    const id = `invite_${crypto.randomUUID()}`;
    const hash = await tokenHash(code);
    await env.DB.prepare("INSERT INTO account_invites (id, code_hash, email, role, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, hash, email, "member", account.id, now, now + hours * 36e5).run();
    return apiJSON({ invite: { id, email, code, expiresAt: now + hours * 36e5, registerPath: `/__preview/account/register?code=${encodeURIComponent(code)}` } }, 201);
  }
  if (request.method === "POST" && path === "/api/account/invites/revoke") {
    if (account.role !== "owner") return apiJSON({ error: "Not found" }, 404);
    if (!sameOrigin2(request)) return apiJSON({ error: "Request origin does not match." }, 403);
    const body = await readBody2(request);
    if (!body || typeof body.id !== "string") return apiJSON({ error: "Choose an invite to revoke." }, 400);
    const row = await env.DB.prepare("DELETE FROM account_invites WHERE id = ? AND created_by = ? AND used_at IS NULL RETURNING id").bind(body.id, account.id).first();
    return row ? apiJSON({ revoked: true }) : apiJSON({ error: "That invite is no longer open." }, 409);
  }
  if (request.method === "POST" && (path === "/api/account/admin/disable" || path === "/api/account/admin/delete")) {
    if (account.role !== "owner") return apiJSON({ error: "Not found" }, 404);
    if (!sameOrigin2(request)) return apiJSON({ error: "Request origin does not match." }, 403);
    const body = await readBody2(request);
    if (!body || typeof body.accountId !== "string") return apiJSON({ error: "Choose an account." }, 400);
    const target = await accountById(env, body.accountId);
    if (!target) return apiJSON({ error: "Account not found." }, 404);
    if (target.id === account.id) return apiJSON({ error: "Use your own account controls for this account." }, 409);
    if (target.role === "owner" && await lastActiveOwner(env, { ...target, role: "owner" })) return apiJSON({ error: "The last owner account cannot be removed." }, 409);
    if (path.endsWith("/disable")) {
      const disabled = body.disabled === false ? null : now;
      await env.DB.prepare("UPDATE accounts SET disabled_at = ?, updated_at = ? WHERE id = ?").bind(disabled, now, target.id).run();
      if (disabled) await revokeAllSessions(env, target.id, now);
      return apiJSON({ updated: true, disabled: !!disabled });
    }
    if (body.confirm !== "DELETE") return apiJSON({ error: "Type DELETE to confirm account removal." }, 400);
    await deleteAccountData(env, target.id, now);
    return apiJSON({ deleted: true });
  }
  return apiJSON({ error: "Not found" }, 404);
}
function recoveryPage(error = "", status = 200) {
  return page({
    title: "Owner password recovery",
    status,
    body: `<h1>Recover your owner account</h1>
<p>Use your saved emergency recovery code or a code sent to your owner email address.</p>
${error ? `<p class="error" role="alert">${escapeHTML(error)}</p>` : ""}
<form method="post" action="/__preview/account/recovery">
<label for="recovery-email">Email</label>
<input id="recovery-email" name="email" type="email" autocomplete="email" required>
<label for="recovery-code">Recovery code</label>
<input id="recovery-code" name="code" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="128" aria-describedby="recovery-code-help" required>
<p id="recovery-code-help" class="small">Paste the whole code. Spaces around it are ignored; spaces within it are not valid. Email codes expire after 15 minutes.</p>
<label for="recovery-password">New password</label>
<input id="recovery-password" name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
<label for="recovery-confirm">Confirm password</label>
<input id="recovery-confirm" name="confirmPassword" type="password" autocomplete="new-password" required>
<button type="submit">Reset password</button>
</form>
<p class="small"><a href="/__preview/account/login">Return to sign in</a></p>
<p class="small"><a href="/__preview/account/recovery-email">Email me a recovery code</a></p>
<p class="small"><a href="/__preview/account/recovery-setup">Set up owner recovery</a> (requires existing owner sign-in).</p>`
  });
}
var EMAIL_RESET_TTL = 15 * 60 * 1e3;
var EMAIL_RESET_COOLDOWN = 5 * 60 * 1e3;
function emailRecoveryEnabled(env) {
  return env.EMAIL_RECOVERY_ENABLED === "true" && !!env.RESEND_API_KEY && !!env.EMAIL_RECOVERY_FROM && !!env.PREVIEW_OWNER_ID;
}
function emailRecoveryPage(message = "", status = 200) {
  return page({
    title: "Email password recovery",
    status,
    body: `<h1>Email password recovery</h1>
<p>Request a temporary recovery code for your owner account. Keep this browser open, check your email, then return here to enter the code. Reviewer recovery is managed by the preview owner.</p>
${message ? `<p role="status">${escapeHTML(message)}</p>` : ""}
<form method="post" action="/__preview/account/recovery-email">
<label for="reset-email">Account email</label>
<input id="reset-email" name="email" type="email" autocomplete="email" required>
<button type="submit">Send recovery code</button>
</form>
<p class="small"><a href="/__preview/account/recovery">Enter recovery code</a></p>
<p class="small"><a href="/__preview/account/login">Return to sign in</a></p>`
  });
}
async function sendOwnerRecoveryEmail(env, email) {
  if (!email || !emailRecoveryEnabled(env)) return;
  const code = sessionToken();
  const hash = await tokenHash(code);
  const now = Date.now();
  try {
    const row = await env.DB.prepare(
      `UPDATE accounts
       SET email_reset_hash = ?,
           email_reset_expires_at = ?,
           email_reset_sent_at = ?
       WHERE id = ? AND email = ?
       AND role = 'owner' AND disabled_at IS NULL
       AND (email_reset_sent_at IS NULL OR email_reset_sent_at <= ?)
       AND (email_reset_hash IS NULL OR email_reset_expires_at <= ?)
       RETURNING id`
    ).bind(
      hash,
      now + EMAIL_RESET_TTL,
      now,
      env.PREVIEW_OWNER_ID,
      email,
      now - EMAIL_RESET_COOLDOWN,
      now
    ).first();
    if (!row) {
      console.log("PSK_EMAIL_DIAG: request_not_eligible");
      return;
    }
    console.log("PSK_EMAIL_DIAG: sending");
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "manual",
        signal: AbortSignal.timeout(1e4),
        headers: {
          authorization: `Bearer ${env.RESEND_API_KEY}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({
          from: env.EMAIL_RECOVERY_FROM,
          to: [email],
          subject: "PhysioSidekick password recovery",
          text: [
            "A password recovery request was made for your PhysioSidekick owner account.",
            "",
            `Recovery code: ${code}`,
            "",
            "This code expires after 15 minutes and can only be used once.",
            "",
            "Sign in to the private preview gate and open:",
            "https://physiosidekick-preview.theconfidentphysio.workers.dev/__preview/account/recovery",
            "",
            "Enter your account email, recovery code and new password.",
            "If you did not request this, ignore this message.",
            "Never share your recovery code."
          ].join("\n")
        })
      });
      console.log("PSK_EMAIL_DIAG: provider_http", response.status);
      if (!response.ok) throw new Error("Email delivery failed");
      try {
        await response.body?.cancel();
      } catch {
      }
      console.log("PSK_EMAIL_DIAG: accepted");
    } catch (error) {
      const kind = ["TypeError", "TimeoutError", "AbortError", "Error"].includes(error?.name) ? error.name : "Unknown";
      console.log("PSK_EMAIL_DIAG: delivery_failed", kind);
      await env.DB.prepare(
        `UPDATE accounts
         SET email_reset_hash = NULL,
             email_reset_expires_at = NULL
         WHERE id = ? AND email_reset_hash = ?`
      ).bind(env.PREVIEW_OWNER_ID, hash).run();
    }
  } catch {
    console.log("PSK_EMAIL_DIAG: storage_failure");
  }
}
async function emailRecoveryRequest(request, env, ctx) {
  if (!emailRecoveryEnabled(env)) {
    return emailRecoveryPage(
      "Email delivery is not configured. Use your emergency recovery code.",
      503
    );
  }
  if (request.method === "GET") return emailRecoveryPage();
  if (request.method !== "POST") {
    return emailRecoveryPage("Method not allowed.", 405);
  }
  if (!sameOrigin2(request) || request.headers.get("sec-fetch-site") === "cross-site") {
    return emailRecoveryPage("Request origin does not match.", 403);
  }
  const limit = await rateLimit(env, request, "email-recovery");
  if (!limit.ok) return emailRecoveryPage("Try again later.", limit.status);
  if (!(request.headers.get("content-type") || "").startsWith("application/x-www-form-urlencoded")) {
    return emailRecoveryPage("Use the recovery form.", 400);
  }
  const form = await readBody2(request, { form: true });
  const email = normalizeEmail(form?.get("email"));
  const task = sendOwnerRecoveryEmail(env, email);
  if (typeof ctx?.waitUntil === "function") ctx.waitUntil(task);
  else await task;
  return emailRecoveryPage(
    "If the account is eligible, a recovery email will be sent. Check your inbox and spam folder."
  );
}
async function ownerRecovery(request, env, path) {
  const setup = path.endsWith("/recovery-setup");
  const ownerId = env.PREVIEW_OWNER_ID;
  const denied2 = () => recoveryPage("Recovery details could not be verified. Check the email and complete code, confirm both passwords match, or request a fresh email code.", 400);
  if (!ownerId) return recoveryPage("Recovery is unavailable.", 503);
  if (request.method === "GET" && !setup) return recoveryPage();
  if (!["GET", "POST"].includes(request.method)) {
    return recoveryPage("Method not allowed.", 405);
  }
  try {
    let resolved;
    if (setup) {
      resolved = await resolveAccount(request, env);
      if (resolved.account?.id !== ownerId || resolved.account.role !== "owner") {
        return recoveryPage("Sign in to the owner account first.", 403);
      }
      if (request.method === "GET") {
        return page({
          title: "Set up recovery",
          body: `<h1>Set up emergency recovery</h1>
<p>Generating a new code replaces any previous code. Changing or recovering your password also invalidates the code.</p>
<form method="post" action="/__preview/account/recovery-setup">
<label for="current-password">Current account password</label>
<input id="current-password" name="password" type="password" autocomplete="current-password" required>
<button type="submit">Generate recovery code</button>
</form>
<p class="small"><a href="/#account-settings">Return to account settings</a></p>`
        });
      }
    }
    if (!sameOrigin2(request) || request.headers.get("sec-fetch-site") === "cross-site") {
      return recoveryPage("Request origin does not match.", 403);
    }
    const limit = await rateLimit(env, request, "owner-recovery");
    if (!limit.ok) return recoveryPage("Try again later.", limit.status);
    if (!(request.headers.get("content-type") || "").startsWith("application/x-www-form-urlencoded")) return denied2();
    const form = await readBody2(request, { form: true });
    if (!form) return denied2();
    if (setup) {
      const row = await accountById(env, ownerId);
      if (!row || row.disabled_at || row.role !== "owner" || !await verifyPassword(form.get("password"), row)) return denied2();
      const code2 = sessionToken();
      const hash2 = await tokenHash(code2);
      const changed2 = await env.DB.prepare(
        `UPDATE accounts SET recovery_code_hash = ?
         WHERE id = ? AND role = 'owner'
         AND disabled_at IS NULL AND password_hash = ?
         AND EXISTS (
           SELECT 1 FROM account_sessions
           WHERE token_hash = ? AND account_id = ?
           AND revoked_at IS NULL AND expires_at > ?
         ) RETURNING id`
      ).bind(
        hash2,
        ownerId,
        row.password_hash,
        resolved.tokenHash,
        ownerId,
        Date.now()
      ).first();
      if (!changed2) return denied2();
      return page({
        title: "Save your recovery code",
        body: `<h1>Save your emergency recovery code</h1>
<p>This code is shown only once. Store it securely in a password manager.</p>
<label for="saved-code">Recovery code</label>
<input id="saved-code" readonly value="${escapeHTML(code2)}">
<p>Keep this separate from your account password. Do not send it to anyone.</p>
<p class="small"><a href="/#account-settings">Return to account settings</a></p>`
      });
    }
    const email = normalizeEmail(form.get("email"));
    const code = String(form.get("code") || "").trim();
    const password = form.get("password");
    if (!email || !/^[A-Za-z0-9_-]{43}$/.test(code) || password !== form.get("confirmPassword") || passwordProblem(password, email)) return denied2();
    const hash = await tokenHash(code);
    const next = await hashPassword(password);
    const changed = await env.DB.prepare(
      `UPDATE accounts SET password_hash = ?, password_salt = ?,
       password_iterations = ?, password_rehash_only = 0, recovery_code_hash = NULL, updated_at = ?
       WHERE id = ? AND email = ? AND role = 'owner'
       AND disabled_at IS NULL
       AND (
         recovery_code_hash = ?
         OR (
           ? = 1
           AND email_reset_hash = ?
           AND email_reset_expires_at > ?
         )
       )
       RETURNING id`
    ).bind(
      next.hash,
      next.salt,
      next.iterations,
      Date.now(),
      ownerId,
      email,
      hash,
      emailRecoveryEnabled(env) ? 1 : 0,
      hash,
      Date.now()
    ).first();
    if (!changed) return denied2();
    return new Response(null, {
      status: 303,
      headers: {
        location: "/__preview/account/login?recovered=1",
        "set-cookie": clearSessionCookie(),
        "cache-control": "no-store"
      }
    });
  } catch {
    return recoveryPage("Recovery is temporarily unavailable.", 503);
  }
}
async function accountPages(request, env, ctx) {
  try {
    return await handleAccountPages(request, env, ctx);
  } catch {
    return page({ title: "Account unavailable", status: 503, retryAfter: 5, body: "<h1>Account temporarily unavailable</h1><p>Retry shortly. Keep your existing recovery code and saved work.</p>" });
  }
}
async function handleAccountPages(request, env, ctx) {
  const url = new URL(request.url);
  if (!accountMode(env)) return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  if (!env.DB) return page({ title: "Account unavailable", status: 503, retryAfter: 300, body: "<h1>Account storage is unavailable</h1><p>Try again later. No account data has been changed.</p>" });
  const now = Date.now();
  const path = url.pathname;
  if (path === "/__preview/account/recovery-email") {
    return emailRecoveryRequest(request, env, ctx);
  }
  if (["/__preview/account/recovery", "/__preview/account/recovery-setup"].includes(path)) {
    return ownerRecovery(request, env, path);
  }
  if (path === "/__preview/account/login") {
    const next = safeNext(url.searchParams.get("next"), url.origin);
    if (request.method === "GET") {
      const resolved = await resolveAccount(request, env, now);
      if (resolved.account) return new Response(null, { status: 303, headers: { location: next, "cache-control": "no-store" } });
      const notice = url.searchParams.get("deleted") === "1" ? "Your account and its workspace were closed." : "";
      return loginPage({ next, notice });
    }
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "GET, POST", "cache-control": "no-store" } });
    if (!sameOrigin2(request)) return loginPage({ error: "Open the sign-in page directly and try again.", next, status: 403 });
    const limit = await rateLimit(env, request, "login");
    if (!limit.ok) return loginPage({ error: limit.status === 429 ? "Too many sign-in attempts. Try again shortly." : "Sign-in is temporarily unavailable.", next, status: limit.status, retryAfter: 60 });
    if (!(request.headers.get("content-type") || "").startsWith("application/x-www-form-urlencoded")) return loginPage({ error: "Use the sign-in form.", next });
    const form = await readBody2(request, { form: true });
    if (!form) return loginPage({ error: "The sign-in request was too large or invalid.", next, status: 400 });
    const safe = safeNext(form.get("next"), url.origin);
    const result = await loginAccount(env, { email: form.get("email"), password: form.get("password") }, request, now);
    if (result.error) return loginPage({ error: result.error, next: safe, status: result.status || 401 });
    return new Response(null, { status: 303, headers: { location: safe, "set-cookie": sessionCookie(result.token), "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
  }
  if (path === "/__preview/account/register") {
    if (request.method === "GET") return registerPage({ code: typeof url.searchParams.get("code") === "string" ? url.searchParams.get("code") : "" });
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "GET, POST", "cache-control": "no-store" } });
    if (!sameOrigin2(request)) return registerPage({ error: "Open the registration page directly and try again.", status: 403 });
    const limit = await rateLimit(env, request, "register");
    if (!limit.ok) return registerPage({ error: limit.status === 429 ? "Too many registration attempts. Try again shortly." : "Registration is temporarily unavailable.", status: limit.status, retryAfter: 60 });
    if (!(request.headers.get("content-type") || "").startsWith("application/x-www-form-urlencoded")) return registerPage({ error: "Use the registration form." });
    const form = await readBody2(request, { form: true });
    if (!form) return registerPage({ error: "The registration request was too large or invalid.", status: 400 });
    if (form.get("password") !== form.get("confirmPassword")) return registerPage({ error: "The passwords did not match.", code: form.get("code") || "", status: 400 });
    const result = await registerAccount(env, { code: form.get("code"), email: form.get("email"), displayName: form.get("displayName"), password: form.get("password") }, now);
    if (result.error) return registerPage({ error: result.error, code: form.get("code") || "", status: 400 });
    const session = await createSession(env, result.account.id, request, now);
    return new Response(null, { status: 303, headers: { location: "/", "set-cookie": sessionCookie(session.token), "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
  }
  if (path === "/__preview/account/logout") {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST", "cache-control": "no-store" } });
    if (!sameOrigin2(request)) return new Response("Request origin does not match.", { status: 403, headers: { "cache-control": "no-store" } });
    const resolved = await resolveAccount(request, env, now);
    if (resolved.tokenHash) await revokeSession(env, resolved.tokenHash, now);
    return new Response(null, { status: 303, headers: { location: "/__preview/account/login", "set-cookie": clearSessionCookie(), "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
  }
  return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
}

// preview/auth.js
var COOKIE_NAME = "__Host-psk_preview";
var SESSION_TTL_MS2 = 12 * 60 * 60 * 1e3;
var MAX_FORM_BYTES = 4096;
var encoder2 = new TextEncoder();
var escapeHTML2 = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);
function base64url2(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64url2(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  try {
    return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}
async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", encoder2.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function createSession2(secret, now = Date.now(), ttl = SESSION_TTL_MS2) {
  const expires = now + ttl;
  const payload = String(expires);
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder2.encode(payload));
  return `${payload}.${base64url2(new Uint8Array(signature))}`;
}
async function verifySession(secret, value, now = Date.now(), ttl = SESSION_TTL_MS2) {
  if (typeof secret !== "string" || secret.length < 32 || typeof value !== "string") return false;
  const dot = value.indexOf(".");
  if (dot < 1 || dot === value.length - 1) return false;
  const payload = value.slice(0, dot), signature = value.slice(dot + 1);
  if (!/^\d+$/.test(payload)) return false;
  const expires = Number(payload);
  if (!Number.isSafeInteger(expires) || expires <= now || expires > now + ttl + 6e4) return false;
  const decoded = fromBase64url2(signature);
  if (!decoded || decoded.length !== 32) return false;
  return crypto.subtle.verify("HMAC", await hmacKey(secret), decoded, encoder2.encode(payload));
}
async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder2.encode(value)));
}
async function passwordMatches(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string" || expected.length < 16) return false;
  const [left, right] = await Promise.all([digest(provided), digest(expected)]);
  let difference = left.length ^ right.length;
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    difference |= (left[index] || 0) ^ (right[index] || 0);
  }
  return difference === 0;
}
function sessionCookie2(value, { secure = true, maxAge = SESSION_TTL_MS2 / 1e3 } = {}) {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(maxAge)}${secure ? "; Secure" : ""}`;
}
function clearSessionCookie2() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Secure`;
}
function readCookie2(request) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const equals = trimmed.indexOf("=");
    if (equals > 0 && trimmed.slice(0, equals) === COOKIE_NAME) return trimmed.slice(equals + 1);
  }
  return null;
}
function safeNext2(value, origin) {
  if (typeof value !== "string" || !value) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin) return "/";
    if (target.pathname.startsWith("/__preview")) return "/";
    if (target.pathname.startsWith("//") || target.pathname.startsWith("/\\")) return "/";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/";
  }
}
function loginPage2({ error = "", next = "/", status = error ? 401 : 200 } = {}) {
  return new Response(`<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>PhysioSidekick owner preview</title>
<style>
:root{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;color:#173653;background:#f1f6fc}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px}
main{width:100%;min-width:0;max-width:430px;background:#fff;border:1px solid #dce6f1;border-radius:16px;padding:32px;box-shadow:0 20px 60px #17273b14}
h1{overflow-wrap:anywhere;font-size:1.55rem;line-height:1.25;margin:0 0 12px}
p{line-height:1.6;margin:0 0 18px}
label{display:block;font-weight:600;margin-bottom:8px}
input{width:100%;min-height:48px;border:1px solid #b9c7d6;border-radius:8px;padding:11px 12px;font:inherit;background:#fff;color:#173653}
input:focus-visible,button:focus-visible{outline:3px solid #4e729d;outline-offset:3px}
button{width:100%;min-height:48px;margin-top:16px;border:0;border-radius:8px;background:#1767ad;color:#fff;font:inherit;font-weight:700;cursor:pointer}
button:hover{background:#123c67}
.error{padding:11px 13px;border:1px solid #e3b9ac;border-radius:8px;background:#fff0eb;color:#84351f;margin:0 0 16px}
.small{font-size:.8125rem;color:#526579;margin:18px 0 0}
</style>
</head>
<body>
<main>
<h1>PhysioSidekick owner preview</h1>
<p>This is a private preview. Enter the preview password to continue. Do not enter identifiable patient information.</p>
${error ? `<p class="error" role="alert">${escapeHTML2(error)}</p>` : ""}
<form method="post" action="/__preview/login">
<input type="hidden" name="next" value="${escapeHTML2(next)}">
<label for="preview-password">Preview password</label>
<input id="preview-password" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Sign in</button>
</form>
<p class="small">PhysioSidekick is educational software, not patient-specific advice or accredited training. Paid subscriptions remain closed.</p>
</main>
</body>
</html>`, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store, private",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "same-origin",
      ...status === 429 || status === 503 ? { "retry-after": "60" } : {}
    }
  });
}
async function loginLimit(request, env) {
  if (typeof env.PREVIEW_LOGIN_LIMITER?.limit !== "function") return 503;
  try {
    const address = request.headers.get("CF-Connecting-IP") || "unknown";
    const key = "physiosidekick-preview-login:" + base64url2(await digest(address));
    const result = await env.PREVIEW_LOGIN_LIMITER.limit({ key });
    if (result?.success === true) return 200;
    return result?.success === false ? 429 : 503;
  } catch {
    return 503;
  }
}
async function boundedLoginBody(request) {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_FORM_BYTES)) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0, body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return body + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_FORM_BYTES) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    try {
      await reader.cancel();
    } catch {
    }
    return null;
  } finally {
    reader.releaseLock();
  }
}
async function handleLogin(request, env, url) {
  if (request.method === "GET") {
    return loginPage2({ next: safeNext2(url.searchParams.get("next"), url.origin) });
  }
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: { allow: "GET, POST", "cache-control": "no-store" } });
  }
  if (!sameOrigin2(request)) {
    return loginPage2({ error: "Open the sign-in page directly and try again.", status: 403 });
  }
  const limit = await loginLimit(request, env);
  if (limit !== 200) {
    return loginPage2({ error: limit === 429 ? "Too many sign-in attempts. Try again in a minute." : "Sign-in is temporarily unavailable. Try again in a minute.", status: limit });
  }
  if (!(request.headers.get("content-type") || "").startsWith("application/x-www-form-urlencoded")) {
    return loginPage2({ error: "Use the sign-in form.", next: "/" });
  }
  const body = await boundedLoginBody(request);
  if (body === null) return loginPage2({ error: "The sign-in request was too large or invalid.", status: 400 });
  const form = new URLSearchParams(body);
  const next = safeNext2(form.get("next"), url.origin);
  if (!await passwordMatches(form.get("password"), env.PREVIEW_PASSWORD)) {
    return loginPage2({ error: "That password did not match. Try again.", next });
  }
  const token = await createSession2(env.PREVIEW_SESSION_SECRET);
  return new Response(null, {
    status: 303,
    headers: {
      location: next,
      "set-cookie": sessionCookie2(token),
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "same-origin"
    }
  });
}
async function logout(request, env) {
  if (request.method === "GET" || request.method === "HEAD") {
    const body = `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign out \xB7 PhysioSidekick</title><style>body{font:1rem/1.6 system-ui,sans-serif;color:#173653;background:#f1f6fc;padding:24px}main{max-width:430px;margin:8vh auto;padding:24px;background:white;border-radius:16px}button{min-height:48px;padding:12px 24px;font:inherit;background:#1767ad;color:white;border:0;border-radius:8px}a{color:#175ca4}a:focus-visible,button:focus-visible{outline:3px solid #4e729d;outline-offset:3px}</style><main><h1>Sign out of PhysioSidekick?</h1><p>This signs out of your account and the private preview on this browser.</p><form method="post" action="/__preview/logout"><button type="submit">Sign out</button></form><p><a href="/">Return to the app</a></p></main></html>`;
    return new Response(request.method === "HEAD" ? null : body, { headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store, private",
      "x-robots-tag": "noindex, nofollow",
      "referrer-policy": "same-origin"
    } });
  }
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD, POST", "cache-control": "no-store" } });
  if (!sameOrigin2(request)) return new Response("Request origin does not match.", { status: 403, headers: { "cache-control": "no-store" } });
  const headers2 = new Headers({
    location: "/__preview/login",
    "cache-control": "no-store",
    "x-robots-tag": "noindex, nofollow"
  });
  headers2.append("set-cookie", clearSessionCookie2());
  if (accountMode(env)) headers2.append("set-cookie", await clearAccountSession(request, env));
  return new Response(null, { status: 303, headers: headers2 });
}
function unauthorized() {
  return new Response(JSON.stringify({ error: "Preview sign-in required." }), {
    status: 401,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store, private",
      "x-robots-tag": "noindex, nofollow"
    }
  });
}
async function handlePreviewRequest(request, env, ctx, app2, { injectIdentity = true } = {}) {
  if (!env.PREVIEW_PASSWORD || env.PREVIEW_PASSWORD.length < 16 || !env.PREVIEW_SESSION_SECRET || env.PREVIEW_SESSION_SECRET.length < 32) {
    return new Response("Preview access is not configured.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "retry-after": "300" }
    });
  }
  const url = new URL(request.url);
  if (url.pathname === "/__preview/login") return handleLogin(request, env, url);
  if (url.pathname === "/__preview/logout") return logout(request, env);
  const token = readCookie2(request);
  if (!await verifySession(env.PREVIEW_SESSION_SECRET, token)) {
    const acceptsHTML = (request.headers.get("accept") || "").includes("text/html");
    if ((request.method === "GET" || request.method === "HEAD") && acceptsHTML) {
      const next = `${url.pathname}${url.search}`;
      return new Response(null, {
        status: 302,
        headers: {
          location: `${url.origin}/__preview/login?next=${encodeURIComponent(next)}`,
          "cache-control": "no-store",
          "x-robots-tag": "noindex, nofollow"
        }
      });
    }
    return unauthorized();
  }
  const headers2 = new Headers(request.headers);
  for (const name of [
    "oai-authenticated-user-id",
    "oai-authenticated-user-email",
    "oai-authenticated-user-full-name",
    "oai-authenticated-user-full-name-encoding"
  ]) headers2.delete(name);
  if (injectIdentity) {
    headers2.set("oai-authenticated-user-id", env.PREVIEW_OWNER_ID || "preview-owner");
    headers2.set("oai-authenticated-user-email", env.PREVIEW_OWNER_EMAIL || "preview@example.invalid");
    headers2.set("oai-authenticated-user-full-name", env.PREVIEW_OWNER_NAME || "PhysioSidekick preview");
  }
  const response = await app2(new Request(request, { headers: headers2 }), env, ctx);
  const responseHeaders = new Headers(response.headers);
  responseHeaders.set("x-robots-tag", "noindex, nofollow");
  responseHeaders.set("cache-control", "no-store, private");
  const vary = responseHeaders.get("vary");
  if (!vary) responseHeaders.set("vary", "Cookie");
  else if (!vary.split(",").some((name) => ["cookie", "*"].includes(name.trim().toLowerCase()))) {
    responseHeaders.set("vary", `${vary}, Cookie`);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: responseHeaders });
}

// preview/entry.js
var embeddedAssets = typeof define_PHYSIOSIDEKICK_EMBEDDED_ASSETS_default === "undefined" ? {} : define_PHYSIOSIDEKICK_EMBEDDED_ASSETS_default;
var releaseLabel = embeddedAssets["/help.js"]?.body.match(/appRelease\s*=\s*'([^']+)'/)?.[1] || "local-source";
var assetAliases = {
  "/apple-touch-icon.png": "/icon-180.png",
  "/apple-touch-icon-precomposed.png": "/icon-180.png",
  "/favicon.ico": "/icon.svg"
};
var nativeFormPages = /* @__PURE__ */ new Set([
  "/__preview/login",
  "/__preview/logout",
  "/__preview/account/login",
  "/__preview/account/register",
  "/__preview/account/recovery",
  "/__preview/account/recovery-setup",
  "/__preview/account/recovery-email"
]);
var publicAssets = /* @__PURE__ */ new Set([
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon-180.png",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/apple-touch-icon-precomposed.png",
  "/favicon.ico"
]);
async function app(request, env) {
  const url = new URL(request.url);
  if (["/api/privacy-requests", "/api/privacy-admin"].includes(url.pathname)) return privacyAPI(request, env);
  if (url.pathname.startsWith("/api/learning/")) return learningLibraryAPI(request, env);
  if (url.pathname.startsWith("/api/billing/")) {
    return new Response(JSON.stringify({ error: "Billing is disabled in this private preview." }), {
      status: 503,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, private" }
    });
  }
  if (url.pathname.startsWith("/api/membership")) return membershipAPI(request, env);
  if (protectedAnatomyAssets.has(url.pathname)) {
    const denied2 = await anatomyAccess(request, env);
    if (denied2) return denied2;
  }
  if (url.pathname === "/api/paper") return paperAPI(request, env);
  if (url.pathname === "/api/research") return researchAPI(request, env);
  if (url.pathname.startsWith("/api/")) return workspaceAPI(request, env);
  if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405 });
  const assetUrl = new URL(request.url);
  assetUrl.pathname = assetAliases[assetUrl.pathname] || assetUrl.pathname;
  const embedded = embeddedAssets[assetUrl.pathname];
  const asset = embedded ? new Response(request.method === "HEAD" ? null : embedded.body, { headers: { "content-type": embedded.type } }) : await env.ASSETS.fetch(new Request(assetUrl, request));
  const headers2 = new Headers(asset.headers);
  headers2.set("cache-control", "no-store, private");
  headers2.set("vary", "Cookie");
  return new Response(request.method === "HEAD" ? null : asset.body, {
    status: asset.status,
    statusText: asset.statusText,
    headers: headers2
  });
}
async function gatedApp(request, env, ctx) {
  const url = new URL(request.url);
  if (url.pathname === "/api/account" || url.pathname.startsWith("/api/account/")) return accountsAPI(request, env);
  if (url.pathname.startsWith("/__preview/account/")) return accountPages(request, env, ctx);
  if (!accountMode(env)) return app(request, env);
  const resolved = await resolveAccount(request, env);
  if (!resolved.account) return accountRequired(request, resolved);
  return app(withAccountHeaders(request, resolved.account), env, ctx);
}
var entry_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (publicAssets.has(url.pathname) && ["GET", "HEAD"].includes(request.method)) {
      const response2 = withSecurityHeaders(await app(request, env));
      response2.headers.set("referrer-policy", "no-referrer");
      response2.headers.set("x-robots-tag", "noindex, nofollow");
      response2.headers.set("x-physiosidekick-release", releaseLabel);
      return response2;
    }
    const previewEnv = Object.create(env);
    Object.defineProperties(previewEnv, {
      PLUS_BILLING_ENABLED: { value: "false", enumerable: true },
      PLUS_MERCHANT_READY: { value: "false", enumerable: true },
      STRIPE_MODE: { value: "", enumerable: true }
    });
    const response = withSecurityHeaders(recordServiceFailure(request, await handlePreviewRequest(request, previewEnv, ctx, gatedApp, { injectIdentity: !accountMode(previewEnv) })));
    response.headers.set("referrer-policy", nativeFormPages.has(url.pathname) ? "same-origin" : "no-referrer");
    response.headers.set("x-robots-tag", "noindex, nofollow");
    response.headers.set("x-physiosidekick-release", releaseLabel);
    return response;
  }
};

// <stdin>
var stdin_default = { fetch(request, env, ctx) {
  const path = new URL(request.url).pathname;
  if (request.method === "POST" && (path === "/api/account" || path.startsWith("/api/account/") || path.startsWith("/__preview/account/"))) return withSecurityHeaders(Response.json({ error: "Account sign-in and password changes are briefly paused for a storage upgrade. Existing saved work remains available." }, { status: 503, headers: { "cache-control": "no-store, private", "retry-after": "60", "x-robots-tag": "noindex, nofollow" } }));
  return entry_default.fetch(request, env, ctx);
} };
export {
  stdin_default as default
};
