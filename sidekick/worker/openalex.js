import {buildQuery, doiURL, identifyPaper, plain, publicationWords, safeURL,publicationDateRange,mergeOpenAlexPapers} from '../web/research.js';

export const OPENALEX_DAY_LIMIT = 40;
export const OPENALEX_MAX_PAGES = 3;
export const OPENALEX_MINUTE_LIMIT = 4;
const PAGE = 8, DAY = 86400000, MINUTE = 60000;
const BUCKET = 'provider:openalex:anonymous:global:v1';
export const OPENALEX_BUDGET_BUCKET=BUCKET;
const SELECT = 'id,doi,ids,title,publication_year,is_retracted,open_access,best_oa_location,primary_location,authorships,is_authors_truncated,type';

export async function reserveOpenAlex(DB, now = Date.now()) {
  if (!DB?.prepare || !Number.isSafeInteger(now) || now < 0) throw Error('OpenAlex counter unavailable');
  const day = Math.floor(now / DAY) * DAY;
  const row = await DB.prepare(`INSERT INTO publication_budgets
    (subject_hash, minute_started_at, minute_requests, day_started_at, day_requests, updated_at)
    VALUES (?, ?, 1, ?, 1, ?)
    ON CONFLICT(subject_hash) DO UPDATE SET
      minute_requests=CASE WHEN minute_started_at<=excluded.minute_started_at-${MINUTE} THEN 1 ELSE minute_requests+1 END,
      minute_started_at=CASE WHEN minute_started_at<=excluded.minute_started_at-${MINUTE} THEN excluded.minute_started_at ELSE minute_started_at END,
      day_requests=CASE WHEN day_started_at<excluded.day_started_at THEN 1 ELSE day_requests+1 END,
      day_started_at=excluded.day_started_at, updated_at=excluded.updated_at
    WHERE updated_at<=excluded.updated_at AND
      (minute_started_at<=excluded.minute_started_at-${MINUTE} OR minute_requests<${OPENALEX_MINUTE_LIMIT}) AND
      (day_started_at<excluded.day_started_at OR (day_started_at=excluded.day_started_at AND day_requests<${OPENALEX_DAY_LIMIT}))
    RETURNING minute_requests, day_requests`).bind(BUCKET,now,day,now).first();
  if (row == null) return false;
  if (!Number.isInteger(row.minute_requests) || row.minute_requests < 1 || row.minute_requests > OPENALEX_MINUTE_LIMIT ||
      !Number.isInteger(row.day_requests) || row.day_requests < 1 || row.day_requests > OPENALEX_DAY_LIMIT) throw Error('OpenAlex counter invalid');
  return true;
}

export async function deferOpenAlex(DB,seconds,now=Date.now()) {
 if(!DB?.prepare||!Number.isSafeInteger(seconds)||seconds<1||!Number.isSafeInteger(now)||!Number.isSafeInteger(now+seconds*1000))throw Error('Invalid provider backoff');
 await DB.prepare('UPDATE publication_budgets SET updated_at=MAX(updated_at,?) WHERE subject_hash=?').bind(now+seconds*1000,BUCKET).run();
}

export function openAlexQuery(term, filters={}, now=new Date(), page=1) {
  if(!Number.isInteger(page)||page<1||page>OPENALEX_MAX_PAGES)throw Error('Refine your OpenAlex search after three pages.');
  if(Object.keys(filters).some(k=>!['years','openAccess','sort'].includes(k))||![undefined,'','2','5'].includes(filters.years)||![undefined,true,false].includes(filters.openAccess)||![undefined,'relevance','newest'].includes(filters.sort)) throw Error('OpenAlex supports year, open-access and ordering filters only.');
  if (typeof term !== 'string') throw Error('Enter research keywords, DOI or PMID.');
  buildQuery(term);
  const exact=identifyPaper(term);
  const url=new URL('https://api.openalex.org/works');
  url.searchParams.set('select',SELECT);
  url.searchParams.set('per_page',String(PAGE));
  if(page>1)url.searchParams.set('page',String(page));
  if (exact) {
    if(page!==1)throw Error('Exact paper lookups have one result page.');
    // OpenAlex filters parse commas and pipes after URL decoding. Unusual
    // DOI syntax stays available in the normal PubMed-index search.
    if (exact.kind==='DOI'&&!/^10\.\d{4,9}\/[a-z0-9._/()-]+$/i.test(exact.value)) throw Error('Use the primary search for this DOI.');
    url.searchParams.set('filter',`${exact.kind.toLowerCase()}:${exact.value}`);
  } else {
    url.searchParams.set('search',publicationWords(term).join(' '));
    const clauses=[];
    if(filters.openAccess===true)clauses.push('open_access.is_oa:true');
    if(filters.years){const [since,until]=publicationDateRange(now,filters.years);clauses.push('from_publication_date:'+since,'to_publication_date:'+until);}
    if(clauses.length)url.searchParams.set('filter',clauses.join(','));
    if(filters.sort==='newest')url.searchParams.set('sort','publication_date:desc');
  }
  return {url,exact};
}
const text = (x, max) => typeof x === 'string' ? plain(x).slice(0,max) : '';
const safe = x => typeof x === 'string' && x.length <= 2048 ? safeURL(x) : null;
const canonicalPMID = value => typeof value === 'string' && /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/[1-9]\d{0,8}\/?$/.test(value)
  ? identifyPaper(value)?.value || '' : '';

export function openAlexResults(data, exact) {
  if (!Array.isArray(data?.results) || data.results.length > PAGE) throw Error('Invalid OpenAlex response');
  const papers=[];
  for (const x of data.results) {
    if (typeof x?.id !== 'string' || !/^https:\/\/openalex\.org\/W[1-9]\d{0,19}$/.test(x.id)) continue;
    const title=text(x.title,500); if (!title) continue;
    const d=typeof x.doi==='string' ? identifyPaper(x.doi) : null;
    const doi=d?.kind==='DOI' ? d.value.toLowerCase() : '';
    const pmid=canonicalPMID(x.ids?.pmid);
    if (exact && (exact.kind==='PMID' ? pmid!==exact.value : doi!==exact.value.toLowerCase())) continue;
    const loc=x.best_oa_location;
    const oaURL=x.open_access?.is_oa===true && loc?.is_oa===true ?
      safe(loc.landing_page_url)||safe(loc.pdf_url) : null;
    const authors=Array.isArray(x.authorships)?x.authorships.slice(0,8).map(a=>text(a?.author?.display_name,100)).filter(Boolean):[];
    const authorsTruncated=x.is_authors_truncated===true||(Array.isArray(x.authorships)&&x.authorships.length>authors.length);
    papers.push({id:x.id,title,doi,pmid,authors,authorsTruncated,providerOpenAccess:x.open_access?.is_oa===true,type:text(x.type,80),retracted:x.is_retracted===true,
      year:Number.isInteger(x.publication_year)&&x.publication_year>=1000&&x.publication_year<=9999?x.publication_year:null,
      source:text(x.primary_location?.source?.display_name,160),publisherURL:doiURL(doi),oaURL});
  }
  return mergeOpenAlexPapers([],papers);
}
