import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import {
  ACCOUNT_COOKIE, accountMode, accountPages, accountRequired, accountsAPI,
  cleanDisplayName, hashPassword, normalizeEmail, passwordProblem, resolveAccount,
  safeNext, verifyPassword, withAccountHeaders
} from '../worker/accounts.js';
import { workspaceAPI } from '../worker/api.js';
import { publicationBudget, publicationSubject } from '../worker/publication-budget.js';
import { emptyWorkspace, validateWorkspace } from '../web/workspace-data.js';
import { handlePreviewRequest, createSession } from '../preview/auth.js';

const origin = 'https://app.example';
const ownerPassword = 'owner-password-123';
const reviewerPassword = 'reviewer-password-123';

test('stored career preference exports while the pilot is off and actual account closure cascades it',async()=>{
 const e=env(),owner=await seedOwner(e.DB),ownerCookie=(await login(e,owner.email,owner.password)).cookie;
 const member=await register(e,(await invite(e,ownerCookie)).code,'career-fixture@example.invalid');
 await e.DB.prepare(readFileSync('db/career-preferences-pilot.sql','utf8')).run();
 await e.DB.prepare('INSERT INTO account_career_preferences(account_id,choice,revision) VALUES(?,?,1)').bind(member.data.account.id,'student').run();
 const response=await accountsAPI(request('/api/account/export',{cookie:member.cookie}),e);
 assert.equal(response.status,200);assert.deepEqual((await response.json()).preferences,{careerPathway:'student'});
 const result=await accountsAPI(request('/api/account/delete',{method:'POST',cookie:member.cookie,body:{password:reviewerPassword,confirm:'DELETE'}}),e);
 assert.equal(result.status,200);
 assert.equal((await e.DB.prepare('SELECT count(*) AS n FROM account_career_preferences').first()).n,0);
 assert.ok(await e.DB.prepare('SELECT id FROM accounts WHERE id=?').bind(owner.id).first());
});

function database() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync('drizzle').filter(file => file.endsWith('.sql')).sort()) sqlite.exec(readFileSync(`drizzle/${file}`, 'utf8'));
  const prepare = sql => {
    const bound = args => ({
      __sql: sql,
      __args: args,
      async first() { return sqlite.prepare(sql).get(...args) || null; },
      async run() { const result = sqlite.prepare(sql).run(...args); return { success: true, meta: { changes: result.changes, last_row_id: result.lastInsertRowid } }; },
      async all() { return { results: sqlite.prepare(sql).all(...args) }; }
    });
    return {
      bind(...args) { return bound(args); },
      async first() { return sqlite.prepare(sql).get() || null; },
      async run() { const result = sqlite.prepare(sql).run(); return { success: true, meta: { changes: result.changes } }; },
      async all() { return { results: sqlite.prepare(sql).all() }; }
    };
  };
  return {
    prepare,
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        for (const statement of statements) sqlite.prepare(statement.__sql).run(...(statement.__args || []));
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
      return [];
    }
  };
}

function env(extra = {}) {
  return {
    DB: database(),
    ACCOUNT_MODE: 'multi',
    PREVIEW_LOGIN_LIMITER: { limit: async () => ({ success: true }) },
    ...extra
  };
}

function request(path, { method = 'GET', body, cookie, headers = {}, form = false } = {}) {
  return new Request(`${origin}${path}`, {
    method,
    headers: {
      origin,
      ...(cookie ? { cookie } : {}),
      ...(body ? { 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json' } : {}),
      ...headers
    },
    ...(body ? { body: form ? body : JSON.stringify(body) } : {})
  });
}

function sessionCookie(response) {
  const header = response.headers.get('set-cookie') || '';
  const match = header.match(new RegExp(`${ACCOUNT_COOKIE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=([^;]+)`));
  return match ? `${ACCOUNT_COOKIE}=${match[1]}` : '';
}

async function seedOwner(db, email = 'preview@example.invalid', password = ownerPassword) {
  const passwordRow = await hashPassword(password);
  const now = Date.now();
  await db.prepare('INSERT INTO accounts (id, email, display_name, role, password_hash, password_salt, password_iterations, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind('preview-owner', email, 'Preview owner', 'owner', passwordRow.hash, passwordRow.salt, passwordRow.iterations, now, now).run();
  return { id: 'preview-owner', email, password };
}

async function login(environment, email, password) {
  const response = await accountsAPI(request('/api/account/login', { method: 'POST', body: { email, password } }), environment);
  const data = await response.json();
  return { response, data, cookie: sessionCookie(response) };
}

async function invite(environment, ownerCookie, email = '') {
  const response = await accountsAPI(request('/api/account/invites', { method: 'POST', cookie: ownerCookie, body: { email } }), environment);
  assert.equal(response.status, 201, JSON.stringify(await response.clone().json()));
  return (await response.json()).invite;
}

async function register(environment, inviteCode, email, displayName = 'Reviewer', password = reviewerPassword) {
  const response = await accountsAPI(request('/api/account/register', { method: 'POST', body: { code: inviteCode, email, displayName, password } }), environment);
  return { response, data: await response.json(), cookie: sessionCookie(response) };
}

test('invite-only registration creates an isolated account and a signed session', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerLogin = await login(e, owner.email, owner.password);
  assert.equal(ownerLogin.response.status, 200);
  assert.match(ownerLogin.cookie, /^__Host-psk_account=/);
  assert.equal(ownerLogin.data.account.role, 'owner');
  assert.equal(ownerLogin.data.session.token, undefined);
  assert.equal(ownerLogin.data.session.hash, undefined);
  assert.ok(ownerLogin.data.session.expiresAt > Date.now());

  const ownerCookie = ownerLogin.cookie;
  const created = await invite(e, ownerCookie, 'reviewer@example.com');
  assert.match(created.code, /^[A-Za-z0-9_-]{32}$/);
  assert.match(created.registerPath, /^\/__preview\/account\/register\?code=/);

  const registered = await register(e, created.code, 'Reviewer@Example.com');
  assert.equal(registered.response.status, 201, JSON.stringify(registered.data));
  assert.equal(registered.data.account.email, 'reviewer@example.com');
  assert.equal(registered.data.account.role, 'member');
  assert.match(registered.data.account.id, /^acct_/);
  assert.match(registered.cookie, /^__Host-psk_account=/);
  assert.equal(registered.data.session.token, undefined);
  assert.equal(registered.data.session.hash, undefined);
  assert.ok(registered.data.session.expiresAt > Date.now());

  const session = await resolveAccount(request('/api/account', { cookie: registered.cookie }), e);
  assert.equal(session.account.email, 'reviewer@example.com');
  assert.equal(session.account.role, 'member');
  assert.ok(session.session.expiresAt > Date.now());

  const replay = await register(e, created.code, 'second@example.com');
  assert.equal(replay.response.status, 400);
  assert.match(replay.data.error, /invalid, used or expired/i);

  const invites = await accountsAPI(request('/api/account/invites', { cookie: ownerCookie }), e);
  assert.equal(invites.status, 200);
  assert.equal((await invites.json()).invites.length, 0);
});

test('account login rate limiting keys on the connecting IP, not the submitted email', async () => {
  const keys = [];
  const e = env({ PREVIEW_LOGIN_LIMITER: { limit: async ({ key }) => { keys.push(key); return { success: true }; } } });
  await seedOwner(e.DB);
  const headers = { 'cf-connecting-ip': '203.0.113.5' };
  await accountsAPI(request('/api/account/login', { method: 'POST', headers, body: { email: 'one@example.com', password: 'wrong-password-123' } }), e);
  await accountsAPI(request('/api/account/login', { method: 'POST', headers, body: { email: 'two@example.com', password: 'wrong-password-123' } }), e);
  assert.equal(keys.length, 4);
  assert.equal(keys[0], keys[2]);
  assert.notEqual(keys[1], keys[3]);
  assert.ok(!keys[0].includes('one@example.com') && !keys[0].includes('two@example.com'));
});

test('invites are owner-only, email-bound, expiring and reject weak or duplicate accounts', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerCookie = (await login(e, owner.email, owner.password)).cookie;
  const reviewer = await register(e, (await invite(e, ownerCookie)).code, 'reviewer@example.com');
  const reviewerCookie = reviewer.cookie;

  const forbidden = await accountsAPI(request('/api/account/invites', { method: 'POST', cookie: reviewerCookie, body: {} }), e);
  assert.equal(forbidden.status, 404);

  const bound = await invite(e, ownerCookie, 'bound@example.com');
  const wrongEmail = await register(e, bound.code, 'other@example.com');
  assert.equal(wrongEmail.response.status, 400);
  assert.match(wrongEmail.data.error, /different email/i);

  const duplicate = await register(e, (await invite(e, ownerCookie)).code, 'reviewer@example.com');
  assert.equal(duplicate.response.status, 400);
  assert.match(duplicate.data.error, /already exists/i);

  const weak = await register(e, (await invite(e, ownerCookie)).code, 'weak@example.com', 'Weak', 'short');
  assert.equal(weak.response.status, 400);
  assert.match(weak.data.error, /12 characters/i);

  const now = Date.now();
  const expiredCode = 'expired-invite-code-123456';
  const expiredHash = await hashPassword(expiredCode);
  await e.DB.prepare('INSERT INTO account_invites (id, code_hash, email, role, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind('invite_expired', expiredHash.hash, null, 'member', 'preview-owner', now - 1000, now - 1).run();
  const expired = await register(e, expiredCode, 'expired@example.com');
  assert.equal(expired.response.status, 400);
  assert.match(expired.data.error, /invalid, used or expired/i);
});

test('login is rate-limited, same-origin only and sets a hardened cookie', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const crossOrigin = await accountsAPI(request('/api/account/login', { method: 'POST', body: { email: owner.email, password: owner.password }, headers: { origin: 'https://other.example' } }), e);
  assert.equal(crossOrigin.status, 403);

  const tolerant = new Request(`${origin}/api/account/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
    body: JSON.stringify({ email: owner.email, password: owner.password })
  });
  assert.equal((await accountsAPI(tolerant, e)).status, 200);

  const noSignal = new Request(`${origin}/api/account/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: owner.email, password: owner.password })
  });
  assert.equal((await accountsAPI(noSignal, e)).status, 403);

  const wrong = await login(e, owner.email, 'wrong-password-123');
  assert.equal(wrong.response.status, 401);
  assert.equal(wrong.cookie, '');

  const unknown = await login(e, 'unknown@example.com', 'wrong-password-123');
  assert.equal(unknown.response.status, 401);

  const limited = await accountsAPI(request('/api/account/login', { method: 'POST', body: { email: owner.email, password: owner.password } }), env({ DB: e.DB, PREVIEW_LOGIN_LIMITER: { limit: async () => ({ success: false }) } }));
  assert.equal(limited.status, 429);
  assert.equal(sessionCookie(limited), '');

  const missingLimiter = await accountsAPI(request('/api/account/login', { method: 'POST', body: { email: owner.email, password: owner.password } }), env({ DB: e.DB, PREVIEW_LOGIN_LIMITER: undefined }));
  assert.equal(missingLimiter.status, 503);

  const good = await login(e, owner.email, owner.password);
  const setCookie = good.response.headers.get('set-cookie');
  assert.match(setCookie, /^__Host-psk_account=/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /Secure/);
  assert.match(setCookie, /SameSite=Lax/);
  assert.match(setCookie, /Path=\//);
  assert.match(setCookie, /Max-Age=604800/);
});

