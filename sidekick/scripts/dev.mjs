import {learningLibraryAPI} from '../worker/learning-library.js';
import { securityHeaders } from '../worker/security.js';
// Local preview only. This fixed fictional identity is never included in the hosted build.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync, mkdirSync } from 'node:fs';
import {membershipAPI,anatomyAccess,protectedAnatomyAssets} from '../worker/membership.js';
import {billingAPI} from '../worker/billing.js';
import { workspaceAPI } from '../worker/api.js';
import { privacyAPI } from '../worker/privacy.js';
import { researchAPI } from '../worker/research.js';
import { paperAPI } from '../worker/paper.js';
import { localRequestURL } from './local-origin.mjs';
const localDataDirectory = process.env.PHYSIOSIDEKICK_DEV_DATA_DIR || '.sites-runtime';
mkdirSync(localDataDirectory, { recursive: true });
const db = new DatabaseSync(`${localDataDirectory}/preview.sqlite`);
db.exec('CREATE TABLE IF NOT EXISTS preview_migrations (name TEXT PRIMARY KEY)');
for (const name of readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
  if (!db.prepare('SELECT name FROM preview_migrations WHERE name=?').get(name)) {
    db.exec('BEGIN');
    try { db.exec(readFileSync(`drizzle/${name}`, 'utf8')); db.prepare('INSERT INTO preview_migrations VALUES (?)').run(name); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
  }
}
export const adapter = { prepare(sql) { return { bind(...args) { return { async first() { return db.prepare(sql).get(...args) || null; }, async run() { const result = db.prepare(sql).run(...args); return {success:true, meta:{changes:result.changes}}; } }; } }; } };
const port = Number(process.env.PORT || 4173);
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json', glb: 'model/gltf-binary', md: 'text/plain', txt: 'text/plain' };
createServer(async (req, res) => {
  try {
    const url = localRequestURL(req, port);
    if (url.pathname.startsWith('/api/')) {
      const chunks = []; for await (const part of req) chunks.push(part);
      const headers = new Headers(req.headers); const anonymous = new URL(req.headers.referer || url, url).searchParams.get('trial') === '1'; if (!anonymous) headers.set('oai-authenticated-user-id', 'local-preview-user'); headers.set('oai-authenticated-user-email', 'preview@example.invalid'); headers.set('oai-authenticated-user-full-name', 'Local preview');
      const response = await (['/api/privacy-requests','/api/privacy-admin'].includes(url.pathname)?privacyAPI:url.pathname.startsWith('/api/learning/') ? learningLibraryAPI : url.pathname.startsWith('/api/billing/') ? billingAPI : url.pathname.startsWith('/api/membership') ? membershipAPI : url.pathname === '/api/paper' ? paperAPI : url.pathname === '/api/research' ? researchAPI : workspaceAPI)(new Request(url, { method: req.method, headers, ...(['PUT', 'POST'].includes(req.method) ? { body: Buffer.concat(chunks) } : {}) }), { DB: adapter, PLUS_OWNER_EMAILS: 'preview@example.invalid' });
      res.writeHead(response.status, {...securityHeaders,...Object.fromEntries(response.headers)}); res.end(await response.text()); return;
    }
    if(protectedAnatomyAssets.has(url.pathname)){const headers=new Headers(req.headers);const anon=new URL(req.headers.referer||url,url).searchParams.get('trial')==='1';if(!anon){headers.set('oai-authenticated-user-id','local-preview-user');headers.set('oai-authenticated-user-email','preview@example.invalid');}const denied=await anatomyAccess(new Request(url,{headers}),{DB:adapter,PLUS_OWNER_EMAILS:'preview@example.invalid'});if(denied){res.writeHead(denied.status,Object.fromEntries(denied.headers));res.end(await denied.text());return;}}
    const path = ({'/':'/index.html','/apple-touch-icon.png':'/icon-180.png','/apple-touch-icon-precomposed.png':'/icon-180.png','/favicon.ico':'/icon.svg'})[url.pathname] || url.pathname;
    if (!/^\/[a-zA-Z0-9.-]+$/.test(path)) { res.writeHead(404); res.end(); return; }
    const content = readFileSync(`web${path}`); res.writeHead(200, { ...securityHeaders, 'content-type': types[path.split('.').at(-1)] || 'text/plain', 'cache-control': 'no-store' }); res.end(content);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, '0.0.0.0', () => console.log(`Local app preview on ${port}`));
