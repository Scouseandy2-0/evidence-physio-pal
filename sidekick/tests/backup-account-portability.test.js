import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {accountsAPI,ACCOUNT_COOKIE} from '../worker/accounts.js';
import {parseWorkspaceBackup,workspaceBackup,backupLimit,backupVersion} from '../web/backup.js';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';

const stamp='2026-12-05T10:04:00.000Z', date=stamp.slice(0,10), now=new Date(stamp);
const paper={pmid:'1',id:'MED:1',title:'Fictional paper',notes:'Original note – café',retracted:true};
const reflection={id:'fictional-cpd',date,minutes:10,title:'Fictional CPD',kind:'Reading',learning:'Original learning',action:'Review'};
const link={pmid:'1',title:'P',citation:'C',readingBasis:'abstract',attachedAt:date};
const card=i=>({id:'c'+i,question:'Q',answer:'A',updatedAt:date,rating:'unrated',reviews:0,source:link});
const sample=()=>validateWorkspace({...emptyWorkspace(),saved:[paper],reflections:[reflection]});
const exportedAccount=workspace=>({exportedAt:stamp,account:{id:'backup-fixture',email:'old-account@example.invalid',
 name:'Fictional user',role:'owner'},membership:{paid_until:789},workspace,revision:31,updatedAt:stamp,
 privacyRequests:[{id:'private-request-reference',status:'received'}]});

test('the actual standalone account export downloads an importable learning workspace, without account or billing metadata',async t=>{
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close());
 for(const file of ['0000_good_kate_bishop.sql','0001_clean_lilith.sql','0002_goofy_ken_ellis.sql','0003_accounts.sql'])
  sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 const workspace=sample(),id='backup-fixture',token=randomBytes(32).toString('base64url'),current=Date.now();
 const tokenHash=createHash('sha256').update(token).digest('base64url');
 sql.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,'old-account@example.invalid','Fictional owner','owner','fixture-hash','fixture-salt',100000,?,?)").run(id,current,current);
 sql.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES (?,?,?,?,?)').run(tokenHash,id,current,current+120000,current);
 sql.prepare('INSERT INTO workspaces VALUES (?,?,?,?)').run(id,JSON.stringify(workspace),31,stamp);
 sql.prepare('INSERT INTO memberships(owner_id,paid_until,risk_hold) VALUES (?,?,?)').run(id,7654,1);
 sql.prepare('INSERT INTO privacy_requests(id,owner_id,contact_email,kind,received_at,updated_at) VALUES (?,?,?,?,?,?)').run('private-request-reference',id,'old-account@example.invalid','access',current,current);
 const env={ACCOUNT_MODE:'multi',DB:{prepare(query){return{bind(...args){return{
  first:async()=>sql.prepare(query).get(...args),
  all:async()=>({results:sql.prepare(query).all(...args)}),
  run:async()=>sql.prepare(query).run(...args)
 };}};}}};
 const response=await accountsAPI(new Request('https://backup-fixture.example.invalid/api/account/export',{headers:{cookie:ACCOUNT_COOKIE+'='+token}}),env);
 assert.equal(response.status,200);
 assert.match(response.headers.get('content-disposition'),/physiosidekick-account-backup-fixture\.json/);
 const original=await response.text();
 assert.match(original,/old-account@example\.invalid|private-request-reference/);
 const parsed=parseWorkspaceBackup(original);
 assert.deepEqual(parsed,workspace);
 assert.doesNotMatch(JSON.stringify(parsed),/old-account@example\.invalid|private-request-reference|paid_until|risk_hold/);
 assert.deepEqual(parseWorkspaceBackup(workspaceBackup(parsed,now)),workspace);
 assert.equal(sql.prepare('SELECT revision FROM workspaces').get().revision,31);
});

