// Exact assembled modules, fictional in-memory SQLite and intercepted provider data.
// Never creates hosted resources, reads credentials or repeats closed provider pilots.
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {digest} from '../scripts/prepare-integrated-feature-release.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';

assert.equal(process.version,'v24.22.3');assert.equal(process.argv.length,3,'Specify the new local premium artifact');
const pkg=resolve(process.argv[2]),record=JSON.parse(await readFile(join(pkg,'release.json')));
assert.ok(['protected-premium-provider-career-capable-review','protected-private-ctr-provider-career-review'].includes(record.kind));
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
const statement=(query,args=[])=>({bind:(...a)=>statement(query,a),
 first:async()=>sql.prepare(query).get(...args)??null,
 all:async()=>({results:sql.prepare(query).all(...args)}),
 run:async()=>({meta:{changes:sql.prepare(query).run(...args).changes}})});
const token=()=>randomBytes(32).toString('base64url'),gate=token();
const accounts=[{id:'preview-owner',role:'owner'},{id:'premium-fictional-member',role:'member'}].map(a=>({...a,email:a.id+'@example.invalid',password:token()}));
const env={PREVIEW_PASSWORD:gate,PREVIEW_SESSION_SECRET:token(),ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',
 PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
 CAREER_PREFERENCE_SYNC:'false',OPENALEX_PILOT:'false',CROSSREF_DOI_STATUS:'false',
 PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
 DB:{prepare:statement,batch:async items=>{sql.exec('BEGIN');try{const rows=[];for(const s of items)rows.push(await s.all());sql.exec('COMMIT');return rows;}catch(e){sql.exec('ROLLBACK');throw e;}}},
 ASSETS:{fetch:async req=>{const p=new URL(req.url).pathname;
  if(!record.backing[p])return new Response(null,{status:404});
  return new Response(await readFile(join(pkg,'full-assets',p)));
 }}};
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev',jars=accounts.map(()=>new Map());
let application;const oldFetch=globalThis.fetch,oldNow=Date.now,checks=[],calls=[],fixtureKey=token(),overloads=new Set();
let clock=oldNow();Date.now=()=>clock;
globalThis.fetch=async (input,options={})=>{
 const url=new URL(input),headers=new Headers(options.headers);
 assert.ok(!headers.has('cookie')&&!headers.has('oai-authenticated-user-id')&&!headers.has('oai-authenticated-user-email'));
 assert.equal(options.credentials,'omit');
 assert.ok(!url.searchParams.has('api_key'));
 const host=url.hostname;assert.ok(['www.ebi.ac.uk','api.openalex.org','api.crossref.org'].includes(host),'No real network permitted');
 calls.push(host);
 if(host==='api.openalex.org'){
  assert.equal(headers.get('authorization'),'Bearer '+fixtureKey);assert.equal(options.redirect,'manual');
  if(overloads.has(host))return new Response(null,{status:503,headers:{'retry-after':'7200'}});
  const page=Number(url.searchParams.get('page')||1),ids=page===1?[1,1,2,3,4,5,6,7]:[1,8,9,10,11,12,13,14];
  return Response.json({meta:{count:24},results:ids.map(id=>({id:'https://openalex.org/W'+(1000+id),doi:'https://doi.org/10.1234/fictional-oa-'+id,title:'Fictional provider paper '+id,publication_year:2026,is_retracted:page===2&&id===1,is_authors_truncated:true,authorships:Array.from({length:10},(_,i)=>({author:{display_name:'Fictional Author '+i}})),open_access:{is_oa:true},best_oa_location:{is_oa:true,landing_page_url:'https://example.invalid/fictional-'+id},primary_location:{source:{display_name:'Fictional Journal'}}}))},{headers:{'cache-control':'no-store'}});
 }
 assert.equal(headers.get('authorization'),null);
 if(host==='api.crossref.org'){
  assert.equal(options.redirect,'manual');
  if(overloads.has(host))return new Response(null,{status:503,headers:{'retry-after':'7200'}});
  const doi=decodeURIComponent(url.pathname.split('/works/')[1]);
  return Response.json({status:'ok','message-type':'work',message:{DOI:doi,title:['Fictional Crossref publication'],type:'journal-article',author:[{family:'Example',given:'Fictional'}],published:{'date-parts':[[2026]]},'container-title':['Fictional Journal'],'updated-by':[{type:'retraction',DOI:'10.1234/fictional-notice',source:'publisher'}]}},{headers:{'cache-control':'no-store'}});
 }
 return Response.json({hitCount:1,resultList:{result:[{source:'MED',id:'9876543',title:'Fictional shoulder research'}]}});
};
async function send(index,path,method='GET',data,extra={}){
 const headers={origin,'sec-fetch-site':'same-origin',cookie:[...jars[index]].map(([k,v])=>k+'='+v).join(';'),...extra};let body;
 if(data){headers['content-type']=typeof data==='string'?'application/x-www-form-urlencoded':'application/json';body=typeof data==='string'?data:JSON.stringify(data);}
 const r=await application.fetch(new Request(origin+path,{method,headers,body}),env,{});
 for(const cookie of r.headers.getSetCookie()){const pair=cookie.split(';')[0],at=pair.indexOf('=');jars[index].set(pair.slice(0,at),pair.slice(at+1));}
 return r;
}
try{
 const names=await readdir('drizzle');
 for(let n=0;n<=8;n++){const files=names.filter(f=>f.startsWith(String(n).padStart(4,'0')+'_'));assert.equal(files.length,1);sql.exec(await readFile('drizzle/'+files[0],'utf8'));}
 for(const file of ['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql'])sql.exec(await readFile('drizzle/'+file,'utf8'));
 assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='account_career_preferences'").get().n,0);
 for(const a of accounts){const salt=randomBytes(16),hash=pbkdf2Sync(a.password,salt,100000,32,'sha256'),now=Date.now();
  sql.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
   .run(a.id,a.email,'Fictional premium fixture',a.role,hash.toString('base64url'),salt.toString('base64url'),100000,now,now);
 }
 for(const [role,variant]of Object.entries(record.variants))for(const [file,spec]of Object.entries(variant.modules))assert.equal(digest(await readFile(join(pkg,role,file))),spec.sha256);
 application=(await import(pathToFileURL(join(pkg,'candidate/index.mjs')))).default;
 for(const p of ['/installation.html','/references.js','/information.css','/internal-navigation.js','/api/research']){
  const denied=await application.fetch(new Request(origin+p,{headers:{'oai-authenticated-user-id':'preview-owner','oai-authenticated-user-email':accounts[0].email}}),env,{});
  assert.equal(denied.status,401,'Forged identity must not bypass either sign-in');
 }
 for(const [i,a]of accounts.entries()){
  assert.equal((await send(i,'/__preview/login','POST',new URLSearchParams({password:gate,next:'/'}).toString())).status,303);
  assert.equal((await send(i,'/__preview/account/login','POST',new URLSearchParams({email:a.email,password:a.password,next:'/'}).toString())).status,303);
 }
 for(const [p,spec]of Object.entries(record.overlays)){
  const r=await send(1,p);assert.equal(r.status,200,p);const served=Buffer.from(await r.arrayBuffer());
  if(p==='/index.html'){
   // Existing sealed account adapter inserts this exact script after its guards.
   // Verify stored bytes AND exact transformed response rather than stripping HTML.
   const stored=await readFile(join(pkg,'candidate-assets',p));assert.equal(digest(stored),spec.sha256);
   const html=stored.toString(),script='<script defer src="/owner-account.js"></script>';
   assert.deepEqual(served,Buffer.from(html.includes('</body>')?html.replace('</body>',script+'</body>'):html+script));
  }else assert.equal(digest(served),spec.sha256,p);
  assert.equal((await send(1,p,'HEAD')).status,200,p+' HEAD');
 }
 checks.push(`Both ordinary sign-in layers; five anonymous/forged-identity denials; all ${Object.keys(record.overlays).length} signed-in overlay hashes and HEAD responses.`);
 const query=(provider,term='shoulder',cursor='*')=>send(1,'/api/research','POST',{provider,term,cursor});
 assert.equal((await send(1,'/api/career-preference')).status,503);
 assert.equal((await query('openalex')).status,503);assert.equal((await query('crossref-doi-status','10.1234/fictional')).status,503);assert.equal(calls.length,0);
 assert.equal((await send(1,'/api/research','POST',{term:'shoulder'})).status,200);
 checks.push('Both sign-in layers and all protected overlay assets; defaults keep every optional off; ordinary Europe PMC dispatcher preserved.');
 env.OPENALEX_PILOT='true';env.OPENALEX_REQUIRE_KEY='false';
 const beforeMissing=calls.length;assert.equal((await query('openalex')).status,503);assert.equal(calls.length,beforeMissing);
 env.OPENALEX_API_KEY=fixtureKey;env.CROSSREF_DOI_STATUS='true';
 const a=await query('openalex'),first=await a.json();assert.equal(a.status,200);assert.equal(first.papers.length,7);assert.equal(first.nextCursor,'openalex:2');
 assert.ok(first.papers.every(p=>p.authors.length===8&&p.authorsTruncated&&p.providerOpenAccess));
 const b=await query('openalex','shoulder','openalex:2'),second=await b.json();assert.equal(b.status,200);
 const {mergeOpenAlexPapers}=await import(pathToFileURL(join(pkg,'candidate-assets/research.js')));
 const combined=mergeOpenAlexPapers(first.papers,second.papers);assert.equal(combined.length,14);assert.equal(combined.find(p=>p.id==='https://openalex.org/W1001').retracted,true);
 const noExtra=calls.length;assert.equal((await query('openalex','shoulder','openalex:4')).status,400);assert.equal(calls.length,noExtra);
 const oaBucket='provider:openalex:anonymous:global:v1';
 sql.prepare('UPDATE publication_budgets SET minute_requests=4 WHERE subject_hash=?').run(oaBucket);
 assert.equal((await query('openalex','fictional minute limit')).status,429);assert.equal(calls.length,noExtra);
 sql.prepare('UPDATE publication_budgets SET minute_requests=0,day_requests=40 WHERE subject_hash=?').run(oaBucket);
 assert.equal((await query('openalex','fictional day limit')).status,429);assert.equal(calls.length,noExtra);
 sql.prepare('UPDATE publication_budgets SET minute_requests=2,day_requests=2 WHERE subject_hash=?').run(oaBucket);
 overloads.add('api.openalex.org');const oaFailure=await query('openalex','fictional overload');assert.equal(oaFailure.status,503);assert.equal(oaFailure.headers.get('retry-after'),'7200');
 const afterOaFailure=calls.length,oaFence=await query('openalex','fictional fence');assert.equal(oaFence.status,429);assert.ok(Number(oaFence.headers.get('retry-after'))>=7200);assert.equal(calls.length,afterOaFailure);
 const cr=await query('crossref-doi-status','10.1234/fictional-crossref'),crossref=await cr.json();assert.equal(cr.status,200);assert.equal(crossref.status,'retracted');assert.equal(crossref.metadata.doi,'10.1234/fictional-crossref');
 const afterCr=calls.length;assert.equal((await query('crossref-doi-status','10.1234/fictional-spacing')).status,429);assert.equal(calls.length,afterCr);
 clock+=16001;overloads.add('api.crossref.org');const crFailure=await query('crossref-doi-status','10.1234/fictional-overload');assert.equal(crFailure.status,429);assert.equal(crFailure.headers.get('retry-after'),'7200');
 const afterCrFailure=calls.length,crFence=await query('crossref-doi-status','10.1234/fictional-fence');assert.equal(crFence.status,429);assert.ok(Number(crFence.headers.get('retry-after'))>=7200);assert.equal(calls.length,afterCrFailure);
 sql.prepare('UPDATE publication_budgets SET updated_at=?,day_requests=30 WHERE subject_hash=?').run(clock-15000,'provider:crossref:doi:global:v1');
 assert.equal((await query('crossref-doi-status','10.1234/fictional-daily-limit')).status,429);assert.equal(calls.length,afterCrFailure);
 const {publicationSubject}=await import('../worker/publication-budget.js');
 sql.prepare('UPDATE publication_budgets SET minute_requests=30 WHERE subject_hash=?').run(await publicationSubject(accounts[1].id));
 const shared=await query('openalex','fictional shared cap');assert.equal(shared.status,429);assert.equal((await shared.json()).code,'PUBLICATION_LIMIT_REACHED');assert.equal(calls.length,afterCrFailure);
 assert.ok(!JSON.stringify([first,second,crossref]).includes(fixtureKey));
 checks.push('Actual assembled provider dispatcher with intercepted responses: key required despite false override; bearer only to OpenAlex; no identity/cookie forwarding; dedupe and truncation/OA/retraction metadata; 24-result cursor boundary; 40/day and 4/min OpenAlex, 30/day and 15-second Crossref fences; 7200-second 503 backoffs; shared account budget. No genuine provider connection claimed.');
 // The unchanged approved SQL is applied only to this new in-memory database.
 const schema=await readFile(join(pkg,'schema.sql'));assert.equal(digest(schema),record.optionalFeatures.careerSchemaSHA256);sql.exec(schema.toString());env.CAREER_PREFERENCE_SYNC='true';
 const choice={accountId:accounts[1].id,choice:'advanced',revision:0};assert.equal((await send(1,'/api/career-preference','PUT',choice)).status,200);
 assert.equal((await(await send(1,'/api/career-preference')).json()).choice,'advanced');
 assert.equal((await send(0,'/api/career-preference','PUT',choice)).status,409);assert.equal((await send(1,'/api/career-preference','PUT',choice)).status,409);
 assert.equal((await(await send(1,'/api/account/export')).json()).preferences.careerPathway,'advanced');
 const before=await(await send(1,'/api/workspace')).json(),workspace=validateWorkspace({...emptyWorkspace(),saved:[{id:'MED:9876543',pmid:'9876543',title:'Fictional consolidated continuity'}]});
 assert.equal((await send(1,'/api/workspace','PUT',{accountId:accounts[1].id,workspace,revision:before.revision,doiWorkspaceVersion:1,learningSourceVersion:1})).status,200);
 const stored=await(await send(1,'/api/workspace')).json();
 const beforeFloor=calls.length;application=(await import(pathToFileURL(join(pkg,'rollback/index.mjs')))).default;
 assert.equal((await query('openalex')).status,503);assert.equal((await query('crossref-doi-status','10.1234/fictional')).status,503);assert.equal((await send(1,'/api/career-preference')).status,503);assert.equal(calls.length,beforeFloor);
 const expectedFloor=structuredClone(stored);delete expectedFloor.account.careerPreferences;
 assert.deepEqual(await(await send(1,'/api/workspace')).json(),expectedFloor);
 const exported=await(await send(1,'/api/account/export')).json();assert.deepEqual(exported.workspace,workspace);assert.equal(exported.preferences.careerPathway,'advanced');assert.ok(!JSON.stringify(exported).includes(fixtureKey));
 checks.push('New candidate entry with unchanged approved local schema: one fictional career choice; foreign/stale writes refused. New floor pins every optional off even with true flags while preserving same-SQLite workspace and career export. No closed hosted pilot repeated.');
 const proof={date:'2026-12-12',kind:'provider-career-capable-exact-module-local',releaseRecordSHA256:digest(await readFile(join(pkg,'release.json'))),source:record.source,checks,overlaysVerified:Object.keys(record.overlays).length,interceptedFictionalRequests:calls.reduce((a,h)=>(a[h]=(a[h]||0)+1,a),{}),realProviderRequests:0,cloudWrites:0,localVerified:true,hostedVerified:false,nativeAcceptance:false,previousCareerApprovalTransferred:false,additionalSpendGBP:0};
 await writeFile(join(pkg,'local-runtime.json'),JSON.stringify(proof,null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify(proof));
}finally{globalThis.fetch=oldFetch;Date.now=oldNow;sql.close();}
