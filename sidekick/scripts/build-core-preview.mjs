// Local non-anatomy engineering build. Never uploads, fetches models, applies
// migrations or changes a sealed release. This raw development bundle is not
// an approved promotion artifact (legacy KDF/passkey release gates still apply).
import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const cwd=fileURLToPath(new URL('../',import.meta.url));
await build({absWorkingDir:cwd,entryPoints:['src/portfolio-exports.js'],bundle:true,
 format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof',
 outfile:'web/portfolio-exports.js'});
execFileSync(process.execPath,['scripts/build-preview.mjs','--protected-qa'],{cwd,stdio:'inherit'});
console.log('Local core preview built. No anatomy pipeline, provider, migration or deployment executed.');
