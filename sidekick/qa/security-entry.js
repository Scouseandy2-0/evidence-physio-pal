// Disposable QA only: preserve the existing secret-gated sign-in endpoint.
// New scheduled revision does NOT rerun the completed sign-in acceptance suite.
import signin from './signin-entry.js';
import {pbkdf2, scrypt} from 'node:crypto';
import {publicationBudget, publicationSubject} from '../worker/publication-budget.js';
const revision='security-qa-r1';
const password='fictional-runtime-probe-only',salt='0123456789abcdef';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const derive=(kind)=>new Promise((resolve,reject)=>{
 const done=(error,key)=>error?reject(error):resolve(key);
 if(kind==='pbkdf2')pbkdf2(password,salt,600000,32,'sha256',done);
 else scrypt(password,salt,32,{N:32768,r:8,p:3,maxmem:64*1024*1024},done);
});
export async function cryptoProbe(kind) {
 const expected=kind==='pbkdf2'?'b0201134c5de74d5c173d8772cb650a265e773fa82a7ed71ca3661174cb8232a':'f5bc632da83077983fd7b5bee1c39e2c118a18e1bf2f04408a050240278244cf';
 try{return {kind,api:'node:crypto',supported:true,knownAnswerPassed:hex(await derive(kind))===expected,
  parameters:kind==='pbkdf2'?{iterations:600000,hash:'sha256',bytes:32}:{N:32768,r:8,p:3,maxmem:67108864,bytes:32}};}
 catch(error){return {kind,api:'node:crypto',supported:false,errorName:['Error','NotSupportedError','TypeError','RangeError'].includes(error.name)?error.name:'OtherError'};}
}
export async function runSecurityChecks(env) {
 const checks=[],expect=(ok,label)=>{if(!ok)throw Error('QA_ASSERT:'+label);checks.push(label);};
 const now=Date.now(),id=`quota-qa-${crypto.randomUUID()}`;
 const req=(owner=id)=>new Request('https://fictional-qa.invalid/api/research',{headers:{'oai-authenticated-user-id':owner,'oai-authenticated-user-email':'fictional@example.invalid'}});
 const results=await Promise.all(Array.from({length:40},()=>publicationBudget(req(),env,now)));
 expect(results.filter(x=>x===null).length===30,'Atomic quota admits exactly 30 concurrent requests');
 expect(results.filter(x=>x?.status===429).length===10,'Excess concurrent requests return 429');
 expect(await publicationBudget(req(id+'-other'),env,now)===null,'A separate identity retains its allowance');
 const subject=await publicationSubject(id);
 let row=await env.DB.prepare('SELECT * FROM publication_budgets WHERE subject_hash = ?').bind(subject).first();
 expect(row.minute_requests===30&&row.day_requests===30,'Denied requests do not inflate or reset accepted counts');
 expect(/^[a-f0-9]{64}$/.test(row.subject_hash)&&!JSON.stringify(row).includes(id),'Stored quota row contains a pseudonymous subject');
 const blocked=await publicationBudget(req(),env,now+10000);
 expect(blocked.status===429&&blocked.headers.get('retry-after')==='50','Minute denial returns the remaining wait');
 expect(await publicationBudget(req(),env,now+60000)===null,'Minute window renews at expiry');
 await env.DB.prepare('UPDATE publication_budgets SET day_requests = 300 WHERE subject_hash = ?').bind(subject).run();
 expect((await publicationBudget(req(),env,now+120000))?.status===429,'Daily allowance survives minute resets');
 expect(await publicationBudget(req(),env,now+86400000)===null,'24-hour window renews at expiry');
 expect((await publicationBudget(req(),{},now))?.status===503,'Quota storage absence fails closed');
 const runtime=[await cryptoProbe('pbkdf2'),await cryptoProbe('scrypt')];
 expect(runtime.every(x=>!x.supported||x.knownAnswerPassed),'Supported alternate crypto APIs match independent known answers');
 return {passed:true,revision,checks,runtime,passwordPolicyChanged:false,
  scope:'Disposable quota/runtime checks only; no existing preview/owner records, anatomy, billing or external publication requests',
  limits:'Scheduled runtime support is not an HTTP CPU/memory/concurrency benchmark or password-migration approval.'};
}
export default {
 fetch: signin.fetch,
 async scheduled(event,env,ctx) {
  if(env.PHYSIOSIDEKICK_QA_ONLY!=='disposable-signin-v1'||env.PLUS_BILLING_ENABLED!=='false'||env.PLUS_MERCHANT_READY!=='false'||env.ACCOUNT_MODE!=='multi'||typeof env.QA_SECRET!=='string'||env.QA_SECRET.length<43)throw Error('QA configuration refused');
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS security_qa_result (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, report TEXT)').run();
  const claimed=await env.DB.prepare('INSERT INTO security_qa_result (id,started_at,report) VALUES (?, ?, NULL) ON CONFLICT(id) DO NOTHING RETURNING id').bind(revision,Date.now()).first();
  if(!claimed)return;
  let report;
  try{report=await runSecurityChecks(env);}catch(error){report={passed:false,revision,error:String(error.message||'').startsWith('QA_ASSERT:')?error.message:'Security QA runtime unavailable'};}
  await env.DB.prepare('UPDATE security_qa_result SET report = ? WHERE id = ?').bind(JSON.stringify(report),revision).run();
 }
};
