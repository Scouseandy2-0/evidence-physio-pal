// An ordinary saved-work round trip with the two exact pinned Workers and one
// in-memory SQLite database. This script cannot deploy or contact a provider.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {pbkdf2Sync,randomBytes} from 'node:crypto';
import {reconstructAppJsRehearsal} from './protected-appjs-rehearsal.mjs';
import {usabilityFixture} from '../qa/usability-fixture.js';

const {candidate,rollback,receipt}=await reconstructAppJsRehearsal();
const compiled=buffer=>import('data:text/javascript;base64,'+buffer.toString('base64')).then(module=>module.default);
const [newer,previous]=await Promise.all([compiled(candidate),compiled(rollback)]);
const {origin}=receipt;
const sql=new DatabaseSync(':memory:');
const forbidden=()=>{throw Error('Unexpected network call from offline rollback check.');};
const originalFetch=globalThis.fetch;
const owner='preview-owner',member='fictional-rollback-member';
const password='Fictional rollback example-only 2026';
const ids=[owner,member];
const checks=[];
const sqlFile=name=>readFileSync(new URL('../drizzle/'+name,import.meta.url),'utf8');

try{
 globalThis.fetch=forbidden;
 // This list is intentional: do not run the mixed package migrations or the
 // unapproved credential changes. Only touch this disposable local database.
 for(const migration of [
  '0000_good_kate_bishop.sql','0001_clean_lilith.sql','0002_goofy_ken_ellis.sql',
  '0003_accounts.sql','0004_owner_guards.sql','0005_owner_recovery.sql','0006_owner_email_recovery.sql',
  '0007_account_login_budgets.sql','0008_publication_budgets.sql'
 ]) sql.exec(sqlFile(migration));
 const now=Date.now();
 const addAccount=sql.prepare('INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,?,?,?,?,100000,?,?)');
 const addWorkspace=sql.prepare('INSERT INTO workspaces (owner_id,data,revision,updated_at) VALUES (?,?,?,?)');
 for(const id of ids){
  const salt=randomBytes(16),hash=pbkdf2Sync(password,salt,100000,32,'sha256');
  addAccount.run(id,id+'@example.invalid','Fictional '+id,id===owner?'owner':'member',hash.toString('base64url'),salt.toString('base64url'),now,now);
  const workspace=usabilityFixture();
  workspace.saved[0].notes='Original note for '+id;
  addWorkspace.run(id,JSON.stringify(workspace),4,'2026-12-05T00:00:00.000Z');
 }
 const accountRows=()=>sql.prepare('SELECT * FROM accounts ORDER BY id').all();
 const workspaceRows=()=>sql.prepare('SELECT * FROM workspaces ORDER BY owner_id').all();
 const identityBefore=accountRows();
 const workspacesBefore=workspaceRows();
 sql.exec(sqlFile('0010_passkey_candidate.sql'));
 sql.exec(sqlFile('0011_passkey_recovery_resume.sql'));
 assert.deepEqual(accountRows(),identityBefore);
 assert.deepEqual(workspaceRows(),workspacesBefore);
 checks.push('disposable additive schema preserved owner/member identities, learning data and revisions');
 const env={
  ACCOUNT_MODE:'multi',ACCOUNT_PASSWORD_UPGRADE:'false',
  PREVIEW_OWNER_ID:owner,PREVIEW_PASSWORD:'fictional-gate-only-not-for-production',
  PREVIEW_SESSION_SECRET:'fictional-rollback-preview-secret-32-characters',
  PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
  PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
  ASSETS:{fetch:forbidden},DB:{prepare(statement){
   return {bind(...args){return {
    first:async()=>sql.prepare(statement).get(...args)??null,
    all:async()=>({results:sql.prepare(statement).all(...args)}),
    run:async()=>({success:true,meta:{changes:sql.prepare(statement).run(...args).changes}})
   };}};
  }}
 };
 const browser=id=>{
  const jar=new Map();
  const call=async(worker,path,{method='GET',form,body}={})=>{
   const headers={origin,accept:'application/json',cookie:[...jar].map(row=>row.join('=')).join('; ')};
   if(form)headers['content-type']='application/x-www-form-urlencoded';
   else if(body)headers['content-type']='application/json';
   const response=await worker.fetch(new Request(origin+path,{method,headers,
    ...(form?{body:new URLSearchParams(form)}:body?{body:JSON.stringify(body)}:{})
   }),env,{});
   for(const value of response.headers.getSetCookie()){
    const pair=value.split(';')[0],equals=pair.indexOf('=');
    jar.set(pair.slice(0,equals),pair.slice(equals+1));
   }
   return response;
  };
  return {call,async login(worker){
   assert.equal((await call(worker,'/__preview/login',{method:'POST',form:{password:env.PREVIEW_PASSWORD,next:'/'}})).status,303);
   assert.equal((await call(worker,'/__preview/account/login',{method:'POST',form:{email:id+'@example.invalid',password,next:'/'}})).status,303);
  }};
 };
 const ownerSession=browser(owner), memberSession=browser(member);
 await ownerSession.login(newer);
 await memberSession.login(newer);
 const get=async(client,worker)=>{
  const r=await client.call(worker,'/api/workspace');
  assert.equal(r.status,200);
  return r.json();
 };
 const put=(worker,body)=>ownerSession.call(worker,'/api/workspace',{method:'PUT',body});
 const original=await get(ownerSession,newer);
 const memberOriginal=await get(memberSession,newer);
 assert.equal(original.account.id,owner);
 assert.equal(memberOriginal.account.id,member);
 assert.equal(original.revision,4);
 const workspace=structuredClone(original.workspace);
 workspace.saved[0].notes='Saved before the rollback';
 const advanced=await put(newer,{accountId:owner,workspace,revision:original.revision});
 assert.equal(advanced.status,200);
 assert.equal((await advanced.json()).revision,5);
 checks.push('owner saves a linked workspace through the newer exact Worker');
 const rolledBack=await get(ownerSession,previous);
 assert.equal(rolledBack.account.id,owner);
 assert.equal(rolledBack.revision,5);
 assert.equal(rolledBack.workspace.saved[0].notes,'Saved before the rollback');
 assert.deepEqual(rolledBack.workspace.reflections,original.workspace.reflections);
 assert.deepEqual(rolledBack.workspace.appraisals,original.workspace.appraisals);
 checks.push('compatible rollback keeps the owner session, save, linked CPD and appraisal records');
 const stale=await put(previous,{accountId:owner,workspace:original.workspace,revision:original.revision});
 assert.equal(stale.status,409);
 assert.deepEqual(await get(ownerSession,previous),rolledBack);
 checks.push('older tab cannot overwrite the newer note after rollback');
 rolledBack.workspace.saved[0].notes='Saved while on rollback';
 const savedOnRollback=await put(previous,{accountId:owner,workspace:rolledBack.workspace,revision:rolledBack.revision});
 assert.equal(savedOnRollback.status,200);
 assert.equal((await savedOnRollback.json()).revision,6);
 const returned=await get(ownerSession,newer);
 assert.equal(returned.account.id,owner);
 assert.equal(returned.revision,6);
 assert.equal(returned.workspace.saved[0].notes,'Saved while on rollback');
 assert.deepEqual(returned.workspace.reflections,original.workspace.reflections);
 assert.deepEqual(await get(memberSession,previous),memberOriginal);
 assert.deepEqual(await get(memberSession,newer),memberOriginal);
 assert.deepEqual(accountRows(),identityBefore);
 assert.deepEqual(workspaceRows().filter(row=>row.owner_id===member),workspacesBefore.filter(row=>row.owner_id===member));
 checks.push('rollback save survives return to newer Worker, with member records and both identities unchanged');
 console.log(JSON.stringify({scope:'local pinned Worker state-transition gate, fictional SQLite; no hosted action',
  newer:receipt.accepted.version,rollback:receipt.rollback.version,passed:checks.length,checks}));
}finally{
 globalThis.fetch=originalFetch;
 sql.close();
}
