// Exercise the packaged independent preview, not merely its auth helpers.
// Fake credentials, fake storage, no network or customer records.
import assert from 'node:assert/strict';
const {default:worker}=await import('../dist-preview/server/index.js');
const origin='https://qa.example';
const assetCalls=[];
const dbCalls=[];
const env={
 PREVIEW_PASSWORD:'fictional-test-password-only',
 PREVIEW_SESSION_SECRET:'fictional-test-session-secret-32-characters',
 PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
 PREVIEW_OWNER_ID:'preview-owner',PREVIEW_OWNER_EMAIL:'preview@example.invalid',
 PLUS_OWNER_EMAILS:'preview@example.invalid',
 // Deliberately simulate a dangerous dashboard mistake.
 PLUS_BILLING_ENABLED:'true',PLUS_MERCHANT_READY:'true',STRIPE_MODE:'live',
 STRIPE_SECRET_KEY:'sk_live_fake-not-a-real-key',STRIPE_ACCOUNT_ID:'acct_fake',
 STRIPE_WEBHOOK_SECRET:'whsec_fake',STRIPE_PLUS_MONTHLY_PRICE:'price_fake_month',
 STRIPE_PLUS_ANNUAL_PRICE:'price_fake_year',STRIPE_PORTAL_CONFIGURATION:'bpc_fake',
 ASSETS:{fetch:async request=>{assetCalls.push(new URL(request.url).pathname);return new Response('fictional asset',{headers:{'content-type':'text/plain','cache-control':'public, max-age=3600'}});}},
 DB:{prepare:sql=>({bind:owner=>({first:async()=>{dbCalls.push({sql,owner});return null;}})})}
};
const request=(path,options={})=>worker.fetch(new Request(origin+path,options),env,{});
const checks=[];
for(const path of ['/api/workspace','/api/membership','/api/privacy-admin','/app.js','/skeleton.glb','/muscles.glb','/student-units.js','/learning-packs.js','/api/billing/checkout']){
 const response=await request(path,{headers:{'oai-authenticated-user-id':'spoof','oai-authenticated-user-email':'spoof@example.invalid'}});
 assert.equal(response.status,401,path);
 assert.match(response.headers.get('cache-control'),/no-store/);
 checks.push([path,response.status]);
}
assert.equal(assetCalls.length,0);
assert.equal(dbCalls.length,0);
const root=await request('/',{headers:{accept:'text/html'}});
assert.equal(root.status,302);
assert.equal(new URL(root.headers.get('location')).pathname,'/__preview/login');
const manifest=await request('/manifest.webmanifest');
assert.equal(manifest.status,200);
assert.deepEqual(assetCalls,['/manifest.webmanifest']);
const login=await request('/__preview/login',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',origin},body:new URLSearchParams({password:env.PREVIEW_PASSWORD,next:'/'}).toString()});
assert.equal(login.status,303);
assert.equal(login.headers.get('referrer-policy'),'same-origin');
const cookie=login.headers.get('set-cookie').split(';')[0];
const headers={cookie,'oai-authenticated-user-id':'spoof','oai-authenticated-user-email':'spoof@example.invalid'};
const workspace=await request('/api/workspace',{headers});
assert.equal(workspace.status,200);
const value=await workspace.json();
assert.equal(value.account.id,'preview-owner');
assert.equal(value.membership.kind,'owner');
assert.equal(value.membership.billingEnabled,false);
assert.equal(value.membership.billingManageable,false);
assert.ok(dbCalls.length>0);
assert.ok(dbCalls.every(call=>call.owner==='preview-owner'));
for(const path of ['/api/billing/checkout','/api/billing/portal','/api/billing/webhook']){
 const res=await request(path,{method:'POST',headers:{...headers,origin,'content-type':'application/json'},body:'{}'});
 assert.equal(res.status,503,path);
 checks.push([path,res.status]);
}
const model=await request('/muscles.glb',{headers});
assert.equal(model.status,200);
assert.match(model.headers.get('cache-control'),/no-store/);
assert.equal(model.headers.get('vary'),'Cookie');
assert.equal(model.headers.get('x-frame-options'),'DENY');
assert.equal(model.headers.get('referrer-policy'),'no-referrer');
const denied=await worker.fetch(new Request(origin+'/__preview/login',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',origin},body:new URLSearchParams({password:env.PREVIEW_PASSWORD}).toString()}),{...env,PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:false})}},{});
assert.equal(denied.status,429);
assert.equal(denied.headers.get('set-cookie'),null);
console.log(JSON.stringify({scope:'packaged independent PhysioSidekick Worker with fake storage and credentials',checks,ownerWorkspace:workspace.status,protectedModel:model.status,throttle:denied.status,billingEnabled:false}));
// Check real multi-account admission separately from the compatibility path
// above. This is local SQLite and does not create or contact any account.
await import('./check-preview-admission.mjs');
// Verify the packaged app shell's JS/CSS graph and dependency-outage behavior
// before a release candidate can proceed. Both checks are offline.
await import('./check-packaged-web-assets.mjs');
await import('./check-packaged-preview-degradation.mjs');
