// Read-only release preparation. No provider API, deployment or secrets.
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {reconstructAppJsRehearsal} from './protected-appjs-rehearsal.mjs';
import {sha256} from './protected-preview-release.mjs';

const oldRef='310cfe26e3931d79843e33d816405e3413bcb439',fixRef='7dd7e7c0ac303a4bd25b9647ffc342f4857b4cdc';
const before='7cbc93b32b53aeb1d1c04b5662e1d0e57e4bcbee7e93ab405aa1f98c319f2f4d';
const after='f03d22b051bbbd11ec0cf16bf24bec3bb96ea38486802eebdc267da6dbdc0164';
const target=process.argv[2] || 'dist-sync-hotfix';
const readAt=(rev,asset)=>execFileSync('git',['show',rev+':sidekick/web/'+asset]);
const old=readAt(oldRef,'sync.js'),fixed=readAt(fixRef,'sync.js');
if(sha256(old)!==before||sha256(fixed)!==after)throw Error('Unverified sync module fingerprints');
const dep='workspace-data.js';
if(sha256(readAt(oldRef,dep))!==sha256(readAt(fixRef,dep)))throw Error('Sync data contract changed');
const mod=fixed.toString('utf8');
if(!mod.startsWith("import { validateWorkspace, mergeWorkspaces, hasRecords, emptyWorkspace } from './workspace-data.js';\n")||
   [...mod.matchAll(/^import\b/gm)].length!==1)throw Error('Unexpected module dependencies');
const {candidate:incumbent,receipt}=await reconstructAppJsRehearsal();
const source=await readFile('release/sync-hotfix/overlay.mjs','utf8');
const appendix='\n;{\n'+source.replace('export function syncHotfix','function syncHotfix')+
 '\nCq.fetch=syncHotfix(Cq.fetch.bind(Cq),'+JSON.stringify({before,after,module:mod})+');\n}\n';
const candidate=Buffer.concat([incumbent,Buffer.from(appendix)]);
const compressedBytes=gzipSync(candidate).length;
if(compressedBytes>=3*1024*1024)throw Error('Worker exceeds Free package limit');
await mkdir(target,{mode:0o700});
const report={scope:'protected-sync.js-hotfix-only',incumbentVersion:receipt.accepted.version,
 incumbentSha256:sha256(incumbent),candidateSha256:sha256(candidate),beforeAssetSha256:before,afterAssetSha256:after,
 dependencySha256:sha256(readAt(oldRef,dep)),compressedBytes,hostedRead:false,hostedWrite:false};
for(const [file,bytes] of [['candidate.mjs',candidate],['incumbent-rollback.mjs',incumbent],['appendix.txt',appendix],
 ['before-sync.js',old],['after-sync.js',fixed],['receipt.json',JSON.stringify(report,null,2)+'\n']]){
 await writeFile(target+'/'+file,bytes,{flag:'wx',mode:0o600});
}
console.log(JSON.stringify(report));
