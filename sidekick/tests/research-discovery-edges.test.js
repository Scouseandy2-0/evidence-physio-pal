import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuery, doiURL, identifyPaper, normalizePaper } from '../web/research.js';
import { lookupPublications, pubmedQuery } from '../worker/research.js';

test('pasted DOI resolver URLs recover literal identifiers without query or fragment decorations', () => {
  const value = '10.1234/fictional?part#one%2F';
  const url = doiURL(value);
  assert.deepEqual(identifyPaper(url + '?source=copy#link'), { kind: 'DOI', value });
  assert.deepEqual(identifyPaper('https://dx.doi.org/10.1234/fictional?source=copy#link'), { kind: 'DOI', value: '10.1234/fictional' });
  assert.equal(buildQuery(url, { openAccess: true }), 'DOI:"' + value + '" AND SRC:MED');
  for (const invalid of ['https://doi.org/10.1234/%XX', 'https://doi.org/10.1234/%01a', 'https://reader@doi.org/10.1234/fictional', 'https://pubmed.ncbi.nlm.nih.gov/000123/']) {
    assert.equal(identifyPaper(invalid), null);
    assert.throws(() => buildQuery(invalid), /complete DOI/);
  }
});

test('leap-day anniversary filters use February 28 in both provider queries', () => {
  const leapDay = new Date('2024-02-29T23:30:00Z');
  assert.match(buildQuery('fictional', { years: '2' }, leapDay), /FIRST_PDATE:\[2022-02-28 TO 2024-02-29\]/);
  assert.match(pubmedQuery('fictional', { years: '5' }, leapDay), /"2019-02-28"\[Date - Publication\] : "2024-02-29"\[Date - Publication\]/);
  assert.match(buildQuery('fictional', { years: '2' }, new Date('2024-03-01T00:00:00Z')), /FIRST_PDATE:\[2022-03-01 TO 2024-03-01\]/);
});

test('optional index metadata does not crash or invent values; duplicate links preserve HTML', () => {
  const base = { source: 'MED', id: '123', title: 'Fictional paper' };
  const sparse = normalizePaper({ ...base, authorString: {}, authorList: { author: {} }, pubTypeList: { pubType: 'Retraction' }, fullTextUrlList: { fullTextUrl: false }, abstractText: {} });
  assert.deepEqual([sparse.authors, sparse.authorList, sparse.types, sparse.abstract, sparse.fullText], ['', [], [], '', null]);
  const links = normalizePaper({ ...base, authorList: { author: [null, { fullName: {}, collectiveName: 'Fictional group' }] },
    pubTypeList: { pubType: [null, '<b>Retracted Publication</b>', {}] },
    fullTextUrlList: { fullTextUrl: [
      null,
      { availabilityCode: 'OA', url: 'https://example.org/full', documentStyle: 'HTML', site: 'Fictional index' },
      { availabilityCode: 'OA', url: 'https://example.org/full', documentStyle: 'pdf' },
      { availabilityCode: 'F', url: 'https://example.org/free' }
    ] }
  });
  assert.deepEqual(links.authorList, ['Fictional group']);
  assert.deepEqual(links.types, ['Retracted Publication']);
  assert.equal(links.retracted, true);
  assert.deepEqual(links.fullTextLinks, [{ url: 'https://example.org/full', style: 'html', provider: 'Fictional index' }]);
  assert.equal(normalizePaper({ ...base, title: '<b></b>' }), null);
  assert.equal(normalizePaper({ ...base, id: ['123'] }), null);
  assert.equal(normalizePaper({ ...base, doi: '10.1234/\uD800' }).doi, '');
});

test('PubMed fallback stops before fetching details for impossible counts and rejects stale empty pages', async () => {
  for (const [cursor, count, idlist] of [['ncbi:8', '8', ['123']], ['ncbi:8', '9', ['123', '456']], ['ncbi:8', '9007199254740993', ['123']], ['ncbi:8', '0', []], ['ncbi:0', '1', []]]) {
    const paths = [];
    await assert.rejects(lookupPublications({ term: 'fictional', cursor }, { fetcher: async url => {
      paths.push(url.pathname);
      return Response.json({ esearchresult: { count, idlist } });
    } }), /PubMed .* Start a new search/);
    assert.equal(paths.length, 1);
    assert.match(paths[0], /esearch\.fcgi$/);
  }
  const zero = await lookupPublications({ term: 'fictional' }, { fetcher: async url => url.hostname === 'www.ebi.ac.uk' ? new Response('', { status: 503 }) : Response.json({ esearchresult: { count: '0', idlist: [] } }) });
  // A starting page can represent a genuine zero, but an internal backup cursor indicates a follow-up page.
  assert.equal(zero.hitCount, 0);
});
