// Offline exact-draft review inventory and private receipt shape check.
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { learningPacks, learningPackMarkdown } from '../web/learning-packs.js';
import { studentSources, studentUnits, studentUnitMarkdown } from '../web/student-units.js';

const schema = 'sidekick-clinical-review-intake/v1';
const criteria = ['accuracy', 'sourceCurrency', 'safetyAndScope', 'localPathway', 'learnerClarity'];
const decisions = ['reviewed-no-changes', 'changes-required', 'out-of-scope'];
const origins = ['independent-reviewer-claimed', 'owner', 'developer', 'formative-pilot', 'fictional-fixture'];
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const key = row => `${row.kind}:${row.id}`;
const exactKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length === keys.length && keys.every(field => Object.hasOwn(value, field));

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort(compare).map(k => [k, canonical(value[k])]));
  }
  return value;
}

export function reviewInventory({ packs = learningPacks, units = studentUnits, sources = studentSources } = {}) {
  const items = [];
  const anatomyUnit = 'anatomy-evidence';
  const nonAnatomyUnits = units.filter(unit => unit.id !== anatomyUnit);
  const add = (kind, item, referencedSources) => {
    const { review, ...draft } = item; // Review labels are not part of the draft.
    if (!/^[a-z][a-z0-9-]{0,79}$/.test(draft.id) || typeof draft.version !== 'string'
        || !draft.version || typeof draft.title !== 'string' || !draft.title ||
        referencedSources.some(source => !source || typeof source.url !== 'string')) {
      throw new Error('INVALID_CONTENT_INVENTORY');
    }
    items.push({ kind, id: draft.id, title: draft.title, version: draft.version,
      draftHash: hash(canonical({ draft, referencedSources })) });
  };
  for (const pack of packs) add('fcp', pack, pack.sources || []);
  for (const unit of nonAnatomyUnits) {
    add('student', unit, [...new Set(unit.questions.map(question => question.sourceId))].map(id => sources[id]));
  }
  items.sort((a, b) => compare(key(a), key(b)));
  if (new Set(items.map(key)).size !== items.length || !packs.length || !nonAnatomyUnits.length) {
    throw new Error('INVALID_CONTENT_INVENTORY');
  }
  return { schema, scope: 'non-anatomy-supplied-learning', digest: hash(items),
    items, clinicalSignoff: 'manual-review-required' };
}

