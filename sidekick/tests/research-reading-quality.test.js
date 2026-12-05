import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuery, citation, normalizePaper } from '../web/research.js';
import { pubmedQuery } from '../worker/research.js';
import { loadOriginalAbstract } from '../web/paper-details.js';

test('indexed paper text decodes Unicode entities once without rewriting literal encoded terms', () => {
  const paper = normalizePaper({ source: 'MED', id: '123', title: 'Fictional C&#xE1;ceres&nbsp;study', abstractText: 'p &lt; 0.05; trend &#x2265; &#8804;; label &amp;lt;; emoji &#x1F4D6;. &#xD800; is invalid.' });
  assert.equal(paper.title, 'Fictional Cáceres study');
  assert.equal(paper.abstract, 'p < 0.05; trend ≥ ≤; label &lt;; emoji 📖. &#xD800; is invalid.');
});

test('both providers preserve meaningful combining marks and reject punctuation-only searches', () => {
  for (const query of [buildQuery, pubmedQuery]) {
    const text = query('परीक्षण', { author: 'O’Neil' });
    assert.ok(text.includes('"परीक्षण"'));
    assert.ok(text.includes('"O’Neil"'));
    assert.throws(() => query("- ’ '"), /Enter a topic/);
  }
});

test('citations retain author-list, issue and a canonical paper link when source fields are sparse', () => {
  const paper = { title: 'Fictional paper', pmid: '123', authors: ' ', authorList: ['Doe J', null, 'Fictional group'], year: '2026', journal: 'Fixture Journal', volume: '9', issue: '2', pages: '1–3' };
  assert.equal(citation(paper), 'Doe J, Fictional group (2026). Fictional paper Fixture Journal, 9(2), 1–3. https://pubmed.ncbi.nlm.nih.gov/123/');
  assert.match(citation({ ...paper, volume: '', doi: '10.1234/example' }), /issue 2, 1–3\. https:\/\/doi\.org\/10\.1234\/example$/);
  assert.doesNotMatch(citation({ title: 'Fictional paper', recordURL: 'not a link' }), /undefined|null|not a link/);
});

test('malformed abstract response shapes and uncertain retraction values produce readable failures', async () => {
  const valid = { pmid: '123', title: 'Fictional paper', abstract: '', abstractStatus: 'notIndexed', abstractSource: 'PubMed (NCBI)', abstractURL: 'https://pubmed.ncbi.nlm.nih.gov/123/', abstractRetrievedAt: '2026-12-05T00:00:00Z', abstractCopyright: '' };
  for (const body of [null, [], 1, { ...valid, retracted: 'Y' }]) {
    await assert.rejects(loadOriginalAbstract('123', { fetcher: async () => Response.json(body) }), /unexpected publication details/);
  }
  for (const body of [null, { error: { code: 'unavailable' } }]) {
    await assert.rejects(loadOriginalAbstract('123', { fetcher: async () => Response.json(body, { status: 503 }) }), /PubMed details are unavailable/);
  }
  assert.deepEqual(await loadOriginalAbstract('123', { fetcher: async () => Response.json({ ...valid, retracted: true }) }), { ...valid, retracted: true });
});
