import test from 'node:test';
import assert from 'node:assert/strict';
import { contentReviewRows, contentReviewCSV, contentReviewMarkdown, reviewColumns } from '../scripts/build-content-review-pack.mjs';

test('content review rows cover every FCP pack and student unit without pre-filling a decision', () => {
  const rows = contentReviewRows();
  assert.equal(rows.filter(row => row.kind === 'FCP pack').length, 6);
  assert.equal(rows.filter(row => row.kind === 'Student unit').length, 5);
  assert.equal(rows.reduce((sum, row) => sum + row.itemCount, 0), 43);
  for (const row of rows) {
    assert.equal(row.currentReviewState, 'pending');
    assert.equal(row.currentReviewer, '');
    assert.equal(row.currentReviewedAt, '');
    assert.ok(row.sourceCount > 0, row.id);
  }
  const csv = contentReviewCSV(rows);
  const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
  assert.equal(lines.length, rows.length + 1);
  const headings = lines[0].split(',').map(value => value.replace(/^"|"$/g, ''));
  for (const column of reviewColumns) assert.equal(headings.includes(column), true, column);
  for (const line of lines.slice(1)) {
    assert.equal(line.includes('"approved"'), false);
    assert.equal(line.includes('"rejected"'), false);
  }
});

test('content review markdown states prepared-not-reviewed and includes a sign-off block', () => {
  const rows = contentReviewRows();
  const markdown = contentReviewMarkdown({
    rows,
    csvFile: 'content-review-2026-12-02.csv',
    csvHash: 'c'.repeat(64),
    generatedAt: '2026-12-02T12:00:00.000Z'
  });
  assert.match(markdown, /prepared for independent review — not reviewed, not approved/);
  assert.match(markdown, /6 FCP packs, 5 student units/);
  assert.match(markdown, /25 student questions, 18 FCP discussion self-checks/);
  assert.match(markdown, /c{64}/);
  assert.match(markdown, /Reviewer name:/);
  assert.match(markdown, /does not establish clinical validation, accreditation, competency assessment or CPD credit/);
  assert.equal(markdown.includes('approved by PhysioSidekick'), false);
});
