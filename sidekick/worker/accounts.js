import {exportCareerPreference} from './career-preferences.js';
import {exportLearningPreferences} from './learning-preferences.js';
import {exportLibraryPreference} from './library-preferences.js';
// Invite-only individual accounts for the independent preview.
//
// This is deliberately scoped to the password-protected preview. It is not a
// public registration system; owner-only recovery email is separately gated. It is not a substitute for
// the ChatGPT Sites identity integration. The outer preview gate must still be
// enabled. Account sessions are opaque random tokens; only their SHA-256 hashes
// are stored. New/changed passwords use versioned scrypt; legacy PBKDF2 verifies
// and upgrades only after a correct sign-in. All passwords keep a per-account salt.
import {billingClosureSandboxEnabled,verifySettledSandboxBilling} from './billing-closure.js';
import { billingClosurePredicate, memberHeaders, memberRow } from './membership.js';
import { sameOrigin } from './request-origin.js';
import { publicationSubject } from './publication-budget.js';
import { hashScryptPassword, verifyScryptPassword, isScryptRecord, PasswordKdfUnavailable } from './password-kdf.js';
import { passkeyCandidate, invalidPasskeyConfig } from './passkey-policy.js';

export const ACCOUNT_COOKIE = '__Host-psk_account';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Cloudflare Workers WebCrypto rejects PBKDF2 iteration counts above 100,000.
// Legacy counts remain stored per account. New records use scrypt-v1 with
// a zero legacy-iteration marker; unsupported versions fail closed.
const MAX_BODY_BYTES = 8 * 1024;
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

async function sha256(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

function equalBytes(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export function cleanDisplayName(value) {
  if (typeof value !== 'string') return null;
  const name = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (name.length < 1 || name.length > 80) return null;
  return name;
}

export function passwordProblem(password, email = '') {
  if (typeof password !== 'string') return 'Enter a password.';
  if (password.length < 12) return 'Use at least 12 characters.';
  if (password.length > 128) return 'Use no more than 128 characters.';
  if (email && password.toLowerCase() === email.toLowerCase()) return 'The password must differ from the email address.';
  if (new Set(password).size < 4) return 'Use a less repetitive password.';
  return '';
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, key, 256));
}

export async function hashPassword(password, iterations) {
  if (iterations === undefined) return hashScryptPassword(password);
  // Explicit legacy construction exists for compatibility fixtures, never the
  // default for registration, password changes, recovery or sign-in upgrades.
  if (typeof password !== 'string' || password.length < 1 || password.length > 128 || !Number.isSafeInteger(iterations) || iterations < 100000 || iterations > 1000000) throw new TypeError('Invalid legacy KDF parameters');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, iterations);
  return { hash: base64url(hash), salt: base64url(salt), iterations };
}

export async function verifyPassword(password, row) {
  if (typeof password !== 'string' || password.length < 1 || password.length > 128 || !row?.password_hash || !row?.password_salt) return false;
  if (isScryptRecord(row)) return verifyScryptPassword(password, row);
  const salt = fromBase64url(row.password_salt);
  const expected = fromBase64url(row.password_hash);
  const iterations = Number(row.password_iterations);
  if (salt?.length !== 16 || expected?.length !== 32 || !Number.isSafeInteger(iterations) || iterations < 100_000 || iterations > 1_000_000) return false;
  let actual;
  try { actual = await derive(password, salt, iterations); } catch { return false; }
  return equalBytes(actual, expected);
}

async function dummyPasswordCheck(password) {
  // Keep unknown-email logins roughly as expensive as real ones.
  await hashScryptPassword(password);
}

function sessionToken() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

function tokenHash(token) {
  return sha256(token).then(base64url);
}

export function readCookie(request, name = ACCOUNT_COOKIE) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const equals = trimmed.indexOf('=');
    if (equals > 0 && trimmed.slice(0, equals) === name) return trimmed.slice(equals + 1);
  }
  return null;
}

function sessionCookie(token, maxAge = SESSION_TTL_MS / 1000) {
  return `${ACCOUNT_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.floor(maxAge)}`;
}

