import test from 'node:test';
import assert from 'node:assert/strict';
import { newStudySet, rateStudyCard, saveStudyCard, studyMarkdown } from '../web/study.js';
import { newTeachingPlan, teachingSource } from '../web/teaching.js';
import { learningSections } from '../web/learning-documents.js';

const editedDate = new Date('2026-12-05T15:00:00Z');
const reviewedDate = new Date('2026-12-06T10:00:00Z');
const resaveDate = new Date('2026-12-07T10:00:00Z');
const paper = { pmid: '123', title: 'Fictional methods seminar', recordURL: 'https://pubmed.ncbi.nlm.nih.gov/123/' };
const texts = { question: 'What made the methods hard to interpret?', answer: 'The fictional methods did not describe missing records.' };
const card = () => saveStudyCard({ ...texts, paper, id: 'fixture-card', now: editedDate });

test('saving identical revision content through a rebuilt citation preserves its last recall and first attachment', () => {
  const rated = rateStudyCard(card(), 'recalled', reviewedDate);
  const reassembled = { attachedAt: resaveDate.toISOString(), ...Object.fromEntries(Object.entries(rated.source).reverse().filter(([key]) => key !== 'attachedAt')) };
  const unchanged = saveStudyCard({ ...texts, source: reassembled, existing: rated, now: resaveDate });
  assert.deepEqual(unchanged, rated);
  assert.notEqual(unchanged.source, rated.source);
  const changed = saveStudyCard({ ...texts, source: { ...reassembled, readingBasis: 'abstract' }, existing: rated, now: resaveDate });
  assert.equal(changed.rating, 'unrated');
  assert.equal(changed.reviews, 1);
  assert.equal(changed.updatedAt, resaveDate.toISOString());
});

test('a different appraisal cannot attach its reading basis or retraction warning to this source', () => {
  const otherAppraisal = { pmid: '456', paperId: 'MED:456', basis: 'fullText', sourceRetracted: true };
  const source = teachingSource(paper, otherAppraisal);
  assert.equal(source.readingBasis, 'notRecorded');
  assert.equal(source.retracted, false);
  assert.equal(teachingSource(paper, { ...otherAppraisal, pmid: '123' }).readingBasis, 'notRecorded');
  assert.equal(teachingSource(paper, { pmid: '123', paperId: 'MED:123', basis: 'unknown' }).readingBasis, 'notRecorded');
  const rated = rateStudyCard(card(), 'again', reviewedDate);
  const untouched = saveStudyCard({ ...texts, paper, appraisal: otherAppraisal, source: rated.source, existing: rated, now: resaveDate });
  assert.deepEqual(untouched, rated);
  const matched = teachingSource(paper, { ...otherAppraisal, pmid: '123', paperId: 'MED:123' });
  assert.equal(matched.readingBasis, 'fullText');
  assert.equal(matched.retracted, true);
});

test('revision Markdown carries attempts, last edit and the same plain-language recall status as document exports', () => {
  const previous = rateStudyCard(card(), 'recalled', reviewedDate);
  const modified = saveStudyCard({ ...texts, answer: 'Rewritten fictional answer.', source: previous.source, existing: previous, now: resaveDate });
  for (const [entry, label, time] of [[previous, 'Recalled (self-rated)', reviewedDate.toISOString()], [modified, 'Not rated', 'Not reviewed']]) {
    const set = { ...newStudySet('fixture-set', editedDate), cards: [entry] };
    const markdown = studyMarkdown(set);
    const documentText = learningSections('revision', set, resaveDate).map(part => part.text).join('\n');
    for (const exported of [markdown, documentText]) {
      assert.ok(exported.includes(label));
      assert.ok(exported.includes('Last reviewed: ' + time));
      assert.ok(exported.includes('Review attempts: 1'));
      assert.ok(exported.includes('Card last edited: ' + entry.updatedAt));
    }
  }
});

test('blank optional fields are explicit in document exports without trimming nonblank notes', () => {
  const plan = { ...newTeachingPlan({}, 'fixture-plan', editedDate), title: '\t  ', audience: '\n ', discussion: '  Keep intentional indentation\nSecond line' };
  const sections = learningSections('teaching', plan, reviewedDate);
  assert.deepEqual(sections.find(section => section.kind === 'heading'), { kind: 'heading', text: 'Untitled' });
  const following = label => sections[sections.findIndex(section => section.text === label) + 1].text;
  assert.equal(following('Audience'), 'Not recorded');
  assert.equal(following('Fictional case / discussion'), plan.discussion);
});
