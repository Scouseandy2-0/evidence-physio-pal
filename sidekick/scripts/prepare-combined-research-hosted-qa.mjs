// Builds a no-route fixture plus a protected workers.dev fixture for the exact
// flags-off package. No network, credentials from the main app, or mutations.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {loadPinnedProtectedResearch} from './load-pinned-protected-research.mjs';
import {sha256} from './protected-preview-release.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {openAlexDOIPaper} from '../web/research.js';
import {newAppraisal,reflectionFromAppraisal} from '../web/appraisal.js';

const [fixtureArg,workArg,mode]=process.argv.slice(2);
assert.ok(fixtureArg&&workArg&&(mode===undefined||mode==='--launch-review')&&process.argv.length<6);
const fixture=resolve(fixtureArg),work=resolve(workArg);
const read=async(dir,file)=>JSON.parse(await readFile(join(dir,file),'utf8'));
const f=await read(fixture,'fixture.json'), dark=await read(fixture,'dark.json');
const app=await read(process.cwd(),'wrangler.jsonc');
assert.match(f.name,/^physiosidekick-research-qa-[a-f0-9]{16}$/);
assert.equal(f.database,f.name+'-db');
assert.equal(dark.name,f.name);
assert.equal(dark.account_id,'671951196d158c64338d275cbf853653');
assert.equal(dark.workers_dev,false);
assert.equal(dark.preview_urls,false);
assert.equal(dark.d1_databases?.length,1);
const db=dark.d1_databases[0];
assert.equal(db.binding,'DB');
assert.equal(db.database_name,f.database);
assert.match(db.database_id,/^[0-9a-f-]{36}$/);
assert.ok(app.d1_databases.every(value=>value.database_id!==db.database_id));
const host='https://'+f.name+'.theconfidentphysio.workers.dev';
assert.equal((await readFile(join(fixture,'verified-origin'),'utf8')).trim(),host);
const secrets=await read(fixture,'secrets.json');
assert.deepEqual(Object.keys(secrets).sort(),['PREVIEW_PASSWORD','PREVIEW_SESSION_SECRET']);
for(const value of Object.values(secrets))assert.match(value,/^[A-Za-z0-9_-]{43}$/);
await mkdir(work,{mode:0o700});
const {receipt:release,code:research,assets:incumbentAssets}=await loadPinnedProtectedResearch();
let code=research;
assert.equal(sha256(research),'e3a56aad4af6d90934ae96fee8ce05d248eca072c6a9a4d7dea105b96fdaaf42');
if(mode){
 const stage=join(work,'launch-stage');
 execFileSync(process.execPath,['scripts/prepare-protected-launch-review.mjs',stage,'--pinned'],{stdio:'pipe'});
 code=await readFile(join(stage,'non-anatomy-launch-review.mjs'));
 assert.equal(sha256(code),'5bfd5668ad6871337e853b6a7c263565d5fa97d96a7eceb5c97854c4286302db');
 const next=await read(stage,'manifest.json');
 const dashboard=await read('release/dashboard-review-2026-12-05','manifest.json');
 const appPolicy=await read(stage,'app-policy.json');
 assert.equal(appPolicy.after,next.asset.after);
 release.assets['app.js']={...release.assets['app.js'],after:appPolicy.after,afterBytes:appPolicy.afterBytes};
 for(const name of ['portfolio.js','paper-details.js']){
  assert.equal(dashboard.assets[name].before,release.assets[name].after);
  release.assets[name]={...release.assets[name],after:dashboard.assets[name].after,afterBytes:dashboard.assets[name].afterBytes};
 }
 release.bundles['research-flags-off.mjs']={bytes:code.length,sha256:sha256(code)};
 release.reviewScope='non-anatomy-launch-review';
}
const releaseFolder=join(work,'release');
await mkdir(releaseFolder,{mode:0o700});
await writeFile(join(releaseFolder,'receipt.json'),JSON.stringify(release),{mode:0o600,flag:'wx'});
const moduleDir=join(work,'modules');
await mkdir(moduleDir,{mode:0o700});
assert.equal(sha256(code),release.bundles['research-flags-off.mjs'].sha256);
await writeFile(join(moduleDir,'candidate.mjs'),code,{mode:0o600,flag:'wx'});
const files=Object.keys(release.assets).map(name=>'/'+name);
// This wrapper never fetches the existing preview. It calls the exact
// module with its expected origin in memory, with a strict fixture route list.
const entry=`import candidate from './candidate.mjs';
const fixture=${JSON.stringify(host)};
const canonical='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const assets=new Set(${JSON.stringify(files)});
const rules={
 '/api/workspace':['GET','PUT'], '/api/research':['POST'], '/api/billing/checkout':['POST'],
 '/__preview/login':['GET','POST'], '/__preview/account/login':['GET','POST'], '/':['GET']
};
function denied(){return new Response(null,{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow','x-psk-qa-404':'adapter'}});}
export default {async fetch(request,env,ctx){
 const pathname=new URL(request.url);
 if(pathname.origin!==fixture || pathname.search || !((assets.has(pathname.pathname)&&request.method==='GET')||
   (Object.hasOwn(rules,pathname.pathname)&&rules[pathname.pathname].includes(request.method))))return denied();
 const headers=new Headers(request.headers);
 if(headers.get('origin')===fixture)headers.set('origin',canonical);
 const mapped=new Request(new URL(pathname.pathname,canonical),{method:request.method,headers,
   body:request.body,redirect:'manual'});
 const response=await candidate.fetch(mapped,env,ctx);
 const out=new Headers(response.headers);
 if(response.status===404)out.set('x-psk-qa-404','candidate');
 const loc=out.get('location');
 if(loc&&loc.startsWith(canonical+'/'))out.set('location',fixture+loc.slice(canonical.length));
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
}};`;
const secretData={PREVIEW_PASSWORD:randomBytes(32).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url')};
const pwd=randomBytes(24).toString('base64url'),salt=randomBytes(16),email='fictional-combined-'+randomBytes(8).toString('hex')+'@example.invalid';
const owner='preview-owner', now=Date.now();
const p=openAlexDOIPaper({id:'https://openalex.org/W1234',title:'Fictional DOI delivery fixture',doi:'10.1234/qa-only'});
const a={...newAppraisal(p,'fixture-combined-appraisal'),basis:'abstract',findings:'Fictional appraisal',nextStep:'Compare another public study'};
const reflection={...reflectionFromAppraisal(a),id:'fixture-combined-reflection',date:'2026-12-05',minutes:25,outcome:'Fictional follow-up'};
const excluded={id:'fixture-excluded',title:'EXCLUDED-FICTIONAL-RECORD',date:'2020-01-01',minutes:20,kind:'Other',learning:'Excluded notes',action:'Review the fictional record later'};
const workspace=validateWorkspace({...emptyWorkspace(),saved:[p],appraisals:[a],reflections:[reflection,excluded]});
const quote=t=>"'"+String(t).replaceAll("'","''")+"'";
const ownerSQL='INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES('+
 [owner,email,'Fictional combined QA','owner',pbkdf2Sync(pwd,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),
  100000,randomBytes(32).toString('base64url'),now,now].map(quote).join(',')+');';
const workSQL='INSERT INTO workspaces (owner_id,data,revision,updated_at) VALUES ('+[owner,JSON.stringify(workspace),4,new Date(now).toISOString()].map(quote).join(',')+');';
const assets=join(work,'assets');
await mkdir(assets,{mode:0o700});
for(const [name,bytes] of Object.entries(incumbentAssets))
 await writeFile(join(assets,name),bytes,{mode:0o600,flag:'wx'});
await writeFile(join(assets,'index.html'),'<html><body>Disposable research delivery fixture; no public app.</body></html>',{flag:'wx',mode:0o600});
const config={name:f.name,account_id:dark.account_id,main:join(moduleDir,'worker.mjs'),base_dir:moduleDir,no_bundle:true,
 find_additional_modules:true,rules:[{type:'ESModule',globs:['**/*.mjs'],fallthrough:true}],
 compatibility_date:'2026-11-30',compatibility_flags:[],workers_dev:false,preview_urls:false,observability:{enabled:false},
 assets:{directory:assets,binding:'ASSETS',run_worker_first:true},d1_databases:[{binding:'DB',database_name:f.database,database_id:db.database_id}],
 ratelimits:dark.ratelimits,vars:{ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:owner,PREVIEW_OWNER_EMAIL:email,
 PREVIEW_OWNER_NAME:'Fictional combined QA',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'}};
const put=(file,data)=>writeFile(join(work,file),typeof data==='string'?data:JSON.stringify(data),{mode:0o600,flag:'wx'});
await Promise.all([
 writeFile(join(moduleDir,'worker.mjs'),entry,{mode:0o600,flag:'wx'}),
 put('off.json',config),put('on.json',{...config,workers_dev:true}),
 put('credentials.json',{gate:secretData.PREVIEW_PASSWORD,email,pwd}),put('secrets.json',secretData),
 put('seed.sql',ownerSQL+'\n'+workSQL+'\n'),
 put('fixture-receipt.json',{origin:host,worker:f.name,database:f.database,databaseId:db.database_id,email,sourceSha:sha256(code)})
]);
console.log('Prepared byte-identical flags-off candidate in one existing QA Worker. No remote changes.');
