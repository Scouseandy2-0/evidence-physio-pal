// Build a blank independent-review workbook for the supplied FCP packs and
// student units. Reviewer, decision and date fields are deliberately empty.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { learningPacks } from '../web/learning-packs.js';
import { studentSources, studentUnits } from '../web/student-units.js';

export const reviewColumns = [
  'reviewDecision',
  'reviewerName',
  'reviewerRole',
  'reviewDate',
  'accuracyAndWording',
  'uncertaintyAndScope',
  'sourceCurrency',
  'accessibilityAndUse',
  'correctionsRequired',
  'notes'
];

const baseColumns = [
  'kind', 'id', 'title', 'version', 'status', 'audience', 'minutes', 'itemCount', 'sourceCount',
  'sources', 'currentReviewState', 'currentReviewer', 'currentReviewedAt', 'sourceLocatedAt', 'currencyCheck'
];

function cell(value) {
  const text = Array.isArray(value) ? value.join(' | ') : String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
}

function sourceLines(sources) {
  return sources.map(source => `${source.title} — ${source.url}${source.sections ? ` (${source.sections})` : ''}`);
}

export function contentReviewRows() {
  const packs = learningPacks.map(pack => ({
    kind: 'FCP pack',
    id: pack.id,
    title: pack.title,
    version: pack.version,
    status: pack.status,
    audience: pack.audience,
    minutes: pack.minutes,
    itemCount: pack.checks?.length || 0,
    sourceCount: pack.sources?.length || 0,
    sources: sourceLines(pack.sources || []),
    currentReviewState: pack.review?.state || 'pending',
    currentReviewer: pack.review?.reviewer || '',
    currentReviewedAt: pack.review?.reviewedAt || '',
    sourceLocatedAt: pack.review?.sourceLocatedAt || '',
    currencyCheck: pack.review?.currencyCheck || ''
  }));
  const units = studentUnits.map(unit => {
    const sourceIds = [...new Set(unit.questions.map(question => question.sourceId).filter(Boolean))];
    const sources = sourceIds.map(id => studentSources[id]).filter(Boolean);
    return {
      kind: 'Student unit',
      id: unit.id,
      title: unit.title,
      version: unit.version,
      status: 'Source-linked draft · content review pending',
      audience: 'Physiotherapy students',
      minutes: '',
      itemCount: unit.questions.length,
      sourceCount: sources.length,
      sources: sourceLines(sources),
      currentReviewState: unit.review?.state || 'pending',
      currentReviewer: unit.review?.reviewer || '',
      currentReviewedAt: unit.review?.reviewedAt || '',
      sourceLocatedAt: [...new Set(sources.map(source => source.locatedAt).filter(Boolean))].join(', '),
      currencyCheck: 'Developer source comparison completed; independent content review remains required.'
    };
  });
  return [...packs, ...units];
}

