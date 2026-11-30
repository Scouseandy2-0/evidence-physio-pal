import { build } from 'esbuild';
import { existsSync, mkdirSync, rmSync } from 'node:fs';

for (const file of ['web/anatomy-viewer.js', 'web/portfolio-exports.js']) {
  if (!existsSync(file)) throw new Error(`${file} is missing. Run npm run build before npm run build:preview.`);
}

rmSync('dist-preview', { recursive: true, force: true });
mkdirSync('dist-preview/server', { recursive: true });
await build({
  entryPoints: ['preview/entry.js'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  outfile: 'dist-preview/server/index.js',
  legalComments: 'eof'
});
console.log('Built independent Cloudflare preview Worker.');
