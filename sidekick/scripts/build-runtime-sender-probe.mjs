import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const sha = value => createHash('sha256').update(value).digest('hex');
const base = await readFile('qa/deploy/owner-transition-main.mjs','utf8');
const expected = 'd570cb0bf1c05e7dbbc2a751f82b54731c48f2f60135c26b24b780a96921bd8c';
if (sha(base) !== expected) throw Error('Accepted owner artifact drift');
const exports = [...base.matchAll(/export\{([A-Za-z_$][A-Za-z0-9_$]*) as default\};/g)];
if (exports.length !== 1 || base.includes('__PSKRuntimeMailProbe')) throw Error('Export anchor changed');
const expiresAt = Date.parse('2026-12-04T23:15:00Z');
const diagnostic = await build({entryPoints:['qa/runtime-sender-probe.js'],bundle:true,
  format:'iife',globalName:'__PSKRuntimeMailProbe',platform:'browser',target:'es2022',write:false});
const unchangedBase = base.replace(exports[0][0],'');
const artifact = unchangedBase + '\n' + diagnostic.outputFiles[0].text +
  `\nconst __PSKRuntimeExport={...${exports[0][1]},scheduled:__PSKRuntimeMailProbe.createRuntimeSenderProbe({expiresAt:${expiresAt}})};\nexport default __PSKRuntimeExport;\n`;
await writeFile('qa/deploy/runtime-sender-probe.mjs',artifact);
await writeFile('qa/deploy/runtime-sender-probe-manifest.json',JSON.stringify({
  kind:'temporary-dashboard-scheduled-mail-probe',baseSha256:expected,
  baseExport:exports[0][1],baseExportStatement:exports[0][0],
  unchangedBaseSha256:sha(unchangedBase),artifactSha256:sha(artifact),characters:artifact.length,
  expiresAt:'2026-12-04T23:15:00Z',publicDiagnosticRoute:false,cronConfigured:false,
  databaseAccess:false,accountMutations:false,normalFetchSourceUnchanged:true,
  sourcePromotionAllowed:false,productionDeploymentRequired:false,
  idempotencyWindowHours:24,maximumProbeWindowHours:2,
  sourceSha256:sha(await readFile('qa/runtime-sender-probe.js'))
},null,2)+'\n');
console.log(JSON.stringify({prepared:true,characters:artifact.length,productionDeployed:false}));
