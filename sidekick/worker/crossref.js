import {identifyPaper,plain} from '../web/research.js';
import {providerRetryAfter,providerCooldown} from './provider-cooldown.js';

export const CROSSREF_DAILY_LIMIT=30;
const BUCKET='provider:crossref:doi:global:v1', SPACING=15000, DAY=86400000, TIMEOUT=7000;
const cache=new Map(), contact='support@physiosidekick.com';

function exactDOI(value) {
  const ref=typeof value==='string'&&value.length<=512?identifyPaper(value):null;
  return ref?.kind==='DOI'?ref.value.toLowerCase():null;
}
const typeMap=new Map([
  ['retraction','retraction'],['partial-retraction','retraction'],['withdrawal','withdrawal'],
  ['correction','correction'],['erratum','correction'],['corrigendum','correction'],
  ['expression-of-concern','concern'],['reinstatement','reinstatement'],['retraction-removal','reinstatement']
]);
const typeOf=x=>typeof x==='string'?typeMap.get(x.trim().toLowerCase().replace(/[ _]+/g,'-')):undefined;

export function crossrefNoticeStatus(data,doi) {
  const record=data?.message;
  if (data?.status!=='ok'||data['message-type']!=='work'||!doi||exactDOI(record?.DOI)!==doi)
    throw Error('DOI did not match');
  const edges=record['updated-by'];
  if (edges!=null&&!Array.isArray(edges)) throw Error('Invalid update list');
  let incomplete=(edges?.length??0)>30;
  const notices=[],seen=new Set();
  for(const edge of (edges??[]).slice(0,30)) {
    const kind=typeOf(edge?.type);
    const id=exactDOI(edge?.DOI);
    if(!kind||!id||id===doi){incomplete=true;continue;}
    const key=kind+'|'+id;
    if(seen.has(key))continue;
    seen.add(key);
    notices.push({kind,doi:id,source:edge.source==='retraction-watch'?'retraction-watch':edge.source==='publisher'?'publisher':'crossref'});
  }
  const has=kind=>notices.some(n=>n.kind===kind);
  const retracted=has('retraction'), reinstated=has('reinstatement');
  const status=reinstated?'unknown':retracted?'retracted':has('withdrawal')?'withdrawn':has('concern')?'concern':has('correction')?'corrected':'unknown';
  return {doi,matched:true,status,notices,incomplete};
}

// Deposited bibliographic metadata only: never infer full-text entitlement or
// treat missing update notices as proof a paper is current.
export function crossrefPublicationMetadata(data,doi) {
  crossrefNoticeStatus(data,doi); // Bind every field to the exact requested DOI.
  const r=data.message, text=(v,n=500)=>typeof v==='string'?plain(v.replace(/&amp(?=\s|$)/g,'&')).slice(0,n):'';
  const first=v=>Array.isArray(v)?text(v[0]):'';
  const date=key=>{const x=r[key]?.['date-parts']?.[0];
    if(!Array.isArray(x)||x.length<1||x.length>3||!x.every(Number.isInteger)||x[0]<1000||x[0]>9999)return '';
    if(x.length>1&&(x[1]<1||x[1]>12))return '';
    if(x.length>2){const d=new Date(Date.UTC(x[0],x[1]-1,x[2]));if(d.getUTCMonth()!==x[1]-1||d.getUTCDate()!==x[2])return '';}
    return x.map((v,i)=>i?String(v).padStart(2,'0'):String(v)).join('-');};
  const authors=(Array.isArray(r.author)?r.author:[]).slice(0,100).map(a=>({family:text(a?.family,160),given:text(a?.given,160),name:text(a?.name,200)})).filter(a=>a.family||a.given||a.name);
  const editors=(Array.isArray(r.editor)?r.editor:[]).slice(0,100).map(a=>({family:text(a?.family,160),given:text(a?.given,160),name:text(a?.name,200)})).filter(a=>a.family||a.given||a.name);
  const published=date('published')||date('issued')||date('published-online')||date('published-print');
  const result={doi,title:first(r.title),type:text(r.type,80),authors,authorsTruncated:(r.author?.length??0)>100,
    journal:first(r['container-title']),publisher:text(r.publisher,240),publisherPlace:text(r['publisher-location'],160),edition:text(typeof r.edition==='number'?String(r.edition):r.edition,80),editors,date:published,year:published.slice(0,4),
    volume:text(r.volume,40),issue:text(r.issue,40),pages:text(r.page,100),articleNumber:text(r['article-number'],100),
    // A publisher's short-container-title is not an attested NLM abbreviation.
    journalAbbreviationCandidate:first(r['short-container-title']),editorsTruncated:(r.editor?.length??0)>100};
  result.missing=['title','authors','year'].filter(k=>!result[k]?.length);
  return result;
}

