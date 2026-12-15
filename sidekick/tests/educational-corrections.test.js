import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {retainSourceWarning} from '../web/paper-details.js';
import {validateWorkspace,emptyWorkspace} from '../web/workspace-data.js';
import {teachingDOINote,teachingMarkdown} from '../web/teaching.js';
import {studyMarkdown} from '../web/study.js';
import {ctrReferenceList} from '../web/harvard-ctr.js';
import {workspaceAPI} from '../worker/api.js';
import {referenceSections,availableReferenceStyles} from '../web/references.js';
import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';
const f=JSON.parse(readFileSync('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures;
const clone=structuredClone;
const snapshots=w=>[...w.teachingPlans.flatMap(p=>p.sources),...w.studySets.flatMap(s=>s.cards.map(c=>c.source))];
for(const [id,kind] of [['EDU-01-A','saved'],['EDU-01-B','appraisal'],['EDU-01-C','doi']])test(id+' normalization flags only canonical sources',()=>{
 const w=clone(f.base),p=kind==='doi'?f.papers.doiA:f.papers.medA;
 if(kind==='appraisal')w.appraisals=[{...f.appraisals.medA,sourceRetracted:true}];
 else w.saved.find(r=>r.id===p.id).retracted=true;
 const next=validateWorkspace(w);
 const matching=s=>p.pmid?s.pmid===p.pmid:s.paperId===p.id;
 for(const s of snapshots(next))assert.equal(s.retracted,matching(s));
 const before=snapshots(validateWorkspace(f.base));
 snapshots(next).forEach((s,i)=>assert.deepEqual({...s,retracted:false},before[i]));
});
test('EDU-01-E mixed source identity is rejected',()=>{
 const w=clone(f.base);Object.assign(w.teachingPlans[0].sources[0],{paperId:f.papers.doiA.id});
 assert.throws(()=>validateWorkspace(w),/Invalid teaching source/);
});
test('EDU-01-F exact updates are idempotent and reject malformed or unknown flags',()=>{
 const w=clone(f.base),p={...f.papers.doiA,retracted:true};
 assert.equal(retainSourceWarning(w,p),true);const after=clone(w);
 assert.equal(retainSourceWarning(w,p),false);
 for(const wrong of [{...p,retracted:false},{...p,retracted:undefined},{...p,id:p.id+'bad'},{...p,pmid:f.papers.medA.pmid}])assert.equal(retainSourceWarning(w,wrong),false);
 assert.deepEqual(w,after);assert.equal(w.teachingPlans[0].sources.find(s=>s.paperId===f.papers.doiB.id).retracted,false);
});
function dbFixture(t,workspace=f.base){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 for(const n of readdirSync('drizzle').filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+n,'utf8'));
 const DB={prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)||null;}};}};}};
 db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run('qa',JSON.stringify(validateWorkspace(workspace)),1,f.frozenTimes.time);
 const read=()=>JSON.parse(db.prepare('SELECT data FROM workspaces WHERE owner_id=?').get('qa').data);
 const save=(w,extra={},owner='qa')=>workspaceAPI(new Request('https://example.invalid/api/workspace',{method:'PUT',headers:{origin:'https://example.invalid','content-type':'application/json',...(owner?{'oai-authenticated-user-id':owner,'oai-authenticated-user-email':'qa@example.invalid'}:{})},body:JSON.stringify({revision:1,accountId:owner,doiWorkspaceVersion:1,learningSourceVersion:1,workspace:w,...extra})}),{DB,PLUS_OWNER_EMAILS:'qa@example.invalid',DOI_WORKSPACE:'false'});
 return {read,save};
}
test('EDU-01-G same MED pair retains known warning after producer removal, source switches do not inherit',async t=>{
 const w=clone(f.base);w.saved=[];w.teachingPlans[0].sources[0].retracted=true;w.studySets[0].cards[0].source.retracted=true;
 const db=dbFixture(t,w),next=clone(w);next.teachingPlans[0].sources[0].retracted=false;next.studySets[0].cards[0].source.retracted=false;
 assert.equal((await db.save(next)).status,200);
 const saved=db.read();assert.equal(saved.teachingPlans[0].sources[0].retracted,true);assert.equal(saved.studySets[0].cards[0].source.retracted,true);
 const switched=clone(w);switched.studySets[0].cards[0].source=clone(f.sourceSnapshots.medB);
 assert.equal((await db.save(switched,{revision:2})).status,200);assert.equal(db.read().studySets[0].cards[0].source.retracted,false);
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup(saved)),saved);
});
test('EDU-01-H stale, foreign, anonymous, unsupported clients and new DOI attachments cannot write',async t=>{
 const db=dbFixture(t),before=db.read();
 for(const [extra,owner,status] of [[{revision:0},'qa',409],[{accountId:'foreign'},'qa',409],[{},null,401],[{learningSourceVersion:undefined},'qa',409]])assert.equal((await db.save(f.base,extra,owner)).status,status);
 const next=clone(f.base);next.studySets[0].cards.push({...clone(next.studySets[0].cards[2]),id:'new-doi-card'});
 assert.equal((await (await db.save(next)).json()).code,'LEARNING_SOURCE_CREATION_PAUSED');assert.deepEqual(db.read(),before);
});
for(const flag of ['publicationNoticesIncomplete','editorsTruncated'])test('EDU-03 '+flag+' holds in either duplicate order',()=>{
 const a=clone(f.ctrA),b={...a,[flag]:true};
 for(const sources of [[a,b],[b,a]]){
  const [row]=ctrReferenceList(sources,{retainFlagged:true,reviewedNotice:true});
  assert.equal(row.canExport,false);assert.equal(row.complete,false);
  assert.ok(row.warningCodes.includes(flag==='editorsTruncated'?'BYLINE_TRUNCATED':'PUBLICATION_NOTICE_METADATA_INCOMPLETE'));
  assert.ok(row.warningCodes.includes('DUPLICATE_RECORD_REVIEW'));
 }
 assert.equal(ctrReferenceList([a,a])[0].canExport,true);
});
test('EDU-03-B/D/E/F academic guard, unrelated references, malformed truthy flag and private gate',()=>{
 const a=f.ctrA,b={...a,publicationNoticesIncomplete:'unknown'};
 for(const rows of [[a,b],[b,a]]){
  assert.equal(ctrReferenceList(rows)[0].canExport,false);
  assert.throws(()=>referenceSections(rows,'harvard-ctr',{allowPrivateReview:true}),/held|review|export|source/i);
 }
 const rows=ctrReferenceList([a,{...b,doi:'10.5555/other',year:'2025'}]);assert.equal(rows.length,2);assert.equal(rows.find(r=>r.key==='https://doi.org/'+a.doi).canExport,true);
 assert.ok(!Object.hasOwn(availableReferenceStyles(),'harvard-ctr'));
});
for(const eol of ['lf','crlf'])test('EDU-04-A/C/D exact warning insertion preserves '+eol+' bytes',()=>{
 const g=f.guidanceMixed,p={...f.papers.doiA,retracted:true},before=g[eol],after=teachingDOINote(before,p);
 const nl=eol==='lf'?'\n':'\r\n';
 assert.equal(after,before.replace(g.exactA+nl+g.basisLine,g.exactA+nl+g.basisLine+nl+g.warning));
 assert.equal(teachingDOINote(after,p),after);assert.equal(teachingDOINote(after,f.papers.doiA),after);
 assert.equal(teachingDOINote(before,f.papers.doiA),before);
});
test('EDU-04-E/F ambiguity, exact 6000/6001 bound, prose and invalid identity',()=>{
 const g=f.guidanceMixed,p={...f.papers.doiA,retracted:true};
 assert.throws(()=>teachingDOINote(g.exactA+'\n'+g.exactA,p),/multiple notes/);
 const base=g.exactA+'\n'+g.basisLine,needed=g.warning.length+1;
 const fit=base+'\n'+'x'.repeat(6000-base.length-needed-1);
 assert.equal(teachingDOINote(fit,p).length,6000);assert.throws(()=>teachingDOINote(fit+'x',p),/will not fit/);
 assert.throws(()=>teachingDOINote(base,{...p,doi:'10.5555/wrong'}),/DOI-only/);
 const prose='I discussed '+g.exactA+' today.';assert.ok(teachingDOINote(prose,p).startsWith(prose));
 for(const suffix of ['','\n','\r\n'])assert.equal(teachingDOINote(g.exactA+suffix,p).split(g.warning).length,2);
});