function clearSessionCookie() {
  return `${ACCOUNT_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function safeNext(value, origin) {
  if (typeof value !== 'string' || !value) return '/';
  if (value.startsWith('//') || value.startsWith('/\\')) return '/';
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin) return '/';
    if (target.pathname.startsWith('/__preview')) return '/';
    if (target.pathname.startsWith('//') || target.pathname.startsWith('/\\')) return '/';
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/';
  }
}

async function readBody(request, { form = false } = {}) {
  const declared = request.headers.get('content-length');
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY_BYTES)) return null;
  if (!request.body) return form ? new URLSearchParams() : {};
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0, text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch {
    try { await reader.cancel(); } catch {}
    return null;
  } finally {
    reader.releaseLock();
  }
  if (form) return new URLSearchParams(text);
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function rateLimit(env, request, scope, extra = '') {
  if (typeof env.PREVIEW_LOGIN_LIMITER?.limit !== 'function') return { ok: false, status: 503 };
  const address = request.headers.get('CF-Connecting-IP') || 'unknown';
  const digest = base64url(await sha256(`${address}:${extra}`));
  try {
    const result = await env.PREVIEW_LOGIN_LIMITER.limit({ key: `physiosidekick-account-${scope}:${digest}` });
    if (result?.success === true) return { ok: true };
    return { ok: false, status: result?.success === false ? 429 : 503 };
  } catch {
    return { ok: false, status: 503 };
  }
}

async function accountLoginLimit(env, email, now) {
  const key = `physiosidekick-account-login-identity:${base64url(await sha256(email))}`;
  let status = 503;
  try {
    const result = await env.PREVIEW_LOGIN_LIMITER?.limit({ key });
    if (result?.success === true) {
      // The Cloudflare binding is approximate. This UPSERT is the authoritative
      // five-attempt, 60-second account budget, including across Worker instances.
      const row = await env.DB.prepare(`INSERT INTO account_login_budgets (identity_hash,window_started_at,attempts)
        VALUES (?, ?, 1)
        ON CONFLICT(identity_hash) DO UPDATE SET
          attempts = CASE WHEN window_started_at <= excluded.window_started_at - 60000 THEN 1 ELSE MIN(attempts + 1, 6) END,
          window_started_at = CASE WHEN window_started_at <= excluded.window_started_at - 60000 THEN excluded.window_started_at ELSE window_started_at END
        RETURNING attempts`).bind(key, now).first();
      if (Number.isInteger(row?.attempts) && row.attempts >= 1 && row.attempts <= 5) return { ok: true };
      if (row?.attempts === 6) status = 429;
    }
    if (result?.success === false) status = 429;
  } catch {}
  // Counts/reasons only; no email, IP, password, cookie, token or limiter key.
  console.warn('account_login_guard', JSON.stringify({ scope: 'account', status }));
  return { ok: false, status };
}

function apiJSON(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...memberHeaders, ...headers }
  });
}

async function accountByEmail(env, email) {
  return env.DB.prepare('SELECT * FROM accounts WHERE email = ?').bind(email).first();
}

async function accountById(env, id) {
  return env.DB.prepare('SELECT * FROM accounts WHERE id = ?').bind(id).first();
}

function publicAccount(row) {
  return row ? { id: row.id, email: row.email, name: row.display_name, role: row.role, createdAt: row.created_at } : null;
}

async function cleanupSessions(env, now) {
  // Bounded, indexed housekeeping on successful session creation. Expired
  // counters also reset atomically when their identity next attempts sign-in.
  await env.DB.prepare('DELETE FROM account_login_budgets WHERE identity_hash IN (SELECT identity_hash FROM account_login_budgets WHERE window_started_at < ? LIMIT 100)').bind(now - 86400000).run();
  await env.DB.prepare('DELETE FROM account_sessions WHERE expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < ?)').bind(now, now - 30 * 86400000).run();
}

async function createSession(env, accountId, request, now, expectedHash = null) {
  const token = sessionToken();
  const hash = await tokenHash(token);
  const userAgent = (request.headers.get('user-agent') || '').slice(0, 300);
  await cleanupSessions(env, now);
  if (expectedHash !== null) {
    const inserted = await env.DB.prepare(
      'INSERT INTO account_sessions (token_hash, account_id, created_at, expires_at, last_seen_at, user_agent) SELECT ?, ?, ?, ?, ?, ? FROM accounts WHERE id = ? AND password_hash = ? AND disabled_at IS NULL RETURNING token_hash'
    ).bind(hash, accountId, now, now + SESSION_TTL_MS, now, userAgent, accountId, expectedHash).first();
    if (!inserted) return null;
  } else {
  await env.DB.prepare('INSERT INTO account_sessions (token_hash, account_id, created_at, expires_at, last_seen_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)').bind(hash, accountId, now, now + SESSION_TTL_MS, now, userAgent).run();
  }
  return { token, hash, createdAt: now, expiresAt: now + SESSION_TTL_MS };
}

// The raw token belongs only in the HttpOnly cookie. API responses expose
// timestamps so the client can show expiry without receiving the credential.
function sessionInfo(session) {
  return { createdAt: session.createdAt, expiresAt: session.expiresAt };
}

async function revokeSession(env, hash, now) {
  if (!hash) return;
  await env.DB.prepare('UPDATE account_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL').bind(now, hash).run();
}

// Used by the preview-gate logout so signing out of the preview cannot leave a
// seven-day account session resumable by the next person using the device.
export async function clearAccountSession(request, env, now = Date.now()) {
  if (!accountMode(env) || !env.DB) return clearSessionCookie();
  const resolved = await resolveAccount(request, env, now);
  if (resolved.tokenHash) await revokeSession(env, resolved.tokenHash, now);
  return clearSessionCookie();
}

async function revokeAllSessions(env, accountId, now, exceptHash = '') {
  await env.DB.prepare('UPDATE account_sessions SET revoked_at = ? WHERE account_id = ? AND revoked_at IS NULL AND token_hash != ?').bind(now, accountId, exceptHash).run();
}

export async function resolveAccount(request, env, now = Date.now()) {
  if (invalidPasskeyConfig(env)) return { account:null, session:null, invalid:true };
  const token = readCookie(request);
  if (!token) return { account: null, session: null, present: false };
  if (!env.DB) return { account: null, session: null, present: true, invalid: true, error: 'Account storage is unavailable.' };
  const hash = await tokenHash(token);
  if (passkeyCandidate(env)) {
    const security = await env.DB.prepare(`SELECT p.mode,p.epoch,k.epoch AS session_epoch,k.level
      FROM account_sessions s LEFT JOIN passkey_accounts p ON p.account_id=s.account_id
      LEFT JOIN passkey_sessions k ON k.token_hash=s.token_hash WHERE s.token_hash=?`).bind(hash).first();
    if (security && ((security.level && (security.level !== 'passkey' || security.session_epoch !== security.epoch)) ||
      (security.mode === 'passkey' && security.level !== 'passkey'))) {
      return {account:null,session:null,present:true,invalid:true,tokenHash:hash};
    }
  }
  const row = await env.DB.prepare('SELECT s.token_hash, s.account_id, s.created_at, s.expires_at, s.last_seen_at, s.revoked_at, a.email, a.display_name, a.role, a.disabled_at FROM account_sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?').bind(hash).first();
  if (!row || row.revoked_at || Number(row.expires_at) <= now || row.disabled_at) {
    return { account: null, session: null, present: true, invalid: true, tokenHash: hash };
  }
  if (now - Number(row.last_seen_at) > 5 * 60 * 1000) {
    await env.DB.prepare('UPDATE account_sessions SET last_seen_at = ? WHERE token_hash = ? AND revoked_at IS NULL').bind(now, hash).run();
  }
  return {
    account: { id: row.account_id, email: row.email, name: row.display_name, role: row.role },
    session: { createdAt: row.created_at, expiresAt: row.expires_at },
    present: true,
    tokenHash: hash
  };
}

export function withAccountHeaders(request, account) {
  const headers = new Headers(request.headers);
  for (const name of ['oai-authenticated-user-id', 'oai-authenticated-user-email', 'oai-authenticated-user-full-name', 'oai-authenticated-user-full-name-encoding']) headers.delete(name);
  headers.set('oai-authenticated-user-id', account.id);
  headers.set('oai-authenticated-user-email', account.email);
  headers.set('oai-authenticated-user-full-name', account.name);
  return new Request(request, { headers });
}

export function accountMode(env) {
  return env.ACCOUNT_MODE === 'multi';
}

export function accountRequired(request, resolved = {}) {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/')) {
    return apiJSON({ error: resolved.invalid ? 'Your account session has ended. Sign in again.' : 'Sign in to your PhysioSidekick account.', code: 'ACCOUNT_SIGN_IN_REQUIRED', mode: 'multi' }, 401);
  }
  const acceptsHTML = (request.headers.get('accept') || '').includes('text/html');
  if ((request.method === 'GET' || request.method === 'HEAD') && acceptsHTML) {
    const next = `${url.pathname}${url.search}`;
    return new Response(null, {
      status: 302,
      headers: { location: `${url.origin}/__preview/account/login?next=${encodeURIComponent(next)}`, 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' }
    });
  }
  return new Response('Account sign-in required.', { status: 401, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
}

function page({ title, body, status = 200, retryAfter = null }) {
  return new Response(`<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${escapeHTML(title)} · PhysioSidekick</title>
<style>
:root{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;color:#173653;background:#f1f6fc}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px}
main{width:100%;min-width:0;max-width:460px;background:#fff;border:1px solid #dce6f1;border-radius:16px;padding:32px;box-shadow:0 20px 60px #17273b14}
h1{overflow-wrap:anywhere;font-size:1.55rem;line-height:1.25;margin:0 0 12px}
p{line-height:1.6;margin:0 0 18px}
label{display:block;font-weight:600;margin-bottom:8px}
input{width:100%;min-height:48px;border:1px solid #b9c7d6;border-radius:8px;padding:11px 12px;font:inherit;background:#fff;color:#173653}
input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #4e729d;outline-offset:3px}
button{width:100%;min-height:48px;margin-top:16px;border:0;border-radius:8px;background:#1767ad;color:#fff;font:inherit;font-weight:700;cursor:pointer}
button:hover{background:#123c67}
.error{padding:11px 13px;border:1px solid #e3b9ac;border-radius:8px;background:#fff0eb;color:#84351f;margin:0 0 16px}
.small{font-size:.8125rem;color:#526579;margin:18px 0 0}
a{color:#175ca4}
</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store, private',
      'x-robots-tag': 'noindex, nofollow',
      'referrer-policy': 'same-origin',
      ...(retryAfter ? { 'retry-after': String(retryAfter) } : {})
    }
  });
}

function loginPage({ error = '', notice = '', next = '/', status = error ? 401 : 200, retryAfter = null } = {}) {
  return page({
    title: 'Sign in',
    status,
    retryAfter,
    body: `<h1>Sign in to PhysioSidekick</h1>
<p>This is a private, invite-only preview. Use the account details provided by the preview owner. Do not enter identifiable patient information.</p>
${notice ? `<p class="small" role="status">${escapeHTML(notice)}</p>` : ''}
${error ? `<p class="error" role="alert">${escapeHTML(error)}</p>` : ''}
<form method="post" action="/__preview/account/login">
<input type="hidden" name="next" value="${escapeHTML(next)}">
<label for="account-email">Email</label>
<input id="account-email" name="email" type="email" autocomplete="email" required autofocus>
<label for="account-password" style="margin-top:14px">Password</label>
<input id="account-password" name="password" type="password" autocomplete="current-password" required>
<button type="submit">Sign in</button>
</form>
<p class="small"><a href="/__preview/account/recovery">Forgot password?</a></p>
<p class="small">Have an invite code? <a href="/__preview/account/register">Create your account</a>.</p>
<p class="small">No public registration. Paid subscriptions remain closed.</p><form method="post" action="/__preview/logout"><button type="submit">Sign out of the preview gate</button></form>`
  });
}

function registerPage({ error = '', code = '', status = error ? 400 : 200, retryAfter = null } = {}) {
  return page({
    title: 'Create account',
    status,
    retryAfter,
    body: `<h1>Create your preview account</h1>
<p>Registration is invite-only. Enter the one-time code from the preview owner. Your account is separate from every other reviewer account. Do not enter identifiable patient information.</p>
${error ? `<p class="error" role="alert">${escapeHTML(error)}</p>` : ''}
<form method="post" action="/__preview/account/register">
<label for="invite-code">Invite code</label>
<input id="invite-code" name="code" type="text" autocomplete="one-time-code" required value="${escapeHTML(code)}">
<label for="account-name" style="margin-top:14px">Name</label>
<input id="account-name" name="displayName" type="text" autocomplete="name" maxlength="80" required>
<label for="account-email" style="margin-top:14px">Email</label>
<input id="account-email" name="email" type="email" autocomplete="email" required>
<label for="account-password" style="margin-top:14px">Password</label>
<input id="account-password" name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
<label for="account-password-confirm" style="margin-top:14px">Confirm password</label>
<input id="account-password-confirm" name="confirmPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
<button type="submit">Create account</button>
</form>
<p class="small">Already have an account? <a href="/__preview/account/login">Sign in</a>.</p>`
  });
}

async function findInvite(env, code, now) {
  if (typeof code !== 'string' || code.length < 16 || code.length > 128) return null;
  const hash = await tokenHash(code);
  return env.DB.prepare('SELECT * FROM account_invites WHERE code_hash = ? AND used_at IS NULL AND expires_at > ?').bind(hash, now).first();
}

async function registerAccount(env, { code, email, displayName, password }, now) {
  const normalized = normalizeEmail(email);
  if (!normalized) return { error: 'Enter a valid email address.' };
  const name = cleanDisplayName(displayName);
  if (!name) return { error: 'Enter a name of up to 80 characters.' };
  const problem = passwordProblem(password, normalized);
  if (problem) return { error: problem };
  const invite = await findInvite(env, code, now);
  if (!invite) return { error: 'That invite code is invalid, used or expired. Ask the preview owner for a new code.' };
  if (invite.email && invite.email !== normalized) return { error: 'That invite code was issued for a different email address.' };
  const existing = await accountByEmail(env, normalized);
  if (existing) return { error: 'An account with that email already exists. Sign in instead.' };
  const passwordRow = await hashPassword(password);
  const id = `acct_${crypto.randomUUID()}`;
  // D1 batches run transactionally. Recheck the invite inside the same
  // transaction as account creation so revocation, expiry or concurrent use
  // cannot leave an orphan account or consume a code without its account.
  if (typeof env.DB.batch !== 'function') return { error: 'Registration storage is temporarily unavailable.' };
  const claimedAt = Date.now();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO accounts (id, email, display_name, role, password_hash, password_salt, password_iterations, created_at, updated_at)
      SELECT ?, ?, ?, 'member', ?, ?, ?, ?, ? FROM account_invites
      WHERE id = ? AND used_at IS NULL AND expires_at > ? AND (email IS NULL OR email = ?)
      ON CONFLICT(email) DO NOTHING`).bind(id, normalized, name, passwordRow.hash, passwordRow.salt, passwordRow.iterations, claimedAt, claimedAt, invite.id, claimedAt, normalized),
    env.DB.prepare(`UPDATE account_invites SET used_at = ?, used_by = ?
      WHERE id = ? AND used_at IS NULL AND EXISTS (SELECT 1 FROM accounts WHERE id = ?)`)
      .bind(claimedAt, id, invite.id, id)
  ]);
  if (!(await accountById(env, id))) return { error: 'That invite is no longer available or the email is already registered. Ask the preview owner for a new code, or sign in.' };
  return { account: { id, email: normalized, name, role: 'member' } };
}

async function loginAccount(env, { email, password }, request, now) {
  const normalized = normalizeEmail(email);
  if (!normalized) return { error: 'Enter a valid email address.', status: 400 };
  if (typeof password !== 'string' || password.length < 1) return { error: 'Enter your password.', status: 400 };
  if (password.length > 128) return { error: 'Use no more than 128 characters for your password.', status: 400 };
  // Separate from the existing per-IP budget: rotating IPs must not provide
  // unlimited guesses at one normalised account. Applies to unknown emails too.
  const budget = await accountLoginLimit(env, normalized, now);
  if (!budget.ok) return { error: budget.status === 429 ? 'Too many sign-in attempts. Try again shortly.' : 'Sign-in is temporarily unavailable.', status: budget.status };
  const row = await accountByEmail(env, normalized);
  if (!row) {
    await dummyPasswordCheck(password);
    return { error: 'That email and password did not match.', status: 401 };
  }
  // Verify first so a wrong password cannot reveal that an account exists but
  // is disabled. The disabled message is returned only to the credential holder.
  if (!(await verifyPassword(password, row))) {
    if (!isScryptRecord(row)) await dummyPasswordCheck(password);
    return { error: 'That email and password did not match.', status: 401 };
  }
  if (row.disabled_at) return { error: 'This account is disabled. Contact the preview owner.', status: 403 };
  let expectedHash = row.password_hash;
  if (!isScryptRecord(row) && env.ACCOUNT_PASSWORD_UPGRADE !== 'false') {
    const next = await hashPassword(password);
    const upgraded = await env.DB.prepare(`UPDATE accounts
      SET password_hash = ?, password_salt = ?, password_iterations = ?, password_rehash_only = 1, updated_at = ?
      WHERE id = ? AND password_hash = ? AND password_salt = ? AND password_iterations = ? AND disabled_at IS NULL
      RETURNING password_hash`).bind(next.hash, next.salt, next.iterations, Date.now(), row.id, row.password_hash, row.password_salt, row.password_iterations).first();
    if (!upgraded) return {error: 'Credentials changed. Sign in again.', status: 409};
    expectedHash = next.hash;
  }
  const session = await createSession(env, row.id, request, now, expectedHash);
  if (!session) return { error: 'Sign in again.', status: 401 };
  return { account: publicAccount(row), session, token: session.token };
}

const billingClosureResponse=()=>apiJSON({
  error:'This account has a billing record that needs review before closure. Use Manage subscription if available, or contact support. No account data was removed.',
  code:'ACCOUNT_BILLING_REVIEW_REQUIRED'
},409);
async function deleteAccountData(env, accountId, now, expectedPasswordHash = null, settled = null) {
  if (typeof env.DB.batch !== 'function') throw new Error('Transactional account storage unavailable');
  const tombstone = `deleted:${crypto.randomUUID()}`;
  const subject = await publicationSubject(accountId);
  const closed='NOT EXISTS (SELECT 1 FROM accounts WHERE id = ?)';
  // Check billing and the self-service credential guard in the same mutation
  // as deletion. The last-owner trigger still applies. If the account is
  // still present, every follow-up statement is a no-op.
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM accounts WHERE id = ?
      AND (? IS NULL OR (password_hash = ? AND disabled_at IS NULL))
      AND NOT EXISTS (SELECT 1 FROM memberships WHERE owner_id = accounts.id AND ${billingClosurePredicate}
        AND NOT (? IS NOT NULL AND stripe_customer_id IS ? AND paid_until IS ? AND risk_hold IS ?
          AND checkout_session_id IS ? AND checkout_until IS ? AND checked_at IS ?))`)
      .bind(accountId, expectedPasswordHash, expectedPasswordHash, now,
        settled?.stripe_customer_id??null, settled?.stripe_customer_id??null, settled?.paid_until??null, settled?.risk_hold??null,
        settled?.checkout_session_id??null, settled?.checkout_until??null, settled?.checked_at??null),
    env.DB.prepare(`DELETE FROM publication_budgets WHERE subject_hash = ? AND ${closed}`).bind(subject, accountId),
    env.DB.prepare(`DELETE FROM workspaces WHERE owner_id = ? AND ${closed}`).bind(accountId, accountId),
    env.DB.prepare(`DELETE FROM memberships WHERE owner_id = ? AND ${closed}`).bind(accountId, accountId),
    env.DB.prepare(`DELETE FROM account_sessions WHERE account_id = ? AND ${closed}`).bind(accountId, accountId),
    env.DB.prepare(`DELETE FROM account_invites WHERE created_by = ? AND used_at IS NULL AND ${closed}`).bind(accountId, accountId),
    env.DB.prepare(`UPDATE account_invites SET email = NULL, used_by = NULL WHERE used_by = ? AND ${closed}`).bind(accountId, accountId),
    // Keep used-invite audit rows but remove the deleted account's linkage.
    env.DB.prepare(`UPDATE account_invites SET created_by = ? WHERE created_by = ? AND used_at IS NOT NULL AND ${closed}`).bind(tombstone, accountId, accountId),
    env.DB.prepare(`UPDATE privacy_requests SET owner_id = ?, contact_email = '', status = 'closed', updated_at = ?, closed_at = COALESCE(closed_at, ?), open_key = NULL WHERE owner_id = ? AND ${closed}`).bind(tombstone, now, now, accountId, accountId)
  ]);
  if (!await accountById(env,accountId)) return null;
  const billing=await env.DB.prepare(`SELECT 1 AS present FROM memberships WHERE owner_id = ? AND ${billingClosurePredicate}`).bind(accountId, now).first();
  return billing ? billingClosureResponse() : apiJSON({error:'Account closure was not confirmed. Reopen Account settings before trying again.'},409);
}

async function lastActiveOwner(env, account) {
  // A disabled owner is not counted as active, so removing one must not be
  // blocked by the last-owner guard while another active owner remains.
  if (account.role !== 'owner' || account.disabled_at) return false;
  const row = await env.DB.prepare("SELECT count(*) AS count FROM accounts WHERE role = 'owner' AND disabled_at IS NULL").bind().first();
  return Number(row?.count) <= 1;
}

async function inviteList(env, now) {
  const rows = await env.DB.prepare('SELECT id, email, role, created_at, expires_at, used_at, used_by FROM account_invites WHERE used_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 50').bind(now).all();
  return (rows?.results || []).map(row => ({ id: row.id, email: row.email, role: row.role, createdAt: row.created_at, expiresAt: row.expires_at }));
}

export async function accountsAPI(request, env, billingClientFactory) {
  try { return await handleAccountsAPI(request, env, billingClientFactory); }
  catch (error) {
    if (error instanceof PasswordKdfUnavailable) return apiJSON({error:'Sign-in is temporarily busy or unavailable. Retry shortly.'},503,{'retry-after':'5'});
    // D1 may wrap SQLite trigger errors in a cause. Never expose SQL/details.
    if ([error?.message, error?.cause?.message].some(message => String(message || '').includes('PSK_LAST_ACTIVE_OWNER'))) {
      return apiJSON({ error: 'The last active owner account cannot be removed or disabled. Refresh the account list.' }, 409);
    }
    return apiJSON({ error: 'Account storage could not complete this request. Refresh your account before trying again.' }, 503);
  }
}

async function handleAccountsAPI(request, env, billingClientFactory) {
  const url = new URL(request.url);
  const path = url.pathname;
  const now = Date.now();
  if (!path.startsWith('/api/account')) return apiJSON({ error: 'Not found' }, 404);
  if (!accountMode(env)) {
    if (path === '/api/account' && request.method === 'GET') return apiJSON({ mode: 'single', preview: true });
    return apiJSON({ error: 'Individual accounts are not enabled in this deployment.', mode: 'single' }, 404);
  }
  if (!env.DB) return apiJSON({ error: 'Account storage is unavailable.' }, 503);
  if (request.method === 'GET' && path === '/api/account') {
    const resolved = await resolveAccount(request, env, now);
    return apiJSON({ mode: 'multi', preview: true, account: resolved.account, session: resolved.session, expired: !!resolved.invalid });
  }
  if (request.method === 'POST' && path === '/api/account/login') {
    if (!sameOrigin(request)) return apiJSON({ error: 'Request origin does not match.' }, 403);
    const body = await readBody(request);
    if (!body) return apiJSON({ error: 'Use a valid JSON request no larger than 8 KB.' }, 400);
    // Key by connecting IP only: including the email would let an attacker
    // rotate addresses and bypass the five-per-minute budget.
    const limit = await rateLimit(env, request, 'login');
    if (!limit.ok) return apiJSON({ error: limit.status === 429 ? 'Too many sign-in attempts. Try again shortly.' : 'Sign-in is temporarily unavailable.' }, limit.status);
    const result = await loginAccount(env, body, request, now);
    if (result.error) return apiJSON({ error: result.error }, result.status || 400, [429,503].includes(result.status) ? {'retry-after':'60'} : {});
    return apiJSON({ account: result.account, session: sessionInfo(result.session) }, 200, { 'set-cookie': sessionCookie(result.token) });
  }
  if (request.method === 'POST' && path === '/api/account/logout') {
    if (!sameOrigin(request)) return apiJSON({ error: 'Request origin does not match.' }, 403);
    const resolved = await resolveAccount(request, env, now);
    if (resolved.tokenHash) await revokeSession(env, resolved.tokenHash, now);
    return apiJSON({ signedOut: true }, 200, { 'set-cookie': clearSessionCookie() });
  }
  if (request.method === 'POST' && path === '/api/account/register') {
    if (!sameOrigin(request)) return apiJSON({ error: 'Request origin does not match.' }, 403);
    const limit = await rateLimit(env, request, 'register');
    if (!limit.ok) return apiJSON({ error: limit.status === 429 ? 'Too many registration attempts. Try again shortly.' : 'Registration is temporarily unavailable.' }, limit.status);
    const body = await readBody(request);
    if (!body) return apiJSON({ error: 'Use a valid JSON request no larger than 8 KB.' }, 400);
    const result = await registerAccount(env, body, now);
    if (result.error) return apiJSON({ error: result.error }, 400);
    const session = await createSession(env, result.account.id, request, now);
    return apiJSON({ account: result.account, session: sessionInfo(session) }, 201, { 'set-cookie': sessionCookie(session.token) });
  }

  const resolved = await resolveAccount(request, env, now);
  if (!resolved.account) return apiJSON({ error: resolved.invalid ? 'Your account session has ended. Sign in again.' : 'Sign in to your PhysioSidekick account.', code: 'ACCOUNT_SIGN_IN_REQUIRED', mode: 'multi' }, 401);
  const account = resolved.account;

  if (request.method === 'GET' && path === '/api/account/export') {
    const workspace = await env.DB.prepare('SELECT data, revision, updated_at FROM workspaces WHERE owner_id = ?').bind(account.id).first();
    const membership = await env.DB.prepare('SELECT trial_started_at, trial_ends_at, paid_until, risk_hold, checked_at FROM memberships WHERE owner_id = ?').bind(account.id).first();
    const requests = await env.DB.prepare('SELECT id, kind, status, received_at, updated_at, closed_at FROM privacy_requests WHERE owner_id = ? ORDER BY received_at DESC, id DESC LIMIT 101').bind(account.id).all();
    const careerPreferences=await exportCareerPreference(env.DB,account.id);
    const preferences=await exportLibraryPreference(env.DB,account.id);
    const learningPreferences=await exportLearningPreferences(env.DB,account.id);
    return apiJSON({
      exportedAt: new Date(now).toISOString(),
      account,
      membership: membership || null,
      workspace: workspace ? JSON.parse(workspace.data) : null,
      revision: workspace?.revision || 0,
      updatedAt: workspace?.updated_at || null,
      privacyRequests: (requests?.results || []).slice(0,100),
      privacyRequestsTruncated: (requests?.results?.length || 0) > 100,
      ...(preferences||learningPreferences||careerPreferences?{preferences:{...preferences,...careerPreferences,...(learningPreferences?{learning:learningPreferences}:{})}}:{})
    }, 200, { 'content-disposition': `attachment; filename="physiosidekick-account-${account.id}.json"` });
  }

  if (request.method === 'POST' && path === '/api/account/password') {
    if (!sameOrigin(request)) return apiJSON({ error: 'Request origin does not match.' }, 403);
    const limit = await rateLimit(env, request, 'password', account.id);
    if (!limit.ok) return apiJSON({ error: 'Too many password attempts. Try again shortly.' }, limit.status);
    const body = await readBody(request);
    if (!body) return apiJSON({ error: 'Use a valid JSON request no larger than 8 KB.' }, 400);
    const row = await accountById(env, account.id);
    if (!row || !(await verifyPassword(body.currentPassword, row))) return apiJSON({ error: 'The current password did not match.' }, 403);
    const problem = passwordProblem(body.newPassword, row.email);
    if (problem) return apiJSON({ error: problem }, 400);
    const next = await hashPassword(body.newPassword);
    const changed = await env.DB.prepare(
      'UPDATE accounts SET password_hash = ?, password_salt = ?, password_iterations = ?, password_rehash_only = 0, updated_at = ?, recovery_code_hash = NULL WHERE id = ? AND password_hash = ? AND disabled_at IS NULL RETURNING id'
    ).bind(next.hash, next.salt, next.iterations, Date.now(), account.id, row.password_hash).first();
    if (!changed) return apiJSON({ error: 'Credentials changed. Sign in again.' }, 409);
    const session = await createSession(env, account.id, request, Date.now(), next.hash);
    if (!session) return apiJSON({ error: 'Sign in again.' }, 409);
    return apiJSON({ updated: true, session: sessionInfo(session) }, 200, { 'set-cookie': sessionCookie(session.token) });
  }

  if (request.method === 'POST' && path === '/api/account/delete') {
    if (!sameOrigin(request)) return apiJSON({ error: 'Request origin does not match.' }, 403);
    const limit = await rateLimit(env, request, 'delete', account.id);
    if (!limit.ok) return apiJSON({ error: 'Too many account-deletion attempts. Try again shortly.' }, limit.status);
    const body = await readBody(request);
    if (!body) return apiJSON({ error: 'Use a valid JSON request no larger than 8 KB.' }, 400);
    if (body.confirm !== 'DELETE') return apiJSON({ error: 'Type DELETE to confirm account closure.' }, 400);
    const row = await accountById(env, account.id);
    if (!row || !(await verifyPassword(body.password, row))) return apiJSON({ error: 'The password did not match. No account data was removed.' }, 403);
    if (await lastActiveOwner(env, account)) return apiJSON({ error: 'The last owner account cannot be deleted. Create or promote another owner first.' }, 409);
    let settled=null;
    if(billingClosureSandboxEnabled(env,url.origin)){
      const membership=await memberRow(env,account.id);
      if(await verifySettledSandboxBilling(env,url.origin,membership,now,billingClientFactory))settled=membership;
    }
    const refusal = await deleteAccountData(env, account.id, Date.now(), row.password_hash, settled);
    if (refusal) return refusal;
    return apiJSON({ deleted: true }, 200, { 'set-cookie': clearSessionCookie() });
  }

  if (request.method === 'GET' && path === '/api/account/accounts') {
    if (account.role !== 'owner') return apiJSON({ error: 'Not found' }, 404);
    const rows = await env.DB.prepare('SELECT id, email, display_name, role, created_at, updated_at, disabled_at FROM accounts ORDER BY created_at LIMIT 200').bind().all();
    return apiJSON({ accounts: (rows?.results || []).map(row => ({ id: row.id, email: row.email, name: row.display_name, role: row.role, createdAt: row.created_at, updatedAt: row.updated_at, disabledAt: row.disabled_at })) });
  }

  if (request.method === 'GET' && path === '/api/account/invites') {
    if (account.role !== 'owner') return apiJSON({ error: 'Not found' }, 404);
    return apiJSON({ invites: await inviteList(env, now) });
  }

  if (request.method === 'POST' && path === '/api/account/invites') {
    if (account.role !== 'owner') return apiJSON({ error: 'Not found' }, 404);
    if (!sameOrigin(request)) return apiJSON({ error: 'Request origin does not match.' }, 403);
    const body = await readBody(request);
    if (!body) return apiJSON({ error: 'Use a valid JSON request no larger than 8 KB.' }, 400);
    const email = body.email ? normalizeEmail(body.email) : null;
    if (body.email && !email) return apiJSON({ error: 'Enter a valid invite email, or leave it blank.' }, 400);
    const hours = body.expiresInHours === undefined ? 72 : Number(body.expiresInHours);
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) return apiJSON({ error: 'Choose an invite lifetime from 1 to 168 hours.' }, 400);
    const code = base64url(crypto.getRandomValues(new Uint8Array(24)));
    const id = `invite_${crypto.randomUUID()}`;
    const hash = await tokenHash(code);
    await env.DB.prepare('INSERT INTO account_invites (id, code_hash, email, role, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, hash, email, 'member', account.id, now, now + hours * 3600000).run();
    return apiJSON({ invite: { id, email, code, expiresAt: now + hours * 3600000, registerPath: `/__preview/account/register?code=${encodeURIComponent(code)}` } }, 201);
  }

  if (request.method === 'POST' && path === '/api/account/invites/revoke') {
    if (account.role !== 'owner') return apiJSON({ error: 'Not found' }, 404);
    if (!sameOrigin(request)) return apiJSON({ error: 'Request origin does not match.' }, 403);
    const body = await readBody(request);
    if (!body || typeof body.id !== 'string') return apiJSON({ error: 'Choose an invite to revoke.' }, 400);
    const row = await env.DB.prepare('DELETE FROM account_invites WHERE id = ? AND created_by = ? AND used_at IS NULL RETURNING id').bind(body.id, account.id).first();
    return row ? apiJSON({ revoked: true }) : apiJSON({ error: 'That invite is no longer open.' }, 409);
  }

  if (request.method === 'POST' && (path === '/api/account/admin/disable' || path === '/api/account/admin/delete')) {
    if (account.role !== 'owner') return apiJSON({ error: 'Not found' }, 404);
    if (!sameOrigin(request)) return apiJSON({ error: 'Request origin does not match.' }, 403);
    const body = await readBody(request);
    if (!body || typeof body.accountId !== 'string') return apiJSON({ error: 'Choose an account.' }, 400);
    const target = await accountById(env, body.accountId);
    if (!target) return apiJSON({ error: 'Account not found.' }, 404);
    if (target.id === account.id) return apiJSON({ error: 'Use your own account controls for this account.' }, 409);
    if (target.role === 'owner' && (await lastActiveOwner(env, { ...target, role: 'owner' }))) return apiJSON({ error: 'The last owner account cannot be removed.' }, 409);
    if (path.endsWith('/disable')) {
      const disabled = body.disabled === false ? null : now;
      await env.DB.prepare('UPDATE accounts SET disabled_at = ?, updated_at = ? WHERE id = ?').bind(disabled, now, target.id).run();
      if (disabled) await revokeAllSessions(env, target.id, now);
      return apiJSON({ updated: true, disabled: !!disabled });
    }
    if (body.confirm !== 'DELETE') return apiJSON({ error: 'Type DELETE to confirm account removal.' }, 400);
    const refusal = await deleteAccountData(env, target.id, now);
    if (refusal) return refusal;
    return apiJSON({ deleted: true });
  }

  return apiJSON({ error: 'Not found' }, 404);
}


function recoveryPage(error = '', status = 200) {
  return page({
    title: 'Owner password recovery',
    status,
    body: `<h1>Recover your owner account</h1>
<p>Use your saved emergency recovery code or a code sent to your owner email address.</p>
${error ? `<p class="error" role="alert">${escapeHTML(error)}</p>` : ''}
<form method="post" action="/__preview/account/recovery">
<label for="recovery-email">Email</label>
<input id="recovery-email" name="email" type="email" autocomplete="email" required>
<label for="recovery-code">Recovery code</label>
<input id="recovery-code" name="code" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="128" aria-describedby="recovery-code-help" required>
<p id="recovery-code-help" class="small">Paste the whole code. Spaces around it are ignored; spaces within it are not valid. Email codes expire after 15 minutes.</p>
<label for="recovery-password">New password</label>
<input id="recovery-password" name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required>
<label for="recovery-confirm">Confirm password</label>
<input id="recovery-confirm" name="confirmPassword" type="password" autocomplete="new-password" required>
<button type="submit">Reset password</button>
</form>
<p class="small"><a href="/__preview/account/login">Return to sign in</a></p>
<p class="small"><a href="/__preview/account/recovery-email">Email me a recovery code</a></p>
<p class="small"><a href="/__preview/account/recovery-setup">Set up owner recovery</a> (requires existing owner sign-in).</p>`
  });
}


const EMAIL_RESET_TTL = 15 * 60 * 1000;
const EMAIL_RESET_COOLDOWN = 5 * 60 * 1000;

function emailRecoveryEnabled(env) {
  return env.EMAIL_RECOVERY_ENABLED === 'true'
    && !!env.RESEND_API_KEY
    && !!env.EMAIL_RECOVERY_FROM
    && !!env.PREVIEW_OWNER_ID;
}

function emailRecoveryPage(message = '', status = 200) {
  return page({
    title: 'Email password recovery',
    status,
    body: `<h1>Email password recovery</h1>
<p>Request a temporary recovery code for your owner account. Keep this browser open, check your email, then return here to enter the code. Reviewer recovery is managed by the preview owner.</p>
${message ? `<p role="status">${escapeHTML(message)}</p>` : ''}
<form method="post" action="/__preview/account/recovery-email">
<label for="reset-email">Account email</label>
<input id="reset-email" name="email" type="email" autocomplete="email" required>
<button type="submit">Send recovery code</button>
</form>
<p class="small"><a href="/__preview/account/recovery">Enter recovery code</a></p>
<p class="small"><a href="/__preview/account/login">Return to sign in</a></p>`
  });
}

async function sendOwnerRecoveryEmail(env, email) {
  if (!email || !emailRecoveryEnabled(env)) return;

  const code = sessionToken();
  const hash = await tokenHash(code);
  const now = Date.now();

  try {
    const row = await env.DB.prepare(
      `UPDATE accounts
       SET email_reset_hash = ?,
           email_reset_expires_at = ?,
           email_reset_sent_at = ?
       WHERE id = ? AND email = ?
       AND role = 'owner' AND disabled_at IS NULL
       AND (email_reset_sent_at IS NULL OR email_reset_sent_at <= ?)
       AND (email_reset_hash IS NULL OR email_reset_expires_at <= ?)
       RETURNING id`
    ).bind(hash, now + EMAIL_RESET_TTL, now,
      env.PREVIEW_OWNER_ID, email,
      now - EMAIL_RESET_COOLDOWN, now).first();

    if (!row) {
      console.log('PSK_EMAIL_DIAG: request_not_eligible');
      return;
    }

    console.log('PSK_EMAIL_DIAG: sending');

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
        headers: {
          authorization: `Bearer ${env.RESEND_API_KEY}`,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          from: env.EMAIL_RECOVERY_FROM,
          to: [email],
          subject: 'PhysioSidekick password recovery',
          text: [
            'A password recovery request was made for your PhysioSidekick owner account.',
            '',
            `Recovery code: ${code}`,
            '',
            'This code expires after 15 minutes and can only be used once.',
            '',
            'Sign in to the private preview gate and open:',
            'https://physiosidekick-preview.theconfidentphysio.workers.dev/__preview/account/recovery',
            '',
            'Enter your account email, recovery code and new password.',
            'If you did not request this, ignore this message.',
            'Never share your recovery code.'
          ].join('\n')
        })
      });

      console.log('PSK_EMAIL_DIAG: provider_http', response.status);
      if (!response.ok) throw new Error('Email delivery failed');
      try { await response.body?.cancel(); } catch {}
      console.log('PSK_EMAIL_DIAG: accepted');
    } catch (error) {
      const kind = ['TypeError', 'TimeoutError', 'AbortError', 'Error'].includes(error?.name)
        ? error.name : 'Unknown';
      console.log('PSK_EMAIL_DIAG: delivery_failed', kind);
      await env.DB.prepare(
        `UPDATE accounts
         SET email_reset_hash = NULL,
             email_reset_expires_at = NULL
         WHERE id = ? AND email_reset_hash = ?`
      ).bind(env.PREVIEW_OWNER_ID, hash).run();
    }
  } catch {
    console.log('PSK_EMAIL_DIAG: storage_failure');
  }
}