test('sessions expire, are revoked on logout and rotate after a password change', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const first = await login(e, owner.email, owner.password);
  assert.ok(first.cookie);
  const firstHash = (await resolveAccount(request('/api/account', { cookie: first.cookie }), e)).tokenHash;

  await e.DB.prepare('UPDATE account_sessions SET expires_at = ? WHERE token_hash = ?').bind(Date.now() - 1, firstHash).run();
  const expired = await resolveAccount(request('/api/account', { cookie: first.cookie }), e);
  assert.equal(expired.account, null);
  assert.equal(expired.invalid, true);

  const second = await login(e, owner.email, owner.password);
  const logout = await accountsAPI(request('/api/account/logout', { method: 'POST', cookie: second.cookie }), e);
  assert.equal(logout.status, 200);
  assert.equal((await resolveAccount(request('/api/account', { cookie: second.cookie }), e)).account, null);

  const third = await login(e, owner.email, owner.password);
  const changed = await accountsAPI(request('/api/account/password', { method: 'POST', cookie: third.cookie, body: { currentPassword: owner.password, newPassword: 'new-owner-password-456' } }), e);
  assert.equal(changed.status, 200, JSON.stringify(await changed.clone().json()));
  const rotated = sessionCookie(changed);
  assert.ok(rotated);
  assert.equal((await resolveAccount(request('/api/account', { cookie: third.cookie }), e)).account, null);
  assert.ok((await resolveAccount(request('/api/account', { cookie: rotated }), e)).account);
  assert.equal((await login(e, owner.email, owner.password)).response.status, 401);
  assert.equal((await login(e, owner.email, 'new-owner-password-456')).response.status, 200);
});

test('preview-gate logout also revokes and clears the account session', async () => {
  const e = env({
    PREVIEW_PASSWORD: 'preview-password-123456',
    PREVIEW_SESSION_SECRET: 'preview-session-secret-that-is-long-enough-123'
  });
  const owner = await seedOwner(e.DB);
  const ownerLogin = await login(e, owner.email, owner.password);
  const previewToken = await createSession(e.PREVIEW_SESSION_SECRET);
  const response = await handlePreviewRequest(new Request(`${origin}/__preview/logout`, {
    method: 'POST',
    headers: {origin, cookie: `__Host-psk_preview=${previewToken}; ${ownerLogin.cookie}` }
  }), e, {}, async () => new Response('ok'));
  assert.equal(response.status, 303);
  const cookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [response.headers.get('set-cookie')];
  assert.ok(cookies.some(value => value.startsWith('__Host-psk_preview=')));
  assert.ok(cookies.some(value => value.startsWith('__Host-psk_account=')));
  assert.equal((await resolveAccount(request('/api/account', { cookie: ownerLogin.cookie }), e)).account, null);
});

