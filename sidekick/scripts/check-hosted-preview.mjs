// Read-only post-deployment checks. No passwords, cookies, or user data.
import assert from 'node:assert/strict';
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const checks=[];
const get=async (path,headers={})=>fetch(origin+path,{redirect:'manual',headers,signal:AbortSignal.timeout(15000)});
const root=await get('/',{accept:'text/html'});
assert.equal(root.status,302,'root must require sign-in');
const target=new URL(root.headers.get('location'),origin);
assert.equal(target.origin,origin);
assert.equal(target.pathname,'/__preview/login');
checks.push(['/',root.status]);
const login=await get('/__preview/login');
assert.equal(login.status,200);
assert.match(login.headers.get('cache-control'),/no-store/);
assert.match(await login.text(),/Preview password/);
checks.push(['/__preview/login',login.status]);
for(const path of ['/api/workspace','/api/membership','/api/privacy-admin','/app.js','/skeleton.glb','/muscles.glb','/student-units.js','/learning-packs.js']){
 const result=await get(path,{'oai-authenticated-user-id':'public-smoke-test','oai-authenticated-user-email':'public-smoke@example.invalid'});
 assert.equal(result.status,401,path);
 assert.match(result.headers.get('cache-control'),/no-store/,path);
 assert.equal(result.headers.get('set-cookie'),null,path);
 await result.body?.cancel();
 checks.push([path,result.status]);
}
const manifest=await get('/manifest.webmanifest');
assert.equal(manifest.status,200);
await manifest.body?.cancel();
checks.push(['/manifest.webmanifest',manifest.status]);
console.log(JSON.stringify({scope:'Public unauthenticated GET checks on independent preview; no credentials or workspace contents',origin,checks}));
