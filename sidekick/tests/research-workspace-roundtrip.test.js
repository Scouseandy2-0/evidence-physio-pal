import test from 'node:test';
import assert from 'node:assert/strict';
import { parseWorkspaceBackup, workspaceBackup } from '../web/backup.js';
import { applyOriginalAbstract } from '../web/paper-details.js';
import { citation, normalizePaper } from '../web/research.js';
import { emptyWorkspace, mergeWorkspaces } from '../web/workspace-data.js';
import { searchWorkspace } from '../web/workspace-search.js';

test('merging and restoring a saved paper keeps enriched citation, original abstract and independently linked reflection', () => {
 const pmid = '199999941';
 const doi = '10.1234/fictional-r9';
 const root = { source: 'MED', id: pmid, title: 'Fictional caf&#xE9; evidence', pubYear: '2026' };
 const record = normalizePaper({
  ...root, doi,
  authorList: { author: [{ collectiveName: 'Fictional study group' }] },
  journalInfo: { journal: { title: 'Fictional journal' }, volume: '5', issue: '2' }
 });
 const enriched = applyOriginalAbstract(record,{
  pmid, abstract:'A fictional abstract used for software verification.', abstractStatus:'available',
  abstractSource:'PubMed (NCBI)', abstractRetrievedAt:'2026-12-05T10:00:00.000Z', abstractCopyright:'', retracted:true
 });
 const account = { ...emptyWorkspace(), saved:[{ ...normalizePaper(root), notes:'Account note', collection:'Account collection' }] };
 const device = { ...emptyWorkspace(), saved:[{ ...enriched, notes:'Device note' }], reflections:[{
  id:'standalone-reflection', date:'2026-12-05', minutes:12, title:'Fictional standalone reflection',
  kind:'Reading', learning:'This is not clinical material.', action:'Review the fixture.',
  source:'https://doi.org/' + doi
 }] };
 const reconstructed = parseWorkspaceBackup(workspaceBackup(mergeWorkspaces(account,device)));
 assert.deepEqual(mergeWorkspaces(reconstructed,device),reconstructed);
 assert.equal(reconstructed.saved[0].abstractSource,'PubMed (NCBI)');
 assert.equal(reconstructed.saved[0].retracted,true);
 assert.match(citation(reconstructed.saved[0]),/Fictional study group \(2026\)\. Fictional café evidence Fictional journal, 5\(2\)/);
 assert.deepEqual(searchWorkspace(reconstructed,'https://doi.org/'+doi).results.map(result=>result.type),['paper','reflection']);
 assert.equal(account.saved[0].notes,'Account note');
});
