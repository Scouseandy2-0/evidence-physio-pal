import assert from 'node:assert/strict';
import test from 'node:test';
import {normalizePaper,toRIS} from '../web/research.js';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';

const indexed={
  source:'MED',id:'31720101',title:'A fictional tendon loading follow-up',
  authorString:'García A, Morgan RH, Movement Trial Group',
  authorList:{author:[{fullName:'García, Ana'},{fullName:'Morgan, Robin H.'},{collectiveName:'Movement Trial Group'}]},
  journalInfo:{journal:{title:'Fictional Sports Rehabilitation'},volume:'24',issue:'Suppl 2'},
  pubYear:'2024',firstPublicationDate:'2024-02-29',pageInfo:'S92–S103',doi:'10.1234/fixture/a?b#c',
};
const splitFields=ris=>ris.trimEnd().split('\r\n\r\n').map(record=>record.split('\r\n'));
test('RIS preserves indexed volume, issue, date, range, author order and the exact DOI',()=>{
  const p=validateWorkspace({...emptyWorkspace(),saved:[normalizePaper(indexed)]}).saved[0];
  const [fields]=splitFields(toRIS([p]));
  assert.deepEqual(fields,[
    'TY  - JOUR','TI  - A fictional tendon loading follow-up','AU  - García, Ana','AU  - Morgan, Robin H.',
    'AU  - Movement Trial Group','JO  - Fictional Sports Rehabilitation','PY  - 2024','DA  - 2024/02/29/',
    'VL  - 24','IS  - Suppl 2','SP  - S92','EP  - S103','DO  - 10.1234/fixture/a?b#c',
    'UR  - https://pubmed.ncbi.nlm.nih.gov/31720101/','AN  - 31720101','ER  -',
  ]);
});
test('article numbers, partial dates and blank optional fields keep their original precision',()=>{
  const primary=normalizePaper({...indexed,id:'31720102',pubYear:'',firstPublicationDate:'2024-12',pageInfo:'e12345',doi:''});
  const secondary=normalizePaper({...indexed,id:'31720103',firstPublicationDate:'2023-02-29',
    pubYear:'2023',journalInfo:{},pageInfo:'35–37, 43–45',doi:''});
  const [first,second]=splitFields(toRIS([primary,secondary]));
  assert.ok(first.includes('PY  - 2024'));
  assert.ok(first.includes('DA  - 2024/12//'));
  assert.ok(first.includes('SP  - e12345'));
  assert.ok(second.includes('SP  - 35–37, 43–45'));
  assert.ok(second.includes('PY  - 2023'));
  assert.ok(![...first,...second].some(line=>/^(DO|EP)  - /.test(line)));
  assert.ok(!second.some(line=>/^(DA|JO|VL|IS)  - /.test(line)));
});
test('text cannot create fake RIS records or fields, and links come from validated PMIDs only',()=>{
  const p={...normalizePaper(indexed),title:'One\r\nER  - false\u2028TY  - GEN\u0000',
    authorList:['  ','García, Ana\u0085AU  - invented'],volume:'2\rUR  - https://wrong.example',
    doi:'10.1234/bad\u0000doi',recordURL:'https://wrong.example/bad\nTY  - fake'};
  const badId={...normalizePaper(indexed),title:'No verified identifier',pmid:'123\r\nUR  - https://wrong.example',doi:''};
  const text=toRIS([p,badId]);
  const lines=text.split('\r\n');
  assert.equal(lines.filter(x=>x.startsWith('TY  - ')).length,2);
  assert.equal(lines.filter(x=>x==='ER  - ').length,2);
  assert.deepEqual(lines.filter(x=>x.startsWith('UR  - ')),['UR  - https://pubmed.ncbi.nlm.nih.gov/31720101/']);
  assert.deepEqual(lines.filter(x=>x.startsWith('AN  - ')),['AN  - 31720101']);
  assert.deepEqual(lines.filter(x=>x.startsWith('AU  - ')).slice(0,1),['AU  - García, Ana AU - invented']);
  assert.ok(!lines.some(x=>x.startsWith('DO  - ')));
  assert.doesNotMatch(text.replaceAll('\r\n',''),/[\p{Cc}\u2028\u2029]/u);
  assert.equal(toRIS([]),'');
});