// A narrow packet for a real human reviewer. Contains only the selected
// draft and source pointers. It never attaches account or patient records.
export function singleReviewPacket(kind,id) {
 const inventory=reviewInventory();
 const item=inventory.items.find(row=>row.kind===kind&&row.id===id);
 if(!item)throw Error('OUT_OF_SCOPE_REVIEW_TARGET');
 const draft=kind==='fcp'?learningPackMarkdown(learningPacks.find(pack=>pack.id===id)):studentUnitMarkdown(id);
 return [
  '# Independent review packet — draft, not approved',
  '',
  'Use this packet to review one educational draft. Do not include patient details or account credentials. No app login is needed.',
  '',
  'Draft ID: '+item.id+' ('+item.kind+')',
  'Version: '+item.version,
  'Exact-draft SHA-256: '+item.draftHash,
  'Inventory SHA-256: '+inventory.digest,
  '',
  'Check the original sources and their currency. Flag unsafe generalisations, uncertainty, missing context, and any wording that could be mistaken for an individual clinical decision. Identify the section or question and describe the correction. Do not replace a claim that cannot be supported with a guess.',
  '',
  draft,
  '## Reviewer response (leave blank until reviewed)',
  '',
  '- Name, role and any conflict of interest:',
  '- Date:',
  '- Questions or sections actually reviewed:',
  '- Source locations and versions checked:',
  '- Accuracy, uncertainty, local pathway and clarity concerns:',
  '- Recommended changes and exact locations:',
  '- Overall decision for this draft only:',
  '',
  'Store any completed review privately. This packet and its fingerprints do not verify reviewer identity, independence or approval.',
  ''
 ].join('\n');
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function inspectIntake(input, inventory = reviewInventory(), today = new Date().toISOString().slice(0, 10)) {
  const issues = [];
  const result = {
    schema, clinicalSignoff: 'manual-review-required', releaseAuthorized: false,
    totalCurrentItems: inventory.items.length, matchedRows: 0, provisionalRows: 0,
    nonIndependentRows: 0, changesRequired: 0, outOfScope: 0, outstandingItems: [], issues
  };
  let rows = [];
  if (!exactKeys(input, ['schema', 'inventoryDigest', 'rows']) || input.schema !== schema ||
      !Array.isArray(input.rows) || input.rows.length > 150) {
    issues.push('INVALID_INTAKE_SHAPE');
  } else if (input.inventoryDigest !== inventory.digest) {
    issues.push('STALE_OR_DIFFERENT_INVENTORY');
  } else {
    rows = input.rows;
  }
  const available = new Map(inventory.items.map(item => [key(item), item]));
  const seen = new Set();
  const duplicates = new Set();
  const confirmedShape = new Map();
  for (const row of rows) {
    if (!exactKeys(row, ['kind', 'id', 'version', 'draftHash', 'origin', 'reviewedOn', 'decision', 'checks', 'privateEvidenceRef'])
        || typeof row.kind !== 'string' || typeof row.id !== 'string') {
      issues.push('INVALID_REVIEW_ROW_SHAPE');
      continue;
    }
    const id = key(row);
    const item = available.get(id);
    if (!item) { issues.push('UNEXPECTED_REVIEW_TARGET'); continue; }
    if (seen.has(id)) { duplicates.add(id); issues.push('DUPLICATE_REVIEW_TARGET'); continue; }
    seen.add(id);
    if (row.version !== item.version || row.draftHash !== item.draftHash) {
      issues.push('STALE_OR_DIFFERENT_DRAFT');
      continue;
    }
    const checksValid = exactKeys(row.checks, criteria)
      && criteria.every(field => ['checked', 'issue', 'not-applicable'].includes(row.checks[field]))
      && (row.decision !== 'reviewed-no-changes' ||
        (criteria.filter(field => field !== 'localPathway').every(field => row.checks[field] === 'checked')
        && row.checks.localPathway !== 'issue'))
      && (row.decision !== 'changes-required' || criteria.some(field => row.checks[field] === 'issue'));
    if (!origins.includes(row.origin) || !validDate(row.reviewedOn) || row.reviewedOn > today ||
        !decisions.includes(row.decision) || !checksValid || typeof row.privateEvidenceRef !== 'string' ||
        !/^REV-[A-Z0-9]{6,24}$/.test(row.privateEvidenceRef)) {
      issues.push('INVALID_REVIEW_EVIDENCE_METADATA');
      continue;
    }
    confirmedShape.set(id, row);
  }
  for (const item of inventory.items) {
    const id = key(item);
    const row = duplicates.has(id) ? null : confirmedShape.get(id);
    if (row) {
      result.matchedRows++;
      if (row.origin !== 'independent-reviewer-claimed') result.nonIndependentRows++;
      if (row.decision === 'changes-required') result.changesRequired++;
      if (row.decision === 'out-of-scope') result.outOfScope++;
      if (row.origin === 'independent-reviewer-claimed' && row.decision === 'reviewed-no-changes') {
        result.provisionalRows++;
        continue;
      }
    }
    result.outstandingItems.push(id);
  }
  result.issues = [...new Set(issues)].sort(compare);
  result.status = issues.length ? 'intake-invalid'
    : result.outstandingItems.length ? 'evidence-incomplete' : 'metadata-complete-manual-verification-needed';
  return result;
}

function readPrivateInput(path) {
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const limit = 128 * 1024;
    if (!fstatSync(fd).isFile()) throw new Error();
    const bytes = Buffer.alloc(limit + 1);
    let size = 0;
    while (size <= limit) {
      const count = readSync(fd, bytes, size, bytes.length - size, null);
      if (!count) break;
      size += count;
    }
    if (size > limit) throw new Error();
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)));
  } finally {
    closeSync(fd);
  }
}

function main(args) {
  if (!(args.length === 1 && args[0] === '--inventory') &&
      !(args.length === 2 && args[0] === '--check') &&
      !(args.length === 3 && args[0] === '--packet')) {
    console.error('Usage: check-clinical-review-intake.mjs --inventory | --check PRIVATE-JSON | --packet fcp|student DRAFT-ID');
    return 2;
  }
  try {
    if(args[0]==='--packet'){process.stdout.write(singleReviewPacket(args[1],args[2]));return 0;}
    const inventory = reviewInventory();
    const result = args[0] === '--inventory' ? inventory : inspectIntake(readPrivateInput(args[1]), inventory);
    console.log(JSON.stringify(result, null, 2));
    return result.status === 'intake-invalid' ? 2 : result.status === 'evidence-incomplete' ? 1 : 0;
  } catch {
    console.error('STOP: Could not build inventory or read bounded review metadata.');
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
