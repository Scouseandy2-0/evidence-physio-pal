import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inspectIntake, reviewInventory } from '../scripts/check-clinical-review-intake.mjs';
import { learningPacks } from '../web/learning-packs.js';
import { studentSources } from '../web/student-units.js';

const inventory = reviewInventory();
const evidenceRef = 'REV-FICTION123';
function row({ title, ...item }, overrides = {}) {
  return { ...item, origin: 'fictional-fixture', decision: 'reviewed-no-changes',
    reviewedOn: '2026-12-05', privateEvidenceRef: evidenceRef,
    checks: { accuracy: 'checked', sourceCurrency: 'checked', safetyAndScope: 'checked',
      localPathway: 'not-applicable', learnerClarity: 'checked' }, ...overrides };
}
const receipt = (...rows) => ({schema: inventory.schema, inventoryDigest: inventory.digest, rows});
const examine = input => inspectIntake(input, inventory, '2026-12-05');

test('current review inventory includes all six FCP packs and four non-anatomy units', () => {
  assert.equal(inventory.items.filter(row => row.kind === 'fcp').length, 6);
  assert.equal(inventory.items.filter(row => row.kind === 'student').length, 4);
  assert.ok(!inventory.items.some(row => row.id === 'anatomy-evidence'));
  assert.equal(inventory.items.find(row => row.id === 'knee-oa-evidence').version, '2026-12-05.1');
});

test('same-version copy or referenced-source metadata change invalidates the exact draft; case order alone does not', () => {
  const packs = structuredClone(learningPacks);
  const oldPack = inventory.items.find(item => item.id === packs[0].id);
  packs[0].discussion += ' Fictional changed wording.';
  const revised = reviewInventory({ packs });
  assert.notEqual(revised.items.find(item => item.id === oldPack.id).draftHash, oldPack.draftHash);
  assert.deepEqual(examine({...receipt(), inventoryDigest: revised.digest}).issues, ['STALE_OR_DIFFERENT_INVENTORY']);
  assert.deepEqual(examine(receipt(row(oldPack, { draftHash: revised.items.find(item => item.id === oldPack.id).draftHash }))).issues, ['STALE_OR_DIFFERENT_DRAFT']);
  const sources = structuredClone(studentSources);
  sources.pubmed.edition += ' Fictional changed source date.';
  assert.notEqual(reviewInventory({ sources }).digest, inventory.digest);
  assert.equal(reviewInventory({ packs: [...learningPacks].reverse() }).digest, inventory.digest);
});

test('duplicate or out-of-scope targets do not contribute coverage', () => {
  const a = row(inventory.items[0]);
  const result = examine(receipt(a, a, row(inventory.items[1], { kind: 'student', id: 'anatomy-evidence' })));
  assert.deepEqual(result.issues, ['DUPLICATE_REVIEW_TARGET', 'UNEXPECTED_REVIEW_TARGET']);
  assert.equal(result.matchedRows, 0);
  assert.equal(result.outstandingItems.length, 10);
});

test('evidence criteria, dates and private metadata format must be consistent with the decision', () => {
  const a = row(inventory.items[0]);
  for (const change of [
    { reviewedOn: '2026-02-29' }, { reviewedOn: '2026-12-06' },
    { privateEvidenceRef: 'placeholder@example.test' }, { notes: 'fictional confidential reply' },
    { checks: { ...a.checks, accuracy: 'not-applicable' } },
    { decision: 'changes-required' },
  ]) {
    assert.equal(examine(receipt({ ...a, ...change })).status, 'intake-invalid');
  }
  const corrections = examine(receipt({ ...a, decision: 'changes-required', checks: { ...a.checks, sourceCurrency: 'issue' } }));
  assert.equal(corrections.changesRequired, 1);
  assert.equal(corrections.outstandingItems.length, 10);
});

test('even structurally complete claimed independent review can never authorize release', () => {
  const mock = inventory.items.map(item => row(item, { origin: 'independent-reviewer-claimed' }));
  assert.equal(examine(receipt(...mock)).status, 'metadata-complete-manual-verification-needed');
  assert.equal(examine(receipt(...mock)).releaseAuthorized, false);
  assert.equal(examine(receipt(...mock)).clinicalSignoff, 'manual-review-required');
  for (const origin of ['fictional-fixture', 'developer', 'owner', 'formative-pilot']) {
    const report = examine(receipt(...mock.map(item => ({ ...item, origin }))));
    assert.equal(report.status, 'evidence-incomplete');
    assert.equal(report.provisionalRows, 0);
    assert.equal(report.nonIndependentRows, 10);
  }
});

test('CLI reports aggregate diagnostics and never echoes private evidence references or input paths', t => {
  const dir = mkdtempSync(join(tmpdir(), 'review-intake-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const script = fileURLToPath(new URL('../scripts/check-clinical-review-intake.mjs', import.meta.url));
  const call = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(call('--inventory').stdout), inventory);
  const path = join(dir, 'personal-filename.json');
  writeFileSync(path, JSON.stringify(receipt(row(inventory.items[0]))));
  let run = call('--check', path);
  assert.equal(run.status, 1);
  assert.ok(!run.stdout.includes(evidenceRef));
  writeFileSync(path, 'X'.repeat(131073));
  run = call('--check', path);
  assert.equal(run.status, 2);
  assert.ok(!run.stderr.includes(path));
  writeFileSync(path, JSON.stringify(receipt(...inventory.items.map(item => row(item, { origin: 'independent-reviewer-claimed' })))));
  run = call('--check', path);
  assert.equal(run.status, 0);
  assert.equal(JSON.parse(run.stdout).releaseAuthorized, false);
});
