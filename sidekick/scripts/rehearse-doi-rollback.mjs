// No account access, provider calls or deployment. Run after the two builds.
// Point SIDEKICK_MINIFLARE at an installed Miniflare CommonJS entry if it is
// installed alongside Wrangler rather than in this checkout.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createSession} from '../preview/auth.js';
import {emptyWorkspace} from '../web/workspace-data.js';
import {openAlexDOIPaper} from '../web/research.js';
import {newAppraisal,reflectionFromAppraisal} from '../web/appraisal.js';
import {portfolioEvidence} from '../web/portfolio.js';
const require=createRequire(import.meta.url);
const {Miniflare}=require(process.env.SIDEKICK_MINIFLARE||'miniflare');
const local=mkdtempSync(join(tmpdir(),'sidekick-doi-qa-'));
const secret=randomBytes(32).toString('hex'), pw=randomBytes(24).toString('hex');
const origin='https://fixture.example', cookie='__Host-psk_preview='+await createSession(secret);
const settings=enabled=>({modules:true, scriptPath:resolve('dist-preview/server/index.js'),
 compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:'doi-rollback-fictional'},
 d1Persist:local,bindings:{PREVIEW_SESSION_SECRET:secret,PREVIEW_PASSWORD:pw,PREVIEW_OWNER_ID:'doi-fictional-owner',
 PREVIEW_OWNER_EMAIL:'fixture@example.invalid',PREVIEW_OWNER_NAME:'Fixture only', ACCOUNT_MODE:'single',
 PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',...(enabled?{DOI_WORKSPACE:'true'}:{})}});
const mf=new Miniflare(settings(false));
const checks=[];
try {
  const sql=new DatabaseSync(':memory:');
  for(const file of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())sql.exec(readFileSync(join('drizzle',file),'utf8'));
  const db=await mf.getD1Database('DB');
  for(const row of sql.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY CASE type WHEN 'table' THEN 0 ELSE 1 END").all())await db.prepare(row.sql).run();
  sql.close();
  const schema=async()=>JSON.stringify((await (await mf.getD1Database('DB')).prepare("SELECT name,type,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all()).results);
  const originalSchema=await schema();
  const req=(method='GET',body,c=cookie,path='/api/workspace')=>mf.dispatchFetch(origin+path,{method,headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/json',...(c?{cookie:c}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const read=async()=>{const r=await req();assert.equal(r.status,200,await r.clone().text());return r.json();};
  const put=(workspace,revision,modern=true)=>req('PUT',{workspace,revision,...(modern?{doiWorkspaceVersion:1}:{})});
  assert.equal((await req('GET',null,'')).status,401);checks.push('anonymous workspace denied');
  const oldPaper={id:'MED:123',pmid:'123',title:'Existing fictional PubMed paper',notes:'Original notes'};
  assert.equal((await put({...emptyWorkspace(),saved:[oldPaper]},0,false)).status,200);checks.push('legacy client still writes PMID-only data');
  const original=await read();
  await mf.setOptions(settings(true));
  assert.deepEqual(await read(),original);checks.push('enable switch changes neither records nor revision');
  const doi=openAlexDOIPaper({id:'https://openalex.org/W1234',title:'DOI fixture',doi:'10.1234/temporary'});
  const appraisal={...newAppraisal(doi,'fixture-appraisal'),basis:'abstract',findings:'Fictional finding',nextStep:'Compare an independent study'};
  const reflection={...reflectionFromAppraisal(appraisal),id:'fixture-reflection',date:'2026-12-05',minutes:15};
  const mixed={...original.workspace,saved:[...original.workspace.saved,doi],appraisals:[appraisal],reflections:[reflection]};
  assert.equal((await put(mixed,original.revision)).status,200);checks.push('mixed workspace saves with opt-in');
  const before=await read();
  await mf.setOptions(settings(false));
  assert.deepEqual(await read(),before);checks.push('rollback switch preserves exact readback and session');
  const denial=await put(original.workspace,before.revision,false);
  assert.equal(denial.status,409);assert.equal((await denial.json()).code,'DOI_CLIENT_RELOAD');assert.deepEqual(await read(),before);checks.push('legacy replacement denied even at current revision');
  const adding=structuredClone(before.workspace);
  adding.saved.push({...doi,id:'DOI:10.1234/second',doi:'10.1234/second'});
  const none=await put(adding,before.revision);
  assert.equal(none.status,409);assert.equal((await none.json()).code,'DOI_WORKSPACE_PAUSED');
  assert.deepEqual(await read(),before);checks.push('new DOI writes denied on rollback');
  const edited=structuredClone(before.workspace);edited.reflections[0].outcome='Fictional follow-up';
  assert.equal((await put(edited,before.revision)).status,200);
  const after=await read();
  assert.deepEqual(after.workspace.saved,before.workspace.saved);
  assert.deepEqual(after.workspace.appraisals,before.workspace.appraisals);
  assert.equal(after.workspace.reflections[0].outcome,'Fictional follow-up');
  assert.equal(portfolioEvidence(after.workspace,after.workspace.reflections).papers[0].url,'https://doi.org/10.1234/temporary');checks.push('existing DOI records remain editable and exportable');
  assert.equal(await schema(),originalSchema);checks.push('no D1 schema changes');
  assert.equal((await req('POST',{},cookie,'/api/billing/checkout')).status,503);checks.push('billing remains hard-disabled');
  console.log(JSON.stringify({scope:'local Cloudflare Workerd with fictional D1, no hosted changes',count:checks.length,checks}));
}finally{await mf.dispose();rmSync(local,{recursive:true,force:true});}
