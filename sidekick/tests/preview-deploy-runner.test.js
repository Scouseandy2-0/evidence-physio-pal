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
  if (scenario === 'blocked-promotion') {
    copyFileSync(promotionPath, join(root, promotionPath));
  } else {
    // Simulate an approved release only inside this isolated, stubbed fixture.
    // The real repository's source-promotion policy is never written.
    writeFileSync(join(root, promotionPath), JSON.stringify({ ...promotion, sourceBuildAllowed: true }));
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
 if (after && process.env.MOCK_SCENARIO === 'workspace-change') sql += "UPDATE workspaces SET data='changed',revision=9;";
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

test('preview deployment verifies its backup before migration and uploads only the named preview', () => {
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  const before = r.calls.findIndex(a => a[1] === 'export');
  const migration = r.calls.findIndex(a => a[1] === 'migrations');
  const deploy = r.calls.findIndex(a => a[0] === 'deploy');
  assert.ok(before >= 0 && migration > before && deploy > migration);
  assert.ok(r.calls[deploy].includes(`Protected preview source ${'a'.repeat(40)}`));
  assert.match(r.stdout, /workspace hash\/revision preserved/);
  assert.doesNotMatch(r.stdout, /backup\.example|signature=fictional/);
});

test('an unreadable backup stops before any migration or deployment', () => {
  const r = run('bad-backup');
  assert.notEqual(r.status, 0);
  assert.ok(!r.calls.some(a => a[1] === 'migrations' || a[0] === 'deploy'));
});

test('changed owner records stop deployment without attempting an automatic database restore', () => {
  const r = run('workspace-change');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /owner workspace changed/);
  assert.ok(!r.calls.some(a => a[0] === 'deploy' || a.includes('restore')));
});

test('an unsafe billing configuration stops before invoking any external deployment command', () => {
  const r = run('unsafe-config');
  assert.notEqual(r.status, 0);
  assert.deepEqual(r.calls, []);
});

test('the committed source-promotion block stops before invoking any deployment command', () => {
  const r = run('blocked-promotion');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /source-build promotion is blocked/);
  assert.deepEqual(r.calls, []);
});
