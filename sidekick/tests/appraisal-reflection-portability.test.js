import test from 'node:test';
import assert from 'node:assert/strict';
import { appraisalMarkdown, newAppraisal, reflectionFromAppraisal } from '../web/appraisal.js';
import { portfolioMarkdown } from '../web/portfolio.js';
import { portfolioSections } from '../src/portfolio-exports.js';
import { emptyWorkspace, validateWorkspace } from '../web/workspace-data.js';

const paper = { id: 'MED:123', pmid: '123', title: 'Fictional appraisal study', recordURL: 'https://pubmed.ncbi.nlm.nih.gov/123/' };
const now = new Date('2026-12-05');
const appraisal = design => ({ ...newAppraisal(paper, 'appraisal-fixture', now), design, basis: 'abstract', findings: 'Fictional findings', nextStep: 'Check the methods' });

test('manually recorded study design stays in the CPD snapshot after restoring without the appraisal', () => {
  const a = appraisal('Reader noted cluster trial');
  const expected = 'Study design (recorded by me): Reader noted cluster trial';
  const reflection = { ...reflectionFromAppraisal(a), id: 'reflection-fixture', date: '2026-12-05', minutes: 1 };
  a.design = 'Later appraisal edit';
  const restored = validateWorkspace(JSON.parse(JSON.stringify({ ...emptyWorkspace(), reflections: [reflection] })));
  assert.ok(appraisalMarkdown(appraisal('Reader noted cluster trial')).includes(expected));
  for (const exported of [portfolioMarkdown(restored, {}, now), portfolioSections(restored, {}, now).map(s => s.text).join('\n')]) {
    assert.ok(exported.includes(expected));
    assert.match(exported, /Reading basis: Abstract only/);
    assert.doesNotMatch(exported, /Later appraisal edit/);
  }
});

test('unspecified study design is not inferred and does not consume CPD note capacity', () => {
  for (const design of ['', '   ', undefined]) {
    const a = appraisal(design);
    assert.match(appraisalMarkdown(a), /Study design \(recorded by me\): Not recorded/);
    assert.doesNotMatch(reflectionFromAppraisal(a).learning, /Study design/);
  }
  assert.throws(() => reflectionFromAppraisal({ ...appraisal('Reader recorded design'), findings: 'x'.repeat(5000), limitations: 'y'.repeat(4950) }), /longer/);
});
