import test from 'node:test';
import assert from 'node:assert/strict';
import entry from '../preview/entry.js';
import { createSession } from '../preview/auth.js';

const origin = 'https://preview.example';
const baseEnv = () => ({
  PREVIEW_PASSWORD: 'preview-password-123456',
  PREVIEW_SESSION_SECRET: 'preview-session-secret-that-is-long-enough-123',
  ACCOUNT_MODE: 'single',
  ASSETS: {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === '/manifest.webmanifest') {
        return new Response('{"name":"PhysioSidekick"}', { headers: { 'content-type': 'application/manifest+json' } });
      }
      return new Response('asset', { headers: { 'content-type': 'image/svg+xml' } });
    }
  }
});

test('public preview assets carry no-referrer, noindex and the security policy', async () => {
  const env = baseEnv();
  const response = await entry.fetch(new Request(`${origin}/manifest.webmanifest`), env, {});
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/manifest\+json/);
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('favicon aliases stay inside the public asset allow-list', async () => {
  const env = baseEnv();
  let requested = '';
  env.ASSETS.fetch = async request => {
    requested = new URL(request.url).pathname;
    return new Response('icon', { headers: { 'content-type': 'image/svg+xml' } });
  };
  const response = await entry.fetch(new Request(`${origin}/favicon.ico`), env, {});
  assert.equal(response.status, 200);
  assert.equal(requested, '/icon.svg');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
});

test('path normalization cannot turn a public asset into an API bypass', async () => {
  const env = baseEnv();
  for (const path of ['/manifest.webmanifest/../api/workspace', '/manifest.webmanifest/%2e%2e/api/workspace']) {
    const response = await entry.fetch(new Request(`${origin}${path}`, {
      headers: {
        accept: 'application/json',
        'oai-authenticated-user-id': 'spoofed-owner',
        'oai-authenticated-user-email': 'spoofed@example.com'
      }
    }), env, {});
    assert.equal(response.status, 401, path);
    assert.match(await response.text(), /Preview sign-in required/, path);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow', path);
  }
});

test('a valid preview session without an account session cannot fall back to the owner', async () => {
  const env = { ...baseEnv(), ACCOUNT_MODE: 'multi' };
  const previewToken = await createSession(env.PREVIEW_SESSION_SECRET);
  const response = await entry.fetch(new Request(`${origin}/api/workspace`, {
    headers: {
      accept: 'application/json',
      cookie: `__Host-psk_preview=${previewToken}`,
      'oai-authenticated-user-id': 'spoofed-owner',
      'oai-authenticated-user-email': 'spoofed@example.com'
    }
  }), env, {});
  assert.equal(response.status, 401);
  const body = await response.json();
  assert.equal(body.code, 'ACCOUNT_SIGN_IN_REQUIRED');
  assert.equal(JSON.stringify(body).includes('preview-owner'), false);
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
});

test('account pages remain behind the preview gate and mutation methods are not public', async () => {
  const env = baseEnv();
  const page = await entry.fetch(new Request(`${origin}/__preview/account/login`, { headers: { accept: 'text/html' } }), env, {});
  assert.equal(page.status, 302);
  const location = new URL(page.headers.get('location'), origin);
  assert.equal(location.pathname, '/__preview/login');
  assert.match(location.searchParams.get('next') || '', /^\/__preview\/account\/login/);

  const manifestPost = await entry.fetch(new Request(`${origin}/manifest.webmanifest`, { method: 'POST' }), env, {});
  assert.equal(manifestPost.status, 401);
  assert.match(await manifestPost.text(), /Preview sign-in required/);
});

test('native sign-in and registration pages preserve same-origin provenance without enabling cross-origin disclosure', async () => {
  const env = { ...baseEnv(), ACCOUNT_MODE: 'multi', DB: {} };
  const token = await createSession(env.PREVIEW_SESSION_SECRET);
  for (const path of ['/__preview/login', '/__preview/logout', '/__preview/account/login', '/__preview/account/register']) {
    const response = await entry.fetch(new Request(`${origin}${path}`, { headers: { cookie: `__Host-psk_preview=${token}` } }), env, {});
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /<form method="post"/, path);
    assert.equal(response.headers.get('referrer-policy'), 'same-origin', path);
    assert.match(response.headers.get('content-security-policy'), /form-action 'self'/, path);
    assert.equal(response.headers.get('access-control-allow-origin'), null, path);
    assert.match(response.headers.get('cache-control'), /no-store/, path);
  }
});
