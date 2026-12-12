import {lookupCrossrefStatus} from './crossref.js';
import {openAlexQuery,openAlexResults,reserveOpenAlex,deferOpenAlex,OPENALEX_MAX_PAGES,OPENALEX_BUDGET_BUCKET} from './openalex.js';
import {providerRetryAfter,providerCooldown} from './provider-cooldown.js';
import { publicationBudget } from './publication-budget.js';
import { buildQuery, identifyPaper, europePMCSearchURL, validPublicationData, publicationDateRange, publicationWords } from '../web/research.js';
import { publicationAccess } from './publication-access.js';
const PAGE_SIZE = 8;
const cache = new Map();
const pending = new Map();
const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'cache-control': 'no-store, private', 'x-content-type-options': 'nosniff', ...headers } });
export function pubmedQuery(term, filters = {}, now = new Date()) {
  buildQuery(term, filters, now); // Share input validation and exact-identifier rules.
  const exact = identifyPaper(term);
  if (exact) return exact.kind === 'PMID' ? `${exact.value}[UID]` : `${exact.value}[DOI]`;
  const terms = publicationWords(term), author = publicationWords(filters.author).join(' ');
  const field = filters.field === 'title' ? 'Title' : filters.field === 'all' ? 'All Fields' : 'Title/Abstract';
  const expression = filters.match === 'phrase' ? `"${terms.join(' ')}"[${field}]` : terms.map(w => `"${w}"[${field}]`).join(filters.match === 'any' ? ' OR ' : ' AND ');
  const clauses = terms.length ? [`(${expression})`] : [];
  if (author) clauses.push(`"${author}"[Author]`);
  if (filters.type === 'review') clauses.push('"systematic review"[Publication Type]');
  if (filters.type === 'trial') clauses.push('"randomized controlled trial"[Publication Type]');
  if (['2', '5'].includes(String(filters.years))) {
    const [since, until] = publicationDateRange(now, filters.years);
    clauses.push(`("${since}"[Date - Publication] : "${until}"[Date - Publication])`);
  }
  return clauses.join(' AND ');
}
// Bound decoded provider bytes as well as Content-Length before JSON parsing.
export const MAX_PUBLICATION_JSON_BYTES = 4 * 1024 * 1024;
export async function readPublicationJSON(response, maxBytes = MAX_PUBLICATION_JSON_BYTES) {
  const length = response.headers.get('content-length');
  if (length && /^\d+$/.test(length) && Number(length) > maxBytes) {
    await response.body?.cancel();
    throw new Error('Publication response too large');
  }
  if (!response.body) throw new SyntaxError('Missing publication response');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error('Publication response too large');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
async function upstream(url, fetcher, ms) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    // Do not forward account headers, cookies or identity to publication services.
    const response = await fetcher(url, { signal: abort.signal, headers: { accept: 'application/json' }, credentials: 'omit' });
    if (!response.ok) { console.warn('publication_upstream', JSON.stringify({host:new URL(url).hostname,status:response.status})); throw new Error('Publication provider unavailable'); }
    return await readPublicationJSON(response);
  } catch (error) { console.warn('publication_connection', JSON.stringify({host:new URL(url).hostname,kind:abort.signal.aborted?'timeout':error.name==='SyntaxError'?'invalid_json':'connection_failed'})); throw error; } finally { clearTimeout(timer); }
}
export async function lookupPublications({ term, filters = {}, cursor = '*' }, { fetcher = globalThis.fetch, primaryTimeout = 15000, backupTimeout = 6000 } = {}) {
  const query = buildQuery(term, filters);
  const exact = identifyPaper(term);
  const isBackup = cursor.startsWith('ncbi:');
  if (!isBackup) {
    try {
      const url = europePMCSearchURL(term, filters, cursor);
      const data = await upstream(url, fetcher, primaryTimeout);
      if (!validPublicationData(data, term)) throw new Error('Invalid publication response');
      return { ...data, executedQuery: query, provider: 'Europe PMC / PubMed' };
    } catch {
      // Never mix provider pages, or substitute free-to-read for an OA licence filter.
      if (cursor !== '*' || (filters.openAccess && !exact)) throw new Error(filters.openAccess && !exact ? 'The open-access index is unavailable. Retry shortly, or untick “Open access only” to search PubMed.' : 'The publication service could not load this page. Please retry.');
    }
  }
  if (isBackup && !/^ncbi:\d{1,4}$/.test(cursor)) throw new Error('Invalid publication page. Start a new search.');
  if (isBackup && filters.openAccess && !exact) throw new Error('Start a new open-access search.');
  const offset = isBackup ? Number(cursor.slice(5)) : 0;
  if (offset > 9992) throw new Error('PubMed’s pagination limit has been reached. Narrow your search.');
  const executedQuery = pubmedQuery(term, filters);
  const searchURL = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi');
  Object.entries({ db: 'pubmed', term: executedQuery, retmode: 'json', retmax: String(PAGE_SIZE), retstart: String(offset), sort: filters.sort === 'newest' && !exact ? 'pub date' : 'relevance', tool: 'PhysioSidekick' }).forEach(([k, v]) => searchURL.searchParams.set(k, v));
  const data = await upstream(searchURL, fetcher, backupTimeout);
  const result = data.esearchresult;
  if (data.error || result?.ERROR || result?.errorlist || !/^\d+$/.test(String(result?.count)) || !Array.isArray(result?.idlist) || result.idlist.length > PAGE_SIZE || new Set(result.idlist).size !== result.idlist.length || result.idlist.some(id => typeof id !== 'string' || !/^[1-9]\d{0,8}$/.test(id))) throw new Error('Invalid PubMed search response');
  const count = Number(result.count), ids = result.idlist;
  if (!Number.isSafeInteger(count) || ids.length > Math.max(0, count - offset) || (exact?.kind === 'PMID' && count > 1)) throw new Error('PubMed returned an inconsistent result count. Start a new search.');
  if (!ids.length && (count > 0 || offset > 0)) throw new Error('PubMed did not return the requested records. Start a new search.');
  let records = [];
  if (ids.length) {
    const summaryURL = new URL('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi');
    Object.entries({ db: 'pubmed', id: ids.join(','), retmode: 'json', tool: 'PhysioSidekick' }).forEach(([k, v]) => summaryURL.searchParams.set(k, v));
    const summary = await upstream(summaryURL, fetcher, backupTimeout);
    records = ids.map(id => {
      const p = summary.result?.[id];
      if (!p || p.error || String(p.uid) !== id || !p.title) throw new Error('PubMed returned incomplete records');
      return { source: 'MED', id, title: p.title, authorString: (p.authors || []).map(a => a.name).join(', '), authorList: { author: (p.authors || []).map(a => ({ fullName: a.name })) }, journalTitle: p.fulljournalname || p.source, pubYear: p.pubdate?.match(/\d{4}/)?.[0] || '', journalInfo: { volume: p.volume, issue: p.issue }, pageInfo: p.pages, doi: (p.articleids || []).find(a => a.idtype === 'doi')?.value || '', pubTypeList: { pubType: p.pubtype || [] } };
    });
  }
  if (!validPublicationData({hitCount:count,resultList:{result:records}},term)) throw new Error('PubMed records do not match the requested publication.');
  return { hitCount: count, resultList: { result: records }, nextCursorMark: offset + ids.length < Math.min(count, 9993) ? `ncbi:${offset + ids.length}` : null, executedQuery, provider: 'PubMed (NCBI backup)', note: 'Europe PMC is unavailable. These records come directly from PubMed. Search results omit abstracts and open-access labels. Open a record to load its original PubMed abstract, or follow its source link.' };
}
export async function researchAPI(request, env = {}) {
  const denied = publicationAccess(request); if (denied) return denied;
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (request.headers.get('origin') !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'Request origin does not match.' }, 403);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Expected JSON.' }, 415);
  let input;
  try {
    const reader = request.body?.getReader(); if (!reader) throw new Error();
    const chunks = []; let size = 0;
    while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 8192) { await reader.cancel(); return json({ error: 'Search request is too large.' }, 413); } chunks.push(value); }
    const bytes = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    input = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof input.term !== 'string' || (input.filters != null && (typeof input.filters !== 'object' || Array.isArray(input.filters)))) throw new Error();
    if(input.provider!=null && !['openalex','crossref-doi-status'].includes(input.provider))throw new Error('Unknown research source.');
    input.filters ||= {}; input.cursor ??= '*';
    if (typeof input.cursor !== 'string' || !input.cursor || input.cursor.length > 2048) throw new Error();
    buildQuery(input.term, input.filters);
  } catch (e) { return json({ error: e.message || 'Invalid search request.' }, 400); }
  // Count validated requests, including cache hits and provider failures, before
  // any shared-cache/pending lookup or upstream call. Membership never bypasses it.
  if (input.provider==='openalex') return openAlexSearch(request,env,input);
  if (input.provider==='crossref-doi-status') {
    if (!request.headers.get('oai-authenticated-user-id') || !request.headers.get('oai-authenticated-user-email'))
      return json({error:'Sign in to check DOI status.'},401);
    if (input.cursor!=='*'||Object.keys(input.filters).length)
      return json({error:'DOI status checks accept only an exact DOI.'},400);
    if (env.CROSSREF_DOI_STATUS==='true') {
      const denied=await publicationBudget(request,env);if(denied)return denied;
    }
    return lookupCrossrefStatus(input.term,env,readPublicationJSON);
  }
  const budgetDenied = await publicationBudget(request, env); if (budgetDenied) return budgetDenied;
  const key = JSON.stringify([buildQuery(input.term, input.filters), input.filters.sort, input.cursor]);
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return json(cached.data);
  try {
    if (!pending.has(key)) {
      const task = lookupPublications(input).then(data => {
        if (cache.size >= 50) cache.delete(cache.keys().next().value);
        cache.set(key, { data, expires: Date.now() + 5 * 60 * 1000 }); return data;
      }).finally(() => pending.delete(key));
      pending.set(key, task);
    }
    return json(await pending.get(key));
  } catch (e) { return json({ error: e.message.startsWith('The ') || e.message.startsWith('PubMed') || e.message.startsWith('Start ') || e.message.startsWith('Invalid publication page') ? e.message : 'Both publication connections are unavailable. Your search has not returned a result count. Please retry shortly.' }, 503); }
}

