// Read-only post-deployment checks. No passwords, cookies or user data.
import assert from 'node:assert/strict';
const origin = 'https://physiosidekick-preview.theconfidentphysio.workers.dev';
const checks = [];
const get = async (path, headers = {}) => fetch(origin + path, { redirect: 'manual', headers, signal: AbortSignal.timeout(15000) });
const sameOrigin = location => {
  assert.ok(location, 'redirect must include a location');
  assert.equal(new URL(location, origin).origin, origin);
  return new URL(location, origin);
};

function assertSecurityHeaders(response, path) {
  const csp = response.headers.get('content-security-policy') || '';
  for (const directive of ["default-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) {
    assert.ok(csp.includes(directive), `${path} CSP missing ${directive}`);
  }
  assert.match(response.headers.get('strict-transport-security') || '', /max-age=31536000/, `${path} HSTS`);
  assert.equal(response.headers.get('x-frame-options'), 'DENY', `${path} frame options`);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff', `${path} nosniff`);
  const nativeFormPage = ['/__preview/login', '/__preview/account/login', '/__preview/account/register', '/__preview/account/recovery', '/__preview/account/recovery-setup', '/__preview/account/recovery-email'].includes(path);
  assert.equal(response.headers.get('referrer-policy'), nativeFormPage ? 'same-origin' : 'no-referrer', `${path} referrer policy`);
  assert.equal(response.headers.get('cross-origin-opener-policy'), 'same-origin', `${path} COOP`);
  assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin', `${path} CORP`);
  assert.equal(response.headers.get('x-permitted-cross-domain-policies'), 'none', `${path} cross-domain policy`);

  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow', `${path} robots policy`);
  const permissions = response.headers.get('permissions-policy') || '';
  for (const feature of ['camera=()', 'microphone=()', 'geolocation=()', 'payment=()']) {
    assert.ok(permissions.includes(feature), `${path} permissions missing ${feature}`);
  }
  assert.equal(response.headers.get('access-control-allow-origin'), null, `${path} must not enable CORS`);
}

const root = await get('/', { accept: 'text/html' });
assert.equal(root.status, 302, 'root must require sign-in');
assertSecurityHeaders(root, '/');
const target = sameOrigin(root.headers.get('location'));
assert.equal(target.pathname, '/__preview/login');
checks.push(['/', root.status, 'gate redirect + security headers']);

const login = await get('/__preview/login');
assert.equal(login.status, 200);
assert.match(login.headers.get('cache-control'), /no-store/);
assert.match(await login.text(), /Preview password/);
assertSecurityHeaders(login, '/__preview/login');
checks.push(['/__preview/login', login.status, 'no-store + security headers']);

for (const path of ['/api/workspace', '/api/membership', '/api/privacy-admin', '/app.js', '/skeleton.glb', '/muscles.glb', '/student-units.js', '/learning-packs.js']) {
  const result = await get(path, { 'oai-authenticated-user-id': 'public-smoke-test', 'oai-authenticated-user-email': 'public-smoke@example.invalid' });
  assert.equal(result.status, 401, path);
  assert.match(result.headers.get('cache-control'), /no-store/, path);
  assert.equal(result.headers.get('set-cookie'), null, path);
  assertSecurityHeaders(result, path);
  await result.body?.cancel();
  checks.push([path, result.status, 'denied even with spoofed identity']);
}

const manifest = await get('/manifest.webmanifest');
assert.equal(manifest.status, 200);
assertSecurityHeaders(manifest, '/manifest.webmanifest');
await manifest.body?.cancel();
checks.push(['/manifest.webmanifest', manifest.status, 'public branding asset']);

for (const path of ['/__preview/account/login', '/__preview/account/register', '/__preview/account/recovery', '/__preview/account/recovery-setup', '/__preview/account/recovery-email']) {
  const result = await get(path, { accept: 'text/html' });
  assert.equal(result.status, 302, path);
  const redirect = sameOrigin(result.headers.get('location'));
  assert.equal(redirect.pathname, '/__preview/login', path);
  assert.match(redirect.searchParams.get('next') || '', /^\/__preview\/account\//, path);
  assertSecurityHeaders(result, path);
  await result.body?.cancel();
  checks.push([path, result.status, 'account page stays behind preview gate']);
}

const accountAPI = await get('/api/account');
assert.equal(accountAPI.status, 401);
assert.match(await accountAPI.text(), /Preview sign-in required/);
assertSecurityHeaders(accountAPI, '/api/account');
checks.push(['/api/account', accountAPI.status, 'no account discovery before preview gate']);

const accountLogin = await fetch(`${origin}/api/account/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin, accept: 'application/json' },
  body: JSON.stringify({ email: 'nobody@example.invalid', password: 'not-a-real-password' }),
  redirect: 'manual',
  signal: AbortSignal.timeout(15000)
});
assert.equal(accountLogin.status, 401);
assert.equal(accountLogin.headers.get('set-cookie'), null);
assertSecurityHeaders(accountLogin, '/api/account/login');
await accountLogin.body?.cancel();
checks.push(['/api/account/login', accountLogin.status, 'blocked before preview gate']);

const logout = await get('/__preview/logout');
assert.equal(logout.status, 303);
assert.equal(sameOrigin(logout.headers.get('location')).pathname, '/__preview/login');
const cleared = typeof logout.headers.getSetCookie === 'function' ? logout.headers.getSetCookie() : [logout.headers.get('set-cookie')].filter(Boolean);
assert.ok(cleared.some(value => value.startsWith('__Host-psk_preview=') && /Max-Age=0/.test(value)), 'preview cookie must clear');
for (const value of cleared) {
  assert.match(value, /Path=\//);
  assert.match(value, /HttpOnly/);
  assert.match(value, /Secure/);
  assert.match(value, /SameSite=(Lax|Strict)/);
}
assert.ok(cleared.some(value => value.startsWith('__Host-psk_preview=') && /SameSite=Strict/.test(value)), 'preview cookie must be SameSite=Strict');
assertSecurityHeaders(logout, '/__preview/logout');
checks.push(['/__preview/logout', logout.status, 'clears cookie with secure flags']);

console.log(JSON.stringify({
  scope: 'Public unauthenticated checks on the independent preview; no credentials, cookies or workspace contents',
  origin,
  checks
}, null, 2));
