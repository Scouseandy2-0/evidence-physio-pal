// Test-only entry point. Never imported by preview/entry.js or production builds.
// All synthetic accounts belong exclusively to a separately created QA database.
import preview from '../preview/entry.js';
import {hashPassword} from '../worker/accounts.js';
const origin='https://fictional-signin-qa.invalid';
const encoder=new TextEncoder();
const hex=bytes=>[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
const vectors={100000:'eb6634c9f487fb0d18f75cb12ccb444c198897a1990814af48011dcc04c47314',600000:'b0201134c5de74d5c173d8772cb650a265e773fa82a7ed71ca3661174cb8232a'};
async function probe(iterations){
  try {
    const key=await crypto.subtle.importKey('raw',encoder.encode('fictional-runtime-probe-only'),'PBKDF2',false,['deriveBits']);
    const started=Date.now();
    const value=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode('0123456789abcdef'),iterations,hash:'SHA-256'},key,256);
    return {iterations,supported:true,knownAnswerPassed:hex(value)===vectors[iterations],elapsedMs:Date.now()-started};
  }catch(error){return {iterations,supported:false,errorName:error.name};}
}
async function run(env,ctx){
  const checks=[];
  const expect=(condition,label)=>{if(!condition) throw new Error('QA_ASSERT:'+label);checks.push(label);};
  const request=(path,{method='GET',headers={},body,cookie}={})=>new Request(origin+path,{method,headers:{origin,'cf-connecting-ip':'192.0.2.1',...(body?{'content-type':'application/json'}:{}),...(cookie?{cookie}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
  const fetch=req=>preview.fetch(req,env,ctx);
  const cookies=response=>(response.headers.getSetCookie?.()||[response.headers.get('set-cookie')]).filter(Boolean).map(x=>x.split(';')[0]).join('; ');
  const runId=crypto.randomUUID();
  const email=`signin-${runId}@example.invalid`,password=`Fictional-password-${runId}`;
  const hash=await hashPassword(password,100000),now=Date.now(),id=`signin-${runId}`;
  await env.DB.prepare('INSERT INTO accounts (id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(id,email,'Fictional sign-in QA','owner',hash.hash,hash.salt,hash.iterations,now,now).run();
  const gate=await fetch(new Request(origin+'/__preview/login',{method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded','cf-connecting-ip':'192.0.2.1'},body:new URLSearchParams({password:env.PREVIEW_PASSWORD})}));
  expect(gate.status===303,'Preview gate accepts the fixture password');
  const gateCookie=cookies(gate);
  const signed=await fetch(request('/api/account/login',{method:'POST',cookie:gateCookie,body:{email,password}}));
  expect(signed.status===200,'Existing 100000-iteration account signs in');
  const combined=`${gateCookie}; ${cookies(signed)}`;
  const navigation=await fetch(request('/__preview/logout',{cookie:combined}));
  expect(navigation.status===200&&!navigation.headers.has('set-cookie'),'Logout navigation does not clear cookies');
  let account=await fetch(request('/api/account',{cookie:combined}));
  expect((await account.json()).account?.id===id,'Logout navigation preserves the account session');
  const hostile=await fetch(request('/__preview/logout',{method:'POST',cookie:combined,headers:{origin:'https://hostile.invalid'}}));
  expect(hostile.status===403&&!hostile.headers.has('set-cookie'),'Hostile logout POST rejected');
  account=await fetch(request('/api/account',{cookie:combined}));
  expect((await account.json()).account?.id===id,'Rejected logout preserves the account session');
  const navigationOnly=await fetch(new Request(origin+'/api/account/logout',{method:'POST',headers:{cookie:combined,'sec-fetch-site':'none'}}));
  expect(navigationOnly.status===403,'Navigation-only provenance cannot mutate an account');
  const signedOut=await fetch(request('/__preview/logout',{method:'POST',cookie:combined}));
  const cleared=signedOut.headers.getSetCookie?.()||[signedOut.headers.get('set-cookie')];
  expect(signedOut.status===303&&cleared.some(x=>x?.includes('__Host-psk_preview=;'))&&cleared.some(x=>x?.includes('__Host-psk_account=;')),'Same-origin logout clears both cookies');
  account=await fetch(request('/api/account',{cookie:combined}));
  expect((await account.json()).account===null,'Logout revokes the old account token');
  // Rotating addresses exercise the separate account bucket across both surfaces.
  const target=`limited-${runId}@example.invalid`;
  for(let i=0;i<6;i++){
    const path=i%2?'/__preview/account/login':'/api/account/login';
    const headers={origin,'cf-connecting-ip':`192.0.2.${30+i}`,'content-type':i%2?'application/x-www-form-urlencoded':'application/json',cookie:gateCookie};
    const body=i%2?new URLSearchParams({email:target.toUpperCase(),password:'fictional-wrong-password'}):JSON.stringify({email:target,password:'fictional-wrong-password'});
    const response=await fetch(new Request(origin+path,{method:'POST',headers,body}));
    expect(response.status===(i<5?401:429),`Shared account budget attempt ${i+1}`);
  }
  const unknown=await fetch(request('/api/account/login',{method:'POST',cookie:gateCookie,headers:{'cf-connecting-ip':'192.0.2.90'},body:{email:`other-${runId}@example.invalid`,password:'fictional-wrong-password'}}));
  expect(unknown.status===401,'Account throttling does not lock an unrelated identity');
  const runtime=[await probe(100000),await probe(600000)];
  expect(runtime[0].supported&&runtime[0].knownAnswerPassed,'Runtime verifies the existing PBKDF2 known answer');
  expect(!runtime[1].supported||runtime[1].knownAnswerPassed,'Higher-cost runtime result is correct when supported');
  return {scope:'Disposable sign-in QA only; no hosted preview, billing or workspace operations',passed:true,checks,runtime,passwordPolicyChanged:false};
}
export default {
 async scheduled(event,env,ctx){
  if(env.PHYSIOSIDEKICK_QA_ONLY!=='disposable-signin-v1'||env.PLUS_BILLING_ENABLED!=='false'||env.PLUS_MERCHANT_READY!=='false'||env.ACCOUNT_MODE!=='multi'||typeof env.QA_SECRET!=='string'||env.QA_SECRET.length<43) throw new Error('QA configuration refused');
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS signin_qa_scheduled_result (id TEXT PRIMARY KEY, started_at INTEGER NOT NULL, report TEXT)').run();
  // At most one test run for this revision even if a temporary cron fires again.
  const claimed=await env.DB.prepare("INSERT INTO signin_qa_scheduled_result (id,started_at,report) VALUES ('signin-qa-r3',?,NULL) ON CONFLICT(id) DO NOTHING RETURNING id").bind(Date.now()).first();
  if(!claimed)return;
  let report;
  try{report=await run(env,ctx);}
  catch(error){report={passed:false,error:error.message?.startsWith('QA_ASSERT:')?error.message.slice(10):'Disposable sign-in checks did not complete.'};}
  await env.DB.prepare("UPDATE signin_qa_scheduled_result SET report=? WHERE id='signin-qa-r3'").bind(JSON.stringify(report)).run();
  console.log('SIGNIN_QA_RESULT',JSON.stringify(report));
 },
 async fetch(request,env,ctx){
  if(env.PHYSIOSIDEKICK_QA_ONLY!=='disposable-signin-v1'||env.PLUS_BILLING_ENABLED!=='false'||env.PLUS_MERCHANT_READY!=='false'||env.ACCOUNT_MODE!=='multi'||typeof env.QA_SECRET!=='string'||env.QA_SECRET.length<43) return new Response('QA configuration refused',{status:503});
  if(request.headers.get('authorization')!==`Bearer ${env.QA_SECRET}`) return new Response('Not found',{status:404});
  const path=new URL(request.url).pathname;
  if(path==='/__qa/status'&&request.method==='GET') return Response.json({ready:true,qaOnly:true,revision:'signin-qa-r3'},{headers:{'cache-control':'no-store'}});
  if(path!=='/__qa/run'||request.method!=='POST') return new Response('Not found',{status:404});
  try{return Response.json(await run(env,ctx),{headers:{'cache-control':'no-store'}});}catch(error){
    console.error('signin_qa_failed');
    // Labels are fixed test descriptions; never include provider errors or fixture credentials.
    return Response.json({passed:false,error:error.message?.startsWith('QA_ASSERT:')?error.message.slice(10):'Disposable sign-in checks did not complete. Inspect the private local receipt.'},{status:500,headers:{'cache-control':'no-store'}});
  }
}};