test('account workspaces remain isolated and the export contains only the signed-in account', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerCookie = (await login(e, owner.email, owner.password)).cookie;
  const a = await register(e, (await invite(e, ownerCookie)).code, 'a@example.com', 'Account A');
  const b = await register(e, (await invite(e, ownerCookie)).code, 'b@example.com', 'Account B');
  const reflection = id => ({ id, title: 'Private reflection', date: '2026-12-01', minutes: 10, kind: 'Research reading', learning: `Only ${id}`, action: 'Test', source: '', outcome: '', followUpDate: '' });
  const save = async (cookie, accountId, id) => {
    const base = request('/api/workspace', { method: 'PUT', cookie, body: { revision: 0, workspace: { ...emptyWorkspace(), reflections: [reflection(id)] } } });
    const withIdentity = withAccountHeaders(base, { id: accountId, email: `${id}@example.com`, name: id, role: 'member' });
    const response = await workspaceAPI(withIdentity, e);
    assert.equal(response.status, 200, await response.clone().text());
  };
  await save(a.cookie, a.data.account.id, 'account-a');
  await save(b.cookie, b.data.account.id, 'account-b');

  const read = async (cookie, accountId) => {
    const base = request('/api/workspace', { cookie });
    const withIdentity = withAccountHeaders(base, { id: accountId, email: `${accountId}@example.com`, name: accountId, role: 'member' });
    return (await (await workspaceAPI(withIdentity, e)).json()).workspace.reflections;
  };
  assert.deepEqual((await read(a.cookie, a.data.account.id)).map(r => r.id), ['account-a']);
  assert.deepEqual((await read(b.cookie, b.data.account.id)).map(r => r.id), ['account-b']);

  const exported = await accountsAPI(request('/api/account/export', { cookie: a.cookie }), e);
  assert.equal(exported.status, 200);
  const data = await exported.json();
  assert.equal(data.account.email, 'a@example.com');
  assert.deepEqual(data.workspace.reflections.map(r => r.id), ['account-a']);
  assert.equal(JSON.stringify(data).includes('password_hash'), false);
  assert.equal(JSON.stringify(data).includes('account-b'), false);
});

test('self and owner deletion remove workspace rows and protect the last owner', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerCookie = (await login(e, owner.email, owner.password)).cookie;
  const reviewer = await register(e, (await invite(e, ownerCookie)).code, 'delete-me@example.com');
  const reviewerId = reviewer.data.account.id;
  await publicationBudget(withAccountHeaders(request('/api/research'), {id:reviewerId,email:'delete-me@example.com'}),e);
  await publicationBudget(withAccountHeaders(request('/api/research'), owner),e);
  await workspaceAPI(withAccountHeaders(request('/api/workspace', { method: 'PUT', cookie: reviewer.cookie, body: { revision: 0, workspace: { ...emptyWorkspace(), reflections: [{ id: 'delete-me', title: 'Temporary', date: '2026-12-01', minutes: 5, kind: 'Other', learning: 'Temporary', action: 'Delete', source: '' }] } } }), { id: reviewerId, email: 'delete-me@example.com', name: 'Reviewer', role: 'member' }), e);

  const selfDelete = await accountsAPI(request('/api/account/delete', { method: 'POST', cookie: reviewer.cookie, body: { password: reviewerPassword, confirm: 'DELETE' } }), e);
  assert.equal(selfDelete.status, 200);
  assert.equal(await e.DB.prepare('SELECT * FROM publication_budgets WHERE subject_hash = ?').bind(await publicationSubject(reviewerId)).first(),null);
  assert.ok(await e.DB.prepare('SELECT * FROM publication_budgets WHERE subject_hash = ?').bind(await publicationSubject(owner.id)).first());
  assert.equal((await e.DB.prepare('SELECT count(*) AS count FROM accounts WHERE id = ?').bind(reviewerId).first()).count, 0);
  assert.equal((await e.DB.prepare('SELECT count(*) AS count FROM workspaces WHERE owner_id = ?').bind(reviewerId).first()).count, 0);
  assert.equal((await e.DB.prepare('SELECT count(*) AS count FROM account_sessions WHERE account_id = ?').bind(reviewerId).first()).count, 0);
  const usedInvite = await e.DB.prepare('SELECT email, used_by FROM account_invites WHERE used_at IS NOT NULL').first();
  assert.equal(usedInvite.email, null);
  assert.equal(usedInvite.used_by, null);

  const lastOwner = await accountsAPI(request('/api/account/delete', { method: 'POST', cookie: ownerCookie, body: { password: owner.password, confirm: 'DELETE' } }), e);
  assert.equal(lastOwner.status, 409);
  assert.ok(await e.DB.prepare('SELECT * FROM publication_budgets WHERE subject_hash = ?').bind(await publicationSubject(owner.id)).first());
  assert.match((await lastOwner.json()).error, /last owner/i);

  const second = await register(e, (await invite(e, ownerCookie)).code, 'remove-by-owner@example.com');
  await publicationBudget(withAccountHeaders(request('/api/research'),{id:second.data.account.id,email:'remove-by-owner@example.com'}),e);
  const removed = await accountsAPI(request('/api/account/admin/delete', { method: 'POST', cookie: ownerCookie, body: { accountId: second.data.account.id, confirm: 'DELETE' } }), e);
  assert.equal(removed.status, 200);
  assert.equal(await e.DB.prepare('SELECT * FROM publication_budgets WHERE subject_hash = ?').bind(await publicationSubject(second.data.account.id)).first(),null);
  assert.equal((await e.DB.prepare('SELECT count(*) AS count FROM accounts WHERE id = ?').bind(second.data.account.id).first()).count, 0);
});

test('deleting an owner removes its used-invite creation linkage but keeps the audit row', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerCookie = (await login(e, owner.email, owner.password)).cookie;
  const reviewer = await register(e, (await invite(e, ownerCookie, 'second-owner@example.com')).code, 'second-owner@example.com');
  await e.DB.prepare("UPDATE accounts SET role = 'owner' WHERE id = ?").bind(reviewer.data.account.id).run();
  const removed = await accountsAPI(request('/api/account/delete', { method: 'POST', cookie: ownerCookie, body: { password: owner.password, confirm: 'DELETE' } }), e);
  assert.equal(removed.status, 200);
  const row = await e.DB.prepare('SELECT email, used_by, created_by FROM account_invites WHERE used_at IS NOT NULL').first();
  assert.match(row.created_by, /^deleted:/);
  assert.notEqual(row.created_by, owner.id);
  assert.equal(row.email, 'second-owner@example.com');
  assert.equal(row.used_by, reviewer.data.account.id);
});

test('a disabled owner can be removed while another active owner remains', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerCookie = (await login(e, owner.email, owner.password)).cookie;
  const second = await register(e, (await invite(e, ownerCookie, 'disabled-owner@example.com')).code, 'disabled-owner@example.com');
  const secondId = second.data.account.id;
  await e.DB.prepare("UPDATE accounts SET role = 'owner' WHERE id = ?").bind(secondId).run();

  const disabled = await accountsAPI(request('/api/account/admin/disable', { method: 'POST', cookie: ownerCookie, body: { accountId: secondId } }), e);
  assert.equal(disabled.status, 200);
  assert.equal((await disabled.json()).disabled, true);

  const removed = await accountsAPI(request('/api/account/admin/delete', { method: 'POST', cookie: ownerCookie, body: { accountId: secondId, confirm: 'DELETE' } }), e);
  assert.equal(removed.status, 200, JSON.stringify(await removed.clone().json()));
  assert.equal((await e.DB.prepare('SELECT count(*) AS count FROM accounts WHERE id = ?').bind(secondId).first()).count, 0);
  assert.equal((await e.DB.prepare('SELECT count(*) AS count FROM accounts WHERE role = ? AND disabled_at IS NULL').bind('owner').first()).count, 1);
});

