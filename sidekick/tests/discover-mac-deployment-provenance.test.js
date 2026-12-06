import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,rm,writeFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {discover,extractLog,extractManifest} from '../scripts/discover-mac-deployment-provenance.mjs';

const worker='physiosidekick-preview';
const asset={hash:'a'.repeat(32),size:2};
const version='7b370646-4a95-4650-bccd-bc1fe21a69d1';
const secret='DO_NOT_RETURN_PRIVATE_TEST_VALUE';
const manifest={'/app.js':asset,'/index.html':asset,'/unexpected-client-file.txt':asset};
function fixtureLog(name=worker){return `-- START CF API REQUEST: POST https://api.cloudflare.com/client/v4/accounts/fictional/workers/scripts/${name}/assets-upload-session
HEADERS: Authorization: ${secret}
INIT: ${JSON.stringify({method:'POST',headers:{cookie:secret},body:JSON.stringify({manifest})},null,2)}
---
--- 2026-12-02T19:38:00.000Z debug
-- END CF API REQUEST
✨ Read 63 files from the assets directory /Users/fictional/private
 + /app.js
Current Version ID: ${version}
`;}
test('matches exact upload-session metadata without exposing headers or unknown asset paths',()=>{
 const safe=extractLog(fixtureLog());
 assert.equal(safe.loggedManifests.length,1);assert.equal(safe.loggedManifests[0].unrecognisedAssetCount,1);
 assert.deepEqual(Object.keys(safe.loggedManifests[0].assets),['/app.js','/index.html']);
 assert.deepEqual(safe.versionIds,[version]);assert.deepEqual(safe.inventoryCounts,[63]);
 assert.doesNotMatch(JSON.stringify(safe),/PRIVATE_TEST|cookie|fictional|client-file/);
 assert.equal(extractLog(fixtureLog('different-worker')),null);
});
test('never treats a malformed or irrelevant blob as an uploaded manifest',()=>{
 assert.equal(extractManifest({manifest:[asset]}),null);
 assert.equal(extractManifest({'/app.js':asset,'/suspicious.env':asset}),null);
 const other=fixtureLog('different-worker')+'\n'+worker;
 assert.equal(extractLog(other).loggedManifests.length,0);
});
test('read-only file discovery skips private backups and symlinks, emitting only constrained evidence',async t=>{
 const h=await mkdtemp(join(tmpdir(),'psk-provenance-test-'));t.after(()=>rm(h,{recursive:true,force:true}));
 const receipt=join(h,'Documents','PhysioSidekick-Backups','20261202T193751Z-8d675a2');
 const app=join(h,'Documents','PhysioSidekick-Historical','sidekick','web');
 const logs=join(h,'.config','.wrangler','logs');
 for(const dir of [receipt,app,logs])await mkdir(dir,{recursive:true});
 await writeFile(join(receipt,'before.sql'),secret);
 await writeFile(join(receipt,'auth-status.json'),secret);
 await writeFile(join(receipt,'deployment.txt'),'Current Version ID: '+version+'\n'+secret);
 await writeFile(join(logs,'wrangler-2026-12-02_19-38-00.log'),fixtureLog());
 for(const f of ['app.js','index.html','research.js','styles.css'])await writeFile(join(app,f),'fictional public static asset');
 await writeFile(join(app,'unapproved.txt'),secret);
 await symlink(join(receipt,'before.sql'),join(app,'help.js'));
 const report=await discover(h,join(h,'temporary')),printed=JSON.stringify(report);
 assert.equal(report.wrangler.length,1);assert.equal(report.receipts.length,1);
 assert.equal(report.builds.length,1);assert.equal(Object.keys(report.builds[0].files).length,4);
 assert.equal(report.builds[0].unknownOrSkippedEntries,1);
 assert.equal(report.completeLiveInventoryProved,false);
 assert.doesNotMatch(printed,/PRIVATE_TEST|before.sql|auth-status|unapproved|fixture123|\/tmp\//);
});
