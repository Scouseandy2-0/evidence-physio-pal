import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSession,
  verifySession,
  passwordMatches,
  safeNext,
  sessionCookie,
  clearSessionCookie,
  handlePreviewRequest
} from '../preview/auth.js';

const env = {
  PREVIEW_LOGIN_LIMITER: { limit: async () => ({ success: true }) },
  PREVIEW_PASSWORD: 'correct horse battery staple',
  PREVIEW_SESSION_SECRET: 'preview-session-secret-that-is-long-enough-123',
  PREVIEW_OWNER_ID: 'preview-owner',
  PREVIEW_OWNER_EMAIL: 'preview@example.invalid',
  PREVIEW_OWNER_NAME: 'PhysioSidekick preview'
};
const origin = 'https://preview.example';

async function fakeApp(request) {
  return new Response(JSON.stringify({
    owner: request.headers.get('oai-authenticated-user-id'),
    email: request.headers.get('oai-authenticated-user-email'),
    name: request.headers.get('oai-authenticated-user-full-name'),
    method: request.method,
    body: request.method === 'POST' ? await request.text() : ''
  }), { headers: { 'content-type': 'application/json' } });
}

function loginRequest(password, next = '/', extra = {}) {
  return new Request(`${origin}/__preview/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin, ...extra },
    body: new URLSearchParams({ password, next }).toString()
  });
}

async function validToken() {
  return createSession(env.PREVIEW_SESSION_SECRET);
}

function cookie(token) {
  return `__Host-psk_preview=${token}`;
}

test('preview sessions are signed, expire and reject tampering', async () => {
  const now = 1_800_000_000_000;
  const token = await createSession(env.PREVIEW_SESSION_SECRET, now);
  assert.equal(await verifySession(env.PREVIEW_SESSION_SECRET, token, now + 1000), true);
  assert.equal(await verifySession(env.PREVIEW_SESSION_SECRET, token, now + 12 * 60 * 60 * 1000), false);
  assert.equal(await verifySession(env.PREVIEW_SESSION_SECRET, `${token.slice(0, token.indexOf('.') + 1)}${token[token.indexOf('.') + 1] === 'A' ? 'B' : 'A'}${token.slice(token.indexOf('.') + 2)}`, now + 1000), false);
  assert.equal(await verifySession('short', token, now + 1000), false);
  assert.equal(await verifySession(env.PREVIEW_SESSION_SECRET, null, now + 1000), false);
});

test('preview passwords compare in constant-time form and reject weak configuration', async () => {
  assert.equal(await passwordMatches('correct horse battery staple', env.PREVIEW_PASSWORD), true);
  assert.equal(await passwordMatches('wrong password', env.PREVIEW_PASSWORD), false);
  assert.equal(await passwordMatches('anything', 'short'), false);
  assert.equal(await passwordMatches(null, env.PREVIEW_PASSWORD), false);
});

test('preview next URLs stay on the same origin and avoid the gate routes', () => {
  assert.equal(safeNext('/#research', origin), '/#research');
  assert.equal(safeNext('/api/workspace?x=1', origin), '/api/workspace?x=1');
  assert.equal(safeNext('https://evil.example/', origin), '/');
  assert.equal(safeNext('//evil.example/', origin), '/');
  assert.equal(safeNext('/a/..//evil.example/', origin), '/');
  assert.equal(safeNext(`${origin}//evil.example/`, origin), '/');
  assert.equal(safeNext('/a/../#research', origin), '/#research');
  assert.equal(safeNext('/\\evil.example/', origin), '/');
  assert.equal(safeNext('/__preview/logout', origin), '/');
  assert.equal(safeNext(null, origin), '/');
});

test('preview session cookies are HttpOnly, Secure and SameSite=Strict', () => {
  const value = sessionCookie('token-value');
  assert.match(value, /^__Host-psk_preview=token-value;/);
  assert.match(value, /HttpOnly/);
  assert.match(value, /Secure/);
  assert.match(value, /SameSite=Strict/);
  assert.match(value, /Path=\//);
  assert.match(clearSessionCookie(), /Max-Age=0/);
});

test('preview gate fails closed when secrets are missing', async () => {
  const response = await handlePreviewRequest(new Request(`${origin}/`), {}, {}, fakeApp);
  assert.equal(response.status, 503);
  assert.match(await response.text(), /not configured/);
});

test('unauthenticated HTML requests are redirected to the private sign-in page', async () => {
  const response = await handlePreviewRequest(new Request(`${origin}/#research`, { headers: { accept: 'text/html' } }), env, {}, fakeApp);
  assert.equal(response.status, 302);
  assert.match(response.headers.get('location'), /^https:\/\/preview\.example\/__preview\/login\?next=/);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
});

test('unauthenticated API requests fail with JSON rather than app data', async () => {
  const response = await handlePreviewRequest(new Request(`${origin}/api/workspace`, { headers: { accept: 'application/json' } }), env, {}, fakeApp);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: 'Preview sign-in required.' });
});