test('owner can disable and re-enable a reviewer, revoking active sessions', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerCookie = (await login(e, owner.email, owner.password)).cookie;
  const reviewer = await register(e, (await invite(e, ownerCookie)).code, 'disable@example.com');
  const id = reviewer.data.account.id;
  const disabled = await accountsAPI(request('/api/account/admin/disable', { method: 'POST', cookie: ownerCookie, body: { accountId: id } }), e);
  assert.equal(disabled.status, 200);
  assert.equal((await resolveAccount(request('/api/account', { cookie: reviewer.cookie }), e)).account, null);
  assert.equal((await login(e, 'disable@example.com', reviewerPassword)).response.status, 403);
  const enabled = await accountsAPI(request('/api/account/admin/disable', { method: 'POST', cookie: ownerCookie, body: { accountId: id, disabled: false } }), e);
  assert.equal(enabled.status, 200);
  assert.equal((await login(e, 'disable@example.com', reviewerPassword)).response.status, 200);
});

test('a wrong password does not reveal that an account is disabled', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerCookie = (await login(e, owner.email, owner.password)).cookie;
  const reviewer = await register(e, (await invite(e, ownerCookie)).code, 'quiet-disable@example.com');
  const disabled = await accountsAPI(request('/api/account/admin/disable', { method: 'POST', cookie: ownerCookie, body: { accountId: reviewer.data.account.id } }), e);
  assert.equal(disabled.status, 200);

  const wrong = await login(e, 'quiet-disable@example.com', 'not-the-right-password');
  assert.equal(wrong.response.status, 401);
  assert.match(wrong.data.error, /did not match/i);

  const right = await login(e, 'quiet-disable@example.com', reviewerPassword);
  assert.equal(right.response.status, 403);
  assert.match(right.data.error, /disabled/i);
});

test('the HTML account pages support login, registration and safe redirects', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const ownerCookie = (await login(e, owner.email, owner.password)).cookie;
  const inviteCode = (await invite(e, ownerCookie)).code;

  const loginPage = await accountPages(request('/__preview/account/login?next=/%23cpd'), e);
  assert.equal(loginPage.status, 200);
  const loginHtml = await loginPage.text();
  assert.match(loginHtml, /Sign in to PhysioSidekick/);
  assert.doesNotMatch(loginHtml, /owner-password-123/);

  const formLogin = await accountPages(request('/__preview/account/login', { method: 'POST', body: new URLSearchParams({ email: owner.email, password: owner.password, next: '/#cpd' }).toString(), form: true }), e);
  assert.equal(formLogin.status, 303);
  assert.equal(formLogin.headers.get('location'), '/#cpd');
  assert.ok(sessionCookie(formLogin));

  const crossOrigin = await accountPages(request('/__preview/account/login', { method: 'POST', body: new URLSearchParams({ email: owner.email, password: owner.password }).toString(), form: true, headers: { origin: 'https://other.example' } }), e);
  assert.equal(crossOrigin.status, 403);

  const registerPage = await accountPages(request(`/__preview/account/register?code=${encodeURIComponent(inviteCode)}`), e);
  assert.equal(registerPage.status, 200);
  assert.match(await registerPage.text(), /Registration is invite-only/);

  const formRegister = await accountPages(request('/__preview/account/register', { method: 'POST', body: new URLSearchParams({ code: inviteCode, email: 'form@example.com', displayName: 'Form Reviewer', password: reviewerPassword, confirmPassword: reviewerPassword }).toString(), form: true }), e);
  assert.equal(formRegister.status, 303);
  assert.equal(formRegister.headers.get('location'), '/');
  assert.ok(sessionCookie(formRegister));

  const unsafe = await accountPages(request('/__preview/account/login?next=https://evil.example'), e);
  assert.match(await unsafe.text(), /value="\/"/);
  const deleted = await accountPages(request('/__preview/account/login?deleted=1'), e);
  assert.match(await deleted.text(), /account and its workspace were closed/i);
});

test('account identity injection cannot fall back to the owner and strips spoofed headers', async () => {
  const e = env({ PREVIEW_PASSWORD: 'preview-password-123456', PREVIEW_SESSION_SECRET: 'preview-session-secret-1234567890' });
  const previewCookie = `__Host-psk_preview=${await createSession(e.PREVIEW_SESSION_SECRET)}`;
  const seen = [];
  const app = async request => { seen.push(request.headers); return new Response('ok'); };
  const response = await handlePreviewRequest(request('/api/workspace', { cookie: `${previewCookie}; ${ACCOUNT_COOKIE}=invalid`, headers: { 'oai-authenticated-user-id': 'attacker' } }), e, {}, app, { injectIdentity: false });
  assert.equal(response.status, 200);
  assert.equal(seen[0].get('oai-authenticated-user-id'), null);

  const resolved = await resolveAccount(request('/api/workspace', { cookie: `${previewCookie}; ${ACCOUNT_COOKIE}=invalid` }), e);
  assert.equal(resolved.account, null);
  assert.equal(resolved.invalid, true);
  const required = accountRequired(request('/api/workspace', { headers: { accept: 'application/json' } }), resolved);
  assert.equal(required.status, 401);
  const redirect = accountRequired(request('/', { headers: { accept: 'text/html' } }), resolved);
  assert.equal(redirect.status, 302);
  assert.match(redirect.headers.get('location'), /\/__preview\/account\/login\?next=%2F$/);

  const owner = await seedOwner(e.DB);
  const ownerLogin = await login(e, owner.email, owner.password);
  const headers = withAccountHeaders(request('/api/workspace', { cookie: ownerLogin.cookie, headers: { 'oai-authenticated-user-id': 'attacker' } }), ownerLogin.data.account);
  assert.equal(headers.headers.get('oai-authenticated-user-id'), 'preview-owner');
  assert.equal(headers.headers.get('oai-authenticated-user-email'), owner.email);
});

test('single mode keeps the existing fixed owner preview and disables account routes', async () => {
  const e = env({ ACCOUNT_MODE: 'single' });
  assert.equal(accountMode(e), false);
  const response = await accountsAPI(request('/api/account'), e);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { mode: 'single', preview: true });
  const loginResponse = await accountsAPI(request('/api/account/login', { method: 'POST', body: { email: 'a@example.com', password: reviewerPassword } }), e);
  assert.equal(loginResponse.status, 404);
  const pageResponse = await accountPages(request('/__preview/account/login'), e);
  assert.equal(pageResponse.status, 404);
});

test('password, email, display-name and redirect validation helpers reject unsafe input', async () => {
  assert.equal(normalizeEmail(' A@Example.COM '), 'a@example.com');
  assert.equal(normalizeEmail('not-an-email'), null);
  assert.equal(cleanDisplayName('  A   Name  '), 'A Name');
  assert.equal(cleanDisplayName(''), null);
  assert.match(passwordProblem('short'), /12 characters/);
  assert.match(passwordProblem('aaaaaaaaaaaa'), /repetitive/);
  assert.equal(passwordProblem('correct horse battery staple'), '');
  assert.equal(safeNext('https://evil.example', origin), '/');
  assert.equal(safeNext('//evil.example', origin), '/');
  assert.equal(safeNext('/__preview/account/login', origin), '/');
  assert.equal(safeNext('/#cpd', origin), '/#cpd');
  const passwordRow = await hashPassword('correct horse battery staple');
  const storedPassword = { password_hash: passwordRow.hash, password_salt: passwordRow.salt, password_iterations: passwordRow.iterations };
  assert.equal(passwordRow.iterations, 0);
  assert.match(passwordRow.hash, /^scrypt-v1\$/);
  assert.equal(await verifyPassword('correct horse battery staple', storedPassword), true);
  assert.equal(await verifyPassword('wrong password', storedPassword), false);
  assert.equal(await verifyPassword('correct horse battery staple', { ...storedPassword, password_iterations: 1_000_001 }), false);
  assert.equal(await verifyPassword('correct horse battery staple', { ...storedPassword, password_salt: 'not base64!' }), false);
  assert.notEqual(passwordRow.hash, 'correct horse battery staple');
  assert.deepEqual(validateWorkspace(emptyWorkspace()), emptyWorkspace());
});

