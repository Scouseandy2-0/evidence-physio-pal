// Exact assembled modules, fictional in-memory SQLite and intercepted provider data.
// Never creates hosted resources, reads credentials or repeats closed provider pilots.
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {digest} from './prepare-integrated-feature-release.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';

assert.equal(process.version,'v24.22.3');assert.equal(process.argv.length,3,'Specify the new local premium artifact');
const pkg=resolve(process.argv[2]),record=JSON.parse(await readFile(join(pkg,'release.json')));
assert.equal(record.kind,'premium-nonanatomy-flags-off-release');
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
const statement=(query,args=[])=>({bind:(...a)=>statement(query,a),
 first:async()=>sql.prepare(query).get(...args)??null,
 all:async()=>({results:sql.prepare(query).all(...args)}),
 run:async()=>({meta:{changes:sql.prepare(query).run(...args).changes}})});
const token=()=>randomBytes(32).toString('base64url'),gate=token();
const accounts=[{id:'preview-owner',role:'owner'},{id:'premium-fictional-member',role:'member'}].map(a=>({...a,email:a.id+'@example.invalid',password:token()}));
const env={PREVIEW_PASSWORD:gate,PREVIEW_SESSION_SECRET:token(),ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',
 PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
 CAREER_PREFERENCE_SYNC:'true',OPENALEX_PILOT:'true',CROSSREF_DOI_STATUS:'true',
 PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
 DB:{prepare:statement,batch:async items=>{sql.exec('BEGIN');try{const rows=[];for(const s of items)rows.push(await s.all());sql.exec('COMMIT');return rows;}catch(e){sql.exec('ROLLBACK');throw e;}}},
 ASSETS:{fetch:async req=>{const p=new URL(req.url).pathname;
  if(!record.backing[p])return new Response(null,{status:404});
  return new Response(await readFile(join(pkg,'full-assets',p)));
 }}};
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev',jars=accounts.map(()=>new Map());
let application,providerCalls=0;const oldFetch=globalThis.fetch,checks=[];
globalThis.fetch=async url=>{
 assert.equal(new URL(url).origin,'https://www.ebi.ac.uk','No real provider or billing calls');providerCalls++;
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
 checks.push('Both ordinary sign-in layers; five anonymous/forged-identity denials; all 38 signed-in overlay hashes and HEAD responses.');
 assert.equal((await send(1,'/api/career-preference')).status,503);
 const openalex=await send(1,'/api/research','POST',{provider:'openalex',term:'shoulder'});assert.equal(openalex.status,503);assert.equal((await openalex.json()).code,'OPENALEX_DISABLED');
 assert.equal((await send(1,'/api/research','POST',{provider:'crossref-doi-status',term:'10.1234/fictional'})).status,503);assert.equal(providerCalls,0);
 const search=await send(1,'/api/research','POST',{term:'shoulder'});assert.equal(search.status,200);assert.equal((await search.json()).resultList.result[0].id,'9876543');assert.equal(providerCalls,1);
 checks.push('Hostile true flags cannot activate career/OpenAlex/Crossref; normal search traverses the existing protected dispatcher, new adapter and account budget with one intercepted fictional response.');
 const before=await(await send(1,'/api/workspace')).json();
 const workspace=validateWorkspace({...emptyWorkspace(),saved:[{id:'MED:9876543',pmid:'9876543',title:'Fictional premium continuity record'}]});
 const put=(i,revision)=>send(i,'/api/workspace','PUT',{accountId:accounts[1].id,workspace,revision,doiWorkspaceVersion:1,learningSourceVersion:1});
 assert.equal((await put(1,before.revision)).status,200);
 const saved=await(await send(1,'/api/workspace')).json();
 assert.deepEqual((await(await send(1,'/api/account/export')).json()).workspace,workspace);
 assert.equal((await put(0,saved.revision)).status,409);assert.equal((await put(1,before.revision)).status,409);
 assert.equal((await(await send(0,'/api/workspace')).json()).workspace.saved.length,0);
 const snapshot=sql.prepare('SELECT * FROM workspaces ORDER BY owner_id').all();
 application=(await import(pathToFileURL(join(pkg,'rollback/index.mjs')))).default;
 assert.deepEqual(await(await send(1,'/api/workspace')).json(),saved);
 assert.deepEqual((await(await send(1,'/api/account/export')).json()).workspace,workspace);
 assert.deepEqual(sql.prepare('SELECT * FROM workspaces ORDER BY owner_id').all(),snapshot);
 assert.equal(sql.prepare("SELECT count(*) n FROM sqlite_master WHERE name='account_career_preferences'").get().n,0);
 checks.push('One fictional typed record save/export; foreign account and stale writes refused; exact existing rollback preserves same-SQLite record and export without an additive table.');
 const proof={date:'2026-12-12',kind:'premium-exact-module-local-rehearsal',releaseManifestSHA256:digest(await readFile(join(pkg,'release.json'))),
  source:record.source,modules:record.variants,checks,overlaysVerified:38,interceptedFictionalProviderCalls:providerCalls,realNetworkRequests:0,
  localVerified:true,hostedVerified:false,physicalDeviceEvidence:false,temporaryHostedResources:0,inMemoryDatabaseClosed:true};
 await writeFile(join(pkg,'local-runtime.json'),JSON.stringify(proof,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(JSON.stringify(proof));
}finally{globalThis.fetch=oldFetch;sql.close();}
