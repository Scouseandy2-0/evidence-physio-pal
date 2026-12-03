// Native browser form submissions against the actual packaged preview Worker.
// Only fictional credentials and storage are used; no hosted login is attempted.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import worker from '../dist-preview/server/index.js';
const qa = createRequire(resolve(process.env.PHYSIOSIDEKICK_QA_MODULES || 'node_modules', 'package.json'));
let playwright;
try { playwright = qa('playwright'); }
catch {
  if (!process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES) throw new Error('Install the optional Playwright QA runtime.');
  playwright = createRequire(resolve(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES, 'package.json'))('playwright');
}
const requests = [], checks = [];
let limiterCalls = 0, receivedExternalReferrer;
const env = {
  PREVIEW_PASSWORD: 'fictional-preview-password-only',
  PREVIEW_SESSION_SECRET: 'fictional-preview-session-secret-over-32-chars',
  ACCOUNT_MODE: 'multi',
  PREVIEW_LOGIN_LIMITER: { limit: async () => { limiterCalls++; return { success: true }; } },
  DB: { prepare: sql => ({ bind: () => ({ first: async () => sql.includes('INSERT INTO account_login_budgets') ? {attempts:1} : null }) }) },
  ASSETS: { fetch: async () => new Response('fictional asset') }
};
let origin;
const external = createServer((req, res) => {
  if (req.url === '/target') receivedExternalReferrer = req.headers.referer || null;
  res.writeHead(200, { 'content-type': 'text/html' });
  res.end(`<form method="post" action="${origin}/__preview/login"><input name="password" value="${env.PREVIEW_PASSWORD}"><button type="submit">Hostile submit</button></form>`);
});
await new Promise(resolveReady => external.listen(0, '127.0.0.1', resolveReady));
const externalOrigin = `http://127.0.0.1:${external.address().port}`;
const server = createServer(async (req, res) => {
  try {
    const chunks = []; for await (const chunk of req) chunks.push(chunk);
    const request = new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method, headers: req.headers,
      ...(chunks.length ? { body: Buffer.concat(chunks) } : {})
    });
    const response = await worker.fetch(request, env, {});
    if (req.method === 'POST') requests.push({ path: req.url, origin: req.headers.origin || null, fetchSite: req.headers['sec-fetch-site'] || null, status: response.status });
    let body = await response.text();
    // Add only a test navigation link; the real form/CSP/policy are unchanged.
    if (response.headers.get('content-type')?.includes('text/html')) body = body.replace('</body>', `<a id="privacy-link" href="${externalOrigin}/target">External privacy check</a></body>`);
    const headers=Object.fromEntries(response.headers);
    const setCookies=response.headers.getSetCookie();
    if(setCookies.length) headers['set-cookie']=setCookies;
    res.writeHead(response.status, headers); res.end(body);
  } catch { res.writeHead(500); res.end('Fictional QA server failed.'); }
});
await new Promise(resolveReady => server.listen(0, '127.0.0.1', resolveReady));
origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  let launch = { headless: true };
  try {
    const module = qa('@sparticuz/chromium'), chromium = module.default || module;
    launch = { ...launch, executablePath: await chromium.executablePath(), args: chromium.args.filter(arg => arg !== '--disable-web-security') };
  } catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  browser = await playwright.chromium.launch(launch);
  const page = await browser.newPage();
  async function submit(button) {
    const [response] = await Promise.all([page.waitForNavigation(), page.getByRole('button', { name: button, exact: true }).click()]);
    return response;
  }
  const login = await page.goto(`${origin}/__preview/login`);
  assert.equal(login.headers()['referrer-policy'], 'same-origin');
  await page.getByLabel('Preview password', { exact: true }).fill('fictional-incorrect-password');
  assert.equal((await submit('Sign in')).status(), 401);
  assert.match(await page.locator('.error').innerText(), /password did not match/i);
  checks.push('A wrong preview password is rejected after a real native form POST.');

  await page.getByLabel('Preview password', { exact: true }).fill(env.PREVIEW_PASSWORD);
  await submit('Sign in');
  assert.equal(new URL(page.url()).pathname, '/__preview/account/login');
  assert.equal(requests.at(-1).status, 303);
  assert.equal(requests.at(-1).origin, origin);
  checks.push('A correct native preview form preserves Origin, sets its secure cookie and reaches account sign-in.');

  await page.getByLabel('Email', { exact: true }).fill('fictional-reviewer@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill('fictional-account-password');
  assert.equal((await submit('Sign in')).status(), 401);
  assert.match(await page.locator('.error').innerText(), /email and password did not match/i);
  assert.equal(requests.at(-1).origin, origin);
  checks.push('The native account sign-in form reaches credential checking instead of origin rejection.');

  await page.goto(`${origin}/__preview/account/register`);
  await page.getByLabel('Invite code', { exact: true }).fill('fictional-invalid-invite-code');
  await page.getByLabel('Name', { exact: true }).fill('Fictional reviewer');
  await page.getByLabel('Email', { exact: true }).fill('fictional-reviewer@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill('fictional-account-password');
  await page.getByLabel('Confirm password', { exact: true }).fill('fictional-account-password');
  assert.equal((await submit('Create account')).status(), 400);
  assert.match(await page.locator('.error').innerText(), /invite code is invalid/i);
  assert.equal(requests.at(-1).origin, origin);
  checks.push('The native registration form reaches invite validation; an invalid invite still cannot create an account.');

  await page.locator('#privacy-link').click();
  assert.equal(new URL(page.url()).origin, externalOrigin);
  assert.equal(receivedExternalReferrer, null);
  checks.push('Auth pages send no Referer to another origin.');

  const callsBefore = limiterCalls;
  assert.equal((await submit('Hostile submit')).status(), 403);
  assert.equal(requests.at(-1).origin, externalOrigin);
  assert.equal(limiterCalls, callsBefore);
  assert.match(await page.locator('.error').innerText(), /sign-in page directly/i);
  checks.push('A cross-origin native login form is rejected without consuming the login budget.');
  await page.goto(`${origin}/__preview/logout`);
  assert.equal((await page.getByRole('heading', {name:'Sign out of PhysioSidekick?'}).count()),1);
  const logoutNavigation=await page.goto(`${origin}/__preview/account/login`);
  assert.equal(logoutNavigation.status(),200);
  checks.push('Opening preview logout shows confirmation and keeps the preview session active.');
  await page.goto(`${origin}/__preview/logout`);
  await submit('Sign out');
  assert.equal(requests.at(-1).path,'/__preview/logout');
  assert.equal(requests.at(-1).origin,origin);
  assert.equal(requests.at(-1).status,303);
  const afterLogout=await page.goto(`${origin}/__preview/account/login`);
  assert.equal(new URL(page.url()).pathname,'/__preview/login');
  checks.push('A native same-origin logout POST clears the preview session and protected navigation returns to its gate.');
  const report = { checkedAt: new Date().toISOString(), browser: await browser.version(),
    scope: 'Actual packaged Worker, local HTTP loopback, native Chromium form navigation, fictional credentials/storage, no CSP bypass. Not a physical Safari or real-account acceptance result.',
    passed: true, checks, requests };
  await writeFile(process.argv[2] || `docs/browser-preview-auth-${report.checkedAt.slice(0, 10)}.json`, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ passed: true, checks: checks.length, browser: report.browser }));
} finally {
  await browser?.close();
  for (const http of [server, external]) { http.closeAllConnections(); await new Promise(resolveClosed => http.close(resolveClosed)); }
}
