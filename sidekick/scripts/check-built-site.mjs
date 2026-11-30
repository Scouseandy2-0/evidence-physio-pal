// Exercise the actual packaged Worker without credentials or production data.
import assert from 'node:assert/strict';
const {default:worker}=await import('../dist/server/index.js');
const checks=[];
for(const [path,status,mime] of [['/',200,'text/html'],['/app.js',200,'text/javascript'],['/edit-drafts.js',200,'text/javascript'],['/support.html',200,'text/html'],['/privacy.html',200,'text/html'],['/storage.html',200,'text/html'],['/terms.html',200,'text/html'],['/cancellation.html',200,'text/html'],['/api/privacy-requests',401,'application/json'],['/api/privacy-admin',401,'application/json'],['/manifest.webmanifest',200,'application/manifest+json'],['/api/workspace',401,'application/json'],['/skeleton.glb',403,'application/json'],['/missing-file',404,'text/plain']]){
 const response=await worker.fetch(new Request('https://qa.example'+path),{});
 assert.equal(response.status,status,path);assert.ok((response.headers.get('content-type')||'').startsWith(mime),path);
 assert.equal(response.headers.get('x-content-type-options'),'nosniff');assert.ok(response.headers.get('content-security-policy')?.includes("object-src 'none'"));assert.ok(response.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
 assert.equal(response.headers.get('x-frame-options'),'DENY',path);assert.equal(response.headers.get('strict-transport-security'),'max-age=31536000',path);assert.equal(response.headers.get('cross-origin-opener-policy'),'same-origin',path);assert.equal(response.headers.get('cross-origin-resource-policy'),'same-origin',path);
 const body=await response.text();if(path==='/')assert.ok(body.includes('Help & support'));if(path==='/edit-drafts.js')assert.ok(body.includes('export class EditDrafts'));if(path==='/support.html')assert.ok(body.includes('Nothing is sent until you choose to send it.'));
 checks.push({path,status});
}
const closed=await worker.fetch(new Request('https://qa.example/api/billing/checkout',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),{});assert.equal(closed.status,503);
const post=await worker.fetch(new Request('https://qa.example/',{method:'POST'}),{});assert.equal(post.status,405);
console.log(JSON.stringify({scope:'Packaged Worker asset/security checks with no identity, credentials or production data',checks,billingClosed:closed.status,unsupportedMethod:post.status}));