test('concurrent registrations claim an invite once without orphan accounts', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const cookie = (await login(e, owner.email, owner.password)).cookie;
  const code = (await invite(e, cookie)).code;
  const results = await Promise.all([
    register(e, code, 'race-one@example.com'),
    register(e, code, 'race-two@example.com')
  ]);
  assert.deepEqual(results.map(result => result.response.status).sort(), [201, 400]);
  assert.equal((await e.DB.prepare("SELECT count(*) AS count FROM accounts WHERE role = 'member'").first()).count, 1);
  const used = await e.DB.prepare('SELECT used_by FROM account_invites WHERE used_at IS NOT NULL').first();
  assert.equal(used.used_by, results.find(result => result.response.status === 201).data.account.id);
});

for (const change of ['revoke', 'expire']) {
  test(`invite ${change} during registration cannot create an account`, async () => {
    const e = env();
    const owner = await seedOwner(e.DB);
    const cookie = (await login(e, owner.email, owner.password)).cookie;
    const created = await invite(e, cookie);
    const batch = e.DB.batch;
    e.DB.batch = async statements => {
      if (change === 'revoke') await e.DB.prepare('DELETE FROM account_invites WHERE id = ?').bind(created.id).run();
      else await e.DB.prepare('UPDATE account_invites SET expires_at = 0 WHERE id = ?').bind(created.id).run();
      return batch(statements);
    };
    const result = await register(e, created.code, 'stale-invite@example.com');
    assert.equal(result.response.status, 400);
    assert.equal((await e.DB.prepare("SELECT count(*) AS count FROM accounts WHERE role = 'member'").first()).count, 0);
    assert.equal(result.cookie, '');
  });
}

test('failed invite transaction rolls back the new account and keeps the invite unused', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const cookie = (await login(e, owner.email, owner.password)).cookie;
  const created = await invite(e, cookie);
  const batch = e.DB.batch;
  e.DB.batch = statements => batch([statements[0], e.DB.prepare('UPDATE missing_test_table SET value = 1').bind()]);
  const result = await register(e, created.code, 'failed-transaction@example.com');
  assert.equal(result.response.status, 503);
  assert.doesNotMatch(result.data.error, /missing_test_table|SQLITE/);
  assert.equal((await e.DB.prepare("SELECT count(*) AS count FROM accounts WHERE role = 'member'").first()).count, 0);
  assert.equal((await e.DB.prepare('SELECT used_at FROM account_invites WHERE id = ?').bind(created.id).first()).used_at, null);
});

test('database guards protect the final active owner from direct disable, demotion and deletion', async () => {
  const e = env();
  await seedOwner(e.DB);
  for (const sql of [
    "UPDATE accounts SET disabled_at = 1 WHERE id = ?",
    "UPDATE accounts SET role = 'member' WHERE id = ?",
    'DELETE FROM accounts WHERE id = ?'
  ]) await assert.rejects(e.DB.prepare(sql).bind('preview-owner').run(), /PSK_LAST_ACTIVE_OWNER/);
  assert.equal((await e.DB.prepare("SELECT count(*) AS count FROM accounts WHERE role = 'owner' AND disabled_at IS NULL").first()).count, 1);
});

test('stale last-owner precheck cannot delete the final owner or their workspace', async () => {
  const e = env();
  const owner = await seedOwner(e.DB);
  const cookie = (await login(e, owner.email, owner.password)).cookie;
  await e.DB.prepare('INSERT INTO workspaces (owner_id, data, revision, updated_at) VALUES (?, ?, ?, ?)')
    .bind(owner.id, JSON.stringify(emptyWorkspace()), 1, new Date().toISOString()).run();
  const prepare = e.DB.prepare;
  e.DB.prepare = sql => sql.startsWith('SELECT count(*) AS count FROM accounts WHERE role')
    ? { bind: () => ({ first: async () => ({ count: 2 }) }) } : prepare(sql);
  const response = await accountsAPI(request('/api/account/delete', { method: 'POST', cookie, body: { confirm: 'DELETE', password: owner.password } }), e);
  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /last active owner/);
  assert.ok(await prepare('SELECT id FROM accounts WHERE id = ?').bind(owner.id).first());
  assert.equal((await prepare('SELECT revision FROM workspaces WHERE owner_id = ?').bind(owner.id).first()).revision, 1);
  assert.ok((await resolveAccount(request('/api/account', { cookie }), e)).account);
});

test('owner recovery consumes its code once and revokes old sessions', async () => {
  const e = env({ PREVIEW_OWNER_ID: 'preview-owner' });
  const owner = await seedOwner(e.DB);
  const signed = await login(e, owner.email, owner.password);

  const post = (path, values, cookie, headers = {}) =>
    accountPages(request(path, {
      method: 'POST',
      form: true,
      cookie,
      headers,
      body: new URLSearchParams(values).toString()
    }), e);

  const setup = '/__preview/account/recovery-setup';
  const recover = '/__preview/account/recovery';

  assert.equal((await post(setup, {
    password: owner.password
  })).status, 403);

  assert.equal((await post(setup, {
    password: 'wrong-password-123'
  }, signed.cookie)).status, 400);

  const issued = await post(setup, {
    password: owner.password
  }, signed.cookie);

  assert.equal(issued.status, 200);
  const code = (await issued.text())
    .match(/id="saved-code" readonly value="([A-Za-z0-9_-]{43})"/)[1];

  const stored = await e.DB.prepare(
    'SELECT recovery_code_hash FROM accounts WHERE id = ?'
  ).bind(owner.id).first();

  assert.notEqual(stored.recovery_code_hash, code);

  const values = {
    email: owner.email,
    code,
    password: 'new-owner-password-123',
    confirmPassword: 'new-owner-password-123'
  };

  assert.equal((await post(recover, values, undefined, {
    origin: 'https://other.example'
  })).status, 403);

  assert.equal((await post(recover, {
    ...values, code: 'a'.repeat(43)
  })).status, 400);

  assert.equal((await post(recover, {...values,code:code.slice(0,20)+' '+code.slice(20)})).status,400);
  const results = await Promise.all([
    post(recover, {...values,code:` \t${code}\n `}),
    post(recover, values)
  ]);

  assert.deepEqual(results.map(r => r.status).sort(), [303, 400]);

  assert.equal((await resolveAccount(
    request('/api/account', { cookie: signed.cookie }), e
  )).account, null);

  assert.equal((await login(e, owner.email, owner.password)).response.status, 401);

  assert.equal((await login(e, owner.email, values.password)).response.status, 200);

  assert.equal((await post(recover, values)).status, 400);

  const consumed = await e.DB.prepare(
    'SELECT recovery_code_hash FROM accounts WHERE id = ?'
  ).bind(owner.id).first();

  assert.equal(consumed.recovery_code_hash, null);
});

test('owner recovery rate limiting fails closed', async () => {
  const e = env({
    PREVIEW_OWNER_ID: 'preview-owner',
    PREVIEW_LOGIN_LIMITER: {
      limit: async () => ({ success: false })
    }
  });

  const result = await accountPages(request(
    '/__preview/account/recovery', {
      method: 'POST',
      form: true,
      body: 'email=test%40example.com'
    }
  ), e);

  assert.equal(result.status, 429);
});

