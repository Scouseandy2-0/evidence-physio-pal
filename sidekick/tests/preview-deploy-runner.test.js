// Exercise deployment ordering and abort behaviour with fictional exports and
// stubbed npm/Wrangler commands. No network or Cloudflare credentials are used.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

function run(scenario = 'ok') {
  const sandbox = mkdtempSync(join(tmpdir(), 'psk-deploy-test-'));
  const root = join(sandbox, 'sidekick');
  mkdirSync(root);
  for (const path of ['scripts', 'bin', 'drizzle', 'docs']) mkdirSync(join(root, path));
  for (const file of ['deploy-protected-preview.sh', 'verify-d1-export.mjs']) copyFileSync(`scripts/${file}`, join(root, 'scripts', file));
  copyFileSync('drizzle/0004_owner_guards.sql', join(root, 'drizzle/0004_owner_guards.sql'));
  const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
  if (scenario === 'unsafe-config') config.vars.PLUS_BILLING_ENABLED = 'true';
  writeFileSync(join(root, 'wrangler.jsonc'), JSON.stringify(config));
  const promotionPath = 'docs/preview-source-promotion.json';
  const promotion = JSON.parse(readFileSync(promotionPath, 'utf8'));
  if (['blocked-promotion','unapproved-flag'].includes(scenario)) {
    mkdirSync(join(root,'qa','deploy'),{recursive:true});
    for(const file of ['check-main-auth-promotion.mjs','verify-passkey-release-artifacts.mjs'])
      copyFileSync('scripts/'+file,join(root,'scripts',file));
    for(const file of ['passkey-recipient-manifest.json','passkey-maintenance-manifest.json','passkey-recipient-qa.mjs','passkey-safe-maintenance.mjs'])
      copyFileSync('qa/deploy/'+file,join(root,'qa','deploy',file));
    writeFileSync(join(root,promotionPath),JSON.stringify(scenario==='unapproved-flag'?{...promotion,sourceBuildAllowed:true}:promotion));
  } else {
    // Rehearse the downstream migration stop only in this disposable stub.
    // Never treat this test double as production promotion evidence.
    writeFileSync(join(root,'scripts/check-main-auth-promotion.mjs'),'// Simulated gate only, no approval.\n');
  }
  writeFileSync(join(root, 'scripts/check-built-preview.mjs'), '// Stub: orchestration tests only.\n');
  writeFileSync(join(root, 'bin/npm'), '#!/bin/sh\nexit 0\n', { mode: 0o700 });
  writeFileSync(join(root, 'bin/npx'), `#!/usr/bin/env node
const fs = require('node:fs'), path = require('node:path');
const args = process.argv.slice(4), root = process.env.MOCK_ROOT;
fs.appendFileSync(path.join(root,'calls.jsonl'), JSON.stringify(args)+'\\n');
if (process.env.CLOUDFLARE_ACCOUNT_ID !== '671951196d158c64338d275cbf853653') process.exit(3);
if (args[0] === 'whoami') console.log(JSON.stringify({loggedIn:true}));
else if (args[0] === 'deployments') console.log('[]');
else if (args[0] === 'd1' && args[1] === 'time-travel') console.log('fictional-recovery-bookmark');
else if (args[0] === 'd1' && args[1] === 'migrations') fs.writeFileSync(path.join(root,'applied'),'yes');
else if (args[0] === 'd1' && args[1] === 'export') {
 const after = fs.existsSync(path.join(root,'applied'));
 let sql = "CREATE TABLE workspaces(owner_id TEXT PRIMARY KEY,data TEXT,revision INTEGER,updated_at TEXT); INSERT INTO workspaces VALUES('preview-owner','{}',8,'2026-12-02'); CREATE TABLE accounts(id TEXT,role TEXT,disabled_at INTEGER); INSERT INTO accounts VALUES('preview-owner','owner',NULL); CREATE TABLE account_sessions(id TEXT); CREATE TABLE account_invites(id TEXT); CREATE TABLE d1_migrations(name TEXT);";
 if (after) sql += "INSERT INTO d1_migrations VALUES('0004_owner_guards.sql');" + fs.readFileSync(path.join(root,'drizzle/0004_owner_guards.sql'),'utf8');
 if (process.env.MOCK_SCENARIO === 'bad-backup') sql = 'invalid SQL export';
 fs.writeFileSync(args[args.indexOf('--output')+1],sql);
 console.log('Temporary export URL: https://backup.example.invalid/private.sql?signature=fictional');
} else if (args[0] === 'deploy') console.log('SIMULATED deployment only');
else process.exit(4);
`, { mode: 0o700 });
  const result = spawnSync('/bin/bash', [join(root, 'scripts/deploy-protected-preview.sh')], {
    cwd: root, encoding: 'utf8', timeout: 30000,
    env: { ...process.env, PATH: `${join(root, 'bin')}:${process.env.PATH}`, MOCK_ROOT: root, MOCK_SCENARIO: scenario,
      PHYSIOSIDEKICK_SOURCE_REF: 'a'.repeat(40), PHYSIOSIDEKICK_BACKUP_ROOT: join(root, 'backups') }
  });
  const calls = (() => { try { return readFileSync(join(root, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse); } catch { return []; } })();
  rmSync(sandbox, { recursive: true, force: true });
  return { ...result, calls };
}

test('downstream rehearsal verifies the backup then refuses an unapproved migration or deployment', () => {
  const r = run();
  assert.notEqual(r.status, 0);
  assert.ok(r.calls.some(a => a[1] === 'export'));
  assert.ok(!r.calls.some(a => a[1] === 'migrations' || a[0] === 'deploy' || a.includes('restore')));
  assert.match(r.stdout, /restored successfully in local SQLite/);
  assert.match(r.stderr, /no accepted explicit main-authentication migration runner exists/);
  assert.doesNotMatch(r.stdout+r.stderr, /backup\.example|signature=fictional/);
});

test('an unreadable backup stops before any migration or deployment', () => {
  const r = run('bad-backup');
  assert.notEqual(r.status, 0);
  assert.ok(!r.calls.some(a => a[1] === 'migrations' || a[0] === 'deploy'));
});

test('a source allow flag cannot bypass the independent authentication gate', () => {
  const r = run('unapproved-flag');
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /MAIN_AUTH_RELEASE_NOT_ACCEPTED/);
  assert.deepEqual(r.calls, []);
});

test('an unsafe billing configuration stops before invoking any external deployment command', () => {
  const r = run('unsafe-config');
  assert.notEqual(r.status, 0);
  assert.deepEqual(r.calls, []);
});

test('the committed source-promotion block stops before invoking any deployment command', () => {
  const r = run('blocked-promotion');
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /SOURCE_PROMOTION_BLOCKED/);
  assert.match(r.stdout, /MAIN_AUTH_RELEASE_NOT_ACCEPTED/);
  assert.deepEqual(r.calls, []);
});
