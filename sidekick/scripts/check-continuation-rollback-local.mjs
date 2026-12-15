// Read-only sealed modules and in-memory fictional data; no resource/window preparation.
import {readFile,readdir,writeFile} from 'node:fs/promises';import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import {DatabaseSync} from 'node:sqlite';
import {verifyR6Package} from './prepare-r6-hosted-fixture.mjs';import {createSession} from '../preview/auth.js';import {validateWorkspace} from '../web/workspace-data.js';
const sealed=resolve(process.argv[2]),output=resolve(process.argv[3]);await verifyR6Package(sealed);
const f=JSON.parse(await readFile('qa/fixtures/educational-corrections-2026-12-15.json')).fixtures;
const w=structuredClone(f.base);w.saved=[];w.teachingPlans[0].sources=w.teachingPlans[0].sources.filter(s=>s.pmid);w.studySets[0].cards=w.studySets[0].cards.filter(c=>c.source.pmid);w.teachingPlans[0].sources[0].retracted=true;w.studySets[0].cards[0].source.retracted=true;
const stored=validateWorkspace(w),db=new DatabaseSync(':memory:');
for(const n of (await readdir('drizzle')).filter(n=>n.endsWith('.sql')).sort())db.exec(await readFile('drizzle/'+n,'utf8'));
const env={ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',PREVIEW_PASSWORD:'fictional-local-password-123456',PREVIEW_SESSION_SECRET:'fictional-local-session-secret-never-use-remotely',DB:{prepare(sql){return {bind(...args){return {async first(){return db.prepare(sql).get(...args)||null;},async all(){return {results:db.prepare(sql).all(...args)};},async run(){return db.prepare(sql).run(...args);}};}};}},ASSETS:{fetch:async()=>new Response('Local fixture asset')}};
const raw='x'.repeat(43),now=Date.now();
db.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run('preview-owner','owner@example.invalid','Fictional learner','owner','fixture-only','fixture-only',100000,now,now);
db.prepare('INSERT INTO account_sessions(token_hash,account_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)').run(createHash('sha256').update(raw).digest('base64url'),'preview-owner',now,now+3600000,now);
const token=await createSession(env.PREVIEW_SESSION_SECRET),results=[];
try{
 for(const [phase,path] of [['sealed-floor',join(sealed,'rollback/index.mjs')],['local-candidate',resolve('dist-preview/server/index.js')]]){
  db.exec('DELETE FROM workspaces');db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').run('preview-owner',JSON.stringify(stored),1,f.frozenTimes.time);
  const worker=(await import(pathToFileURL(path))).default;
  const headers={cookie:'__Host-psk_preview='+token+'; __Host-psk_account='+raw,origin:'https://physiosidekick-preview.theconfidentphysio.workers.dev','content-type':'application/json'};
  const before=await worker.fetch(new Request('https://physiosidekick-preview.theconfidentphysio.workers.dev/api/workspace',{headers}),env,{}),read=await before.json();
  const incoming=structuredClone(stored);incoming.teachingPlans[0].sources[0].retracted=false;incoming.studySets[0].cards[0].source.retracted=false;
  const response=await worker.fetch(new Request('https://physiosidekick-preview.theconfidentphysio.workers.dev/api/workspace',{method:'PUT',headers,body:JSON.stringify({revision:1,accountId:'preview-owner',doiWorkspaceVersion:1,learningSourceVersion:1,workspace:incoming})}),env,{});
  const resultBody=await response.json();
  const after=JSON.parse(db.prepare('SELECT data FROM workspaces WHERE owner_id=?').get('preview-owner').data);
  results.push({phase,getStatus:before.status,readPreservesWarning:read.workspace?.studySets?.[0]?.cards?.[0]?.source?.retracted===true,putStatus:response.status,knownWarningRetainedOnFreshEdit:after.studySets[0].cards[0].source.retracted===true,revision:db.prepare('SELECT revision FROM workspaces WHERE owner_id=?').get('preview-owner').revision});
 }
 if(results[0].getStatus!==200||results[1].putStatus!==200||!results[1].knownWarningRetainedOnFreshEdit)throw Error('Candidate continuity failed');
 await writeFile(output,JSON.stringify({kind:'continuation-exact-sealed-floor-local-compatibility',date:'2026-12-15',sealedR6BytesVerified:true,results,scope:'MED-only fictional rows; no hosted/native acceptance or operational preparation',releaseHold:!results[0].knownWarningRetainedOnFreshEdit?'Exact historical floor can clear a known MED learning warning on a fresh edit after source removal. Candidate fixes this, but a separately reviewed compatible rollback policy or successor is required before releasing this guarantee. Do not modify sealed floor.':null,realNetworkCalls:0,realCredentialCreation:false,schemaChanges:false},null,2)+'\n');
}finally{db.close();}
