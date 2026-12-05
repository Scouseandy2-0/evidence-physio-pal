// Publication metadata comes only from Europe PMC's indexed PubMed records.
export const API = '/api/research';
export function plain(value = '') {
  return String(value).replace(/<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?\s*\/?>/gi, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : '').replace(/\s+/g, ' ').trim();
}
export function safeURL(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export function identifyPaper(term = '') {
  const text = term.trim();
  const pmid = text.match(/^(?:PMID\s*:?\s*)?([1-9]\d{0,8})$/i);
  if (pmid) return { kind: 'PMID', value: pmid[1] };
  const doi = text.match(/^(?:DOI\s*:?\s*|https:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/[^\s"<>\\]+)$/i);
  if (doi) return { kind: 'DOI', value: doi[1] };
  try {
    const u = new URL(text);
    if (u.protocol === 'https:' && u.hostname === 'pubmed.ncbi.nlm.nih.gov' && /^\/\d{1,9}\/?$/.test(u.pathname)) return { kind: 'PMID', value: u.pathname.replaceAll('/', '') };
  } catch { /* Ordinary keywords are not URLs. */ }
  return null;
}
export const defaultFilters = { type: 'all', years: '', openAccess: false, sort: 'relevance', match: 'all', field: 'titleAbstract', author: '' };
const wordsFor = text => String(text).normalize('NFKC').replace(/[^\p{L}\p{N}\s'-]/gu, ' ').trim().split(/\s+/).filter(Boolean);
export function buildQuery(term, filters = {}, now = new Date()) {
  if (term.length > 250) throw new Error('Use up to 250 characters for your search.');
  const identifier = identifyPaper(term);
  // Exact lookups intentionally bypass discovery filters so a known paper is not hidden.
  if (identifier) return identifier.kind === 'PMID' ? `EXT_ID:${identifier.value} AND SRC:MED` : `DOI:"${identifier.value}" AND SRC:MED`;
  if (/^(https?:\/\/|doi\s*(?::|\s|$)|pmid\s*(?::|\s|$)|10\.\d{4,9}\/)/i.test(term.trim())) throw new Error('Enter a complete DOI, PMID or HTTPS PubMed link. For topics, use keywords instead of a website address.');
  const words = wordsFor(term);
  const author = wordsFor(filters.author || '').join(' ');
  if (!words.length && !author) throw new Error('Enter a topic, paper title, author, DOI or PMID.');
  if (words.length > 35 || author.length > 100) throw new Error('Please shorten your keywords or author name.');
  const prefix = filters.field === 'title' ? 'TITLE:' : filters.field === 'all' ? '' : 'TITLE_ABS:';
  const expression = filters.match === 'phrase' ? `${prefix}"${words.join(' ')}"` : words.map(w => `${prefix}"${w}"`).join(filters.match === 'any' ? ' OR ' : ' AND ');
  let query = `${words.length ? `(${expression}) AND ` : ''}SRC:MED`;
  if (author) query += ` AND AUTH:"${author}"`;
  if (filters.type === 'review') query += ' AND PUB_TYPE:"systematic review"';
  if (filters.type === 'trial') query += ' AND PUB_TYPE:"randomized controlled trial"';
  if (filters.openAccess) query += ' AND OPEN_ACCESS:y';
  if (['2', '5'].includes(String(filters.years))) {
    const since = new Date(now); since.setUTCFullYear(now.getUTCFullYear() - Number(filters.years));
    query += ` AND FIRST_PDATE:[${since.toISOString().slice(0, 10)} TO ${now.toISOString().slice(0, 10)}]`;
  }
  if (filters.sort === 'newest') query += ' sort_date:y';
  return query;
}
export function doiURL(doi) {
  if (typeof doi !== 'string' || !/^10\.\d{4,9}\/[^\s"<>\\]+$/i.test(doi)) return null;
  return `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`;
}
export function normalizePaper(p) {
  if (p.source !== 'MED' || !/^[1-9]\d{0,8}$/.test(String(p.id)) || !p.title) return null;
  const links = (p.fullTextUrlList?.fullTextUrl || []).filter(l => l.availabilityCode === 'OA' && safeURL(l.url));
  const uniqueLinks = [...new Map(links.map(l => [safeURL(l.url), { url: safeURL(l.url), style: l.documentStyle || 'full text', provider: plain(l.site || 'Indexed source') }])).values()];
  const fullText = uniqueLinks.find(l => l.style === 'html') || uniqueLinks[0];
  return {
    id: `MED:${p.id}`, pmid: String(p.id), title: plain(p.title), authors: plain(p.authorString || ''),
    authorList: (p.authorList?.author || []).map(a => plain(a.fullName || a.collectiveName)).filter(Boolean),
    journal: plain(p.journalInfo?.journal?.title || p.journalTitle || ''),
    year: plain(p.pubYear || ''), date: plain(p.firstPublicationDate || ''),
    volume: plain(p.journalInfo?.volume || ''), issue: plain(p.journalInfo?.issue || ''), pages: plain(p.pageInfo || ''),
    doi: doiURL(p.doi) ? p.doi : '',
    abstract: plain(p.abstractText || ''), types: (p.pubTypeList?.pubType || []).map(plain),
    openAccess: p.isOpenAccess === 'Y', fullText: fullText?.url || null, fullTextLinks: uniqueLinks,
    retracted: p.isRetracted === 'Y' || (p.pubTypeList?.pubType || []).some(t => /retracted publication/i.test(t)),
    recordURL: `https://pubmed.ncbi.nlm.nih.gov/${p.id}/`,
    indexedURL: `https://europepmc.org/article/MED/${p.id}`,
    retrievedAt: new Date().toISOString()
  };
}
export function europePMCSearchURL(term, filters = {}, cursor = '*') {
  if (typeof cursor !== 'string' || !cursor || cursor.length > 2048 || cursor.startsWith('ncbi:')) throw new Error('Start a new Europe PMC search.');
  const url = new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');
  Object.entries({ query: buildQuery(term, filters), format: 'json', resultType: 'core', pageSize: '8', cursorMark: cursor }).forEach(([k,v])=>url.searchParams.set(k,v));
  return url;
}
export function validPublicationData(data, term = '') {
  const records=data?.resultList?.result;
  if (!Number.isSafeInteger(data?.hitCount) || data.hitCount < 0 || !Array.isArray(records) || records.length > 8 || records.length > data.hitCount || (data.hitCount > 0 && !records.length) || new Set(records.map(p=>String(p?.id))).size !== records.length) return false;
  if (!records.every(p=>p?.source==='MED' && /^[1-9]\d{0,8}$/.test(String(p.id)) && typeof p.title==='string' && plain(p.title))) return false;
  const exact=identifyPaper(term);
  if (exact?.kind === 'PMID' && data.hitCount > 1) return false;
  return !exact || records.every(p=>exact.kind==='PMID' ? String(p.id)===exact.value : typeof p.doi==='string' && p.doi.toLowerCase()===exact.value.toLowerCase());
}
export function publicationCursor(data, current = '*') {
  const next=data.nextCursorMark;
  return typeof next==='string' && next && next.length <= 2048 && next !== current ? next : null;
}
export function externalResearchLinks(term, filters = {}) {
  const query=buildQuery(term,filters);
  return { europePMC: `https://europepmc.org/search?query=${encodeURIComponent(query)}` };
}
export async function searchPapers(term, filters, cursor = '*', signal, { timeoutMs = 50000, directTimeoutMs = 20000 } = {}) {
  const query = buildQuery(term, filters);
  const request = new AbortController();
  let timedOut = false;
  const cancel = () => request.abort();
  if (signal?.aborted) request.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => { timedOut = true; request.abort(); }, timeoutMs);
  try {
    if(request.signal.aborted)throw new DOMException('Aborted','AbortError');
    let data;
    try {
      const response = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ term, filters, cursor }), signal: request.signal, credentials: 'same-origin' });
      if ([400,401,403,413,415,429].includes(response.status)) {
        const body=await response.json().catch(()=>({}));
        const error=new Error(body.error || 'Sign in again or check your search before retrying.'); error.noDirectFallback=true; throw error;
      }
      data = await response.json().catch(() => { throw new Error(`The publication service is unavailable (${response.status}). Please try again.`); });
      if (!response.ok && data.code === 'PUBLICATION_LIMIT_UNAVAILABLE') {
        const error = new Error(data.error || 'Research request limits could not be verified. Retry shortly.');
        error.noDirectFallback = true; throw error;
      }
      if (!response.ok) throw new Error(data.error || `The publication service is unavailable (${response.status}). Please try again.`);
      if (!validPublicationData(data, term)) throw new Error('The publication service returned an unexpected response. Please try again.');
    } catch (error) {
      if (error.noDirectFallback || request.signal.aborted || cursor.startsWith('ncbi:')) throw error;
      // Independent browser connection to the same public index. Never send identity or cookies.
      const direct = new AbortController();
      const cancelDirect=()=>direct.abort(); request.signal.addEventListener('abort',cancelDirect,{once:true});
      const directTimer=setTimeout(()=>direct.abort(),directTimeoutMs);
      try {
        const response=await fetch(europePMCSearchURL(term,filters,cursor),{method:'GET',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',headers:{accept:'application/json'},signal:direct.signal});
        if(!response.ok)throw new Error('The direct publication connection is unavailable.');
        data=await response.json();
        if(!validPublicationData(data, term))throw new Error('The direct publication connection returned an unexpected response.');
        data={...data,executedQuery:query,provider:'Europe PMC / PubMed (direct connection)',note:'The hosted search connection was unavailable. These are live Europe PMC records loaded directly, with the same search filters.'};
      } catch (directError) {
        if(request.signal.aborted)throw new DOMException('Aborted','AbortError');
        throw new Error('Research could not be loaded in the app. Open the same search on Europe PMC below, or retry shortly. No result count was returned.');
      } finally {clearTimeout(directTimer);request.signal.removeEventListener('abort',cancelDirect);}
    }
    if(request.signal.aborted)throw new DOMException('Aborted','AbortError');
    return { papers: data.resultList.result.map(normalizePaper).filter(Boolean), total: data.hitCount, nextCursor: publicationCursor(data,cursor), query: data.executedQuery || query, provider: data.provider || 'Europe PMC / PubMed', note: data.note || '', identifier: identifyPaper(term) };
  } catch (error) {
    if (timedOut) throw new Error('The publication service took too long. Open the same search on Europe PMC below, or retry shortly; no result count was returned.');
    if(request.signal.aborted)throw new DOMException('Aborted','AbortError');
    throw error;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}
export function citation(p) {
  return `${p.authors || '[Authors unavailable]'} (${p.year || 'date unavailable'}). ${p.title} ${p.journal || '[Journal unavailable]'}${p.volume ? `, ${p.volume}` : ''}${p.pages ? `, ${p.pages}` : ''}. ${doiURL(p.doi) || p.recordURL}`;
}
// RIS record and field separators are emitted here, never from indexed or backup text.
const risText = value => typeof value === 'string'
  ? value.replace(/[\p{Cc}\s]+/gu, ' ').trim()
  : '';
function risPublicationDate(value) {
  const text = risText(value);
  const parts = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/.exec(text);
  if (!parts || parts[1] === '0000') return null;
  const date = `${parts[1]}-${parts[2]}-${parts[3] ?? '01'}`;
  const parsed = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  return { year: parts[1], ris: `${parts[1]}/${parts[2]}/${parts[3] ?? ''}/` };
}
export function toRIS(papers) {
  const records = papers.map(p => {
    const lines = ['TY  - JOUR'];
    const field = (tag, value) => { if (value) lines.push(`${tag}  - ${value}`); };
    const title = risText(p.title);
    if (!title) throw new Error('A reference is missing its title.');
    field('TI', title);
    const authors = Array.isArray(p.authorList) ? p.authorList.map(risText).filter(Boolean) : [];
    for (const author of authors.length ? authors : [risText(p.authors)]) field('AU', author);
    field('JO', risText(p.journal));
    const date = risPublicationDate(p.date);
    const year = risText(p.year);
    field('PY', /^\d{4}$/.test(year) && year !== '0000' ? year : date?.year);
    field('DA', date?.ris);
    field('VL', risText(p.volume));
    field('IS', risText(p.issue));
    const pages = risText(p.pages);
    // Split only clear two-endpoint ranges; article numbers and complex
    // pagination keep their full source value rather than synthesising a page.
    const range = /^([a-z]*\d+[a-z]*)\s*[-\u2010-\u2015\u2212]\s*([a-z]*\d+[a-z]*)$/i.exec(pages);
    field('SP', range?.[1] || pages);
    field('EP', range?.[2]);
    // Keep the literal identifier for reference tools, not a URL-encoded copy.
    if (doiURL(p.doi) && !/[\p{Cc}\p{Cf}]/u.test(p.doi)) field('DO', p.doi);
    if (typeof p.pmid === 'string' && /^[1-9]\d{0,8}$/.test(p.pmid)) {
      field('UR', `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`);
      field('AN', p.pmid);
    }
    lines.push('ER  - ');
    return lines.join('\r\n');
  });
  return records.length ? records.join('\r\n\r\n') + '\r\n' : '';
}