export function contentReviewCSV(rows = contentReviewRows()) {
  const headings = [...baseColumns, ...reviewColumns];
  const lines = [headings.map(cell).join(',')];
  for (const row of rows) {
    lines.push(headings.map(key => reviewColumns.includes(key) ? cell('') : cell(row[key])).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function contentReviewMarkdown({ rows, csvFile, csvHash, generatedAt }) {
  const packs = rows.filter(row => row.kind === 'FCP pack');
  const units = rows.filter(row => row.kind === 'Student unit');
  const questions = units.reduce((sum, row) => sum + row.itemCount, 0);
  const checks = packs.reduce((sum, row) => sum + row.itemCount, 0);
  const reviewed = rows.filter(row => row.currentReviewState === 'reviewed').length;
  return `# Independent content review pack — ${generatedAt.slice(0, 10)}

Status: **prepared for independent review — not reviewed, not approved**. No reviewer, decision or date has been invented. This pack does not close the V1-S, FCP or clinical-review gates.

## Source and integrity

- Review workbook: [${csvFile}](${csvFile})
- Workbook SHA-256: \`${csvHash}\`
- Generated: ${generatedAt}
- Items: ${packs.length} FCP packs, ${units.length} student units
- Supplied questions/self-checks: ${questions} student questions, ${checks} FCP discussion self-checks
- Items recorded as independently reviewed: ${reviewed}

The workbook is a convenience copy of the current supplied-content metadata. It does not replace the source-to-claim checks in [content-review-register.md](../content-review-register.md), [student-source-check-2026-11-28.md](../student-source-check-2026-11-28.md) or [fcp-source-check-2026-11-28.md](../fcp-source-check-2026-11-28.md).

## Summary

| Item | Kind | Version | Items | Sources | Current review state |
|---|---|---|---:|---:|---|
${rows.map(row => `| ${row.title} | ${row.kind} | ${row.version} | ${row.itemCount} | ${row.sourceCount} | ${row.currentReviewState} |`).join('\n')}

## Reviewer instructions

1. Review the exact item version in the workbook. Record the source page/version/date you actually checked, not just a reachable URL.
2. Check factual accuracy, scope and uncertainty. Flag anything that reads as a diagnosis, individual prescription, guaranteed outcome, emergency rule or referral deadline that the source does not support.
3. Check that the cited source location supports the specific question, explanation or facilitator point. Do not approve a whole pack from one sampled question.
4. Check audience/use and accessibility: plain-language clarity, unexplained jargon, answer leakage, fictional-example labelling, and whether the material could be mistaken for accredited or assessed clinical training.
5. Record corrections, unresolved limits and any local-pathway dependency. Use \`approved\`, \`approved-with-corrections\`, \`rejected\` or \`not-reviewed\` in \`reviewDecision\`; leave it blank until the review is complete.
6. Do not enter patient-identifiable information. Use fictional examples only.
7. Sign with your name, relevant professional role/scope and review date only with your knowledge. A developer source check, link audit or automated test is not independent clinical review.

A pack or unit marked \`approved\` must still retain its source/version, reviewer, date and limitations. Material changed after approval needs proportionate re-review.

## Acceptance and sign-off

- Reviewer name:
- Professional role and relevant scope:
- Conflict-of-interest declaration:
- Items and versions reviewed:
- Source versions/dates checked:
- Decision summary (approved / corrections / rejected):
- Corrections completed and rechecked:
- Local-pathway or scope limits:
- Review date:
- Next review trigger/date:
- Reviewer signature:

Do not mark the pack approved until the named reviewer has completed the relevant items, corrections have been rechecked and the remaining limits are recorded. This pack does not establish clinical validation, accreditation, competency assessment or CPD credit.
`;
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

async function main() {
  const generatedAt = new Date().toISOString();
  const date = generatedAt.slice(0, 10);
  const rows = contentReviewRows();
  const csv = contentReviewCSV(rows);
  const csvFile = `content-review-${date}.csv`;
  const markdownFile = `content-review-${date}.md`;
  const manifestFile = `manifest-content-${date}.json`;
  const outputDirectory = 'docs/review-packs';
  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(join(outputDirectory, csvFile), csv);
  writeFileSync(join(outputDirectory, markdownFile), contentReviewMarkdown({ rows, csvFile, csvHash: sha256(csv), generatedAt }));
  const manifest = {
    generatedAt,
    status: 'prepared-not-reviewed',
    workbook: csvFile,
    workbookHash: sha256(csv),
    markdown: markdownFile,
    fcpPacks: rows.filter(row => row.kind === 'FCP pack').length,
    studentUnits: rows.filter(row => row.kind === 'Student unit').length,
    independentlyReviewed: rows.filter(row => row.currentReviewState === 'reviewed').length,
    reviewColumns
  };
  writeFileSync(join(outputDirectory, manifestFile), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(JSON.stringify(manifest));
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) await main();
