// Actual packaged Workers, synthetic sessions and SQLite only. No network/provider.
import assert from 'node:assert/strict';import {readFile,readdir,writeFile} from 'node:fs/promises';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {DatabaseSync} from 'node:sqlite';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {unzipSync,strFromU8} from 'fflate';
import {createSession} from '../preview/auth.js';import {validateWorkspace,emptyWorkspace} from '../web/workspace-data.js';import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';import {teachingMarkdown} from '../web/teaching.js';import {studyMarkdown} from '../web/study.js';import {sha} from './prepare-r6-hosted-fixture.mjs';
const folder=resolve(process.argv[2]),out=resolve(process.argv[3]),release=JSON.parse(await readFile(join(folder,'release.json')));
const f=JSON.parse(await readFile('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures,origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const db=new DatabaseSync(':memory:');for(const n of (await readdir('drizzle')).filter(n=>n.endsWith('.sql')).sort())db.exec(await readFile('drizzle/'+n,'utf8'));
const DB={prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)||null;},async all(){return {results:db.prepare(sql).all(...args)};},async run(){return db.prepare(sql).run(...args);}};}};}};
const now=Date.now(),tokens={owner:'a'.repeat(43),member:'b'.repeat(43)},ids={owner:'preview-owner',member:'member-fiction'},emails={owner:'owner@example.invalid',member:'member@example.invalid'};
for(const role of ['owner','member']){
 db.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(ids[role],emails[role],'Fictional '+role,role==='owner'?'owner':'member','fixture-only','fixture-only',100000,now,now);
 db.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)').run(createHash('sha256').update(tokens[role]).digest('base64url'),ids[role],now,now+3600000,now);
}
const secret='fictional-in-memory-readiness-secret-not-a-real-credential',gate=await createSession(secret),checks=[],results=[],phaseModules={};let calls=0,networkAttempts=0;const network=globalThis.fetch;globalThis.fetch=async()=>{networkAttempts++;throw Error('Real network is forbidden in this local verifier');};
const env={DB,ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:ids.owner,PREVIEW_PASSWORD:'fictional-preview-password-only',PREVIEW_SESSION_SECRET:secret,PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PLUS_OWNER_EMAILS:Object.values(emails).join(','),PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},ASSETS:{async fetch(req){const path=new URL(req.url).pathname==='/'?'/index.html':new URL(req.url).pathname;const b=await readFile(join(folder,'full-assets',path));return new Response(req.method==='HEAD'?null:b);}}};
for(const phase of ['candidate','rollback']){for(const [name,spec]of Object.entries(release.variants[phase].modules))assert.equal(sha(await readFile(join(folder,phase,name))),spec.sha256);phaseModules[phase]=(await import(pathToFileURL(join(folder,phase,'index.mjs')))).default;}
let phase='candidate';
const seed=(w,role='owner',revision=1)=>{db.prepare('INSERT INTO workspaces VALUES(?,?,?,?) ON CONFLICT(owner_id) DO UPDATE SET data=excluded.data,revision=excluded.revision,updated_at=excluded.updated_at').run(ids[role],JSON.stringify(w),revision,f.frozenTimes.time);};
const stored=(role='owner')=>db.prepare('SELECT data,revision FROM workspaces WHERE owner_id=?').get(ids[role]);
const call=async(path='/api/workspace',body,role='owner',extra={})=>{calls++;const headers={origin,'content-type':'application/json',...(role?{cookie:'__Host-psk_preview='+gate+'; __Host-psk_account='+tokens[role]}:{}),...extra};return phaseModules[phase].fetch(new Request(origin+path,{method:body===undefined?'GET':'PUT',headers,...(body===undefined?{}:{body:JSON.stringify({accountId:ids[role]||'preview-owner',doiWorkspaceVersion:1,learningSourceVersion:1,...body})})}),env,{});};
const check=(name)=>checks.push({name,result:'passed'});
try{
 // Four transitions on the same DB. Typed DOI pairs already exist; creation stays off.
 const w=validateWorkspace({...f.base,appraisals:[f.appraisals.medA,f.appraisals.doiA],reflections:[f.linkedReflection]});
 w.saved.find(p=>p.id===f.papers.medA.id).retracted=true;w.saved.find(p=>p.id===f.papers.doiA.id).retracted=true;
 seed(w);seed(validateWorkspace(f.base),'member');
 for(const nextPhase of ['candidate','rollback','candidate','rollback']){
  phase=nextPhase;const read=await call();assert.equal(read.status,200);const state=await read.json();
  const edit=structuredClone(state.workspace);edit.saved=edit.saved.filter(p=>![f.papers.medA.id,f.papers.doiA.id].includes(p.id));edit.appraisals=[];
  for(const source of edit.teachingPlans[0].sources)source.retracted=false;
  for(const card of edit.studySets[0].cards){card.source.retracted=false;card.answer+=' An ordinary edit.';}
  const response=await call('/api/workspace',{workspace:edit,revision:state.revision});assert.equal(response.status,200);
  const saved=(await (await call()).json()).workspace;
  for(const [id,selector]of [[f.papers.medA.id,s=>s.pmid===f.papers.medA.pmid],[f.papers.doiA.id,s=>s.paperId===f.papers.doiA.id]]){
   assert.equal(saved.teachingPlans[0].sources.find(selector).retracted,true,id);assert.equal(saved.studySets[0].cards.find(c=>selector(c.source)).source.retracted,true,id);
  }
  assert.equal(saved.teachingPlans[0].sources.find(s=>s.paperId===f.papers.doiB.id).retracted,false);
  assert.equal(saved.teachingPlans[0].sources.find(s=>s.pmid===f.papers.medB.pmid).retracted,false);
  assert.equal(saved.reflections[0].sourceRetracted,true);
  assert.match(teachingMarkdown(saved.teachingPlans[0]),/marked as retracted/);assert.match(studyMarkdown(saved.studySets[0]),/marked as retracted/);
  assert.deepEqual(parseWorkspaceBackup(workspaceBackup(saved)),saved);
  results.push({phase,revision:stored().revision,medWarning:true,doiWarning:true,producersRemoved:true,normalEdit:true});
 }
 check('candidate → rollback → candidate → rollback preserves MED/DOI warnings after producer removal and subsequent edits/exports');
 const retained=JSON.parse(stored().data);
 for(const role of ['candidate','rollback']){const renderer=await import(pathToFileURL(join(folder,role+'-assets/portfolio-exports.js')));for(const [kind,item]of [['teaching',retained.teachingPlans[0]],['revision',retained.studySets[0]]]){const xml=strFromU8(unzipSync(await renderer.learningWord(kind,item))['word/document.xml']),dir=mkdtempSync(join(tmpdir(),'psk-readiness-pdf-'));try{const file=join(dir,'fictional.pdf');writeFileSync(file,await renderer.learningPDF(kind,item));const pdf=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});for(const text of [xml,pdf]){assert.match(text,/marked as retracted/i);assert.match(text,/psk-fiction-a/);assert.match(text,/Reading basis not recorded/i);assert.match(text,/Aster task observation/);}}finally{rmSync(dir,{recursive:true,force:true});}}check(role+': actual packaged renderer DOCX/PDF retains MED/DOI warnings, source identities and reading basis');}
 const member=(await (await call(undefined,undefined,'member')).json()).workspace;assert.equal(member.teachingPlans[0].sources[0].retracted,false);check('same identifiers in another account do not inherit warnings');
 for(const p of ['candidate','rollback']){
  phase=p;
  const bound=validateWorkspace({...f.base,appraisals:[{...f.appraisals.medA,sourceRetracted:true}],reflections:[{...f.linkedReflection,sourceRetracted:true}]});seed(bound);
  const reattached=structuredClone(bound);reattached.appraisals=[{...f.appraisals.medB,id:f.appraisals.medA.id,sourceRetracted:false}];reattached.reflections[0]={...reattached.reflections[0],paperId:f.papers.medB.id,sourceRetracted:false};
  assert.equal((await call('/api/workspace',{workspace:reattached,revision:1})).status,200);const cleanSource=JSON.parse(stored().data);assert.equal(cleanSource.appraisals[0].sourceRetracted,false);assert.equal(cleanSource.reflections[0].sourceRetracted,undefined);check(p+': reusing record IDs for another canonical publication does not transfer its warning');
  seed(retained);const prior=stored(),state=JSON.parse(prior.data),revision=prior.revision;
  const changed=structuredClone(state);changed.studySets[0].cards[0].source=structuredClone(f.sourceSnapshots.medB);
  assert.equal((await call('/api/workspace',{workspace:changed,revision})).status,200);assert.equal(JSON.parse(stored().data).studySets[0].cards[0].source.retracted,false);
  const before=stored();
  assert.equal((await call('/api/workspace',{workspace:state,revision})).status,409);assert.deepEqual(stored(),before);
  assert.equal((await call('/api/workspace',{workspace:state,revision:before.revision,accountId:ids.member})).status,409);assert.deepEqual(stored(),before);
  for(const path of ['/api/workspace','/app.js','/workspace-capacity.js'])assert.equal((await call(path,undefined,null,{'oai-authenticated-user-id':ids.owner,'oai-authenticated-user-email':emails.owner})).status,401);
  const invalid=structuredClone(state);invalid.teachingPlans[0].sources[0].paperId=f.papers.doiA.id;
  assert.equal((await call('/api/workspace',{workspace:invalid,revision:before.revision})).status,400);
  const newDOI=structuredClone(state);newDOI.saved.push({...f.papers.doiA,id:'DOI:10.5555/new-held',doi:'10.5555/new-held'});
  assert.equal((await (await call('/api/workspace',{workspace:newDOI,revision:before.revision})).json()).code,'DOI_WORKSPACE_PAUSED');
  const newPair=structuredClone(state);newPair.studySets[0].cards.push({...newPair.studySets[0].cards[2],id:'new-typed-pair'});
  assert.equal((await (await call('/api/workspace',{workspace:newPair,revision:before.revision})).json()).code,'LEARNING_SOURCE_CREATION_PAUSED');
  assert.deepEqual(stored(),before);check(p+': source changes, stale/account guards, anonymous/forged denial, canonical validation and DOI creation gates');
  seed({saved:[],reflections:[]});const legacy=await call();assert.equal(legacy.status,200);
  const fresh=validateWorkspace({...emptyWorkspace(),saved:[f.papers.medB],studySets:[{...f.base.studySets[0],cards:[f.base.studySets[0].cards[1]]}]});
  assert.equal((await call('/api/workspace',{workspace:fresh,revision:1})).status,200);
  const exported=await call('/api/account/export');assert.equal(exported.status,200);assert.deepEqual((await exported.json()).workspace,JSON.parse(stored().data));check(p+': legacy rows, newly created MED records and sealed account export');
  assert.equal((await call('/api/learning/unit/interpreting-results')).status,200);
  const free={...env,PLUS_OWNER_EMAILS:''},headers={cookie:'__Host-psk_preview='+gate+'; __Host-psk_account='+tokens.member};
  assert.equal((await phaseModules[p].fetch(new Request(origin+'/api/learning/unit/interpreting-results',{headers}),free,{})).status,403);check(p+': educational content remains gated by server membership');
  for(const [path,spec]of Object.entries(release.variants[p].overlays)){
   const response=await call(path);assert.equal(response.status,200,path);let body=Buffer.from(await response.arrayBuffer());
   if(path==='/index.html')body=Buffer.from(body.toString().replace('<script defer src="/owner-account.js"></script>',''));
   assert.equal(sha(body),spec.sha256,path);
  }
  check(p+': every protected effective overlay matches its sealed successor hash');
 }
 assert.equal(networkAttempts,0);await writeFile(out,JSON.stringify({kind:'local-packaged-candidate-compatible-rollback',date:'2026-12-15',releaseSHA256:sha(await readFile(join(folder,'release.json'))),moduleSets:Object.fromEntries(Object.entries(release.variants).map(([r,v])=>[r,v.moduleSetSHA256])),checks,transitions:results,localWorkerInvocations:calls,realNetworkAttempts:networkAttempts,hosted:false,physicalDevice:false,originalR6Modified:false},null,2)+'\n');console.log(JSON.stringify({passed:checks.length,localCalls:calls,realNetworkAttempts:networkAttempts}));
}finally{globalThis.fetch=network;db.close();}
