import { build } from 'esbuild';
import { existsSync, mkdirSync, rmSync, readFileSync } from 'node:fs';

const protectedQA = process.argv[2] === '--protected-qa' && process.argv.length === 3;
for (const file of protectedQA ? ['web/portfolio-exports.js'] : ['web/anatomy-viewer.js', 'web/portfolio-exports.js']) {
  if (!existsSync(file)) throw new Error(`${file} is missing. Run npm run build before npm run build:preview.`);
}

export const embeddedAssets = Object.fromEntries(Object.entries({'/research.js':'text/javascript; charset=utf-8','/help.js':'text/javascript; charset=utf-8','/privacy.html':'text/html; charset=utf-8','/storage.html':'text/html; charset=utf-8'}).map(([path,type])=>[path,{type,body:readFileSync('web'+path,'utf8')}]));

rmSync('dist-preview', { recursive: true, force: true });
mkdirSync('dist-preview/server', { recursive: true });
const passkeyClient=await build({entryPoints:['web/passkey-client.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',write:false,minify:true});
await build({
  entryPoints: ['preview/entry.js'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  external: ['node:crypto'],
  define: {PHYSIOSIDEKICK_EMBEDDED_ASSETS:JSON.stringify(embeddedAssets),PHYSIOSIDEKICK_PASSKEY_CLIENT:JSON.stringify(passkeyClient.outputFiles[0].text)},
  target: 'es2022',
  outfile: 'dist-preview/server/index.js',
  legalComments: 'eof'
});
console.log('Built independent Cloudflare preview Worker.');
