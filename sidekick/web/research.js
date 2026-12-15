// Publication metadata comes only from Europe PMC's indexed PubMed records.
export const API = '/api/research';
const indexEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function plain(value = '') {
  return String(value).replace(/<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?\s*\/?>/gi, ' ')
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (entity, token) => {
      const name = token.toLowerCase();
      if (!name.startsWith('#')) return indexEntities[name];
      const code = name[1] === 'x' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
      if (code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return entity;
      const char = String.fromCodePoint(code);
      return /\p{Cc}/u.test(char) ? ' ' : char;
    }).replace(/\s+/g, ' ').trim();
}
export function safeURL(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null; } catch { return null; }
}
export function identifyPaper(term = '') {
  const text = term.trim();
  const pmid = text.match(/^(?:PMID\s*:?\s*|MED:\s*)?([1-9]\d{0,8})$/i);
  if (pmid) return { kind: 'PMID', value: pmid[1] };
  const doi = text.match(/^(?:DOI\s*:?\s*)?(10\.\d{4,9}\/[^\s"<>\\\p{Cc}\p{Cf}]+)$/iu);
  if (doi && doiURL(doi[1])) return { kind: 'DOI', value: doi[1] };
  try {
    const u = new URL(text);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || /[\\\s\p{Cc}\p{Cf}]/u.test(text)) return null;
    let article;
    if (u.hostname === 'pubmed.ncbi.nlm.nih.gov') article = /^\/([1-9]\d{0,8})\/?$/.exec(u.pathname);
    if (['www.ncbi.nlm.nih.gov','ncbi.nlm.nih.gov'].includes(u.hostname))
      article = /^\/pubmed\/([1-9]\d{0,8})\/?$/.exec(u.pathname);
    if (['europepmc.org','www.europepmc.org'].includes(u.hostname))
      article = /^\/article\/MED\/([1-9]\d{0,8})\/?$/.exec(u.pathname);
    if (article) return { kind: 'PMID', value: article[1] };
    if (u.hostname === 'doi.org' || u.hostname === 'dx.doi.org') {
      const value = decodeURIComponent(u.pathname.slice(1));
      if (doiURL(value)) return { kind: 'DOI', value };
    }
  } catch { /* Ordinary keywords are not URLs. */ }
  return null;
}
export const defaultFilters = { type: 'all', years: '', openAccess: false, sort: 'relevance', match: 'all', field: 'titleAbstract', author: '' };
export const publicationWords = text => String(text ?? '').normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}\s'’-]/gu, ' ').trim().split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word));
// Clamp a leap-day anniversary to the last day of February.
export function publicationDateRange(now, years) {
  const since = new Date(now);
  since.setUTCFullYear(now.getUTCFullYear() - Number(years));
  if (since.getUTCMonth() !== now.getUTCMonth()) since.setUTCDate(0);
  return [since.toISOString().slice(0, 10), now.toISOString().slice(0, 10)];
}
export function buildQuery(term, filters = {}, now = new Date()) {
  if (term.length > 250) throw new Error('Use up to 250 characters for your search.');
  const identifier = identifyPaper(term);
  // Exact lookups intentionally bypass discovery filters so a known paper is not hidden.
  if (identifier) return identifier.kind === 'PMID' ? `EXT_ID:${identifier.value} AND SRC:MED` : `DOI:"${identifier.value}" AND SRC:MED`;
  if (/^(https?:\/\/|doi\s*(?::|\s|$)|pmid\s*(?::|\s|$)|med\s*:|10\.\d{4,9}\/)/i.test(term.trim())) throw new Error('Enter a complete DOI, PMID or HTTPS PubMed or Europe PMC article link. For topics, use keywords instead of a website address.');
  const words = publicationWords(term);
  const author = publicationWords(filters.author || '').join(' ');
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
    const [since, until] = publicationDateRange(now, filters.years);
    query += ` AND FIRST_PDATE:[${since} TO ${until}]`;
  }
  if (filters.sort === 'newest') query += ' sort_date:y';
  return query;
}
export function doiURL(doi) {
  if (typeof doi !== 'string' || !/^10\.\d{4,9}\/[^\s"<>\\\p{Cc}\p{Cf}]+$/iu.test(doi)) return null;
  if (doi.split('/').some(part => part === '.' || part === '..')) return null;
  try { return `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`; }
  catch { return null; } // An index can supply malformed Unicode.
}
const isIndexedPMID = value => (typeof value === 'string' || Number.isSafeInteger(value)) && /^[1-9]\d{0,8}$/.test(String(value));
const indexedList = value => Array.isArray(value) ? value : [];
const indexedText = value => typeof value === 'string' ? plain(value) : '';
export function normalizePaper(p) {
  const title = indexedText(p?.title);
  if (p?.source !== 'MED' || !isIndexedPMID(p.id) || !title) return null;
  const uniqueLinks = new Map();
  for (const link of indexedList(p.fullTextUrlList?.fullTextUrl)) {
    const url = link?.availabilityCode === 'OA' && typeof link.url === 'string' && safeURL(link.url);
    if (!url) continue;
    const style = indexedText(link.documentStyle).toLowerCase() || 'full text';
    if (!uniqueLinks.has(url) || (style === 'html' && uniqueLinks.get(url).style !== 'html')) {
      uniqueLinks.set(url, { url, style, provider: indexedText(link.site) || 'Indexed source' });
    }
  }
  // A repository identifier alone does not establish open access.
  if (p.isOpenAccess === 'Y' && p.inPMC === 'Y' && typeof p.pmcid === 'string' && /^PMC[1-9]\d{0,11}$/.test(p.pmcid)) {
    const url = `https://pmc.ncbi.nlm.nih.gov/articles/${p.pmcid}/`;
    if (![...uniqueLinks.values()].some(link => link.url.replace(/\/$/, '') === url.slice(0, -1))) {
      uniqueLinks.set(url, { url, style: 'html', provider: 'PubMed Central' });
    }
  }
  const fullTextLinks = [...uniqueLinks.values()];
  const fullText = fullTextLinks.find(l => l.style === 'html') || fullTextLinks[0];
  const types = indexedList(p.pubTypeList?.pubType).map(indexedText).filter(Boolean);
  return {
    id: `MED:${p.id}`, pmid: String(p.id), title, authors: indexedText(p.authorString),
    authorList: indexedList(p.authorList?.author).map(a => indexedText(a?.fullName) || indexedText(a?.collectiveName)).filter(Boolean),
    journal: indexedText(p.journalInfo?.journal?.title) || indexedText(p.journalTitle),
    year: indexedText(p.pubYear), date: indexedText(p.firstPublicationDate),
    volume: indexedText(p.journalInfo?.volume), issue: indexedText(p.journalInfo?.issue), pages: indexedText(p.pageInfo),
    doi: doiURL(p.doi) ? p.doi : '',
    abstract: indexedText(p.abstractText), types,
    openAccess: p.isOpenAccess === 'Y', fullText: fullText?.url || null, fullTextLinks,
    retracted: p.isRetracted === 'Y' || types.some(t => /retracted publication/i.test(t)),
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
  if (!records.every(p=>p?.source==='MED' && isIndexedPMID(p.id) && typeof p.title==='string' && plain(p.title))) return false;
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
  const exact = identifyPaper(term);
  return {
    europePMC: `https://europepmc.org/search?query=${encodeURIComponent(query)}`,
    publisher: exact?.kind === 'DOI' ? doiURL(exact.value) : null,
    pubmed: exact?.kind === 'PMID' ? `https://pubmed.ncbi.nlm.nih.gov/${exact.value}/` : null
  };
}
const lostSearchPage = 'The result list changed before more papers could load. Start a new search. No result count was returned.';
const emptyFollowUp = (data,cursor) => cursor!=='*' && data?.hitCount===0 &&
  Array.isArray(data?.resultList?.result) && data.resultList.result.length===0;
export async function searchPapers(term, filters, cursor = '*', signal, { timeoutMs = 50000, directTimeoutMs = 20000 } = {}) {
  const query = buildQuery(term, filters), identifier = identifyPaper(term);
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
      if (emptyFollowUp(data,cursor)) throw new Error(lostSearchPage);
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
        if(emptyFollowUp(data,cursor))throw new Error(lostSearchPage);
        if(!validPublicationData(data, term))throw new Error('The direct publication connection returned an unexpected response.');
        data={...data,executedQuery:query,provider:'Europe PMC / PubMed (direct connection)',note:'The hosted search connection was unavailable. These are live Europe PMC records loaded directly, with the same search filters.'};
      } catch (directError) {
        if(request.signal.aborted)throw new DOMException('Aborted','AbortError');
        if(error.message===lostSearchPage||directError.message===lostSearchPage)throw new Error(lostSearchPage);
        throw new Error('Research could not be loaded in the app. Open the same search on Europe PMC below, or retry shortly. No result count was returned.');
      } finally {clearTimeout(directTimer);request.signal.removeEventListener('abort',cancelDirect);}
    }
    if(request.signal.aborted)throw new DOMException('Aborted','AbortError');
    return { papers: data.resultList.result.map(normalizePaper).filter(Boolean), total: data.hitCount, nextCursor: identifier?.kind==='PMID'?null:publicationCursor(data,cursor), query: data.executedQuery || query, provider: data.provider || 'Europe PMC / PubMed', note: data.note || '', identifier };
  } catch (error) {
    if (timedOut) throw new Error('The publication service took too long. Open the same search on Europe PMC below, or retry shortly; no result count was returned.');
    if(request.signal.aborted)throw new DOMException('Aborted','AbortError');
    throw error;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}
const retractionNotice = 'Retracted publication; check the original retraction notice.';
export function citation(p) {
  const authors = (typeof p.authors === 'string' ? p.authors.trim() : '') || indexedList(p.authorList).filter(a => typeof a === 'string' && a.trim()).join(', ') || '[Authors unavailable]';
  const url = doiURL(p.doi) || (isIndexedPMID(p.pmid) ? 'https://pubmed.ncbi.nlm.nih.gov/' + p.pmid + '/' : safeURL(p.recordURL));
  const volumeIssue = p.volume ? ', ' + p.volume + (p.issue ? '(' + p.issue + ')' : '') : p.issue ? ', issue ' + p.issue : '';
  const year = citationYear(p.year,p.date) || 'date unavailable';
  return authors + ' (' + year + '). ' + p.title + ' ' + (p.journal || '[Journal unavailable]') + volumeIssue +
    (p.pages ? ', ' + p.pages : '') + '.' + (p.openAlexURL ? ' [Byline completeness unverified; check the original publication.]' : '') + (p.retracted===true ? ' ['+retractionNotice+']' : '') + (url ? ' ' + url : '');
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
function citationYear(indexYear,date) {
  const year=risText(indexYear), dateText=risText(date);
  const valid=value=>/^\d{4}$/.test(value)&&value!=='0000';
  // Prefer the year field; a valid partial/full indexed date can recover a
  // missing year without inventing a month or treating a broken date as real.
  return valid(year)?year:valid(dateText)?dateText:risPublicationDate(dateText)?.year;
}
export function toRIS(papers) {
  const records = papers.map(p => {
    const rawType=Array.isArray(p.types)?p.types[0]:'';
    const kind=({article:'JOUR',review:'JOUR','journal-article':'JOUR',book:'BOOK',monograph:'BOOK','edited-book':'BOOK','reference-book':'BOOK','book-chapter':'CHAP','book-section':'CHAP','proceedings-article':'CPAPER','conference-paper':'CPAPER',proceedings:'CONF',dissertation:'THES',dataset:'DATA',report:'RPRT','posted-content':'MANSCPT',preprint:'MANSCPT'})[String(rawType).toLowerCase()]||(!rawType||/journal article|randomized controlled trial|clinical trial|systematic review|meta-analysis/i.test(rawType)?'JOUR':'GEN');
    const lines = ['TY  - '+kind];
    const field = (tag, value) => { if (value) lines.push(`${tag}  - ${value}`); };
    const title = risText(p.title);
    if (!title) throw new Error('A reference is missing its title.');
    field('TI', title);
    const authors = Array.isArray(p.authorList) ? p.authorList.map(risText).filter(Boolean) : [];
    for (const author of authors.length ? authors : [risText(p.authors)]) field('AU', author);
    field(kind==='CPAPER'?'C3':kind==='CHAP'?'T2':'JO', risText(p.journal));
    if(kind==='GEN'&&rawType)field('N1','Deposited publication type: '+risText(rawType)+'. Check the imported reference type.');
    if(kind!=='JOUR'){field('PB',risText(p.publisher));field('CY',risText(p.publisherPlace));field('ET',risText(p.edition));for(const editor of Array.isArray(p.editors)?p.editors:[])field(kind==='BOOK'?'A3':'A2',risText(editor));}
    const date = risPublicationDate(p.date);
    field('PY', citationYear(p.year,p.date));
    field('DA', date?.ris);
    field('VL', risText(p.volume));
    field('IS', risText(p.issue));
    const pages = risText(p.pages)||risText(p.articleNumber);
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
    } else if(doiURL(p.doi))field('UR',doiURL(p.doi));
    if (p.retracted===true) field('N1', retractionNotice);
    if(p.authorsTruncated===true||p.openAlexURL)field('N1','Author list may be incomplete. Verify the complete byline at the original source.');
    for(const warning of (Array.isArray(p.publicationWarnings)?p.publicationWarnings:[]).slice(0,32))field('N1',risText(warning));
    lines.push('ER  - ');
    return lines.join('\r\n');
  });
  return records.length ? records.join('\r\n\r\n') + '\r\n' : '';
}

// MED keys retain their existing exact form; DOI keys do not invent a PMID.
export function doiPaperID(doi) {
  if (typeof doi !== 'string' || doi.length > 480) return null;
  const canonical=doi.toLowerCase(), url=doiURL(canonical);
  return url && canonical.length<=480 && url.length<=1000 ? 'DOI:'+canonical : null;
}
export function paperReference(id) {
  if(typeof id!=='string')return null;
  const p=/^MED:(\d{1,9})$/.exec(id);
  if(p)return {pmid:p[1],doi:'',url:'https://pubmed.ncbi.nlm.nih.gov/'+p[1]+'/'};
  const doi=id.startsWith('DOI:')?id.slice(4):'';
  return doi && doiPaperID(doi)===id ? {pmid:'',doi,url:doiURL(doi)} : null;
}
// Legacy learning snapshots retain their PMID-only storage shape.
export function learningSourceID(source) {
  if(!source||typeof source!=='object')return null;
  if(Object.hasOwn(source,'paperId')){
    const ref=paperReference(source.paperId);
    return ref?.doi && (source.pmid==null||source.pmid==='') ? source.paperId : null;
  }
  return typeof source.pmid==='string'&&/^[1-9]\d{0,8}$/.test(source.pmid) ? 'MED:'+source.pmid : null;
}
export const learningSourceURL=source=>paperReference(learningSourceID(source))?.url||null;
export function openAlexDOIPaper(p, now = new Date()) {
  const id=doiPaperID(p?.doi);
  if(!id||p.pmid||typeof p.title!=='string'||!p.title.trim()||typeof p.id!=='string'||!/^https:\/\/openalex\.org\/W[1-9]\d{0,19}$/.test(p.id))return null;
  const ref=paperReference(id), oa=typeof p.oaURL==='string'?safeURL(p.oaURL):null;
  const authorList=Array.isArray(p.authors)?p.authors.filter(a=>typeof a==='string').slice(0,8).map(a=>a.slice(0,100)):[];
  return {id,doi:ref.doi,pmid:'',title:p.title.slice(0,500),authors:authorList.join(', '),authorList,
    types:typeof p.type==='string'?[p.type.slice(0,80)]:[],journal:typeof p.source==='string'?p.source.slice(0,160):'',year:Number.isInteger(p.year)?String(p.year):'',
    openAccess:!!oa,retracted:p.retracted===true,fullText:oa,
    fullTextLinks:oa?[{url:oa,style:'full text',provider:'OpenAlex'}]:[],openAlexURL:p.id,
    recordURL:ref.url,indexedURL:p.id,retrievedAt:now.toISOString()};
}

// Keep earlier pages and upgrade a duplicate retraction warning without replacing
// the saved paper or mixing an unrelated provider's records.
export function mergeOpenAlexPapers(prior,incoming){
 const rows=[];
 const keys=p=>new Set([...(Array.isArray(p.openAlexIDs)?p.openAlexIDs.filter(id=>typeof id==='string'&&/^https:\/\/openalex\.org\/W[1-9]\d{0,19}$/.test(id)).slice(0,64).map(id=>'id:'+id):[]),p.id&&'id:'+p.id,p.doi&&'doi:'+p.doi.toLowerCase(),p.pmid&&'pmid:'+p.pmid].filter(Boolean));
 for(const paper of [...prior,...incoming]){
  const aliases=keys(paper),matches=rows.filter(row=>[...aliases].some(k=>row.aliases.has(k)));
  if(!matches.length){rows.push({paper:{...paper},aliases});continue;}
  const first=matches[0];
  for(const other of [paper,...matches.slice(1).map(r=>r.paper)]){
   if(other.retracted===true)first.paper.retracted=true;
   if(!first.paper.doi&&other.doi)first.paper.doi=other.doi;
   if(!first.paper.pmid&&other.pmid)first.paper.pmid=other.pmid;
   if(other.authorsTruncated===true)first.paper.authorsTruncated=true;
  }
  for(const k of aliases)first.aliases.add(k);
  for(const row of matches.slice(1)){for(const k of row.aliases)first.aliases.add(k);rows.splice(rows.indexOf(row),1);}
 }
 return rows.slice(0,24).map(row=>{const ids=[...row.aliases].filter(k=>k.startsWith('id:')).map(k=>k.slice(3)).slice(0,64);return {...row.paper,...(ids.length>1?{openAlexIDs:ids}:{})};});
}
