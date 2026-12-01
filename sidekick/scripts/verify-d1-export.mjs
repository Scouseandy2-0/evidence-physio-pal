#!/usr/bin/env node
// Read-only verification for a D1 SQL export. Restores the export into an
// in-memory SQLite database, prints table counts and a workspace data hash, and
// never prints workspace contents, emails, password hashes or invite codes.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const values = name => args.reduce((found, argument, index) => argument === name && args[index + 1] ? [...found, args[index + 1]] : found, []);
const value = name => values(name)[0] || null;
const file = value('--file');

if (!file) {
  console.error('Usage: npm run verify:backup -- --file <export.sql> [--expect-table <name>] [--expect-migration <name>] [--expect-owner <workspace-id>] [--expect-revision <number>] [--expect-row-count <table>=<count>]');
  process.exit(2);
}

const sql = readFileSync(file, 'utf8');
const db = new DatabaseSync(':memory:');
db.exec(sql);

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(row => row.name);
const counts = Object.fromEntries(tables.map(table => [table, db.prepare(`SELECT count(*) AS count FROM "${table}"`).get().count]));

for (const table of values('--expect-table')) {
  if (!tables.includes(table)) throw new Error(`Expected table is missing: ${table}`);
}
for (const migration of values('--expect-migration')) {
  if (!tables.includes('d1_migrations')) throw new Error('Expected d1_migrations table is missing');
  if (!db.prepare('SELECT 1 FROM d1_migrations WHERE name = ?').get(migration)) throw new Error(`Expected migration is missing: ${migration}`);
}
for (const expectation of values('--expect-row-count')) {
  const [table, rawCount] = expectation.split('=');
  const expected = Number(rawCount);
  if (!table || !Number.isSafeInteger(expected) || expected < 0) throw new Error(`Invalid row-count expectation: ${expectation}`);
  if (!tables.includes(table)) throw new Error(`Expected table is missing: ${table}`);
  if (counts[table] !== expected) throw new Error(`Row count mismatch for ${table}: expected ${expected}, found ${counts[table]}`);
}

let workspace = null;
if (tables.includes('workspaces')) {
  const owner = value('--expect-owner');
  const expectedRevision = value('--expect-revision');
  const row = owner
    ? db.prepare('SELECT owner_id, data, revision FROM workspaces WHERE owner_id = ?').get(owner)
    : db.prepare('SELECT owner_id, data, revision FROM workspaces ORDER BY owner_id LIMIT 1').get();
  if (owner && !row) throw new Error('Expected workspace owner is missing');
  if (expectedRevision !== null && Number(row?.revision) !== Number(expectedRevision)) {
    throw new Error(`Workspace revision mismatch: expected ${expectedRevision}, found ${row?.revision}`);
  }
  if (row) {
    workspace = {
      ownerMatches: owner ? row.owner_id === owner : undefined,
      revision: row.revision,
      dataSha256: createHash('sha256').update(row.data).digest('hex')
    };
  }
}

console.log(JSON.stringify({
  file,
  bytes: Buffer.byteLength(sql),
  sha256: createHash('sha256').update(sql).digest('hex'),
  restored: true,
  tables,
  counts,
  workspace
}, null, 2));
