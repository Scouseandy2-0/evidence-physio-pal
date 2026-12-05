// Local Workerd regression for the exact two-route protected backend overlay.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomBytes,randomUUID,pbkdf2Sync} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {sha256} from './protected-preview-release.mjs';
import {DatabaseSync} from 'node:sqlite';
import {prepareProtectedResearchBackend} from './prepare-protected-research-backend.mjs';
import {emptyWorkspace} from '../web/workspace-data.js';
import {openAlexDOIPaper} from '../web/research.js';
import {newAppraisal,reflectionFromAppraisal} from '../web/appraisal.js';
const require=createRequire(import.meta.url);
async function writeStagePackage(folder){
 const {writeFile}=await import('node:fs/promises');
 await writeFile(join(folder,'assets','package.json'),'{"type":"module"}',{mode:0o600,flag:'wx'});
}
const {Miniflare}=require(process.env.SIDEKICK_MINIFLARE||'miniflare');
const temporary=await mkdtemp(join(tmpdir(),'psk-protected-research-'));
const folder=join(temporary,'artifacts');
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const key='fictional-research-key-for-local-test', user='fixture@example.invalid';
const gate='fictional-gate-secret', password='fictional-owner-password', salt=Buffer.alloc(16,2);
const sessionSecret=randomBytes(32).toString('hex'), cookieJar=new Map();
const id=randomUUID(), paths=await readdir('drizzle');
const events=[], artifacts=new Map(), incumbentAssets=new Map();
const browser=process.argv.includes('--browser');
const flagsOff=browser?'research-flags-off.mjs':'backend-flags-off.mjs';
const localActive=browser?'DO-NOT-DEPLOY-research-active-fixture.mjs':'DO-NOT-DEPLOY-active-local-fixture.mjs';
let providerMode='ok', mf, resultCount=0;