async function emailRecoveryRequest(request, env, ctx) {
  if (!emailRecoveryEnabled(env)) {
    return emailRecoveryPage(
      'Email delivery is not configured. Use your emergency recovery code.', 503
    );
  }

  if (request.method === 'GET') return emailRecoveryPage();

  if (request.method !== 'POST') {
    return emailRecoveryPage('Method not allowed.', 405);
  }

  if (!sameOrigin(request) ||
      request.headers.get('sec-fetch-site') === 'cross-site') {
    return emailRecoveryPage('Request origin does not match.', 403);
  }

  const limit = await rateLimit(env, request, 'email-recovery');
  if (!limit.ok) return emailRecoveryPage('Try again later.', limit.status);

  if (!(request.headers.get('content-type') || '')
    .startsWith('application/x-www-form-urlencoded')) {
    return emailRecoveryPage('Use the recovery form.', 400);
  }

  const form = await readBody(request, { form: true });
  const email = normalizeEmail(form?.get('email'));

  const task = sendOwnerRecoveryEmail(env, email);

  if (typeof ctx?.waitUntil === 'function') ctx.waitUntil(task);
  else await task;

  return emailRecoveryPage(
    'If the account is eligible, a recovery email will be sent. Check your inbox and spam folder.'
  );
}


async function ownerRecovery(request, env, path) {
  const setup = path.endsWith('/recovery-setup');
  const ownerId = env.PREVIEW_OWNER_ID;
  const denied = () => recoveryPage('Recovery details could not be verified. Check the email and complete code, confirm both passwords match, or request a fresh email code.', 400);

  if (!ownerId) return recoveryPage('Recovery is unavailable.', 503);

  if (request.method === 'GET' && !setup) return recoveryPage();

  if (!['GET', 'POST'].includes(request.method)) {
    return recoveryPage('Method not allowed.', 405);
  }

  try {
    let resolved;
    if (setup) {
      resolved = await resolveAccount(request, env);
      if (resolved.account?.id !== ownerId ||
          resolved.account.role !== 'owner') {
        return recoveryPage('Sign in to the owner account first.', 403);
      }

      if (request.method === 'GET') {
        return page({
          title: 'Set up recovery',
          body: `<h1>Set up emergency recovery</h1>
<p>Generating a new code replaces any previous code. Changing or recovering your password also invalidates the code.</p>
<form method="post" action="/__preview/account/recovery-setup">
<label for="current-password">Current account password</label>
<input id="current-password" name="password" type="password" autocomplete="current-password" required>
<button type="submit">Generate recovery code</button>
</form>
<p class="small"><a href="/#account-settings">Return to account settings</a></p>`
        });
      }
    }

    if (!sameOrigin(request) ||
        request.headers.get('sec-fetch-site') === 'cross-site') {
      return recoveryPage('Request origin does not match.', 403);
    }

    const limit = await rateLimit(env, request, 'owner-recovery');
    if (!limit.ok) return recoveryPage('Try again later.', limit.status);

    if (!(request.headers.get('content-type') || '')
      .startsWith('application/x-www-form-urlencoded')) return denied();

    const form = await readBody(request, { form: true });
    if (!form) return denied();

    if (setup) {
      const row = await accountById(env, ownerId);
      if (!row || row.disabled_at ||
          row.role !== 'owner' ||
          !(await verifyPassword(form.get('password'), row))) return denied();

      const code = sessionToken();
      const hash = await tokenHash(code);

      const changed = await env.DB.prepare(
        `UPDATE accounts SET recovery_code_hash = ?
         WHERE id = ? AND role = 'owner'
         AND disabled_at IS NULL AND password_hash = ?
         AND EXISTS (
           SELECT 1 FROM account_sessions
           WHERE token_hash = ? AND account_id = ?
           AND revoked_at IS NULL AND expires_at > ?
         ) RETURNING id`
      ).bind(hash, ownerId, row.password_hash,
        resolved.tokenHash, ownerId, Date.now()).first();

      if (!changed) return denied();

      return page({
        title: 'Save your recovery code',
        body: `<h1>Save your emergency recovery code</h1>
<p>This code is shown only once. Store it securely in a password manager.</p>
<label for="saved-code">Recovery code</label>
<input id="saved-code" readonly value="${escapeHTML(code)}">
<p>Keep this separate from your account password. Do not send it to anyone.</p>
<p class="small"><a href="/#account-settings">Return to account settings</a></p>`
      });
    }

    const email = normalizeEmail(form.get('email'));
    const code = String(form.get('code') || '').trim();
    const password = form.get('password');

    if (!email || !/^[A-Za-z0-9_-]{43}$/.test(code) ||
        password !== form.get('confirmPassword') ||
        passwordProblem(password, email)) return denied();

    const hash = await tokenHash(code);
    const next = await hashPassword(password);

    // One atomic update consumes the recovery code and changes the password.
    // The database trigger revokes existing sessions in the same transaction.
    const changed = await env.DB.prepare(
      `UPDATE accounts SET password_hash = ?, password_salt = ?,
       password_iterations = ?, password_rehash_only = 0, recovery_code_hash = NULL, updated_at = ?
       WHERE id = ? AND email = ? AND role = 'owner'
       AND disabled_at IS NULL
       AND (
         recovery_code_hash = ?
         OR (
           ? = 1
           AND email_reset_hash = ?
           AND email_reset_expires_at > ?
         )
       )
       RETURNING id`
    ).bind(next.hash, next.salt, next.iterations,
      Date.now(), ownerId, email, hash,
      emailRecoveryEnabled(env) ? 1 : 0,
      hash, Date.now()).first();

    if (!changed) return denied();

    return new Response(null, {
      status: 303,
      headers: {
        location: '/__preview/account/login?recovered=1',
        'set-cookie': clearSessionCookie(),
        'cache-control': 'no-store'
      }
    });
  } catch {
    return recoveryPage('Recovery is temporarily unavailable.', 503);
  }
}