test('the sign-in page is available and does not expose workspace data', async () => {
  const response = await handlePreviewRequest(new Request(`${origin}/__preview/login`), env, {}, fakeApp);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Preview password/);
  assert.match(html, /form method="post" action="\/__preview\/login"/);
  assert.doesNotMatch(html, /PhysioSidekick\+|workspace|saved papers/i);
});

test('a wrong password is rejected without setting a session', async () => {
  const response = await handlePreviewRequest(loginRequest('wrong password'), env, {}, fakeApp);
  assert.equal(response.status, 401);
  assert.equal(response.headers.get('set-cookie'), null);
  assert.match(await response.text(), /did not match/);
});

test('the correct password sets a session and redirects only to a safe same-origin path', async () => {
  const response = await handlePreviewRequest(loginRequest(env.PREVIEW_PASSWORD, '/#plans'), env, {}, fakeApp);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), '/#plans');
  const setCookie = response.headers.get('set-cookie');
  assert.match(setCookie, /^__Host-psk_preview=/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /Secure/);
  const crossOrigin = await handlePreviewRequest(loginRequest(env.PREVIEW_PASSWORD, 'https://evil.example/'), env, {}, fakeApp);
  assert.equal(crossOrigin.headers.get('location'), '/');
});

test('an authenticated request injects only the fixed preview identity and preserves the body', async () => {
  const token = await validToken();
  const request = new Request(`${origin}/api/workspace`, {
    method: 'POST',
    headers: {
      cookie: cookie(token),
      'content-type': 'application/json',
      'oai-authenticated-user-id': 'attacker',
      'oai-authenticated-user-email': 'attacker@example.invalid',
      'oai-authenticated-user-full-name': 'Attacker'
    },
    body: JSON.stringify({ ok: true })
  });
  const response = await handlePreviewRequest(request, env, {}, fakeApp);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    owner: 'preview-owner',
    email: 'preview@example.invalid',
    name: 'PhysioSidekick preview',
    method: 'POST',
    body: '{"ok":true}'
  });
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(response.headers.get('vary'), 'Cookie');
  assert.equal(response.headers.get('cache-control'), 'no-store, private');
});

test('a tampered or expired session is rejected', async () => {
  const token = await validToken();
  const tampered = await handlePreviewRequest(new Request(`${origin}/api/workspace`, { headers: { cookie: cookie(`${token}x`) } }), env, {}, fakeApp);
  assert.equal(tampered.status, 401);
  const expiredToken = await createSession(env.PREVIEW_SESSION_SECRET, Date.now() - 13 * 60 * 60 * 1000);
  const expired = await handlePreviewRequest(new Request(`${origin}/api/workspace`, { headers: { cookie: cookie(expiredToken) } }), env, {}, fakeApp);
  assert.equal(expired.status, 401);
});

test('logout clears the session and returns to the sign-in page', async () => {
  const response = await handlePreviewRequest(new Request(`${origin}/__preview/logout`, {method:'POST',headers:{origin}}), env, {}, fakeApp);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), '/__preview/login');
  assert.match(response.headers.get('set-cookie'), /Max-Age=0/);
});

test('authenticated preview responses preserve existing Vary dimensions and cannot be cached', async () => {
  const token = await validToken();
  const request = new Request(`${origin}/api/workspace`, { headers: { cookie: cookie(token) } });
  const response = await handlePreviewRequest(request, env, {}, async () => new Response('private', {
    headers: { vary: 'Accept-Encoding', 'cache-control': 'public, max-age=3600' }
  }));
  assert.equal(response.headers.get('vary'), 'Accept-Encoding, Cookie');
  assert.equal(response.headers.get('cache-control'), 'no-store, private');
});

