// Owner-only access gate for the independent Cloudflare preview.
//
// This is deliberately not a production authentication system. It protects a
// private, single-account preview of the app while the ChatGPT Sites identity
// integration remains the production sign-in path. It must not be reused for
// multiple users, paid access or identifiable patient information.
import { accountMode, clearAccountSession } from '../worker/accounts.js';
import { sameOrigin } from '../worker/request-origin.js';

const COOKIE_NAME = '__Host-psk_preview';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_FORM_BYTES = 4096;
const encoder = new TextEncoder();

const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[character]));

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64url(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  try {
    return Uint8Array.from(atob(padded), character => character.charCodeAt(0));
  } catch {
    return null;
  }
}

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function createSession(secret, now = Date.now(), ttl = SESSION_TTL_MS) {
  const expires = now + ttl;
  const payload = String(expires);
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(payload));
  return `${payload}.${base64url(new Uint8Array(signature))}`;
}

export async function verifySession(secret, value, now = Date.now(), ttl = SESSION_TTL_MS) {
  if (typeof secret !== 'string' || secret.length < 32 || typeof value !== 'string') return false;
  const dot = value.indexOf('.');
  if (dot < 1 || dot === value.length - 1) return false;
  const payload = value.slice(0, dot), signature = value.slice(dot + 1);
  if (!/^\d+$/.test(payload)) return false;
  const expires = Number(payload);
  if (!Number.isSafeInteger(expires) || expires <= now || expires > now + ttl + 60_000) return false;
  const decoded = fromBase64url(signature);
  if (!decoded || decoded.length !== 32) return false;
  return crypto.subtle.verify('HMAC', await hmacKey(secret), decoded, encoder.encode(payload));
}

async function digest(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

export async function passwordMatches(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string' || expected.length < 16) return false;
  const [left, right] = await Promise.all([digest(provided), digest(expected)]);
  let difference = left.length ^ right.length;
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    difference |= (left[index] || 0) ^ (right[index] || 0);
  }
  return difference === 0;
}

export function sessionCookie(value, { secure = true, maxAge = SESSION_TTL_MS / 1000 } = {}) {
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(maxAge)}${secure ? '; Secure' : ''}`;
}

export function clearSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Secure`;
}

export function readCookie(request) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const equals = trimmed.indexOf('=');
    if (equals > 0 && trimmed.slice(0, equals) === COOKIE_NAME) return trimmed.slice(equals + 1);
  }
  return null;
}

export function safeNext(value, origin) {
  if (typeof value !== 'string' || !value) return '/';
  if (value.startsWith('//') || value.startsWith('/\\')) return '/';
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin) return '/';
    if (target.pathname.startsWith('/__preview')) return '/';
    // A same-origin URL can normalize to a network-path reference (//host).
    // Never emit that as a relative Location header.
    if (target.pathname.startsWith('//') || target.pathname.startsWith('/\\')) return '/';
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/';
  }
}

