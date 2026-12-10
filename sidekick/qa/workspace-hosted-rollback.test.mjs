import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adaptRunner,adaptWorkspaceTransport,acceptedPriorReference} from '../scripts/workspace-hosted-rollback.mjs';
import {checkPriorFullBaselineRun} from '../scripts/full-baseline-rollback-guard.mjs';

const original=readFileSync(new URL('../scripts/run-mac-private-beta-hosted.mjs',import.meta.url));
test('OAuth adapter changes only provider bearer validation and private logging',()=>{
 const adapted=adaptRunner(original);
 const roundTrip=adapted.replace("assert.ok(typeof token==='string'&&token.length>=32&&token.length<=8192&&/^[A-Za-z0-9._~+/-]+=*$/.test(token),'Invalid provider bearer transport.');","assert.match(token??'',/^[A-Za-z0-9_-]{35,100}$/);")
  .replace("WRANGLER_WRITE_LOGS:'false',WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:","WRANGLER_SEND_METRICS:'false',WRANGLER_LOG_PATH:");
 assert.equal(roundTrip,original.toString());
});
test('a different reviewed diagnostic cannot silently enter this adapter',()=>{
 assert.throws(()=>adaptRunner(Buffer.concat([original,Buffer.from('\n')])));
});
test('historical eligibility remains explicitly attributed, never a new raw provider receipt',()=>{
 const reference=acceptedPriorReference(readFileSync(new URL('../docs/PAUSED-WORK-HANDOVER-2026-12-06.md',import.meta.url)));
 assert.equal(checkPriorFullBaselineRun(reference),'514db973-a28c-4d36-9510-cc274fdb6743');
 assert.equal(reference.provenance.notRawProviderReceipt,true);
 assert.equal(reference.hostedVerified,false);
 assert.throws(()=>acceptedPriorReference(Buffer.from('Candidate passed')));
});

test('workspace transport amendment preserves diagnostic bytes outside the child network environment',()=>{
 const base=adaptRunner(original),updated=adaptWorkspaceTransport(base);
 const insertion=updated.slice(updated.indexOf('const cliEnv={')+'const cliEnv={'.length,updated.indexOf('PATH:process.env.PATH'));
 assert.equal(updated.replace(insertion,''),base);
 assert.ok(insertion.includes('HTTPS_PROXY'));assert.ok(insertion.includes('NODE_USE_ENV_PROXY'));
 assert.ok(!insertion.includes('TOKEN'));assert.ok(!insertion.includes('COOKIE'));
 assert.throws(()=>adaptWorkspaceTransport('unreviewed runner'));
});
