// Isolated password/capacity QA. Never imported by either app build.
import preview from '../preview/entry.js';
import {hashPassword} from '../worker/accounts.js';
import {hashScryptPassword,PasswordKdfUnavailable} from '../worker/password-kdf.js';
import {createSession as previewSession} from '../preview/auth.js';
const revision='password-http-qa-r1';
const base='https://fictional-password-qa.invalid';
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const digest=async value=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
function configured(env){return env.PHYSIOSIDEKICK_QA_ONLY==='disposable-signin-v1'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&env.ACCOUNT_MODE==='multi'&&typeof env.QA_SECRET==='string'&&env.QA_SECRET.length>=43;}
function response(data,status=200){return Response.json(data,{status,headers:{'cache-control':'no-store, private'}});}
export async function executePasswordCase(kind,env) {
 const checks=[],expect=(ok,label)=>{if(!ok)throw Error('QA_ASSERT:'+label);checks.push(label);};
 if(kind==='derive') {await hashScryptPassword('Fictional HTTP capacity password');return {passed:true,checks:['One memory-hard KDF completed in an HTTP invocation']};}
 if(kind==='burst') {
  const attempts=await Promise.allSettled(Array.from({length:8},()=>hashScryptPassword('Fictional burst capacity password')));
  expect(attempts.filter(x=>x.status==='fulfilled').length===2,'Eight-way burst admits exactly two concurrent KDFs');
  expect(attempts.filter(x=>x.status==='rejected'&&x.reason instanceof PasswordKdfUnavailable).length===6,'Excess KDFs receive controlled back-pressure');
  await hashScryptPassword('Fictional capacity recovery password');expect(true,'Capacity recovers after admitted work completes');
  return {passed:true,checks};
 }
 if(!['legacy','register','change','recovery'].includes(kind))throw Error('QA_ASSERT:Unknown password case');
 const id='pwqa-'+crypto.randomUUID(),email=id+'@example.invalid',password='Fictional-password-'+crypto.randomUUID(),now=Date.now();
 const record=await hashPassword(password,100000);
 const recovery=b64(crypto.getRandomValues(new Uint8Array(32))),emergency=await digest(recovery),emailHash=await digest('Fictional-email-'+id);
 await env.DB.prepare('INSERT INTO accounts (id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at,recovery_code_hash,email_reset_hash,email_reset_expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,email,'Fictional password QA','owner',record.hash,record.salt,record.iterations,now,now,emergency,emailHash,now+600000).run();
 const oldToken=b64(crypto.getRandomValues(new Uint8Array(32))),oldHash=await digest(oldToken);
 await env.DB.prepare('INSERT INTO account_sessions (token_hash,account_id,created_at,expires_at,last_seen_at) VALUES (?,?,?,?,?)').bind(oldHash,id,now,now+600000,now).run();
 const workspace=JSON.stringify({fictional:'unchanged password QA workspace'});
 await env.DB.prepare('INSERT INTO workspaces(owner_id,data,revision,updated_at) VALUES (?,?,?,?)').bind(id,workspace,7,'fictional timestamp').run();
 const local={...env,PREVIEW_OWNER_ID:id,PREVIEW_OWNER_EMAIL:email};
 const gate=await previewSession(env.PREVIEW_SESSION_SECRET);
 const cookie=`__Host-psk_preview=${gate}`;
 const call=(path,body,{form=false,accountCookie=''}={})=>preview.fetch(new Request(base+path,{method:'POST',headers:{origin:base,'cf-connecting-ip':kind==='legacy'?'192.0.2.201':kind==='change'?'192.0.2.202':'192.0.2.203',cookie:cookie+(accountCookie?'; '+accountCookie:''),'content-type':form?'application/x-www-form-urlencoded':'application/json'},body:form?new URLSearchParams(body):JSON.stringify(body)}),local,{});
 const read=()=>env.DB.prepare('SELECT * FROM accounts WHERE id=?').bind(id).first();
 if(kind==='recovery') {
  const reset=await call('/__preview/account/recovery',{email,code:recovery,password:'Fictional-new-recovery-password',confirmPassword:'Fictional-new-recovery-password'},{form:true});
  expect(reset.status===303,'Legacy emergency recovery accepts its existing code');
  const row=await read();expect(row.password_hash.startsWith('scrypt-v1$')&&row.password_iterations===0,'Recovery writes a strong versioned password');
  expect(row.recovery_code_hash===null&&row.email_reset_hash===null,'A true password reset invalidates both recovery codes');
 }else {
  const signed=await call('/api/account/login',{email,password});
  expect(signed.status===200,'A valid legacy password signs in through the actual preview handler');
  let row=await read();expect(row.password_hash.startsWith('scrypt-v1$')&&row.password_iterations===0&&row.password_rehash_only===0,'Correct sign-in upgrades legacy storage and clears the internal marker');
  expect(row.recovery_code_hash===emergency&&row.email_reset_hash===emailHash,'Storage-only upgrade preserves emergency and email recovery');
  expect((await env.DB.prepare('SELECT revoked_at FROM account_sessions WHERE token_hash=?').bind(oldHash).first()).revoked_at===null,'Storage-only upgrade preserves an existing session');
  if(kind==='register') {
   const accountCookie=(signed.headers.getSetCookie?.()||[signed.headers.get('set-cookie')]).find(x=>x?.startsWith('__Host-psk_account='))?.split(';')[0];
   const memberEmail='member-'+id+'@example.invalid',memberPassword='Fictional-new-member-password';
   const inviteResponse=await call('/api/account/invites',{email:memberEmail},{accountCookie});
   expect(inviteResponse.status===201,'Owner can prepare a fixture invite without sending mail');
   const invitation=(await inviteResponse.json()).invite;
   const registration=await call('/api/account/register',{code:invitation.code,email:memberEmail,displayName:'Fictional member',password:memberPassword});
   expect(registration.status===201,'Invite registration writes a strong password through the actual handler');
   const member=await env.DB.prepare('SELECT password_hash,password_iterations FROM accounts WHERE email=?').bind(memberEmail).first();
   expect(member.password_hash.startsWith('scrypt-v1$')&&member.password_iterations===0,'New registration stores only the strong verifier');
   expect((await call('/api/account/login',{email:memberEmail,password:memberPassword})).status===200,'A newly registered strong account signs in');
  } else if(kind==='change') {
   const accountCookie=(signed.headers.getSetCookie?.()||[signed.headers.get('set-cookie')]).find(x=>x?.startsWith('__Host-psk_account='))?.split(';')[0];
   const changed=await call('/api/account/password',{currentPassword:password,newPassword:'Fictional-changed-password-123'},{accountCookie});
   expect(changed.status===200,'Password change verifies the strong current password');
   row=await read();expect(row.recovery_code_hash===null&&row.email_reset_hash===null,'A true password change invalidates both recovery codes');
  } else {
   const wrong=await call('/api/account/login',{email,password:'Fictional-wrong-password'});
   expect(wrong.status===401,'Wrong passwords fail against the upgraded verifier');
   const again=await call('/api/account/login',{email,password});
   expect(again.status===200,'The upgraded account signs in again with the same password');
  }
 }
 if(['change','recovery'].includes(kind))expect((await env.DB.prepare('SELECT revoked_at FROM account_sessions WHERE token_hash=?').bind(oldHash).first()).revoked_at!==null,'True password replacement revokes old sessions');
 expect((await env.DB.prepare('SELECT data,revision FROM workspaces WHERE owner_id=?').bind(id).first()).data===workspace,'Password operations preserve the fixture workspace');
 return {passed:true,checks};
}
export async function runHostedPasswordQA(env,fetcher=globalThis.fetch){
 if(!configured(env)||!/^https:\/\/physiosidekick-signin-qa-[a-f0-9]{12}\.theconfidentphysio\.workers\.dev$/.test(env.QA_HTTP_ORIGIN||''))throw Error('QA_ASSERT:Refused HTTP target');
 const checks=[],results=[];
 const call=async(kind,auth=true)=>{
  const started=Date.now();
  const r=await fetcher(env.QA_HTTP_ORIGIN+'/__qa/password?case='+kind,{method:'POST',headers:auth?{authorization:'Bearer '+env.QA_SECRET}:{},redirect:'error',signal:AbortSignal.timeout(30000)});
  const text=await r.text();if(text.length>16384)throw Error('QA_ASSERT:Oversized HTTP report');
  let data;try{data=JSON.parse(text);}catch{throw Error('QA_ASSERT:HTTP report was not JSON');}
  return {status:r.status,data,wallTimeMs:Date.now()-started};
 };
 const unauth=await call('derive',false);if(unauth.status!==404)throw Error('QA_ASSERT:HTTP QA authentication');checks.push('Unauthenticated HTTP requests cannot run password work');
 for(const kind of ['legacy','register','change','recovery','burst']){
  const result=await call(kind);if(result.status!==200||result.data.passed!==true)throw Error('QA_ASSERT:HTTP '+kind+' '+result.status+' '+(String(result.data.error||'').startsWith('QA_ASSERT:')?result.data.error:'unexpected response'));
  checks.push(...result.data.checks);results.push({kind,status:result.status,passed:true,wallTimeMs:result.wallTimeMs});
 }
 const burst=await Promise.all(Array.from({length:8},()=>call('derive')));
 const accepted=burst.filter(x=>x.status===200&&x.data.passed===true).length;
 const busy=burst.filter(x=>x.status===503&&x.data.busy===true).length;
 if(accepted<1||accepted+busy!==8)throw Error('QA_ASSERT:Concurrent HTTP resource outcome');
 checks.push('Eight simultaneous HTTP requests complete or receive explicit bounded back-pressure');
 if((await call('derive')).status!==200)throw Error('QA_ASSERT:HTTP capacity did not recover');checks.push('HTTP capacity recovers after the burst');
 return {passed:true,revision,checks,results,concurrentHttp:{requests:8,accepted,busy,unexpected:0},scope:'Disposable real HTTP password/legacy-upgrade/recovery/capacity QA only; no owner records, billing, anatomy or publication providers',limits:'Small bounded workload; not a public-scale load test or penetration test.'};
}
export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(url.pathname!=='/__qa/password'||request.method!=='POST'||!configured(env)||request.headers.get('authorization')!=='Bearer '+env.QA_SECRET)return response({error:'Not found'},404);
  try{return response(await executePasswordCase(url.searchParams.get('case'),env));}
  catch(error){if(error instanceof PasswordKdfUnavailable)return response({busy:true},503);return response({passed:false,error:String(error.message||'').startsWith('QA_ASSERT:')?error.message:'Password QA unavailable'},500);}
 },
 async scheduled(event,env){
  if(!configured(env))throw Error('QA configuration refused');
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS password_qa_result(id TEXT PRIMARY KEY,started_at INTEGER NOT NULL,report TEXT)').run();
  if(!await env.DB.prepare('INSERT INTO password_qa_result VALUES (?,?,NULL) ON CONFLICT(id) DO NOTHING RETURNING id').bind(revision,Date.now()).first())return;
  let report;try{report=await runHostedPasswordQA(env);}catch(error){report={passed:false,revision,error:String(error.message||'').startsWith('QA_ASSERT:')?error.message:'Password HTTP QA unavailable'};}
  await env.DB.prepare('UPDATE password_qa_result SET report=? WHERE id=?').bind(JSON.stringify(report),revision).run();
 }
};