test('direct password changes invalidate emergency recovery codes', async () => {
  const e = env({ PREVIEW_OWNER_ID: 'preview-owner' });
  const owner = await seedOwner(e.DB);
  const signed = await login(e, owner.email, owner.password);

  const issued = await accountPages(request(
    '/__preview/account/recovery-setup', {
      method: 'POST',
      form: true,
      cookie: signed.cookie,
      body: new URLSearchParams({
        password: owner.password
      }).toString()
    }
  ), e);

  assert.equal(issued.status, 200);

  const next = await hashPassword('replacement-password-123');

  await e.DB.prepare(
    'UPDATE accounts SET password_hash = ?, password_salt = ?, password_iterations = ?, updated_at = ? WHERE id = ?'
  ).bind(next.hash, next.salt, next.iterations,
    Date.now(), owner.id).run();

  const row = await e.DB.prepare(
    'SELECT recovery_code_hash FROM accounts WHERE id = ?'
  ).bind(owner.id).first();

  assert.equal(row.recovery_code_hash, null);
  assert.equal((await resolveAccount(
    request('/api/account', {cookie: signed.cookie}), e
  )).account, null);
});

test('email recovery is disabled without explicit configuration', async () => {
  const e = env({ PREVIEW_OWNER_ID: 'preview-owner' });
  const response = await accountPages(
    request('/__preview/account/recovery-email'), e
  );
  assert.equal(response.status, 503);
});

test('email recovery is owner-scoped, throttled, expiring and single-use', async t => {
  const e = env({
    PREVIEW_OWNER_ID: 'preview-owner',
    EMAIL_RECOVERY_ENABLED: 'true',
    RESEND_API_KEY: 'fictional-test-key',
    EMAIL_RECOVERY_FROM: 'test@example.invalid'
  });

  const owner = await seedOwner(e.DB, 'owner@example.com');
  const signed = await login(e, owner.email, owner.password);
  const deliveries = [];

  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    deliveries.push(JSON.parse(options.body));
    return new Response('{}', { status: 200 });
  });

  const post = (path, values, headers = {}) =>
    accountPages(request(path, {
      method: 'POST',
      form: true,
      headers,
      body: new URLSearchParams(values).toString()
    }), e);

  const issue = '/__preview/account/recovery-email';
  const recover = '/__preview/account/recovery';

  assert.equal((await post(issue, {
    email: owner.email
  }, { origin: 'https://other.example' })).status, 403);

  const unknown = await post(issue, {
    email: 'unknown@example.com'
  });

  const known = await post(issue, { email: owner.email });

  assert.equal(await unknown.text(), await known.text());
  assert.equal(deliveries.length, 1);
  assert.deepEqual(deliveries[0].to, [owner.email]);

  await post(issue, { email: owner.email });
  assert.equal(deliveries.length, 1);

  const code = deliveries[0].text
    .match(/Recovery code: ([A-Za-z0-9_-]{43})/)[1];

  const stored = await e.DB.prepare(
    'SELECT email_reset_hash, email_reset_expires_at FROM accounts WHERE id = ?'
  ).bind(owner.id).first();

  assert.notEqual(stored.email_reset_hash, code);
  assert.ok(stored.email_reset_expires_at > Date.now());
  assert.ok(stored.email_reset_expires_at <= Date.now() + 900000);

  const values = {
    email: owner.email,
    code,
    password: 'new-email-recovery-password',
    confirmPassword: 'new-email-recovery-password'
  };

  await e.DB.prepare(
    'UPDATE accounts SET email_reset_expires_at = ? WHERE id = ?'
  ).bind(Date.now() - 1, owner.id).run();

  assert.equal((await post(recover, values)).status, 400);

  await e.DB.prepare(
    'UPDATE accounts SET email_reset_expires_at = ? WHERE id = ?'
  ).bind(Date.now() + 60000, owner.id).run();

  assert.equal((await post(recover, {...values,code:code.slice(0,20)+' '+code.slice(20)})).status,400);
  const results = await Promise.all([
    post(recover, {...values,code:` \t${code}\n `}),
    post(recover, values)
  ]);

  assert.deepEqual(results.map(r => r.status).sort(), [303, 400]);

  assert.equal((await resolveAccount(
    request('/api/account', {cookie: signed.cookie}), e
  )).account, null);

  assert.equal((await login(e, owner.email, values.password)).response.status, 200);
  assert.equal((await post(recover, values)).status, 400);
});

test('failed email delivery invalidates the generated token', async t => {
  const e = env({
    PREVIEW_OWNER_ID: 'preview-owner',
    EMAIL_RECOVERY_ENABLED: 'true',
    RESEND_API_KEY: 'fictional-test-key',
    EMAIL_RECOVERY_FROM: 'test@example.invalid'
  });

  const owner = await seedOwner(e.DB, 'owner@example.com');

  t.mock.method(globalThis, 'fetch', async () =>
    new Response('{}', {status: 503})
  );

  await accountPages(request('/__preview/account/recovery-email', {
    method: 'POST',
    form: true,
    body: new URLSearchParams({email: owner.email}).toString()
  }), e);

  const row = await e.DB.prepare(
    'SELECT email_reset_hash FROM accounts WHERE id = ?'
  ).bind(owner.id).first();

  assert.equal(row.email_reset_hash, null);
});


test('recovery pages explain code handling, keep same-tab links and offer account return', async()=>{
  const e=env({PREVIEW_OWNER_ID:'preview-owner'});const owner=await seedOwner(e.DB);const signed=await login(e,owner.email,owner.password);
  const form=await (await accountPages(request('/__preview/account/recovery'),e)).text();
  assert.match(form,/recovery-code-help/);assert.match(form,/spaces within it are not valid/);assert.doesNotMatch(form,/target="_blank"/);
  const setup=await (await accountPages(request('/__preview/account/recovery-setup',{cookie:signed.cookie}),e)).text();
  assert.match(setup,/href="\/#account-settings"/);
});


test('reviewer sessions cannot generate owner recovery codes',async()=>{
 const e=env({PREVIEW_OWNER_ID:'preview-owner'});const owner=await seedOwner(e.DB);
 const signed=await login(e,owner.email,owner.password);const code=await invite(e,signed.cookie,'fictional-reviewer@example.invalid');
 const member=await register(e,code.code,'fictional-reviewer@example.invalid');assert.equal(member.response.status,201);
 for(const method of ['GET','POST']){
   const response=await accountPages(request('/__preview/account/recovery-setup',{method,cookie:member.cookie,...(method==='POST'?{form:true,body:new URLSearchParams({password:reviewerPassword}).toString()}:{})}),e);
   assert.equal(response.status,403);
 }
 const row=await e.DB.prepare('SELECT recovery_code_hash FROM accounts WHERE id = ?').bind(owner.id).first();assert.equal(row.recovery_code_hash,null);
});

