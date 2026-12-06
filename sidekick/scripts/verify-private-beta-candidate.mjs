// Verify existing local build output. This script has no deploy or data access.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const [mode,...extra]=process.argv.slice(2);
assert.ok((!mode||['--doi-guidance','--learning-source-reader','--repeat-safe-import','--hosted-preflight','--protected-hosted-qa'].includes(mode))&&!extra.length,'Unknown local candidate.');
const protectedOnly=mode==='--protected-hosted-qa';
const manifestName=(mode==='--hosted-preflight'||protectedOnly)?'private-beta-hosted-preflight-2026-12-06.json':mode==='--repeat-safe-import'?'private-beta-repeat-safe-import-2026-12-06.json':mode==='--learning-source-reader'?'private-beta-learning-source-reader-2026-12-06.json':
 mode?'private-beta-doi-guidance-2026-12-06.json':'private-beta-candidate-2026-12-06.json';
const manifest=JSON.parse(readFileSync(new URL('release/'+manifestName,root),'utf8'));
assert.equal(manifest.deploymentAllowed,false);
const paths=[
 'package-lock.json','preview/auth.js','worker/accounts.js','worker/password-kdf.js',
 'dist/server/index.js','dist-preview/server/index.js',
 'web/index.html','web/app.js','web/styles.css','web/sync.js','web/study.js',
 'web/research.js','web/plans.js','web/portfolio-exports.js','web/support.html',
 'web/privacy.html','web/storage.html'
];
if(mode)paths.push('web/teaching.js');
if(['--learning-source-reader','--repeat-safe-import','--hosted-preflight','--protected-hosted-qa'].includes(mode))paths.push('web/workspace-data.js','web/workspace-search.js','worker/api.js');
assert.deepEqual(Object.keys(manifest.files),paths);
// This exact hosted runner never uploads or invokes the separate Sites bundle.
// Keep its sealed pin for every full gate, but do not read it in protected QA.
for(const path of paths.filter(path=>!protectedOnly||path!=='dist/server/index.js')) {
 const bytes=readFileSync(new URL(path,root));
 assert.deepEqual({sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length},manifest.files[path],
  path+' does not match the pinned local candidate. Do not deploy.');
}
console.log(protectedOnly ? 'Verified exact protected QA Worker, source, lockfile and asset pins. Sites bundle outside this QA scope.' :
 'Verified exact local candidate files. Deployment is not authorised.');
