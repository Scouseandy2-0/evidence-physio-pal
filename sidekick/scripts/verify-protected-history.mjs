// Reconstruct the last known signed-in-verified release without a network
// request or a Cloudflare credential. This does not determine current traffic.
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const dir='release/';
const file=(path)=>readFileSync(dir+path);
const info=(path)=>JSON.parse(file(path+'/manifest.json'));
const digest=(b)=>createHash('sha256').update(b).digest('hex');
const verify=(bytes,expected,label)=>{assert.equal(digest(bytes),expected,label);return bytes;};
export function reconstructProtectedHistory(){
const temp=mkdtempSync(join(tmpdir(),'sidekick-history-'));
let source;
try {
  const target=join(temp,'sync');
  const prepare=JSON.parse(execFileSync(process.execPath,['scripts/prepare-protected-sync-hotfix.mjs',target],{encoding:'utf8'}));
  source=verify(readFileSync(join(target,'candidate.mjs')),prepare.candidateSha256,'sync hotfix');
} finally { rmSync(temp,{recursive:true,force:true}); }
const ui=info('ui-batch-2026-12-05');
verify(source,ui.rollbackSha256,'UI incumbent');
source=verify(Buffer.concat([source,verify(Buffer.from(file('ui-batch-2026-12-05/appendix.b64.txt').toString(),'base64'),ui.appendixSha256,'UI append')]),ui.candidateSha256,'UI batch');
const cpd=info('cpd-pair-2026-12-05');
source=verify(Buffer.concat([source,file('knee-copy-2026-12-05/appendix.txt')]),cpd.incumbentSha256,'knee-only overlay');
source=verify(Buffer.concat([source,verify(file('cpd-pair-2026-12-05/appendix.txt'),cpd.appendixSha256,'CPD append')]),cpd.candidateSha256,'CPD pair');
return {source,receipt:{scope:'local reconstruction; not Cloudflare observation',lastVerifiedVersion:'c70efc94',codeRollback:cpd.incumbentVersion,workerSha256:digest(source),workerBytes:source.length,appJS:ui.assets['/app.js'].after,researchJS:ui.assets['/research.js'].after}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(reconstructProtectedHistory().receipt));