// Exact public identifiers only, process-local and bounded. No shared promises
// across Worker invocations and no keyword queries, account IDs or raw replies.
const openAlexExactCache=new Map();
function openAlexTTL(headers){
  const policy=headers.get('cache-control')||'';
  if(/(?:^|,)\s*(?:private|no-store|no-cache)(?:\s*[,=]|\s*$)/i.test(policy))return 0;
  const ages=[...policy.matchAll(/(?:^|,)\s*(?:s-maxage|max-age)=(?:"(\d+)"|(\d+))/gi)].map(m=>Number(m[1]||m[2]));
  const age=Number(headers.get('age')||0);
  return Number.isFinite(age)&&age>=0?Math.max(0,Math.min(60,...ages.map(x=>x-age)))*1000:0;
}
// Only fixed classifications cross this boundary. Never forward upstream
// bodies, exception messages, request headers, credentials or Cloudflare logs.
function openAlexFailure(code, status=503, seconds=null) {
  const error = status===429
    ? 'OpenAlex search is at its limit. Use the normal search or try again later.'
    : 'OpenAlex search is unavailable. Your normal search is unchanged.';
  return json({error,code},status,seconds?{'retry-after':String(seconds)}:{});
}

async function openAlexSearch(request,env,input) {
  if (!request.headers.get('oai-authenticated-user-id') || !request.headers.get('oai-authenticated-user-email'))
    return json({error:'Sign in to use the OpenAlex pilot.'},401);
  if (env.OPENALEX_PILOT!=='true') return openAlexFailure('OPENALEX_DISABLED');
  const page=input.cursor==='*'?1:/^openalex:[23]$/.test(input.cursor)?Number(input.cursor.split(':')[1]):0;
  let query;try {query=openAlexQuery(input.term,input.filters,new Date(),page);}catch(error){return json({error:error.message},400);}
  const secret=env.OPENALEX_API_KEY;
  // The keyed QA fixture must prove the binding reached the actual Worker.
  if (env.OPENALEX_REQUIRE_KEY==='true' && secret===undefined)
    return openAlexFailure('OPENALEX_KEY_BINDING_MISSING');
  // A missing secret preserves bounded keyless mode. A malformed configured
  // secret fails closed and must not silently change which quota is used.
  if (secret!==undefined && (typeof secret!=='string' || secret.trim()!==secret || !/^[A-Za-z0-9._~+/-]{16,256}={0,2}$/.test(secret)))
    return openAlexFailure('OPENALEX_CONFIG');
  const denied=await publicationBudget(request,env);if(denied)return denied;
  const key=query.exact?`${query.exact.kind}:${query.exact.value.toLowerCase()}`:null;
  const ready=key&&openAlexExactCache.get(key);
  const reply=(papers,paging={})=>json({provider:'OpenAlex',doiWorkspace:env.DOI_WORKSPACE==='true',papers,...paging});
  if (ready && ready.until>Date.now() && (!secret || !JSON.stringify(ready.papers).includes(secret))) return reply(ready.papers);
  if(ready)openAlexExactCache.delete(key);
  try {
    if (!await reserveOpenAlex(env.DB)) return openAlexFailure('OPENALEX_APP_LIMIT',429,await providerCooldown(env.DB,OPENALEX_BUDGET_BUCKET));
  }catch{return openAlexFailure('OPENALEX_APP_BUDGET');}

  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
  const headers={accept:'application/json'};
  if (secret!==undefined) headers.authorization='Bearer '+secret;
  try {
    let response;
    try {
      // The pinned Workers compatibility date does not support redirect:'error'.
      // Manual mode never follows a redirect or forwards the bearer header.
      response=await fetch(query.url,{credentials:'omit',redirect:'manual',signal:controller.signal,headers});
    } catch {
      return openAlexFailure(controller.signal.aborted?'OPENALEX_TIMEOUT':'OPENALEX_TRANSPORT');
    }
    if(!response.ok){
      void response.body?.cancel().catch(()=>{});
      if(response.status>=300&&response.status<400) return openAlexFailure('OPENALEX_UPSTREAM_REDIRECT');
      if(response.status===429||response.status===503){
        const now=Date.now(),seconds=providerRetryAfter(response.headers.get('retry-after'),now);
        try{await deferOpenAlex(env.DB,seconds,now);}catch{return openAlexFailure('OPENALEX_APP_BUDGET');}
        return openAlexFailure(response.status===429?'OPENALEX_UPSTREAM_LIMIT':'OPENALEX_UPSTREAM_HTTP_5XX',response.status,seconds);
      }
      if(response.status===401||response.status===403){
        if(response.headers.get('cf-mitigated')==='challenge') return openAlexFailure('OPENALEX_EDGE_CHALLENGE');
        const media=(response.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase();
        const format=/^application\/(?:[a-z0-9.+-]+\+)?json$/.test(media)?'JSON':'NON_JSON';
        return openAlexFailure(`OPENALEX_UPSTREAM_AUTH_${response.status}_${format}`);
      }
      if(response.status>=500) return openAlexFailure('OPENALEX_UPSTREAM_HTTP_5XX');
      return openAlexFailure('OPENALEX_UPSTREAM_HTTP_OTHER');
    }
    let papers,paging;
    try {
      const data=await readPublicationJSON(response,256*1024);
      // Do not accept credentials echoed by a malformed upstream in selected
      // metadata (including result strings later saved or exported by clients).
      if(secret && JSON.stringify(data).includes(secret)) return openAlexFailure('OPENALEX_RESPONSE');
      papers=openAlexResults(data,query.exact);
      const total=Number.isSafeInteger(data.meta?.count)&&data.meta.count>=0?data.meta.count:null;
      paging={page,total,nextCursor:!query.exact&&page<OPENALEX_MAX_PAGES&&data.results.length===8&&(total===null||page*8<total)?'openalex:'+(page+1):null};
      if(secret && JSON.stringify(papers).includes(secret)) return openAlexFailure('OPENALEX_RESPONSE');
    }catch{return openAlexFailure(controller.signal.aborted?'OPENALEX_TIMEOUT':'OPENALEX_RESPONSE');}
    const ttl=key&&papers.length?openAlexTTL(response.headers):0;
    if(ttl){
      if(openAlexExactCache.size>=64)openAlexExactCache.delete(openAlexExactCache.keys().next().value);
      openAlexExactCache.set(key,{until:Date.now()+ttl,papers});
    }
    return reply(papers,paging);
  }finally{clearTimeout(timer);}
}
