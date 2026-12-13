// Offline only: new hosted wrapper/HTTP checker against exact R6 and real SQLite.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {gzipSync} from 'node:zlib';
import {moduleSetPins} from '../scripts/r6-fixture-operation-policy.mjs';
import {prepareR6Fixture,verifyR6Package} from '../scripts/prepare-r6-hosted-fixture.mjs';
import {checkR6Hosted} from '../scripts/check-r6-hosted.mjs';
import {sha} from '../scripts/prepare-r6-hosted-fixture.mjs';
const forbiddenDBs=['c8e0f027-6af8-420a-891d-5a6bd80b1fbd','4ba4483b-fd98-4b1b-84d6-269021c1d895'];
const [sealedArg,outArg]=process.argv.slice(2);assert.equal(process.argv.length,4);assert.match(process.version,/^v(?:2[4-9]|[3-9][0-9])\./);
const sealed=resolve(sealedArg),out=resolve(outArg),pkg=join(out,'package');await mkdir(out,{mode:0o700});
const record=await verifyR6Package(sealed),worker='physiosidekick-r6-qa-1111111111111111',dbId='11111111-1111-4111-8111-111111111111';
let denied=0;
for(const args of [{worker:'physiosidekick-preview',dbId},{worker,dbId:forbiddenDBs[0]},{worker,dbId,cutoff:Date.now()-1},{worker,dbId,cutoff:Date.now()+7200000},{worker:'physiosidekick-r6-qa-00000000'+(76030191).toString(16).padStart(8,'0'),dbId}]){await assert.rejects(()=>prepareR6Fixture({sealed,output:pkg,...args}));denied++;}
const tampered=join(out,'tampered');await mkdir(tampered,{mode:0o700});await writeFile(join(tampered,'release.json'),(await readFile(join(sealed,'release.json')))+' ');await assert.rejects(()=>verifyR6Package(tampered));denied++;
const manifest=await prepareR6Fixture({sealed,output:pkg,worker,dbId});
assert.equal(manifest.applicationRebuilt,false);assert.equal(manifest.nativeBrowserAcceptanceEnabled,false);
const client=JSON.parse(await readFile(join(pkg,'client.json'))),secrets=JSON.parse(await readFile(join(pkg,'secrets.json')));
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');sql.exec(await readFile(join(pkg,'seed.sql'),'utf8'));
const statement=(query,args=[])=>({bind:(...next)=>statement(query,next),first:async()=>sql.prepare(query).get(...args)??null,all:async()=>({results:sql.prepare(query).all(...args)}),run:async()=>({meta:{changes:sql.prepare(query).run(...args).changes}})});
const env={...secrets,CAREER_PREFERENCE_SYNC:'true',OPENALEX_PILOT:'true',CROSSREF_DOI_STATUS:'true',DOI_WORKSPACE:'true',LIBRARY_PREFERENCE_SYNC:'true',LEARNING_PREFERENCE_SYNC:'true',PLUS_BILLING_ENABLED:'true',PLUS_MERCHANT_READY:'true',PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},DB:{prepare:statement,batch:async items=>{sql.exec('BEGIN');try{const rows=[];for(const item of items)rows.push(await item.all());sql.exec('COMMIT');return rows;}catch(e){sql.exec('ROLLBACK');throw e;}}},ASSETS:{fetch:async req=>{let p=new URL(req.url).pathname.slice(1)||'index.html';if(!p.includes('.'))p+='.html';assert.match(p,/^[a-zA-Z0-9_.-]+$/);if(!record.backing['/'+p])return new Response(null,{status:404});const data=await readFile(join(pkg,'assets',p));return new Response(req.method==='HEAD'?null:data,{headers:{'content-length':String(data.length)}});}}};
const variants={};for(const phase of ['candidate','rollback'])variants[phase]=(await import(pathToFileURL(join(pkg,phase,'worker.mjs')))).default;
let phase='candidate',calls=0,networkAttempts=0;const oldFetch=globalThis.fetch;globalThis.fetch=async()=>{networkAttempts++;throw Error('No real provider/network request is permitted');};
const snapshot=async()=>({accounts:sql.prepare('SELECT id FROM accounts ORDER BY id').all(),optionalTables:sql.prepare("SELECT name FROM sqlite_master WHERE name IN ('account_career_preferences','account_library_preferences','account_learning_preferences') ORDER BY name").all(),workspaces:sql.prepare('SELECT owner_id,data,revision,updated_at FROM workspaces ORDER BY owner_id').all()});
try{
 for(const path of ['/','/api/workspace','/__qa/r6-baseline/app.js'])assert.equal((await variants.candidate.fetch(new Request(client.host+path),env,{})).status,404);
 assert.equal((await variants.candidate.fetch(new Request('https://physiosidekick-preview.theconfidentphysio.workers.dev/',{headers:{'x-sidekick-qa-token':client.token}}),env,{})).status,404);
 const now=Date.now;Date.now=()=>manifest.cutoff+1;try{assert.equal((await variants.candidate.fetch(new Request(client.host+'/',{headers:{'x-sidekick-qa-token':client.token}}),env,{})).status,404);}finally{Date.now=now;}
 const proof=await checkR6Hosted(pkg,{snapshot,switchToFloor:async()=>{phase='rollback';},switchToCandidate:async()=>{phase='candidate';},fetcher:async(url,init)=>{calls++;assert.equal(new URL(url).origin,client.host);return variants[phase].fetch(new Request(url,init),env,{});}});
 assert.equal(networkAttempts,0);assert.equal(manifest.seedSQLSHA256,sha(await readFile(join(pkg,'seed.sql'))));
 assert.equal(sql.prepare('SELECT count(*) n FROM d1_migrations').get().n,11);assert.equal(sql.prepare("SELECT count(*) n FROM d1_migrations WHERE name='0009_password_rehash.sql'").get().n,0);
 for(const role of ['candidate','rollback'])for(const [file,spec]of Object.entries(record.variants[role].modules))assert.equal(sha(await readFile(join(pkg,role,file))),spec.sha256);
 assert.deepEqual(manifest.moduleSetSHA256,moduleSetPins);const compressedFixtureModules={};for(const role of ['candidate','rollback']){let total=0;for(const n of ['worker.mjs','index.mjs','protected-core.mjs','career-api.mjs'])total+=gzipSync(await readFile(join(pkg,role,n)),{level:9}).length;assert.ok(total<3145728);compressedFixtureModules[role]=total;}
 const result={compressedFixtureModules,date:'2026-12-13',scope:'Offline exact-module rehearsal of new R6 hosted wrapper and HTTP checker',releasePin:manifest.releasePin,guardCasesDenied:denied,anonymousRawAndWrongOriginDenied:true,expiryDenied:true,exactApplicationModulesUnchanged:true,checks:proof.checks,localHTTPCalls:calls,realNetworkRequests:networkAttempts,optionalTablesCreated:false,hostedVerified:false,nativeBrowserAcceptance:false,authenticationChanges:false,additionalSpendGBP:0,node:process.version,backingPaths:proof.backingPaths,overlays:proof.overlays,sameDatabaseRoundTrip:true,phaseAfter:phase,providerCalls:networkAttempts,migrationNamesCount:11};
 await writeFile(join(out,'result.json'),JSON.stringify(result,null,2)+'\n',{mode:0o600});console.log(JSON.stringify(result));
}finally{globalThis.fetch=oldFetch;sql.close();}
