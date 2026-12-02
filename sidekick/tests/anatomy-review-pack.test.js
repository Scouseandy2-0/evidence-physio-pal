import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reviewCSV, reviewMarkdown, reviewColumns, latestInventoryFile } from '../scripts/build-anatomy-review-pack.mjs';

const fixture = [
  {
    system: 'skeleton',
    id: 'frontal-bone',
    name: 'Frontal bone',
    sourceName: 'frontal bone',
    sourceId: 'FMA52734',
    sourceMeshIds: ['FMA52734'],
    region: 'Skull',
    subgroup: 'Cranial bones',
    selectionUnit: 'Imported source structure; may include cartilage or discs',
    hasDraftReference: false,
    referenceFields: [],
    explicitReferenceGaps: [],
    sourceURLs: [],
    reviewState: 'pending',
    modelSource: 'https://example.invalid/model'
  },
  {
    system: 'muscles',
    id: 'deltoid',
    name: 'Deltoid',
    sourceName: 'deltoid',
    sourceId: 'FMA32548',
    sourceMeshIds: ['mesh-a', 'mesh-b'],
    region: 'Shoulder',
    subgroup: 'Shoulder muscles',
    selectionUnit: 'Source group; sides or parts may be combined',
    hasDraftReference: true,
    referenceFields: ['Origin', 'Insertion'],
    explicitReferenceGaps: [],
    sourceURLs: ['https://example.invalid/source'],
    reviewState: 'pending',
    modelSource: 'https://example.invalid/model'
  }
];

test('review CSV adds blank reviewer columns and never pre-fills a decision', () => {
  const csv = reviewCSV(fixture);
  assert.equal(csv.startsWith('\uFEFF'), true);
  const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
  assert.equal(lines.length, 3);
  const headings = lines[0].split(',').map(value => value.replace(/^"|"$/g, ''));
  for (const column of reviewColumns) assert.equal(headings.includes(column), true, column);
  const first = lines[1];
  assert.match(first, /"frontal-bone"/);
  assert.equal((first.match(/"",/g) || []).length >= reviewColumns.length - 1, true);
  assert.equal(first.includes('"approved"'), false);
  assert.equal(first.includes('"reviewer'), false);
  const second = lines[2];
  assert.match(second, /"mesh-a \| mesh-b"/);
  assert.match(second, /"https:\/\/example\.invalid\/source"/);
});

test('review markdown states prepared-not-reviewed and includes integrity and sign-off sections', () => {
  const markdown = reviewMarkdown({
    rows: fixture,
    inventoryFile: 'anatomy-selection-inventory-2026-11-29.json',
    inventoryHash: 'a'.repeat(64),
    csvFile: 'anatomy-review-2026-11-29.csv',
    csvHash: 'b'.repeat(64),
    generatedAt: '2026-12-02T12:00:00.000Z'
  });
  assert.match(markdown, /prepared for independent review — not reviewed, not approved/);
  assert.match(markdown, /anatomy-selection-inventory-2026-11-29\.json/);
  assert.match(markdown, /a{64}/);
  assert.match(markdown, /b{64}/);
  assert.match(markdown, /\| skeleton \| 1 \| 0 \| 1 \| 0 \| 0 \|/);
  assert.match(markdown, /\| muscles \| 1 \| 1 \| 0 \| 0 \| 0 \|/);
  assert.match(markdown, /Reviewer name:/);
  assert.match(markdown, /A sample of entries cannot close V1-A/);
  assert.equal(markdown.includes('approved by PhysioSidekick'), false);
});

test('the current inventory has a complete blank review workbook', () => {
  const file = latestInventoryFile();
  assert.ok(file, 'inventory file exists');
  const report = JSON.parse(readFileSync(`docs/${file}`, 'utf8'));
  const expected = report.summary.skeleton.selectableEntries + report.summary.muscles.selectableEntries;
  assert.equal(report.structures.length, expected);
  assert.equal(report.structures.filter(row => row.reviewState === 'reviewed').length, 0);
  const csv = reviewCSV(report.structures);
  const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
  assert.equal(lines.length, expected + 1);
  for (const line of lines.slice(1)) {
    assert.equal(line.includes('"approved"'), false);
    assert.equal(line.includes('"rejected"'), false);
  }
});