function loginPage({ error = '', next = '/', status = error ? 401 : 200 } = {}) {
  return new Response(`<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>PhysioSidekick owner preview</title>
<style>
:root{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;color:#173653;background:#f1f6fc}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px}
main{width:100%;min-width:0;max-width:430px;background:#fff;border:1px solid #dce6f1;border-radius:16px;padding:32px;box-shadow:0 20px 60px #17273b14}
h1{overflow-wrap:anywhere;font-size:1.55rem;line-height:1.25;margin:0 0 12px}
p{line-height:1.6;margin:0 0 18px}
label{display:block;font-weight:600;margin-bottom:8px}
input{width:100%;min-height:48px;border:1px solid #b9c7d6;border-radius:8px;padding:11px 12px;font:inherit;background:#fff;color:#173653}
input:focus-visible,button:focus-visible{outline:3px solid #4e729d;outline-offset:3px}
button{width:100%;min-height:48px;margin-top:16px;border:0;border-radius:8px;background:#1767ad;color:#fff;font:inherit;font-weight:700;cursor:pointer}
button:hover{background:#123c67}
.error{padding:11px 13px;border:1px solid #e3b9ac;border-radius:8px;background:#fff0eb;color:#84351f;margin:0 0 16px}
.small{font-size:.8125rem;color:#526579;margin:18px 0 0}
</style>
</head>
<body>
<main>
<h1>PhysioSidekick owner preview</h1>
<p>This is a private preview. Enter the preview password to continue. Do not enter identifiable patient information.</p>
${error ? `<p class="error" role="alert">${escapeHTML(error)}</p>` : ''}
<form method="post" action="/__preview/login">
<input type="hidden" name="next" value="${escapeHTML(next)}">
<label for="preview-password">Preview password</label>
<input id="preview-password" name="password" type="password" autocomplete="current-password" required autofocus>
<button type="submit">Sign in</button>
</form>
<p class="small">PhysioSidekick is educational software, not patient-specific advice or accredited training. Paid subscriptions remain closed.</p>
</main>
</body>
</html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store, private',
      'x-robots-tag': 'noindex, nofollow',
      'referrer-policy': 'same-origin',
      ...(status === 429 || status === 503 ? { 'retry-after': '60' } : {})
    }
  });
}

// The Cloudflare binding is deliberately required: a misconfigured limiter
// must not silently expose an unlimited password endpoint.
async function loginLimit(request, env) {
  if (typeof env.PREVIEW_LOGIN_LIMITER?.limit !== 'function') return 503;
  try {
    // Cloudflare supplies this header on inbound requests to the public Worker.
    // Missing addresses share a bucket; never trust X-Forwarded-For.
    const address = request.headers.get('CF-Connecting-IP') || 'unknown';
    const key = 'physiosidekick-preview-login:' + base64url(await digest(address));
    const result = await env.PREVIEW_LOGIN_LIMITER.limit({ key });
    if (result?.success === true) return 200;
    return result?.success === false ? 429 : 503;
  } catch {
    return 503;
  }
}

async function boundedLoginBody(request) {
  const declared = request.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_FORM_BYTES)) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0, body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return body + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_FORM_BYTES) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
  } catch {
    try { await reader.cancel(); } catch {}
    return null;
  } finally {
    reader.releaseLock();
  }
}

async function handleLogin(request, env, url) {
  if (request.method === 'GET') {
    return loginPage({ next: safeNext(url.searchParams.get('next'), url.origin) });
  }
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST', 'cache-control': 'no-store' } });
  }
  if (!sameOrigin(request)) {
    return loginPage({ error: 'Open the sign-in page directly and try again.', status: 403 });
  }
  const limit = await loginLimit(request, env);
  if (limit !== 200) {
    return loginPage({ error: limit === 429 ? 'Too many sign-in attempts. Try again in a minute.' : 'Sign-in is temporarily unavailable. Try again in a minute.', status: limit });
  }
  if (!(request.headers.get('content-type') || '').startsWith('application/x-www-form-urlencoded')) {
    return loginPage({ error: 'Use the sign-in form.', next: '/' });
  }
  const body = await boundedLoginBody(request);
  if (body === null) return loginPage({ error: 'The sign-in request was too large or invalid.', status: 400 });
  const form = new URLSearchParams(body);
  const next = safeNext(form.get('next'), url.origin);
  if (!(await passwordMatches(form.get('password'), env.PREVIEW_PASSWORD))) {
    return loginPage({ error: 'That password did not match. Try again.', next });
  }
  const token = await createSession(env.PREVIEW_SESSION_SECRET);
  return new Response(null, {
    status: 303,
    headers: {
      location: next,
      'set-cookie': sessionCookie(token),
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
      'referrer-policy': 'same-origin'
    }
  });
}

async function logout(request, env) {
  if (request.method === 'GET' || request.method === 'HEAD') {
    const body = `<!doctype html><html lang="en-GB"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign out · PhysioSidekick</title><style>body{font:1rem/1.6 system-ui,sans-serif;color:#173653;background:#f1f6fc;padding:24px}main{max-width:430px;margin:8vh auto;padding:24px;background:white;border-radius:16px}button{min-height:48px;padding:12px 24px;font:inherit;background:#1767ad;color:white;border:0;border-radius:8px}a{color:#175ca4}a:focus-visible,button:focus-visible{outline:3px solid #4e729d;outline-offset:3px}</style><main><h1>Sign out of PhysioSidekick?</h1><p>This signs out of your account and the private preview on this browser.</p><form method="post" action="/__preview/logout"><button type="submit">Sign out</button></form><p><a href="/">Return to the app</a></p></main></html>`;
    return new Response(request.method === 'HEAD' ? null : body, { headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store, private',
      'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'same-origin'
    } });
  }
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD, POST', 'cache-control': 'no-store' } });
  if (!sameOrigin(request)) return new Response('Request origin does not match.', { status: 403, headers: { 'cache-control': 'no-store' } });

  const headers = new Headers({
    location: '/__preview/login',
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex, nofollow'
  });
  headers.append('set-cookie', clearSessionCookie());
  if (accountMode(env)) headers.append('set-cookie', await clearAccountSession(request, env));
  return new Response(null, { status: 303, headers });
}