export async function reserveCrossref(DB,now=Date.now()) {
  if(!DB?.prepare||!Number.isSafeInteger(now)||now<0) throw Error('Counter unavailable');
  const day=Math.floor(now/DAY)*DAY;
  // A cluster-wide atomic time fence is longer than one fetch timeout. Each
  // uncached request consumes capacity before upstream, regardless of response.
  const row=await DB.prepare(`INSERT INTO publication_budgets
 (subject_hash,minute_started_at,minute_requests,day_started_at,day_requests,updated_at)
 VALUES(?,?,1,?,1,?)
 ON CONFLICT(subject_hash) DO UPDATE SET
   minute_started_at=excluded.minute_started_at,minute_requests=1,
   day_requests=CASE WHEN day_started_at<excluded.day_started_at THEN 1 ELSE day_requests+1 END,
   day_started_at=excluded.day_started_at,updated_at=excluded.updated_at
 WHERE updated_at<=excluded.updated_at-${SPACING} AND
   (day_started_at<excluded.day_started_at OR (day_started_at=excluded.day_started_at AND day_requests<${CROSSREF_DAILY_LIMIT}))
 RETURNING day_requests`).bind(BUCKET,now,day,now).first();
  if(row==null)return false;
  if(!Number.isSafeInteger(row.day_requests)||row.day_requests<1||row.day_requests>CROSSREF_DAILY_LIMIT)throw Error('Invalid counter');
  return true;
}

const json=(data,status=200,headers={})=>Response.json(data,{status,headers:{'cache-control':'no-store, private',...headers}});
const unknown=(message,status,headers)=>json({status:'unknown',matched:false,notices:[],message},status,headers);

export async function lookupCrossrefStatus(term,env,readJSON,fetcher=globalThis.fetch) {
  if(env.CROSSREF_DOI_STATUS!=='true')return unknown('DOI status checking is not enabled here.',503);
  const doi=exactDOI(term);
  if(!doi)return unknown('Enter one exact DOI.',400);
  if(!env.DB?.prepare)return unknown('Publication status is unavailable. Check the publisher record.',503);
  const cached=cache.get(doi);
  if(cached?.until>Date.now())return json(cached.data);
  try{
    if(!await reserveCrossref(env.DB))return unknown('DOI checking is at its limit. Try later or check the publisher.',429,{'retry-after':String(await providerCooldown(env.DB,BUCKET,Date.now(),SPACING))});
    const url=new URL('https://api.crossref.org/v1/works/'+encodeURIComponent(doi));
    url.searchParams.set('mailto',contact);
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),TIMEOUT);
    try{
      const response=await fetcher(url,{redirect:'manual',credentials:'omit',signal:controller.signal,headers:{accept:'application/json','user-agent':'PhysioSidekick/1.0 (mailto:'+contact+')'}});
      if(response.status===404){await response.body?.cancel();return unknown('This DOI was not found in Crossref. The publisher or another registry may still have it.',404);}
      if(response.status===429||response.status===503){
        await response.body?.cancel();
        const seconds=providerRetryAfter(response.headers.get('retry-after'));
        await env.DB.prepare('UPDATE publication_budgets SET updated_at=MAX(updated_at,?) WHERE subject_hash=?').bind(Date.now()+seconds*1000,BUCKET).run();
        return unknown('Crossref is temporarily unavailable. Check the publisher or try later.',429,{'retry-after':String(seconds)});
      }
      if(!response.ok){await response.body?.cancel();throw Error();}
      const deposited=await readJSON(response,512*1024);
      const data={...crossrefNoticeStatus(deposited,doi),metadata:crossrefPublicationMetadata(deposited,doi),checkedAt:new Date().toISOString()};
      const policy=response.headers.get('cache-control')||'';
      const ages=[...policy.matchAll(/(?:^|,)\s*(?:s-maxage|max-age)=("?)(\d+)\1/g)].map(m=>Number(m[2]));
      const age=Number(response.headers.get('age')||0);
      const ttl=Number.isFinite(age)&&age>=0?Math.max(0,Math.min(300,...ages.map(x=>x-age))):0;
      if(ttl&&!/(?:^|,)\s*(?:private|no-store|no-cache)\b/i.test(policy)){
        if(cache.size>=64)cache.delete(cache.keys().next().value);
        cache.set(doi,{data,until:Date.now()+ttl*1000});
      }
      return json(data);
    }finally{clearTimeout(timer);}
  }catch{return unknown('Publication status is unavailable. Check the publisher record.',503);}
}
