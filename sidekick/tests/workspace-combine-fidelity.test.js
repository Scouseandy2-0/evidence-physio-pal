import assert from 'node:assert/strict';
import test from 'node:test';
import {emptyWorkspace,mergeWorkspaces,validateWorkspace} from '../web/workspace-data.js';
import {searchWorkspace} from '../web/workspace-search.js';
import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';

const timestamp='2026-12-05T12:00:00.000Z', localDate=timestamp.slice(0,10);
const study=extra=>({id:'MED:321',pmid:'321',title:'Fictional evidence',...extra});
const workspace=paper=>({...emptyWorkspace(),saved:[paper]});
const openLink=(part,style='HTML',provider='Fictional index')=>({url:'https://fulltext.example.invalid/'+part,style,provider});
const verified=(abstract,abstractStatus='available')=>({abstract,abstractSource:'PubMed (NCBI)',abstractStatus,
 abstractRetrievedAt:timestamp,abstractCopyright:'Fictional rights statement'});

test('combining paper copies retains current values while filling indexed metadata and preserving labelled access routes',()=>{
 const main=workspace(study({title:'Account title',authors:'A Author',journal:'Account journal',
  types:['Article'],fullText:'https://fulltext.example.invalid/current',fullTextLinks:[openLink('shared')]}));
 const device=workspace(study({title:'Device title',authors:'A Author',authorList:['Author, A.'],journal:'Device journal',
  year:'2025',volume:'4',issue:'2',pages:'55–60',doi:'10.1234/fictional',retrievedAt:timestamp,
  types:['Article','Review'],fullText:'https://fulltext.example.invalid/extra',fullTextLinks:[openLink('shared'),openLink('shared','PDF'),openLink('extra')]}));
 const originalMain=structuredClone(main),originalDevice=structuredClone(device);
 const merged=mergeWorkspaces(main,device);
 const p=merged.saved[0];
 assert.equal(p.title,'Account title');
 assert.equal(p.journal,'Account journal');
 assert.equal(p.year,'2025');
 assert.equal(p.volume,'4');
 assert.equal(p.issue,'2');
 assert.equal(p.pages,'55–60');
 assert.equal(p.doi,'10.1234/fictional');
 assert.equal(p.retrievedAt,timestamp);
 assert.deepEqual(p.authorList,['Author, A.']);
 assert.deepEqual(p.types,['Article','Review']);
 assert.equal(p.fullText,'https://fulltext.example.invalid/current');
 assert.deepEqual(p.fullTextLinks,[openLink('shared'),openLink('shared','PDF'),openLink('extra')]);
 assert.deepEqual(main,originalMain);
 assert.deepEqual(device,originalDevice);
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup(merged)),merged);
 const conflictingAuthors=workspace(study({authors:'Different indexed list',authorList:['Different author']}));
 assert.deepEqual(mergeWorkspaces(main,conflictingAuthors).saved[0].authorList,[]);
});

test('too many combined access routes fail without truncating either input',()=>{
 const main=workspace(study({fullTextLinks:Array.from({length:50},(_,i)=>openLink('existing-'+i))}));
 const before=structuredClone(main);
 assert.throws(()=>mergeWorkspaces(main,workspace(study({fullTextLinks:[openLink('another')]}))),/full-text links; limit 50/);
 assert.deepEqual(main,before);
});

test('safe merges retain indexed abstract text and attach provenance only to matching or previously blank text',()=>{
 const merge=(main,device)=>mergeWorkspaces(workspace(study(main)),workspace(study(device))).saved[0];
 const original='Fictional indexed abstract.';
 const checked=verified(original);
 const same=merge({abstract:original},checked);
 for(const [key,value] of Object.entries(checked))assert.equal(same[key],value,key);
 const partial=merge({}, {abstract:original});
 assert.equal(partial.abstract,original);
 assert.equal(partial.abstractSource,undefined);
 const differing=merge({abstract:'Previously saved wording.'},checked);
 assert.equal(differing.abstract,'Previously saved wording.');
 assert.equal(differing.abstractSource,undefined);
 const current=merge(verified('', 'notIndexed'),checked);
 assert.equal(current.abstractStatus,'notIndexed');
 assert.equal(current.abstract,'');
 const missing=merge({}, verified('', 'notIndexed'));
 assert.equal(missing.abstractStatus,'notIndexed');
 assert.equal(merge({abstract:original},{...checked,retracted:true}).retracted,true);
});

test('repeated imports deduplicate recorded device annotations without merging distinct notes by prefix',()=>{
 const main=workspace(study({notes:'Account note',collection:'Primary'}));
 const source=workspace(study({notes:'Device note with a second line\nthat must stay',collection:'Device collection'}));
 const once=mergeWorkspaces(main,source);
 assert.deepEqual(mergeWorkspaces(once,source),once);
 const another=workspace(study({notes:'Device note with a second line',collection:'Other collection'}));
 const twice=mergeWorkspaces(once,another);
 assert.match(twice.saved[0].notes,/Device note with a second line\nthat must stay/);
 assert.match(twice.saved[0].notes,/\[Device note\]\nDevice note with a second line\n\n\[Device collection\] Other collection$/);
 assert.deepEqual(mergeWorkspaces(mergeWorkspaces(twice,source),another),twice);
 const adopted=mergeWorkspaces(workspace(study({collection:'Primary'})),source);
 assert.deepEqual(mergeWorkspaces(adopted,source),adopted);
 assert.equal(adopted.saved[0].collection,'Primary');
});

test('exact references in standalone CPD Source fields are searchable without inferring links from prose',()=>{
 const reflection=(id,source,extra={})=>({id,source,date:localDate,title:'Fictional '+id,learning:'Fictional note',kind:'Reading',minutes:15,action:'Review',...extra});
 const raw={
  ...emptyWorkspace(),saved:[study({doi:'10.1234/formal-source'})],
  reflections:[
   reflection('by-pmid','https://pubmed.ncbi.nlm.nih.gov/777/'),
   reflection('by-doi','https://doi.org/10.1234/standalone%2Dsource'),
   reflection('pmid-ties-to-index','PMID:321'),
   reflection('prose-only','Fictional sources include PMID:777 and 10.1234/standalone-source'),
   reflection('formal-wins','10.1234/standalone-source',{paperId:'MED:321',appraisalId:'missing-saved-appraisal',basis:'abstract'})
  ]
 };
 const merged=mergeWorkspaces(emptyWorkspace(),validateWorkspace(raw));
 const afterBackup=parseWorkspaceBackup(workspaceBackup(merged));
 const ids=term=>searchWorkspace(afterBackup,term,{type:'reflection'}).results.map(r=>r.id);
 assert.deepEqual(ids('PMID:777'),['by-pmid']);
 assert.deepEqual(ids('doi:10.1234/standalone-source'),['by-doi']);
 assert.deepEqual(ids('10.1234/formal-source'),['formal-wins','pmid-ties-to-index']);
 assert.deepEqual(ids('PMID:77'),[]);
 assert.deepEqual(ids('10.1234/standalone'),[]);
 assert.equal(afterBackup.reflections[1].paperId,undefined);
 assert.equal(afterBackup.reflections[4].paperId,'MED:321');
});
