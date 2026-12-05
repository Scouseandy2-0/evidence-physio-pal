// Run only against the exact disposable origin printed by Wrangler. Does not
// deploy, delete or accept credentials by argument, environment or clipboard.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {openAlexDOIPaper} from '../web/research.js';
import {emptyWorkspace} from '../web/workspace-data.js';
import {newAppraisal,reflectionFromAppraisal} from '../web/appraisal.js';
import {portfolioEvidence} from '../web/portfolio.js';
const [dir,host,phase]=process.argv.slice(2);
assert.ok(dir&&host&&['paused','active','rollback','provider'].includes(phase),'Specify private directory, exact fixture URL and paused/active/rollback/provider');
const {name,database}=JSON.parse(readFileSync(join(dir,'fixture.json'),'utf8'));
assert.match(name,/^physiosidekick-research-qa-[a-f0-9]{16}$/);
assert.equal(database,name+'-db');
const target=new URL(host);
assert.ok(new RegExp('^'+name+'\\.[a-z0-9-]+\\.workers\\.dev$').test(target.hostname)&&target.protocol==='https:'&&!target.port&&!target.username&&!target.password&&target.pathname==='/'&&!target.search&&!target.hash,'Wrong fixture origin');
const origin=target.origin;
const {PREVIEW_PASSWORD}=JSON.parse(readFileSync(join(dir,'secrets.json'),'utf8'));
const rq=(path,options={})=>fetch(origin+path,{...options,redirect:'manual',signal:AbortSignal.timeout(15000)});
assert.equal((await rq('/api/workspace')).status,401);
assert.equal((await rq('/app.js')).status,401);
const login=await rq('/__preview/login',{method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:PREVIEW_PASSWORD,next:'/'})});
assert.equal(login.status,303,'Fixture password gate did not sign in');
const cookie=login.headers.getSetCookie().find(s=>s.startsWith('__Host-psk_preview='))?.split(';')[0];
assert.ok(cookie,'No fixture session returned');
const api=(path,method='GET',body)=>rq(path,{method,headers:{cookie,origin,'sec-fetch-site':'same-origin','content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
const read=async()=>{const r=await api('/api/workspace');assert.equal(r.status,200);return r.json();};
assert.equal((await api('/api/billing/checkout','POST',{})).status,503);
const first=await read();
assert.equal(first.account.id,'fictional-research-owner','Unexpected workspace identity');
const put=(revision,workspace,modern=true)=>api('/api/workspace','PUT',{revision,workspace,...(modern?{doiWorkspaceVersion:1}:{})});
if(phase==='provider'){
 // One bounded provider lookup, no workspace write, no repeat of the already
 // completed DOI compatibility check. Never print a raw response or exception.
 const r=await api('/api/research','POST',{provider:'openalex',term:'PMID:30061009'});
 const data=await r.json().catch(()=>null);
 if(r.status!==200){
  const codes=new Set(['OPENALEX_DISABLED','OPENALEX_CONFIG','OPENALEX_APP_BUDGET',
   'OPENALEX_APP_LIMIT','PUBLICATION_LIMIT_REACHED','PUBLICATION_LIMIT_UNAVAILABLE',
   'OPENALEX_KEY_BINDING_MISSING','OPENALEX_EDGE_CHALLENGE','OPENALEX_UPSTREAM_AUTH_401_JSON',
   'OPENALEX_UPSTREAM_AUTH_401_NON_JSON','OPENALEX_UPSTREAM_AUTH_403_JSON','OPENALEX_UPSTREAM_AUTH_403_NON_JSON','OPENALEX_UPSTREAM_LIMIT','OPENALEX_UPSTREAM_HTTP_5XX',
   'OPENALEX_UPSTREAM_HTTP_OTHER','OPENALEX_UPSTREAM_REDIRECT','OPENALEX_TRANSPORT','OPENALEX_TIMEOUT','OPENALEX_RESPONSE']);
  console.error('OPENALEX HOSTED CHECK STOPPED:',r.status,codes.has(data?.code)?data.code:'UNCLASSIFIED');
  process.exit(1);
 }
 assert.ok(data?.provider==='OpenAlex' && data.doiWorkspace===false &&
   data.papers?.some(p=>p.pmid==='30061009'),'Expected exact OpenAlex result; DOI writes must remain off');
}else if(phase==='active'){
 assert.equal(first.workspace.saved.length,0,'Active fixture was not empty; do not repeat this phase');
 const provider=await api('/api/research','POST',{provider:'openalex',term:'PMID:30061009'});
 assert.equal(provider.status,200,'OpenAlex keyless upstream not verified');
 const body=await provider.json();assert.equal(body.provider,'OpenAlex');assert.equal(body.doiWorkspace,true);
 assert.ok(body.papers.some(p=>p.pmid==='30061009'),'Expected exact record not returned');
 const paper=openAlexDOIPaper({id:'https://openalex.org/W123',title:'Fictional QA DOI',doi:'10.1234/sidekick-fixture'});
 const app={...newAppraisal(paper,'qa-appraisal'),basis:'abstract',findings:'Fictional reading note',nextStep:'Compare a second source'};
 const reflection={...reflectionFromAppraisal(app),id:'qa-reflection',date:'2026-12-05',minutes:15};
 const saved={...emptyWorkspace(),saved:[paper],appraisals:[app],reflections:[reflection]};
 assert.equal((await put(first.revision,saved)).status,200);
 const after=await read();
 assert.equal(portfolioEvidence(after.workspace,after.workspace.reflections).papers[0].doi,'10.1234/sidekick-fixture');
 writeFileSync(join(dir,'expected-workspace.json'),JSON.stringify({revision:after.revision,workspace:after.workspace}),{mode:0o600,flag:'wx'});
}else{
 const r=await api('/api/research','POST',{provider:'openalex',term:'PMID:30061009'});
 assert.equal(r.status,503,'OpenAlex should be off in this phase');
 if(phase==='paused')assert.equal(first.workspace.saved.length,0,'Paused fixture was not empty');
 else{
  const expected=JSON.parse(readFileSync(join(dir,'expected-workspace.json'),'utf8'));
  assert.deepEqual({revision:first.revision,workspace:first.workspace},expected,'Rollback changed saved data');
  const legacy=await put(first.revision,emptyWorkspace(),false);
  assert.equal(legacy.status,409);assert.equal((await legacy.json()).code,'DOI_CLIENT_RELOAD');
  const newer=structuredClone(first.workspace);newer.reflections[0].outcome='Fictional QA follow-up';
  assert.equal((await put(first.revision,newer)).status,200);
  assert.equal((await read()).workspace.reflections[0].outcome,'Fictional QA follow-up');
 }
}
console.log('HOSTED RESEARCH FIXTURE PHASE PASSED:',phase,'(fictional records only)');
