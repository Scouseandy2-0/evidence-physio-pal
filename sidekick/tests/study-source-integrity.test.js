import test from 'node:test';
import assert from 'node:assert/strict';
import { newStudySet, saveStudyCard, studyMarkdown } from '../web/study.js';
import { emptyWorkspace, validateWorkspace } from '../web/workspace-data.js';

const paper = { pmid: '123', title: 'Fictional study', recordURL: 'https://pubmed.ncbi.nlm.nih.gov/123/' };
const question = 'What did I learn?', answer = 'A fictional note.', now = new Date('2026-12-05');
const make = options => saveStudyCard({ question, answer, id: 'fixture-card', now, ...options });

test('revision card edits cannot drop an existing retraction warning for the same paper', () => {
  const prior = make({ paper: { ...paper, retracted: true } });
  const current = make({ paper, existing: prior, answer: 'My edited fictional note.' });
  assert.equal(current.source.retracted, true);
  assert.equal(current.id, prior.id);
  const workspace = validateWorkspace(JSON.parse(JSON.stringify({ ...emptyWorkspace(), studySets: [
    { ...newStudySet('fixture-set', now), cards: [current] }
  ] })));
  assert.match(studyMarkdown(workspace.studySets[0]), /WARNING: source marked as retracted/);
  assert.equal(paper.retracted, undefined);

  const different = make({ existing: current, paper: { ...paper, pmid: '456', recordURL: 'https://pubmed.ncbi.nlm.nih.gov/456/' } });
  assert.equal(different.source.pmid, '456');
  assert.equal(different.source.retracted, false);
});

test('matching indexed warning updates an older source snapshot without replacing its citation or reading basis', () => {
  const prior = make({ paper, appraisal: { basis: 'abstract' } });
  const flaggedPaper = { ...paper, title: 'Updated index title', retracted: true };
  const current = make({ source: prior.source, paper: flaggedPaper, existing: prior });
  assert.deepEqual(current.source, { ...prior.source, retracted: true });
  assert.equal(prior.source.retracted, false);
  assert.deepEqual(make({ source: prior.source, paper: { ...flaggedPaper, pmid: '456' }, existing: prior }), prior);
});
