// Exercise actual packaged preview responses while replacing only the failed
// dependency. All inputs and diagnostics are fictional. No support emails,
// provider requests, deployment or mutable database are involved.
import assert from 'node:assert/strict';

const {default:worker}=await import('../dist-preview/server/index.js');
const origin='https://degradation-fixture.example.invalid';
const exposed='fixture-private-provider-diagnostic-must-stay-hidden';
const publicPassword='fictional-gate-password-no-record';
const env={
 ACCOUNT_MODE:'multi',
 PREVIEW_PASSWORD:publicPassword,
 PREVIEW_SESSION_SECRET:'fictional-gate-secret-longer-than-32-characters',
 PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
 ASSETS:{fetch:async()=>assert.fail('Account storage errors must not fetch an asset.')}
};
const request=(path,options,bindings)=>worker.fetch(new Request(origin+path,options),bindings,{});
const login=(bindings)=>request('/__preview/login?test='+exposed,{
 method:'POST',headers:{origin,'content-type':'application/x-www-form-urlencoded'},
 body:new URLSearchParams({password:publicPassword,next:'/'})
},bindings);

const warnings=[];
const warnOriginal=console.warn;
const checks=[];
console.warn=(...values)=>warnings.push(values);
try {
 const stop=async(res, service, options={})=>{
  assert.equal(res.status,503);
  assert.equal(res.headers.get('set-cookie'),null);
  assert.match(res.headers.get('cache-control')??'',/\bno-store\b/);
  assert.match(res.headers.get('x-robots-tag')??'',/\bnoindex\b/);
  if(options.retry) assert.equal(res.headers.get('retry-after'),options.retry);
  const body=await res.text();
  assert.equal(body.includes(exposed),false);
  assert.equal(body.includes(publicPassword),false);
  if(options.message) assert.match(body,options.message);
  assert.deepEqual(warnings.splice(0),[['service_unavailable',JSON.stringify({service,status:503})]]);
 };
 await stop(await login({...env,PREVIEW_LOGIN_LIMITER:undefined}),'preview_gate',{retry:'60'});
 checks.push('missing gate limiter retains a closed gate and Retry-After');
 await stop(await login({...env,PREVIEW_LOGIN_LIMITER:{limit:async()=>{throw new Error(exposed);}}}),'preview_gate',{retry:'60'});
 checks.push('limiter exception stays out of response and logs');
 // Same input works once the normal limiter is back. No credential changes.
 const recovered=await login(env);
 assert.equal(recovered.status,303);
 assert.equal(warnings.length,0);
 const cookie=recovered.headers.get('set-cookie').split(';')[0];
 checks.push('restored gate binding permits the same sign-in');
 const headers={cookie,accept:'text/html'};
 await stop(await request('/__preview/account/login',{headers},env),'accounts',{retry:'300',message:/No account data has been changed/});
 checks.push('gated account page handles missing database');
 await stop(await request('/api/account/register',{method:'POST',
  headers:{cookie,origin,'content-type':'application/json'},
  body:JSON.stringify({code:'fictional-retry-code-not-issued',email:'learner@example.invalid'})
 },env),'accounts',{message:/Account storage is unavailable/});
 checks.push('gated account write route cannot admit users while database is missing');
 // A manually typed workspace URL is still behind individual account sign-in
 // rather than accidentally treated as the compatibility owner.
 const workspace=await request('/api/workspace',{headers:{cookie}},env);
 assert.equal(workspace.status,401);
 assert.equal(warnings.length,0);
 checks.push('individual account protection remains in place during outage');
} finally {
 console.warn=warnOriginal;
}
console.log(JSON.stringify({scope:'packaged multi-account preview, fictional degraded dependencies, local only',passed:checks.length,checks}));