export async function accountPages(request, env, ctx) {
  try { return await handleAccountPages(request, env, ctx); }
  catch { return page({title:'Account unavailable',status:503,retryAfter:5,body:'<h1>Account temporarily unavailable</h1><p>Retry shortly. Keep your existing recovery code and saved work.</p>'}); }
}
async function handleAccountPages(request, env, ctx) {
  const url = new URL(request.url);
  if (!accountMode(env)) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  if (!env.DB) return page({ title: 'Account unavailable', status: 503, retryAfter: 300, body: '<h1>Account storage is unavailable</h1><p>Try again later. No account data has been changed.</p>' });
  const now = Date.now();
  const path = url.pathname;

  if (path === '/__preview/account/recovery-email') {
    return emailRecoveryRequest(request, env, ctx);
  }

  if (['/__preview/account/recovery', '/__preview/account/recovery-setup'].includes(path)) {
    return ownerRecovery(request, env, path);
  }

  if (path === '/__preview/account/login') {
    const next = safeNext(url.searchParams.get('next'), url.origin);
    if (request.method === 'GET') {
      const resolved = await resolveAccount(request, env, now);
      if (resolved.account) return new Response(null, { status: 303, headers: { location: next, 'cache-control': 'no-store' } });
      const notice = url.searchParams.get('deleted') === '1' ? 'Your account and its workspace were closed.' : '';
      return loginPage({ next, notice });
    }
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST', 'cache-control': 'no-store' } });
    if (!sameOrigin(request)) return loginPage({ error: 'Open the sign-in page directly and try again.', next, status: 403 });
    const limit = await rateLimit(env, request, 'login');
    if (!limit.ok) return loginPage({ error: limit.status === 429 ? 'Too many sign-in attempts. Try again shortly.' : 'Sign-in is temporarily unavailable.', next, status: limit.status, retryAfter: 60 });
    if (!(request.headers.get('content-type') || '').startsWith('application/x-www-form-urlencoded')) return loginPage({ error: 'Use the sign-in form.', next });
    const form = await readBody(request, { form: true });
    if (!form) return loginPage({ error: 'The sign-in request was too large or invalid.', next, status: 400 });
    const safe = safeNext(form.get('next'), url.origin);
    const result = await loginAccount(env, { email: form.get('email'), password: form.get('password') }, request, now);
    if (result.error) return loginPage({ error: result.error, next: safe, status: result.status || 401 });
    return new Response(null, { status: 303, headers: { location: safe, 'set-cookie': sessionCookie(result.token), 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
  }

  if (path === '/__preview/account/register') {
    if (request.method === 'GET') return registerPage({ code: typeof url.searchParams.get('code') === 'string' ? url.searchParams.get('code') : '' });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, POST', 'cache-control': 'no-store' } });
    if (!sameOrigin(request)) return registerPage({ error: 'Open the registration page directly and try again.', status: 403 });
    const limit = await rateLimit(env, request, 'register');
    if (!limit.ok) return registerPage({ error: limit.status === 429 ? 'Too many registration attempts. Try again shortly.' : 'Registration is temporarily unavailable.', status: limit.status, retryAfter: 60 });
    if (!(request.headers.get('content-type') || '').startsWith('application/x-www-form-urlencoded')) return registerPage({ error: 'Use the registration form.' });
    const form = await readBody(request, { form: true });
    if (!form) return registerPage({ error: 'The registration request was too large or invalid.', status: 400 });
    if (form.get('password') !== form.get('confirmPassword')) return registerPage({ error: 'The passwords did not match.', code: form.get('code') || '', status: 400 });
    const result = await registerAccount(env, { code: form.get('code'), email: form.get('email'), displayName: form.get('displayName'), password: form.get('password') }, now);
    if (result.error) return registerPage({ error: result.error, code: form.get('code') || '', status: 400 });
    const session = await createSession(env, result.account.id, request, now);
    return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': sessionCookie(session.token), 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
  }

  if (path === '/__preview/account/logout') {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST', 'cache-control': 'no-store' } });
    if (!sameOrigin(request)) return new Response('Request origin does not match.', { status: 403, headers: { 'cache-control': 'no-store' } });
    const resolved = await resolveAccount(request, env, now);
    if (resolved.tokenHash) await revokeSession(env, resolved.tokenHash, now);
    return new Response(null, { status: 303, headers: { location: '/__preview/account/login', 'set-cookie': clearSessionCookie(), 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
  }

  return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
}
