// QA-only public-key feasibility driver. Short-lived, one-use execution codes do not grant an
// account session, expose provider secrets, or touch the real preview/database.
import {executeCase,plans} from './passkey-runtime/cases.js';
const revision='public-key-http-preflight-r2';
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const hash=async s=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const valid=env=>env.PHYSIOSIDEKICK_QA_ONLY==='disposable-signin-v1'&&env.ACCOUNT_MODE==='multi'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&typeof env.QA_SECRET==='string'&&env.QA_SECRET.length>=43;
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store, private','x-content-type-options':'nosniff'}});
// Native same-origin POSTs need their Origin header. no-referrer can turn it
// into "null" in Chrome; same-origin preserves it without leaking cross-site.
const html=(body,nonce='')=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><title>Isolated public-key preflight</title><main>'+body+'</main></html>',{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store, private','referrer-policy':'same-origin','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff','content-security-policy':`default-src 'none'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; script-src 'nonce-${nonce}'`}});
async function consume(env,secret,kind){
 if(typeof secret!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(secret))return null;
 return env.DB.prepare(`UPDATE public_key_qa_http_tickets SET used_at=?,operator_code=NULL WHERE token_hash=? AND used_at IS NULL AND expires_at>? ${kind?"AND kind=?":''} RETURNING id,kind`).bind(Date.now(),await hash(secret),Date.now(),...(kind?[kind]:[])).first();
}
async function runPage(env,code){
 if(!await consume(env,code,'runner'))return json({error:'This test code is unavailable, used or expired.'},403);
 const children=plans.map((kind,index)=>({id:revision+':'+index,kind,code:token()})),reportCode=token();
 const inserts=[];
 for(const item of [...children,{id:revision+':report',kind:'report',code:reportCode}])inserts.push(env.DB.prepare('INSERT INTO public_key_qa_http_tickets(id,token_hash,kind,expires_at) VALUES (?,?,?,?)').bind(item.id,await hash(item.code),item.kind,Date.now()+5*60000));
 await env.DB.batch(inserts);
 const nonce=token();
 // This is an ordinary QA web page's client, driven by the native Run button.
 // The browser makes real same-origin HTTP requests with no provider secret.
 return html(`<h1>Isolated public-key checks</h1><p id="status">Running synthetic public-key verification checks…</p><pre id="result"></pre><script nonce="${nonce}">
 const tickets=${JSON.stringify(children)},reportCode=${JSON.stringify(reportCode)};
 const outcomes=[]; async function call(item){try{const response=await fetch('/__qa/public-key',{method:'POST',headers:{authorization:'Bearer '+item.code}});const raw=await response.text();let data;try{data=JSON.parse(raw);}catch{const providerCode=raw.match(/(?:error(?: code)?[:\s]+|Error\s+)(1\d{3})/i)?.[1];const hint=/memory/i.test(raw)?'memory':/CPU|resource limit/i.test(raw)?'resource-limit':/timed?\s*out|timeout/i.test(raw)?'timeout':/different request|request context/i.test(raw)?'request-context':'non-json';data={error:'Non-JSON provider response',phase:'provider-response',failureType:hint+(providerCode?':'+providerCode:'')};}outcomes.push({kind:item.kind,status:response.status,...(data.error?{error:data.error}:{}),...(data.phase?{phase:data.phase}:{}),...(data.failureType?{failureType:data.failureType}:{})});return response.status;}catch{outcomes.push({kind:item.kind,status:0,error:'Browser request unavailable'});return 0;}}
 (async()=>{for(const item of tickets.slice(0,9))await call(item);await Promise.all(tickets.slice(9,17).map(call));await call(tickets[17]);const response=await fetch('/__qa/public-key-report',{method:'POST',headers:{authorization:'Bearer '+reportCode}});const report=await response.json();report.clientOutcomes=outcomes;document.getElementById('status').textContent=report.passed?'Hosted public-key preflight passed':'Hosted public-key preflight did not pass';document.getElementById('result').textContent=JSON.stringify(report,null,2);})().catch(()=>{document.getElementById('status').textContent='Hosted public-key preflight could not finish';});
 </script>`,nonce);
}
async function aggregate(env){
 const rows=(await env.DB.prepare('SELECT id,kind,status,report FROM public_key_qa_http_tickets WHERE id LIKE ? ORDER BY id').bind(revision+':%').all()).results||[];
 const cases=rows.filter(x=>x.kind!=='runner'&&x.kind!=='report');
 const checks=['A short-lived one-use code authorises only the fixed fictional HTTP test'],results=[];
 let passed=cases.length===18;const expected=new Map(plans.map((kind,i)=>[revision+':'+i,kind]));
 let accepted=0,busy=0,unexpected=0;
 for(const row of cases){
  let report;try{report=JSON.parse(row.report)||{};}catch{report={};}
  if(expected.get(row.id)!==row.kind)passed=false;
  const position=Number(row.id.slice(row.id.lastIndexOf(':')+1));
  if(position>=9&&position<17){if(row.status===200&&report.passed)accepted++;else if(row.status===503&&report.busy===true)busy++;else unexpected++;}
  else {const ok=row.status===200&&report.passed===true;if(!ok)passed=false;if(ok)checks.push(...report.checks);results.push({kind:row.kind,status:row.status,passed:ok,...(report.error?{error:report.error}:{})});}
 }
 if(accepted!==8||busy!==0||unexpected)passed=false;
 if(accepted===8&&!busy&&!unexpected)checks.push('Eight simultaneous hosted public-key verification requests all complete');
 if(results.some(x=>x.kind==='auth-after'&&x.passed))checks.push('The post-burst HTTP request completes successfully');
 const report={passed,revision,checks,results,concurrentHttp:{requests:8,accepted,busy,unexpected},scope:'Real browser-to-disposable-Worker HTTP requests; synthetic public-key fixtures only. No real account access, passkey enrollment, email, billing, anatomy or publication services.',limits:'Small bounded capacity exercise, not public-scale load testing or independent security certification.'};
 await env.DB.prepare('UPDATE public_key_qa_result SET report=? WHERE id=?').bind(JSON.stringify(report),revision).run();
 await env.DB.prepare('UPDATE public_key_qa_http_tickets SET expires_at=?,operator_code=NULL WHERE id LIKE ?').bind(Date.now(),revision+':%').run();
 return report;
}
export default {
 async fetch(request,env){
  if(!valid(env))return json({error:'Not found'},404);
  const path=new URL(request.url).pathname;
  if(path==='/__qa/public-key-control'&&request.method==='GET')return html('<h1>Run isolated public-key checks</h1><p>Synthetic public-key fixtures only; no real enrollment. The code is short-lived and can be used once.</p><form method="post" action="/__qa/public-key-control"><label for="code">Execution code</label><input id="code" name="code" autocomplete="off" required maxlength="43"><button type="submit">Run checks</button></form>');
  let phase='authorise';
  try{
   if(path==='/__qa/public-key-control'&&request.method==='POST'){
    if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Origin mismatch'},403);
    const text=await request.text();if(text.length>256)return json({error:'Invalid execution request'},400);
    return runPage(env,new URLSearchParams(text).get('code'));
   }
   if(request.method!=='POST')return json({error:'Not found'},404);
   const secret=request.headers.get('authorization')?.replace(/^Bearer /,'');
   if(path==='/__qa/public-key-report')return await consume(env,secret,'report')?json(await aggregate(env)):json({error:'Not found'},404);
   if(path!=='/__qa/public-key')return json({error:'Not found'},404);
   phase='consume-ticket';
   const ticket=await consume(env,secret);if(!ticket||!plans.includes(ticket.kind))return json({error:'Not found'},404);
   phase='execute-case';
   let report,status=200;
   try{report=await executeCase(ticket.kind);}catch(error){status=500;report={passed:false,error:String(error.message||'').startsWith('QA_ASSERT:')?error.message:'Public-key preflight unavailable'};}
   phase='persist-result';
   await env.DB.prepare('UPDATE public_key_qa_http_tickets SET status=?,report=? WHERE id=?').bind(status,JSON.stringify(report),ticket.id).run();
   return json(report,status);
  }catch(error){const message=String(error?.message||'');const failureType=/different request|request context|I\/O/i.test(message)?'request-context':/memory/i.test(message)?'memory':/cpu|time limit/i.test(message)?'cpu-limit':/D1|SQLITE/i.test(message)?'database':'unknown';return json({passed:false,error:'Public-key test execution unavailable',phase,failureType},503);}
 },
 async scheduled(event,env){
  if(!valid(env))throw Error('QA target refused');
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS public_key_qa_result(id TEXT PRIMARY KEY,started_at INTEGER NOT NULL,report TEXT)').run();
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS public_key_qa_http_tickets(id TEXT PRIMARY KEY,token_hash TEXT NOT NULL UNIQUE,kind TEXT NOT NULL,expires_at INTEGER NOT NULL,used_at INTEGER,operator_code TEXT,status INTEGER,report TEXT)').run();
  if(!await env.DB.prepare('INSERT INTO public_key_qa_result VALUES (?,?,NULL) ON CONFLICT(id) DO NOTHING RETURNING id').bind(revision,Date.now()).first())return;
  const code=token();await env.DB.prepare('INSERT INTO public_key_qa_http_tickets(id,token_hash,kind,expires_at,operator_code) VALUES (?,?,?,?,?)').bind(revision+':runner',await hash(code),'runner',Date.now()+30*60000,code).run();
 }
};
