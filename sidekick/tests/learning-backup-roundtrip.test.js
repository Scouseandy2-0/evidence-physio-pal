import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { learningWord } from '../src/portfolio-exports.js';
import { parseWorkspaceBackup, workspaceBackup } from '../web/backup.js';
import { newStudySet, rateStudyCard, saveStudyCard, studyMarkdown } from '../web/study.js';
import { emptyWorkspace, mergeWorkspaces, validateWorkspace } from '../web/workspace-data.js';

test('restored learning retains the original source and recall history in real Word and Markdown export', async () => {
  const now = new Date('2026-12-05T10:00:00.000Z');
  const reviewed = new Date('2026-12-05T11:00:00.000Z');
  const paper = { id: 'MED:199999911', pmid: '199999911', title: 'Fictional café study', retracted: true };
  const input = { question: 'What does this mock citation cover?', answer: 'The fixture gives no clinical guidance.', paper, id: 'fictional-revision', now };
  const card = rateStudyCard(saveStudyCard(input), 'recalled', reviewed);
  const set = { ...newStudySet('fictional-study-restore', now), cards: [card] };
  const original = validateWorkspace({ ...emptyWorkspace(), studySets: [set] });
  const empty = emptyWorkspace();
  const restored = mergeWorkspaces(empty, parseWorkspaceBackup(workspaceBackup(original, now)), () => 'unexpected-new-id');
  assert.deepEqual(restored, original);
  assert.deepEqual(empty, emptyWorkspace());

  const [restoredSet] = restored.studySets;
  const rebuilt = { ...restoredSet.cards[0].source, attachedAt: reviewed.toISOString() };
  const savedAgain = saveStudyCard({ ...input, source: rebuilt, existing: restoredSet.cards[0], now: reviewed });
  assert.deepEqual(savedAgain, restoredSet.cards[0]);

  const markdown = studyMarkdown(restoredSet);
  const docx = unzipSync(await learningWord('revision', restoredSet, reviewed));
  const word = strFromU8(docx['word/document.xml']);
  for (const output of [markdown, word]) {
    assert.match(output, /Fictional café study/);
    assert.match(output, /WARNING.*retracted/);
    assert.match(output, /Recalled \(self-rated\)/);
    assert.match(output, /Review attempts: 1/);
    assert.match(output, /2026-12-05T11:00:00.000Z/);
  }
  assert.match(strFromU8(docx['word/_rels/document.xml.rels']), /https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/199999911\//);
});