function unauthorized() {
  return new Response(JSON.stringify({ error: 'Preview sign-in required.' }), {
    status: 401,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store, private',
      'x-robots-tag': 'noindex, nofollow'
    }
  });
}

export async function handlePreviewRequest(request, env, ctx, app, { injectIdentity = true } = {}) {
  if (!env.PREVIEW_PASSWORD || env.PREVIEW_PASSWORD.length < 16 || !env.PREVIEW_SESSION_SECRET || env.PREVIEW_SESSION_SECRET.length < 32) {
    return new Response('Preview access is not configured.', {
      status: 503,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '300' }
    });
  }
  const url = new URL(request.url);
  if (url.pathname === '/__preview/login') return handleLogin(request, env, url);
  if (url.pathname === '/__preview/logout') return logout(request, env);

  const token = readCookie(request);
  if (!(await verifySession(env.PREVIEW_SESSION_SECRET, token))) {
    const acceptsHTML = (request.headers.get('accept') || '').includes('text/html');
    if ((request.method === 'GET' || request.method === 'HEAD') && acceptsHTML) {
      const next = `${url.pathname}${url.search}`;
      return new Response(null, {
        status: 302,
        headers: {
          location: `${url.origin}/__preview/login?next=${encodeURIComponent(next)}`,
          'cache-control': 'no-store',
          'x-robots-tag': 'noindex, nofollow'
        }
      });
    }
    return unauthorized();
  }

  const headers = new Headers(request.headers);
  for (const name of [
    'oai-authenticated-user-id',
    'oai-authenticated-user-email',
    'oai-authenticated-user-full-name',
    'oai-authenticated-user-full-name-encoding'
  ]) headers.delete(name);
  if (injectIdentity) {
    headers.set('oai-authenticated-user-id', env.PREVIEW_OWNER_ID || 'preview-owner');
    headers.set('oai-authenticated-user-email', env.PREVIEW_OWNER_EMAIL || 'preview@example.invalid');
    headers.set('oai-authenticated-user-full-name', env.PREVIEW_OWNER_NAME || 'PhysioSidekick preview');
  }

  const response = await app(new Request(request, { headers }), env, ctx);
  const responseHeaders = new Headers(response.headers);
  responseHeaders.set('x-robots-tag', 'noindex, nofollow');
  responseHeaders.set('cache-control', 'no-store, private');
  const vary = responseHeaders.get('vary');
  if (!vary) responseHeaders.set('vary', 'Cookie');
  else if (!vary.split(',').some(name => ['cookie', '*'].includes(name.trim().toLowerCase()))) {
    responseHeaders.set('vary', `${vary}, Cookie`);
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: responseHeaders });
}