test('per-account login budget survives IP rotation and normalises case on both login surfaces', async () => {
  const keys = [], counts = new Map();
  const e = env({PREVIEW_LOGIN_LIMITER:{limit:async({key})=>{
    keys.push(key);
    const n=(counts.get(key)||0)+1; counts.set(key,n);
    return {success:n<=2};
  }}});
  const email='fictional-target@example.invalid';
  const api = await accountsAPI(request('/api/account/login',{method:'POST',headers:{'cf-connecting-ip':'203.0.113.1'},body:{email,password:'wrong-password-123'}}),e);
  assert.equal(api.status,401);
  const html = await accountPages(request('/__preview/account/login',{method:'POST',form:true,headers:{'cf-connecting-ip':'203.0.113.2'},body:new URLSearchParams({email:email.toUpperCase(),password:'wrong-password-123'}).toString()}),e);
  assert.equal(html.status,401);
  const limited = await accountsAPI(request('/api/account/login',{method:'POST',headers:{'cf-connecting-ip':'203.0.113.3'},body:{email,password:'wrong-password-123'}}),e);
  assert.equal(limited.status,429);
  assert.equal(sessionCookie(limited),'');
  const ipKeys=keys.filter(k=>k.startsWith('physiosidekick-account-login:'));
  const identityKeys=keys.filter(k=>k.startsWith('physiosidekick-account-login-identity:'));
  assert.equal(new Set(ipKeys).size,3);
  assert.equal(new Set(identityKeys).size,1);
  assert.equal(identityKeys.length,3);
  for(const key of keys) assert.doesNotMatch(key, /fictional-target|example\.invalid|203\.0\.113/);
});

test('account login limiter fails closed before credential lookup', async () => {
  for(const outcome of [false, undefined, 'throw']) {
    const e=env({DB:{prepare(){throw new Error('Credentials must not be queried');}},PREVIEW_LOGIN_LIMITER:{limit:async({key})=>{
      if(!key.includes('-identity:')) return {success:true};
      if(outcome==='throw') throw new Error('binding failure');
      return outcome===undefined?{}:{success:outcome};
    }}});
    const response=await accountsAPI(request('/api/account/login',{method:'POST',body:{email:'fictional@example.invalid',password:ownerPassword}}),e);
    assert.equal(response.status,outcome===false?429:503);
    assert.equal(sessionCookie(response),'');
  }
});

test('account mutations reject navigation-only and contradictory origin signals', async () => {
  const e=env();
  for(const headers of [{'sec-fetch-site':'none'},{origin,'sec-fetch-site':'cross-site'},{origin,'sec-fetch-site':'same-site'}]) {
    const req=new Request(`${origin}/api/account/logout`,{method:'POST',headers});
    const response=await accountsAPI(req,e);
    assert.equal(response.status,403);
    assert.equal(response.headers.get('set-cookie'),null);
  }
});

test('preview logout GET and hostile POST cannot revoke an existing fictional account session', async () => {
  const e=env({PREVIEW_PASSWORD:'fictional-preview-password-only',PREVIEW_SESSION_SECRET:'fictional-preview-secret-with-at-least-32-characters'});
  const owner=await seedOwner(e.DB);
  const signed=await login(e,owner.email,owner.password);
  const token=await createSession(e.PREVIEW_SESSION_SECRET);
  const cookie=`__Host-psk_preview=${token}; ${signed.cookie}`;
  for(const options of [{headers:{cookie}},{method:'POST',headers:{cookie,origin:'https://hostile.example'}}]) {
    const response=await handlePreviewRequest(new Request(`${origin}/__preview/logout`,options),e,{},async()=>new Response('ok'));
    assert.equal(response.headers.get('set-cookie'),null);
    assert.equal((await resolveAccount(request('/api/account',{cookie:signed.cookie}),e)).account.id,owner.id);
  }
});

test('atomic account budget blocks the sixth guess even when Cloudflare allows every request', async()=>{
 const e=env();
 const email='atomic@example.invalid';
 const attempt=i=>accountsAPI(request('/api/account/login',{method:'POST',headers:{'cf-connecting-ip':`198.51.100.${i}`},body:{email:i%2?email:email.toUpperCase(),password:'fictional-wrong-password'}}),e);
 const responses=await Promise.all(Array.from({length:12},(_,i)=>attempt(i+1)));
 assert.equal(responses.filter(r=>[401,503].includes(r.status)).length,5);
 assert.ok(responses.some(r=>r.status===401));
 assert.equal(responses.filter(r=>r.status===429).length,7);
 const rows=(await e.DB.prepare('SELECT * FROM account_login_budgets').all()).results;
 assert.equal(rows.length,1);assert.equal(rows[0].attempts,6);
 assert.ok(!JSON.stringify(rows).includes(email));
 await e.DB.prepare('UPDATE account_login_budgets SET window_started_at = ?').bind(Date.now()-60001).run();
 assert.equal((await attempt(20)).status,401);
 assert.equal((await e.DB.prepare('SELECT attempts FROM account_login_budgets').first()).attempts,1);
});

test('missing strict-budget migration fails closed without authenticating',async()=>{
 const e=env();const owner=await seedOwner(e.DB);
 await e.DB.prepare('DROP TABLE account_login_budgets').run();
 const response=await login(e,owner.email,owner.password);
 assert.equal(response.response.status,503);assert.equal(response.cookie,'');
});