function options(file,localFixture=false){
 return {modules:true,script:artifacts.get(file),compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],
  d1Databases:{DB:id},d1Persist:join(temporary,'db'),
  ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'511114',simple:{limit:100,period:60}}},
  serviceBindings:{ASSETS:request=>{
   const name=new URL(request.url).pathname.slice(1);
   if(incumbentAssets.has(name))return new Response(incumbentAssets.get(name),{headers:{'content-type':'text/javascript; charset=utf-8'}});
   return new Response('<html><body>Fictional preview</body></html>',{headers:{'content-type':'text/html'}});
  }},
  outboundService:request=>{
   const u=new URL(request.url);
   events.push(u.hostname);
   if(u.hostname==='api.openalex.org'){
    assert.equal(u.pathname,'/works');
    assert.equal(request.headers.get('authorization'),'Bearer '+key);
    assert.ok(!u.searchParams.has('api_key')&&!u.href.includes(key));
    if(providerMode==='denied')return new Response('not usable',{status:403});
    return Response.json({results:[{id:'https://openalex.org/W1234',title:'Fictional paper',
      ids:{pmid:'https://pubmed.ncbi.nlm.nih.gov/123/'},doi:'https://doi.org/10.1234/work'}]},{headers:{'cache-control':'no-store'}});
   }
   if(u.hostname==='www.ebi.ac.uk')return Response.json({hitCount:1,resultList:{result:[{id:'123',source:'MED',pmid:'123',title:'Fictional Europe PMC paper',pubYear:'2020'}]}});
   throw Error('Unexpected outbound call in local fixture');
  },
  bindings:{ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
    PREVIEW_SESSION_SECRET:sessionSecret,PREVIEW_PASSWORD:gate,OPENALEX_API_KEY:key,
    ...(localFixture?{PSK_RESEARCH_LOCAL_FIXTURE:'fictional-local-only'}:{})}};
}
const cookie=()=>[...cookieJar].map(pair=>pair.join('=')).join('; ');
async function request(path,{method='GET',data,anonymous=false,form=false,headers={}}={}){
 const r=await mf.dispatchFetch(origin+path,{method,redirect:'manual',headers:{origin,'sec-fetch-site':'same-origin',
  accept:form?'text/html':'application/json','cf-connecting-ip':'192.0.2.81',...(anonymous?{}:{cookie:cookie()}),
  ...(data?{'content-type':form?'application/x-www-form-urlencoded':'application/json'}:{}),...headers},
  ...(data?{body:form?new URLSearchParams(data).toString():JSON.stringify(data)}:{})});
 for(const raw of r.headers.getSetCookie()){const [pair]=raw.split(';'),at=pair.indexOf('=');cookieJar.set(pair.slice(0,at),pair.slice(at+1));}
 return r;
}
const status=async(p,opts,expected)=>{const r=await request(p,opts);assert.equal(r.status,expected);resultCount++;return r;};
const open=(term,provider='openalex')=>({method:'POST',data:{provider,term}});
const write=(workspace,revision,modern=true)=>({method:'PUT',data:{workspace,revision,...(modern?{doiWorkspaceVersion:1}:{})}});
const read=async()=>(await status('/api/workspace',{},200)).json();
try{
 const receipt=browser?await (await import('./prepare-protected-research-browser.mjs')).prepareProtectedResearchBrowser(folder)
   :await prepareProtectedResearchBackend(folder);
 if(browser)for(const name of Object.keys(receipt.assets))
   incumbentAssets.set(name,await readFile(join(folder,'incumbent-assets',name)));
 for(const file of [flagsOff,localActive])artifacts.set(file,await readFile(join(folder,file),'utf8'));
 mf=new Miniflare(options(flagsOff));
 const sqlite=new DatabaseSync(':memory:');
 for(const file of paths.filter(x=>x.endsWith('.sql')&&!/^0009|^0012/.test(x)).sort()) sqlite.exec(await readFile('drizzle/'+file,'utf8'));
 const db=await mf.getD1Database('DB');
 for(const {sql} of sqlite.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all()) await db.prepare(sql).run();
 sqlite.close();
 const schema=async()=>JSON.stringify((await (await mf.getD1Database('DB')).prepare("SELECT name,type,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all()).results);
 const beforeSchema=await schema(), now=Date.now();
 await db.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES('preview-owner',?,'Fiction','owner',?,?,100000,'fictional-recovery-hash',?,?)")
  .bind(user,pbkdf2Sync(password,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),now,now).run();
 await status('/api/research',{...open('PMID:123'),anonymous:true,headers:{'oai-authenticated-user-id':'preview-owner','oai-authenticated-user-email':user}},401);
 await status('/api/workspace',{anonymous:true,headers:{'oai-authenticated-user-id':'preview-owner','oai-authenticated-user-email':user}},401);
 if(browser)for(const name of incumbentAssets.keys())await status('/'+name,{anonymous:true},401);
 await status('/__preview/login',{method:'POST',form:true,data:{password:gate,next:'/'}},303);
 await status('/api/workspace',{},401);
 await status('/__preview/account/login',{method:'POST',form:true,data:{email:user,password,next:'/'}},303);
 assert.equal((await read()).account.id,'preview-owner');
 if(browser) for(const [name,asset] of Object.entries(receipt.assets)){
   const served=await status('/'+name,{},200);
   const bytes=Buffer.from(await served.arrayBuffer());
   assert.equal(sha256(bytes),asset.after,'Wrong signed-in asset '+name);
   assert.equal(bytes.length,asset.afterBytes);
 }
 assert.equal((await (await status('/api/research',open('PMID:123'),503)).json()).code,'OPENALEX_DISABLED');
 const old={...emptyWorkspace(),saved:[{id:'MED:123',pmid:'123',title:'Existing fictional PubMed paper'}]};
 await status('/api/workspace',write(old,0,false),200);
 const before=await read();
 await mf.setOptions(options(localActive));
 await status('/api/workspace',{},503);
 await mf.setOptions(options(localActive,true));
 assert.deepEqual(await read(),before);
 const success=await (await status('/api/research',open('PMID:123'),200)).json();
 assert.equal(success.papers[0].pmid,'123'); assert.equal(success.doiWorkspace,true);
 providerMode='denied';
 const failed=await (await status('/api/research',open('PMID:125'),503)).json();
 assert.equal(failed.code,'OPENALEX_UPSTREAM_AUTH_403_NON_JSON');
 assert.equal(events.length,2,'provider was called once per explicit lookup only');
 const primary=await (await status('/api/research',{method:'POST',data:{term:'PMID:123'}},200)).json();
 assert.equal(primary.resultList.result[0].pmid,'123');
 assert.equal(events.at(-1),'www.ebi.ac.uk');
 const count=()=>events.filter(host=>host==='api.openalex.org').length;
 await status('/api/research',open('PMID:126'),503);
 await status('/api/research',open('PMID:127'),503);
 assert.equal((await (await status('/api/research',open('PMID:128'),429)).json()).code,'OPENALEX_APP_LIMIT');
 assert.equal(count(),4);
 // Setup synthetic end-of-day quota without burning provider requests.
 const localDB=await mf.getD1Database('DB');
 await localDB.prepare("UPDATE publication_budgets SET day_requests=40, minute_started_at=0 WHERE subject_hash='provider:openalex:anonymous:global:v1'").run();
 assert.equal((await (await status('/api/research',open('PMID:129'),429)).json()).code,'OPENALEX_APP_LIMIT');
 assert.equal(count(),4);

 const paper=openAlexDOIPaper({id:'https://openalex.org/W1234',title:'Fictional DOI reference',doi:'10.1234/work'});
 const appraisal={...newAppraisal(paper,'fixture-appraisal'),basis:'abstract',findings:'Fictional findings',nextStep:'Compare a second source'};
 const reflection={...reflectionFromAppraisal(appraisal),id:'fixture-reflection',date:'2026-12-05',minutes:15};
 const mixed={...before.workspace,saved:[...before.workspace.saved,paper],appraisals:[appraisal],reflections:[reflection]};
 await status('/api/workspace',write(mixed,before.revision),200);
 const saved=await read();
 await mf.setOptions(options(flagsOff));
 assert.deepEqual(await read(),saved);
 assert.equal((await (await status('/api/workspace',write(before.workspace,saved.revision,false),409)).json()).code,'DOI_CLIENT_RELOAD');
 const extra=structuredClone(saved.workspace);
 extra.saved.push({...paper,id:'DOI:10.1234/extra',doi:'10.1234/extra'});
 assert.equal((await (await status('/api/workspace',write(extra,saved.revision),409)).json()).code,'DOI_WORKSPACE_PAUSED');
 const edited=structuredClone(saved.workspace);edited.reflections[0].outcome='Fictional follow-up';
 await status('/api/workspace',write(edited,saved.revision),200);
 const changed=await read();
 assert.deepEqual(changed.workspace.saved,saved.workspace.saved);
 assert.equal(changed.workspace.reflections[0].outcome,'Fictional follow-up');
 assert.equal(await schema(),beforeSchema);
 await status('/api/billing/checkout',{method:'POST',data:{}},503);
 if(browser){
  const {build}=await import('esbuild');
  // Its direct import/export graph must still compile without copying the
  // development app wholesale. Only the verified overlay is substituted.
  await build({entryPoints:['web/app.js'],bundle:true,write:false,format:'esm',platform:'browser',plugins:[{name:'verify-scoped-assets',
   setup(b){b.onLoad({filter:/\/web\/[^/]+\.js$/},async({path})=>{
    const name=path.split('/').at(-1);
    if(!receipt.assets[name])return;
    return {contents:await readFile(join(folder,'assets',name),'utf8'),loader:'js'};
   });}}]});
  await writeStagePackage(folder);
  const assets=join(folder,'assets');
  const {identifyPaper}=await import(pathToFileURL(join(assets,'research.js')));
  assert.deepEqual(identifyPaper('https://doi.org/10.1234/work'),{kind:'DOI',value:'10.1234/work'});
  const {validateWorkspace}=await import(pathToFileURL(join(assets,'workspace-data.js')));
  const model=validateWorkspace(changed.workspace);
  assert.equal(model.saved.at(-1).doi,'10.1234/work');
  const evidence={...model,reflections:[...model.reflections,{id:'excluded',title:'EXCLUDED-QA-RECORD',date:'2020-01-01',minutes:19,kind:'Other',learning:'Fictional old record'}]};
  const {portfolioSections,portfolioPDF,portfolioWord}=await import(pathToFileURL(join(assets,'portfolio-exports.js')));
  const date=new Date('2026-12-06T12:00:00Z'), filter={from:'2026-12-01'};
  const sections=portfolioSections(evidence,filter,date);
  assert.ok(sections.some(x=>x.url==='https://doi.org/10.1234/work'));
  assert.ok(!sections.some(x=>String(x.text).includes('EXCLUDED-QA-RECORD')));
  const pdf=Buffer.from(await portfolioPDF(evidence,filter,date)).toString('latin1');
  assert.match(pdf,/^%PDF-/);
  assert.ok(pdf.includes('https://doi.org/10.1234/work'));
  const {unzipSync,strFromU8}=await import('fflate');
  const doc=unzipSync(await portfolioWord(evidence,filter,date));
  assert.match(strFromU8(doc['word/document.xml']),/Fictional follow-up/);
  assert.ok(!strFromU8(doc['word/document.xml']).includes('EXCLUDED-QA-RECORD'));
  assert.ok(strFromU8(doc['word/_rels/document.xml.rels']).includes('https://doi.org/10.1234/work'));
 }
 console.log(JSON.stringify({scope:browser?'exact joined Worker and browser, local Workerd, fake provider and fictional D1':'exact incumbent-derived backend, local Workerd only, fake provider and fictional D1',browserAssetsAndExports:browser,httpChecks:resultCount,existingPasswordSignIn:true,normalSearchFallback:true,minuteAndDayQuotas:true,compatibleRollback:true,noSchemaChange:true,deployed:false}));
}finally{await mf?.dispose();await rm(temporary,{recursive:true,force:true});}
