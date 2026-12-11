// Build only the changed browser document renderer. No auth, app Worker,
// anatomy fetch/processing, cloud resources or deployment operations.
import {build} from 'esbuild';
await build({entryPoints:['src/portfolio-exports.js'],bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof',outfile:'web/portfolio-exports.js'});
