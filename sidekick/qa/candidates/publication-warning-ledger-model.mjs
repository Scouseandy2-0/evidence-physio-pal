// Design model only. No application import, provider calls or persistent DB writes.
import {doiURL} from '../../web/research.js';
export const warningBudget={publications:500,eventsPerPublication:8,aliasesPerPublication:3,accountBytes:65536,reservedBytes:256};
const kinds=new Set(['retraction','withdrawal','concern','correction','reinstatement']),providers=new Set(['openalex','crossref','europe-pmc']);
const bytes=v=>new TextEncoder().encode(JSON.stringify(v)).length;
export function warningIdentifier(value){
 if(typeof value!=='string'||value.length>512||/[\s<>"'\\\u0000-\u001f]/u.test(value))throw Error('INVALID_PUBLICATION_IDENTIFIER');
 if(/^pmid:[1-9]\d{0,8}$/.test(value))return value;
 const raw=value.replace(/^doi:/,'').replace(/^https:\/\/doi\.org\//i,'');if(doiURL(raw))return 'doi:'+raw.toLowerCase();throw Error('INVALID_PUBLICATION_IDENTIFIER');
}
const eventKey=e=>[e.provider,e.kind,e.noticeDOI||'',e.recordURL||''].join('|');
const empty=()=>({publications:[],overflow:false});
function observation(input){
 if(!input||!kinds.has(input.kind)||!providers.has(input.provider)||!Number.isSafeInteger(input.observedAt)||input.observedAt<0)throw Error('UNSUPPORTED_WARNING_PROVENANCE');
 const noticeDOI=input.noticeDOI?warningIdentifier(input.noticeDOI):'';if(noticeDOI&&!noticeDOI.startsWith('doi:'))throw Error('NOTICE_MUST_BE_DOI');
 let recordURL='';if(input.recordURL){const u=new URL(input.recordURL);const hosts=['openalex.org','europepmc.org','pubmed.ncbi.nlm.nih.gov','api.crossref.org','doi.org'];if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||!hosts.includes(u.hostname)||input.recordURL.length>512)throw Error('UNSAFE_PROVENANCE_URL');recordURL=input.recordURL;}
 return {kind:input.kind,provider:input.provider,noticeDOI,recordURL,firstObservedAt:input.observedAt,lastObservedAt:input.observedAt};
}
export function warningLedgerModel(){
 const accounts=new Map();
 const read=account=>structuredClone(accounts.get(account)||empty());
 const scope=a=>{if(typeof a!=='string'||!/^fictional-[a-z0-9-]+$/.test(a))throw Error('FICTIONAL_ACCOUNT_SCOPE_REQUIRED');};
 function observe(account,ids,input,{verifiedIdentityLink=false,link='saved:fictional-record'}={}){
  scope(account);const state=read(account),canonical=[...new Set(ids.map(warningIdentifier))];if(!canonical.length||canonical.length>warningBudget.aliasesPerPublication)throw Error('IDENTIFIER_BOUND');
  if(canonical.length>1&&!verifiedIdentityLink)throw Error('EXACT_IDENTITY_LINK_REQUIRED');
  if(typeof link!=='string'||link.length>160||! /^(saved|cpd|teaching|appraisal):[a-zA-Z0-9_-]+$/.test(link))throw Error('INVALID_SOURCE_LINK');
  const matches=state.publications.filter(p=>p.identifiers.some(id=>canonical.includes(id)));if(matches.length>1&&!verifiedIdentityLink)throw Error('IDENTITY_CONFLICT_REVIEW');
  const existingEvents=matches.flatMap(p=>p.events),combined=new Map();for(const e of existingEvents)combined.set(eventKey(e),e);
  const e=observation(input),prior=combined.get(eventKey(e));if(prior)combined.set(eventKey(e),{...prior,firstObservedAt:Math.min(prior.firstObservedAt,e.firstObservedAt),lastObservedAt:Math.max(prior.lastObservedAt,e.lastObservedAt)});else combined.set(eventKey(e),e);
  const identifiers=[...new Set([...canonical,...matches.flatMap(p=>p.identifiers)])],links=[...new Set([link,...matches.flatMap(p=>p.links)])];
  if(identifiers.length>warningBudget.aliasesPerPublication||combined.size>warningBudget.eventsPerPublication){const old=read(account);old.overflow=true;accounts.set(account,old);return {persisted:false,reason:'capacity',warningStillVisibleInVisit:true};}
  const publication={identifiers,links,events:[...combined.values()]};state.publications=state.publications.filter(p=>!matches.includes(p));state.publications.push(publication);
  if(state.publications.length>warningBudget.publications||bytes(state)>warningBudget.accountBytes-warningBudget.reservedBytes){const old=read(account);old.overflow=true;accounts.set(account,old);return {persisted:false,reason:'capacity',warningStillVisibleInVisit:true};}
  accounts.set(account,state);return {persisted:true};
 }
 function unknown(account){scope(account);return read(account);}
 function unlink(account,link){scope(account);const state=read(account);for(const p of state.publications)p.links=p.links.filter(x=>x!==link);state.publications=state.publications.filter(p=>p.links.length);accounts.set(account,state);}
 function summary(account){scope(account);return read(account).publications.map(p=>({...p,retracted:p.events.some(e=>e.kind==='retraction'),conflicting:p.events.some(e=>e.kind==='retraction')&&p.events.some(e=>e.kind==='reinstatement')}));}
 function exported(account){scope(account);return {schema:'warning-ledger-proposal-v1',...read(account)};}
 function restore(account,input,{reviewedIdentityLinks=false}={}){scope(account);if(input?.schema!=='warning-ledger-proposal-v1'||!Array.isArray(input.publications))throw Error('INVALID_LEDGER_EXPORT');const backup=read(account);try{for(const p of input.publications)if(p.identifiers?.length>1&&!reviewedIdentityLinks)throw Error('IMPORT_ALIAS_REVIEW_REQUIRED');for(const p of input.publications)for(const e of p.events)for(const link of p.links){const r=observe(account,p.identifiers,{...e,observedAt:e.firstObservedAt},{verifiedIdentityLink:true,link});if(!r.persisted)throw Error('IMPORT_CAPACITY_REVIEW');const latest=observe(account,p.identifiers,{...e,observedAt:e.lastObservedAt},{verifiedIdentityLink:true,link});if(!latest.persisted)throw Error('IMPORT_CAPACITY_REVIEW');}if(input.overflow===true){const restored=read(account);restored.overflow=true;accounts.set(account,restored);}}catch(e){accounts.set(account,backup);throw e;}}
 return {observe,unknown,unlink,summary,exported,restore,deleteAccount(account){scope(account);accounts.delete(account);},storedBytes:account=>bytes(read(account))};
}
// Exact proposed columns. Quota/alias/links transaction enforcement is not yet
// implemented; this DDL is NOT a production migration or authorisation to install.
export const warningSchemaProposal=`
CREATE TABLE candidate_warning_publications (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 publication_key TEXT NOT NULL, incomplete INTEGER NOT NULL DEFAULT 0 CHECK(incomplete IN(0,1)),
 PRIMARY KEY(account_id,publication_key)
);
CREATE TABLE candidate_warning_aliases (
 account_id TEXT NOT NULL, publication_key TEXT NOT NULL, identifier TEXT NOT NULL CHECK(length(identifier)<=512),
 PRIMARY KEY(account_id,identifier),
 FOREIGN KEY(account_id,publication_key) REFERENCES candidate_warning_publications(account_id,publication_key) ON DELETE CASCADE
);
CREATE TABLE candidate_warning_events (
 account_id TEXT NOT NULL, publication_key TEXT NOT NULL,
 provider TEXT NOT NULL CHECK(provider IN('crossref','openalex','europe-pmc')),
 kind TEXT NOT NULL CHECK(kind IN('retraction','withdrawal','concern','correction','reinstatement')),
 notice_doi TEXT NOT NULL DEFAULT '' CHECK(length(notice_doi)<=512), record_url TEXT NOT NULL DEFAULT '' CHECK(length(record_url)<=512),
 first_observed_at INTEGER NOT NULL, last_observed_at INTEGER NOT NULL,
 PRIMARY KEY(account_id,publication_key,provider,kind,notice_doi,record_url),
 FOREIGN KEY(account_id,publication_key) REFERENCES candidate_warning_publications(account_id,publication_key) ON DELETE CASCADE
);
CREATE TABLE candidate_warning_links (
 account_id TEXT NOT NULL, publication_key TEXT NOT NULL, source_link TEXT NOT NULL CHECK(length(source_link)<=160),
 PRIMARY KEY(account_id,publication_key,source_link),
 FOREIGN KEY(account_id,publication_key) REFERENCES candidate_warning_publications(account_id,publication_key) ON DELETE CASCADE
);`;