test('correct legacy sign-in upgrades storage atomically while preserving existing sessions, recovery and workspace',async()=>{
 const e=env({ACCOUNT_PASSWORD_UPGRADE:'false'});
 const legacy=await hashPassword(ownerPassword,100000),now=Date.now();
 await e.DB.prepare('INSERT INTO accounts (id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind('legacy-owner','legacy@example.invalid','Fictional owner','owner',legacy.hash,legacy.salt,legacy.iterations,now,now).run();
 const old=(await login(e,'legacy@example.invalid',ownerPassword)).cookie;
 await e.DB.prepare('UPDATE accounts SET recovery_code_hash=?,email_reset_hash=?,email_reset_expires_at=? WHERE id=?').bind('fictional-emergency-hash','fictional-email-hash',now+600000,'legacy-owner').run();
 await e.DB.prepare('INSERT INTO workspaces (owner_id,data,revision,updated_at) VALUES (?,?,?,?)').bind('legacy-owner',JSON.stringify(emptyWorkspace()),7,'fictional timestamp').run();
 const before=await e.DB.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind('legacy-owner').first();
 e.ACCOUNT_PASSWORD_UPGRADE='true';
 const upgraded=await login(e,'legacy@example.invalid',ownerPassword);assert.equal(upgraded.response.status,200);
 const account=await e.DB.prepare('SELECT * FROM accounts WHERE id=?').bind('legacy-owner').first();
 assert.match(account.password_hash,/^scrypt-v1\$/);assert.equal(account.password_iterations,0);assert.equal(account.password_rehash_only,0);
 assert.equal(account.recovery_code_hash,'fictional-emergency-hash');assert.equal(account.email_reset_hash,'fictional-email-hash');
 assert.equal((await resolveAccount(request('/api/account',{cookie:old}),e)).account.id,'legacy-owner');
 assert.deepEqual(await e.DB.prepare('SELECT * FROM workspaces WHERE owner_id=?').bind('legacy-owner').first(),before);
 assert.equal(await verifyPassword(ownerPassword,account),true);
});

test('a wrong or disabled legacy login never changes stored credentials or recovery',async()=>{
 const e=env(),legacy=await hashPassword(ownerPassword,100000),now=Date.now();
 await e.DB.prepare('INSERT INTO accounts (id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at,recovery_code_hash) VALUES (?,?,?,?,?,?,?,?,?,?)').bind('legacy-member','legacy-member@example.invalid','Fictional member','member',legacy.hash,legacy.salt,legacy.iterations,now,now,'fictional-emergency').run();
 assert.equal((await login(e,'legacy-member@example.invalid','fictional wrong password')).response.status,401);
 await e.DB.prepare('UPDATE accounts SET disabled_at=? WHERE id=?').bind(now,'legacy-member').run();
 assert.equal((await login(e,'legacy-member@example.invalid',ownerPassword)).response.status,403);
 const unchanged=await e.DB.prepare('SELECT * FROM accounts WHERE id=?').bind('legacy-member').first();assert.equal(unchanged.password_hash,legacy.hash);assert.equal(unchanged.recovery_code_hash,'fictional-emergency');
});

test('two legacy logins cannot overwrite a competing upgrade or issue a session from stale credentials',async()=>{
 const e=env(),legacy=await hashPassword(ownerPassword,100000),now=Date.now();
 await e.DB.prepare('INSERT INTO accounts (id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind('legacy-race','legacy-race@example.invalid','Fictional member','member',legacy.hash,legacy.salt,legacy.iterations,now,now).run();
 const results=await Promise.all([login(e,'legacy-race@example.invalid',ownerPassword),login(e,'legacy-race@example.invalid',ownerPassword)]);
 assert.deepEqual(results.map(x=>x.response.status).sort(),[200,409]);
 assert.equal((await e.DB.prepare('SELECT count(*) AS count FROM account_sessions WHERE account_id=?').bind('legacy-race').first()).count,1);
});

test('billing-linked closure is blocked atomically for owner and member, including a link arriving during closure',async()=>{
 const e=env(),owner=await seedOwner(e.DB);
 const ownerCookie=(await login(e,owner.email,owner.password)).cookie;
 const member=await register(e,(await invite(e,ownerCookie)).code,'billing-closure@example.invalid');
 const id=member.data.account.id;
 const batch=e.DB.batch;
 e.DB.batch=async statements=>{
  e.DB.batch=batch;
  await e.DB.prepare('INSERT INTO memberships(owner_id,stripe_customer_id,paid_until) VALUES (?,?,?)').bind(id,'cus_fixture_link',0).run();
  return batch(statements);
 };
 await e.DB.prepare('INSERT INTO workspaces(owner_id,data,revision,updated_at) VALUES (?,?,?,?)').bind(id,JSON.stringify(emptyWorkspace()),2,'fixture').run();
 for(const req of [
  request('/api/account/delete',{method:'POST',cookie:member.cookie,body:{password:reviewerPassword,confirm:'DELETE'}}),
  request('/api/account/admin/delete',{method:'POST',cookie:ownerCookie,body:{accountId:id,confirm:'DELETE'}})
 ]){
  const response=await accountsAPI(req,e);
  assert.equal(response.status,409);
  assert.equal((await response.json()).code,'ACCOUNT_BILLING_REVIEW_REQUIRED');
 }
 assert.ok((await resolveAccount(request('/api/account',{cookie:member.cookie}),e)).account);
 assert.equal((await e.DB.prepare('SELECT revision FROM workspaces WHERE owner_id=?').bind(id).first()).revision,2);
 assert.equal((await e.DB.prepare('SELECT stripe_customer_id FROM memberships WHERE owner_id=?').bind(id).first()).stripe_customer_id,'cus_fixture_link');
});

test('successful account closure cannot be followed by an in-flight first workspace save',async()=>{
 const e=env(),owner=await seedOwner(e.DB);
 const ownerCookie=(await login(e,owner.email,owner.password)).cookie;
 const member=await register(e,(await invite(e,ownerCookie)).code,'closing-save@example.invalid');
 const id=member.data.account.id;
 const req=withAccountHeaders(request('/api/workspace',{method:'PUT',body:{revision:0,accountId:id,workspace:emptyWorkspace()}}),
   {id,email:'closing-save@example.invalid',name:'Fictional reviewer',role:'member'});
 // Represent an identity already resolved at the request boundary, then let
 // the ordinary authorized closure win before the statement reaches storage.
 const removed=await accountsAPI(request('/api/account/delete',{method:'POST',cookie:member.cookie,body:{password:reviewerPassword,confirm:'DELETE'}}),e);
 assert.equal(removed.status,200);
 assert.equal((await workspaceAPI(req,e)).status,409);
 assert.equal(await e.DB.prepare('SELECT owner_id FROM workspaces WHERE owner_id=?').bind(id).first(),null);
});

test('account export discloses its history limit and excludes contact addresses and other accounts from the history',async()=>{
 const e=env(),owner=await seedOwner(e.DB),cookie=(await login(e,owner.email,owner.password)).cookie;
 for(let i=1;i<=102;i++)await e.DB.prepare(`INSERT INTO privacy_requests (id,owner_id,contact_email,kind,status,received_at,updated_at)
   VALUES (?,?,?,'access','closed',?,?)`).bind('fictional-'+i,owner.id,'private-history@example.invalid',i,i).run();
 await e.DB.prepare("INSERT INTO privacy_requests (id,owner_id,contact_email,kind,status,received_at,updated_at) VALUES ('other-history','other','other@example.invalid','access','closed',999,999)").run();
 const r=await accountsAPI(request('/api/account/export',{cookie}),e);
 const result=await r.json();
 assert.equal(result.privacyRequestsTruncated,true);
 assert.equal(result.privacyRequests.length,100);
 assert.equal(result.privacyRequests[0].id,'fictional-102');
 assert.equal(result.privacyRequests.at(-1).id,'fictional-3');
 assert.doesNotMatch(JSON.stringify(result.privacyRequests),/email|other-history|private-history/);
 assert.match(r.headers.get('cache-control'),/no-store/);
});

test('disposable test settlement closes a linked account only with unchanged local billing state',async()=>{
 const {qaBilling,qaOrigin,row,fakeSettledStripe}=await import('./helpers/billing-closure-fixture.js');
 const e=env(qaBilling),owner=await seedOwner(e.DB);
 const ownerCookie=(await login(e,owner.email,owner.password)).cookie;
 const member=await register(e,(await invite(e,ownerCookie)).code,'settled-closure@example.invalid');
 const id=member.data.account.id;
 await e.DB.prepare('INSERT INTO memberships(owner_id,stripe_customer_id,checkout_session_id,checkout_until,paid_until,risk_hold,checked_at) VALUES (?,?,?,?,?,?,?)')
  .bind(id,row.stripe_customer_id,row.checkout_session_id,row.checkout_until,row.paid_until,row.risk_hold,row.checked_at).run();
 const close=(origin=qaOrigin)=>new Request(origin+'/api/account/delete',{method:'POST',
  headers:{origin,cookie:member.cookie,'content-type':'application/json'},body:JSON.stringify({password:reviewerPassword,confirm:'DELETE'})});
 let reads=0;
 const client=()=>{reads++;return fakeSettledStripe();};
 assert.equal((await accountsAPI(close('https://app.example'),e,client)).status,409);
 assert.equal(reads,0);
 const batch=e.DB.batch;
 e.DB.batch=async statements=>{
  e.DB.batch=batch;
  await e.DB.prepare('UPDATE memberships SET checked_at=checked_at+1 WHERE owner_id=?').bind(id).run();
  return batch(statements);
 };
 const changed=await accountsAPI(close(),e,client);
 assert.equal(changed.status,409);
 assert.ok(await e.DB.prepare('SELECT id FROM accounts WHERE id=?').bind(id).first());
 const closed=await accountsAPI(close(),e,client);
 assert.equal(closed.status,200);
 assert.equal((await closed.json()).deleted,true);
 assert.equal(await e.DB.prepare('SELECT owner_id FROM memberships WHERE owner_id=?').bind(id).first(),null);
 assert.equal((await resolveAccount(request('/api/account',{cookie:member.cookie}),e)).account,null);
 assert.equal(reads,2);
});