test('no-workspace and unknown account export shapes stop, and known legacy sections remain accepted',()=>{
 assert.throws(()=>parseWorkspaceBackup(JSON.stringify(exportedAccount(null))),/no saved learning workspace/);
 for(const raw of [
  {...exportedAccount(sample()),anotherSection:[]},
  {...exportedAccount(sample()),revision:'31'},
  {...exportedAccount(sample()),privacyRequests:null},
  {...exportedAccount(sample()),version:backupVersion},
 ])assert.throws(()=>parseWorkspaceBackup(JSON.stringify(raw)),/not a recognised PhysioSidekick account export|unsupported record field/);
 const legacy={saved:[paper],reflections:[reflection]};
 assert.deepEqual(parseWorkspaceBackup(JSON.stringify(exportedAccount(legacy))),sample());
});

test('provided nested null collections cannot silently become empty default records',()=>{
 for(const setBroken of [
  w=>{w.saved[0].authorList=null;},
  w=>{w.saved[0].types=null;},
  w=>{w.saved[0].fullTextLinks=null;},
  w=>{w.searches=[{term:'Fictional query',filters:null,savedAt:stamp}];},
  w=>{w.studySets=[{id:'set',title:'Fictional',updatedAt:stamp,cards:null}];},
  w=>{w.teachingPlans=[{id:'plan',title:'Fictional',updatedAt:stamp,minutes:10,sources:null}];},
 ]){
  const workspace=sample();setBroken(workspace);
  assert.throws(()=>parseWorkspaceBackup(workspaceBackup(workspace,now)),/unsupported record field.*no records have been imported/);
 }
 const legacy={saved:[{...paper,fullText:null}],reflections:[]};
 assert.deepEqual(parseWorkspaceBackup(JSON.stringify(legacy)).saved[0].fullTextLinks,[]);
 assert.equal(parseWorkspaceBackup(JSON.stringify(legacy)).saved[0].fullText,null);
});

test('non-boolean formats cannot silently switch off a source warning or reading flag',()=>{
 for(const [setBroken,valid] of [
  [(w,v)=>{w.saved[0].retracted=v;},true],
  [(w,v)=>{w.saved[0].openAccess=v;},false],
  [(w,v)=>{w.searches=[{term:'Fictional search',filters:{openAccess:v},savedAt:stamp}];},true],
  [(w,v)=>{w.studySets=[{id:'s1',title:'Fictional set',updatedAt:date,cards:[{...card(1),source:{...link,retracted:v}}]}];},false]
 ]){
  for(const invalid of ['true','false',1,0,null]){
   const workspace=sample();setBroken(workspace,invalid);
   assert.throws(()=>parseWorkspaceBackup(workspaceBackup(workspace,now)),/invalid true\/false flag.*no records have been imported/);
  }
  const workspace=sample();setBroken(workspace,valid);
  assert.deepEqual(parseWorkspaceBackup(workspaceBackup(workspace,now)),validateWorkspace(workspace));
 }
});

test('large deep workspaces use portable compact JSON without shrinking records; smaller backups stay readable',()=>{
 const workspace=validateWorkspace({...emptyWorkspace(),studySets:Array.from({length:89},(_,i)=>({
  id:'s'+i,title:'Fictional set',updatedAt:date,cards:Array.from({length:100},(_,n)=>card(n))
 }))});
 assert(Buffer.byteLength(JSON.stringify(workspace))<=2*1024*1024);
 const pretty=JSON.stringify({version:backupVersion,exportedAt:stamp,workspace},null,2);
 assert(Buffer.byteLength(pretty)>backupLimit,'without compact fallback this supported workspace cannot be imported');
 const backup=workspaceBackup(workspace,now);
 assert(Buffer.byteLength(backup)<=backupLimit);
 assert(!backup.includes('\n'));
 assert.deepEqual(parseWorkspaceBackup(backup),workspace);
 assert(workspaceBackup(sample(),now).includes('\n  "version": '));
});

test('account preference and truncated-history metadata never enter restored records',()=>{
 const raw={...exportedAccount(sample()),privacyRequestsTruncated:true,preferences:{learning:{goalMinutes:60,unitBookmarks:['finding-papers'],packBookmarks:[]},libraryRoute:'nhs'}};
 assert.deepEqual(parseWorkspaceBackup(JSON.stringify(raw)),sample());
 for(const patch of [{preferences:[]},{privacyRequestsTruncated:'true'}])
  assert.throws(()=>parseWorkspaceBackup(JSON.stringify({...raw,...patch})),/not a recognised/);
});