test('preview login limiter denies attempts before password validation and fails closed', async () => {
  const keys = [];
  const limited = { ...env, PREVIEW_LOGIN_LIMITER: { limit: async ({ key }) => { keys.push(key); return { success: false }; } } };
  const response = await handlePreviewRequest(loginRequest(env.PREVIEW_PASSWORD, '/', { 'CF-Connecting-IP': '192.0.2.10' }), limited, {}, fakeApp);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '60');
  assert.equal(response.headers.get('set-cookie'), null);
  assert.match(keys[0], /^physiosidekick-preview-login:[A-Za-z0-9_-]{43}$/);
  assert.doesNotMatch(keys[0], /192\.0\.2\.10/);
  for (const limiter of [undefined, {limit: async () => {throw new Error('unavailable');}}, {limit: async () => ({})}]) {
    const result = await handlePreviewRequest(loginRequest(env.PREVIEW_PASSWORD), {...env, PREVIEW_LOGIN_LIMITER: limiter}, {}, fakeApp);
    assert.equal(result.status, 503);
    assert.equal(result.headers.get('set-cookie'), null);
  }
});

test('preview login uses stable per-address buckets, not forwarded user input', async () => {
  const keys = [];
  const limited = {...env, PREVIEW_LOGIN_LIMITER: {limit: async ({key}) => { keys.push(key); return {success:true}; }}};
  for (const [ip, spoof] of [['192.0.2.10','one'],['192.0.2.10','two'],['192.0.2.11','one']]) {
    const r = await handlePreviewRequest(loginRequest('wrong', '/', {'CF-Connecting-IP':ip,'X-Forwarded-For':spoof}), limited, {}, fakeApp);
    assert.equal(r.status,401);
  }
  assert.equal(keys[0],keys[1]);
  assert.notEqual(keys[0],keys[2]);
});

test('cross-origin login forms are rejected without consuming the owner login budget', async () => {
  let calls = 0;
  const limited = {...env, PREVIEW_LOGIN_LIMITER: {limit: async () => {calls++;return {success:true};}}};
  for (const headers of [{origin:'https://other.example'},{origin:'null','sec-fetch-site':'same-origin'},{'sec-fetch-site':'cross-site'},{'sec-fetch-site':'same-site'}]) {
    const r = await handlePreviewRequest(loginRequest(env.PREVIEW_PASSWORD,'/',headers),limited,{},fakeApp);
    assert.equal(r.status,403);
    assert.equal(r.headers.get('set-cookie'),null);
  }
  assert.equal(calls,0);
  assert.equal((await handlePreviewRequest(loginRequest(env.PREVIEW_PASSWORD,'/',{origin,'sec-fetch-site':'same-origin'}),limited,{},fakeApp)).status,303);
});

test('oversized login bodies are rejected even without Content-Length', async () => {
  const r = await handlePreviewRequest(loginRequest('x'.repeat(5000)),env,{},fakeApp);
  assert.equal(r.status,400);
  assert.equal(r.headers.get('set-cookie'),null);
  const declared = await handlePreviewRequest(loginRequest('x','/',{'content-length':'99999'}),env,{},fakeApp);
  assert.equal(declared.status,400);
});

test('preview login rejects absent origin provenance and accepts browser same-origin fallback', async () => {
  for (const fetchSite of [null, 'none', 'same-origin']) {
    const request = loginRequest(env.PREVIEW_PASSWORD);
    request.headers.delete('origin');
    if (fetchSite) request.headers.set('sec-fetch-site', fetchSite);
    const response = await handlePreviewRequest(request, env, {}, fakeApp);
    assert.equal(response.status, fetchSite === 'same-origin' ? 303 : 403);
    if (response.status === 403) assert.equal(response.headers.get('set-cookie'), null);
  }
});

test('preview logout navigation is read-only and only a same-origin POST clears cookies', async () => {
  for (const method of ['GET', 'HEAD']) {
    const response = await handlePreviewRequest(new Request(`${origin}/__preview/logout`, {method}), env, {}, fakeApp);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('set-cookie'), null);
    if (method === 'GET') assert.match(await response.text(), /form method="post" action="\/__preview\/logout"/);
    else assert.equal(await response.text(), '');
  }
  for (const headers of [{}, {origin:'null'}, {origin:'https://hostile.example'}, {'sec-fetch-site':'none'}, {origin,'sec-fetch-site':'cross-site'}]) {
    const response = await handlePreviewRequest(new Request(`${origin}/__preview/logout`, {method:'POST',headers}), env, {}, fakeApp);
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('set-cookie'), null);
  }
  const response = await handlePreviewRequest(new Request(`${origin}/__preview/logout`, {method:'DELETE',headers:{origin}}), env, {}, fakeApp);
  assert.equal(response.status,405);
  assert.equal(response.headers.get('set-cookie'),null);
});
