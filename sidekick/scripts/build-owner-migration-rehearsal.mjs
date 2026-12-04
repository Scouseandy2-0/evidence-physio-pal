import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
await build({entryPoints:['qa/owner-migration-entry.js'],bundle:true,minify:true,format:'esm',platform:'browser',target:'es2022',outfile:'qa/deploy/owner-migration-rehearsal.mjs'});
const bytes=await readFile('qa/deploy/owner-migration-rehearsal.mjs');
await writeFile('qa/deploy/owner-migration-rehearsal-manifest.json',JSON.stringify({file:'owner-migration-rehearsal.mjs',sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,targetWorker:'physiosidekick-signin-qa-8762a559982e',targetDatabase:'4ba4483b-fd98-4b1b-84d6-269021c1d895',mainApplyAllowed:false,cronAdded:false},null,2)+'\n');
