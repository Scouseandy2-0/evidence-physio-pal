// Build a blank independent-review workbook from the current anatomy inventory.
//
// The generated pack is deliberately incomplete: reviewer, decision and date
// columns are blank. Running this script does not review or approve anything.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const reviewColumns = [
  'reviewDecision',
  'reviewerName',
  'reviewerRole',
  'reviewDate',
  'geometryAndLaterality',
  'referenceContent',
  'regionalInclusion',
  'sourceCurrency',
  'correctionsRequired',
  'notes'
];

const inventoryColumns = [
  'system', 'id', 'name', 'sourceName', 'sourceId', 'sourceMeshIds', 'region', 'subgroup',
  'selectionUnit', 'hasDraftReference', 'referenceFields', 'explicitReferenceGaps', 'sourceURLs',
  'reviewState', 'modelSource'
];

function cell(value) {
  const text = Array.isArray(value) ? value.join(' | ') : String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
}

export function reviewCSV(rows) {
  const headings = [...inventoryColumns, ...reviewColumns];
  const lines = [headings.map(cell).join(',')];
  for (const row of rows) {
    lines.push(headings.map(key => {
      if (reviewColumns.includes(key)) return cell('');
      return cell(row[key]);
    }).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function reviewMarkdown({ rows, inventoryFile, inventoryHash, csvFile, csvHash, generatedAt }) {
  const systems = [...new Set(rows.map(row => row.system))];
  const summary = systems.map(system => {
    const selected = rows.filter(row => row.system === system);
    return {
      system,
      entries: selected.length,
      withDraftReference: selected.filter(row => row.hasDraftReference).length,
      withoutDraftReference: selected.filter(row => !row.hasDraftReference).length,
      explicitGaps: selected.filter(row => row.explicitReferenceGaps.length).length,
      reviewed: selected.filter(row => row.reviewState === 'reviewed').length
    };
  });
  const total = summary.reduce((sum, item) => sum + item.entries, 0);
  const reviewed = summary.reduce((sum, item) => sum + item.reviewed, 0);
  return `# Independent anatomy review pack — ${generatedAt.slice(0, 10)}

Status: **prepared for independent review — not reviewed, not approved**. No reviewer, decision or date has been invented. This pack does not close V1-A or establish comprehensive atlas coverage.

## Source and integrity

- Source inventory: [${inventoryFile}](../${inventoryFile})
- Source SHA-256: \`${inventoryHash}\`
- Review workbook: [${csvFile}](${csvFile})
- Workbook SHA-256: \`${csvHash}\`
- Generated: ${generatedAt}
- Selectable entries in this pack: ${total}
- Entries recorded as independently reviewed: ${reviewed}
- Licensing requirements: [anatomy-licensing-requirements.md](../anatomy-licensing-requirements.md)

The workbook is a convenience copy of the imported selection catalogue and its draft reference state. If the inventory changes, regenerate the pack and re-review the affected entries. Do not edit the inventory columns to make a review appear complete.

## Summary

| System | Selectable entries | Draft reference | No draft reference | Explicit reference gaps | Independently reviewed |
|---|---:|---:|---:|---:|---:|
${summary.map(item => `| ${item.system} | ${item.entries} | ${item.withDraftReference} | ${item.withoutDraftReference} | ${item.explicitGaps} | ${item.reviewed} |`).join('\n')}

These are imported selectable units, not a count of individual-side muscles, individual bones or a complete whole-body atlas. Muscle groups may combine sides or heads; skeletal entries may include cartilage or discs. Regional guides are learning selections, not exact anatomical containment.

## Reviewer instructions

1. Work from the pinned model source and the workbook row. Record the exact model version, source URL/version and date you checked.
2. Check geometry and label/laterality first: does the selected mesh or group match the displayed name, side and region? Note combined sides/heads and any source label ambiguity.
3. Check the draft reference content: origins, insertions, actions, nerve supply, bone landmarks, articulations and attachment notes. Mark missing or unsafe material explicitly; do not fill gaps from memory without a source.
4. Check regional inclusion and omission against the seven named regions. A guide is a learning selection, not a claim of exact containment or a complete region.
5. Check source currency and access. Record the version/date actually opened, not just the URL. Do not treat a link being reachable as content approval.
6. Record corrections, unresolved limits and the intended audience/use. Use \`approved\`, \`approved-with-corrections\`, \`rejected\` or \`not-reviewed\` in \`reviewDecision\`; leave it blank until the review is actually complete.
7. Do not enter patient-identifiable information. Use fictional examples if a case is needed.
8. Sign the entry with your name, relevant professional role/scope and review date only with your knowledge. A second reviewer or a specialist may be required for disputed content.

A sample of entries cannot close V1-A. V1-A requires comprehensive whole-body musculoskeletal coverage and useful source-linked reference information for every selectable muscle and bone, plus independent anatomical review and real-device performance. This workbook supports that work; it does not satisfy it.

## Acceptance and sign-off

- Reviewer name:
- Professional role and relevant scope:
- Conflict-of-interest declaration:
- Model/inventory version reviewed:
- Entries reviewed (IDs or ranges):
- Decision summary (approved / corrections / rejected):
- Corrections completed and rechecked:
- Unresolved limits:
- Review date:
- Next review trigger/date:
- Reviewer signature:

Do not mark the pack approved until the named reviewer has completed the relevant rows, corrections have been rechecked and the remaining limits are recorded. A developer, source link or automated test is not an independent anatomical reviewer.
`;
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

export function latestInventoryFile(directory = 'docs') {
  return readdirSync(directory)
    .filter(file => /^anatomy-selection-inventory-\d{4}-\d{2}-\d{2}\.json$/.test(file))
    .sort()
    .at(-1);
}

async function main() {
  const inventoryFile = latestInventoryFile();
  if (!inventoryFile) throw new Error('No anatomy selection inventory found.');
  const inventoryPath = join('docs', inventoryFile);
  const inventoryText = readFileSync(inventoryPath, 'utf8');
  const report = JSON.parse(inventoryText);
  const rows = report.structures;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Inventory has no structures.');
  const date = inventoryFile.match(/\d{4}-\d{2}-\d{2}/)[0];
  const generatedAt = new Date().toISOString();
  const csv = reviewCSV(rows);
  const csvFile = `anatomy-review-${date}.csv`;
  const markdownFile = `anatomy-review-${date}.md`;
  const manifestFile = `manifest-${date}.json`;
  const outputDirectory = 'docs/review-packs';
  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(join(outputDirectory, csvFile), csv);
  writeFileSync(join(outputDirectory, markdownFile), reviewMarkdown({
    rows,
    inventoryFile,
    inventoryHash: sha256(inventoryText),
    csvFile,
    csvHash: sha256(csv),
    generatedAt
  }));
  const manifest = {
    generatedAt,
    status: 'prepared-not-reviewed',
    sourceInventory: inventoryFile,
    sourceHash: sha256(inventoryText),
    workbook: csvFile,
    workbookHash: sha256(csv),
    markdown: markdownFile,
    selectableEntries: rows.length,
    independentlyReviewed: rows.filter(row => row.reviewState === 'reviewed').length,
    reviewColumns
  };
  writeFileSync(join(outputDirectory, manifestFile), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(JSON.stringify(manifest));
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) await main();
