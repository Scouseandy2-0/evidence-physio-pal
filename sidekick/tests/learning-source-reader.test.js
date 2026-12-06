import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {workspaceAPI} from '../worker/api.js';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {workspaceBackup,parseWorkspaceBackup} from '../web/backup.js';
import {newTeachingPlan,teachingMarkdown} from '../web/teaching.js';
import {newStudySet,studyMarkdown,filterStudyCards,saveStudyCard} from '../web/study.js';
import {learningSections} from '../web/learning-documents.js';
import {searchWorkspace} from '../web/workspace-search.js';

const time=new Date('2026-12-05');
const source={paperId:'DOI:10.1234/fictional-source',title:'Fictional source',citation:'Fictional anonymous reference.',readingBasis:'notRecorded',retracted:true,attachedAt:time.toISOString()};
const link='https://doi.org/10.1234/fictional-source';
const card=saveStudyCard({id:'learning-1',question:'What limitation matters?',answer:'A fictional limitation.',source,now:time});
const workspace=validateWorkspace({...emptyWorkspace(),teachingPlans:[{...newTeachingPlan({},'plan-1',time),sources:[source]}],
 studySets:[{...newStudySet('set-1',time),cards:[card]}]});

test('typed DOI learning references survive backup, export and identifier search without library copies',()=>{
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup(workspace)),workspace);
 const plan=workspace.teachingPlans[0],set=workspace.studySets[0];
 for(const text of [teachingMarkdown(plan),studyMarkdown(set)]){assert.ok(text.includes(link));assert.doesNotMatch(text,/pubmed/);}
 for(const [kind,record] of [['teaching',plan],['revision',set]])
  assert.ok(learningSections(kind,record).some(s=>s.kind==='link'&&s.url===link));
 assert.deepEqual(searchWorkspace(workspace,link).results.map(r=>r.type).sort(),['revision','teaching']);
 assert.equal(filterStudyCards(set.cards,{term:link})[0].id,'learning-1');
 const edited=saveStudyCard({existing:card,source:{...source,retracted:false},question:card.question,answer:'New notes.'});
 assert.equal(edited.source.retracted,true);
 const next=structuredClone(workspace);
 next.teachingPlans[0].sources[0].pmid='123';
 assert.throws(()=>validateWorkspace(next),/Invalid teaching source/);
});

function fixture(t){
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 for(const name of readdirSync('drizzle').filter(s=>s.endsWith('.sql')).sort())db.exec(readFileSync('drizzle/'+name,'utf8'));
 const DB={prepare(sql){return{bind(...args){return{async first(){return db.prepare(sql).get(...args)||null;}};}};}};
 const env={DB,PLUS_OWNER_EMAILS:'qa@example.invalid',DOI_WORKSPACE:'true'};
 const get=()=>db.prepare('SELECT data,revision FROM workspaces WHERE owner_id=?').get('test-learner');
 const seed=()=>db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run('test-learner',JSON.stringify(workspace),1,time.toISOString());
 const request=(body,opts={})=>workspaceAPI(new Request('https://example.invalid/api/workspace',{
  method:body?'PUT':'GET',headers:{origin:'https://example.invalid','content-type':'application/json',
   'oai-authenticated-user-id':'test-learner','oai-authenticated-user-email':'qa@example.invalid'},
  ...(body?{body:JSON.stringify(body)}:{})
 }),{...env,...opts});
 return {seed,get,request};
}
test('reader-first API refuses new typed snapshots even when base DOI saves are enabled',async t=>{
 const f=fixture(t);
 const response=await f.request({revision:0,doiWorkspaceVersion:1,learningSourceVersion:1,workspace});
 assert.equal(response.status,409);
 assert.equal((await response.json()).code,'LEARNING_SOURCE_CREATION_PAUSED');
 assert.equal(f.get(),undefined);
});

test('paused API reads and updates existing snapshots, protects older writers and preserves retraction warnings',async t=>{
 const f=fixture(t);f.seed();const original=f.get();
 const read=await f.request(null,{DOI_WORKSPACE:'false'});
 assert.deepEqual((await read.json()).workspace,workspace);
 const legacy=await f.request({revision:1,doiWorkspaceVersion:1,workspace:emptyWorkspace()},{DOI_WORKSPACE:'false'});
 assert.equal(legacy.status,409);assert.equal((await legacy.json()).code,'LEARNING_SOURCE_CLIENT_RELOAD');
 assert.deepEqual(f.get(),original);
 const next=structuredClone(workspace);
 next.teachingPlans[0].sources[0].readingBasis='abstract';
 next.teachingPlans[0].sources[0].retracted=false;
 next.studySets[0].cards[0].source.retracted=false;
 const valid=await f.request({revision:1,doiWorkspaceVersion:1,learningSourceVersion:1,workspace:next},{DOI_WORKSPACE:'false'});
 assert.equal(valid.status,200);
 const saved=JSON.parse(f.get().data);
 assert.equal(saved.teachingPlans[0].sources[0].readingBasis,'abstract');
 assert.equal(saved.teachingPlans[0].sources[0].retracted,true);
 assert.equal(saved.studySets[0].cards[0].source.retracted,true);
});
