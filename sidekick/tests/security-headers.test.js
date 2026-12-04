import test from 'node:test';
import assert from 'node:assert/strict';
import {securityHeaders,withSecurityHeaders} from '../worker/security.js';

test('security policy blocks framing, plugins and unsafe transport',()=>{
 const csp=securityHeaders['content-security-policy'];
 assert.match(csp,/frame-ancestors 'none'/);
 assert.match(csp,/object-src 'none'/);
 assert.match(csp,/base-uri 'self'/);
 assert.match(csp,/form-action 'self'/);
 assert.equal(securityHeaders['x-frame-options'],'DENY');
 assert.equal(securityHeaders['strict-transport-security'],'max-age=31536000');
 assert.equal(securityHeaders['cross-origin-opener-policy'],'same-origin');
 assert.equal(securityHeaders['cross-origin-resource-policy'],'same-origin');
 assert.equal(securityHeaders['x-permitted-cross-domain-policies'],'none');
 assert.equal(securityHeaders['x-content-type-options'],'nosniff');
 assert.equal(securityHeaders['referrer-policy'],'strict-origin-when-cross-origin');
 assert.match(securityHeaders['permissions-policy'],/camera=\(\)/);
 assert.match(securityHeaders['permissions-policy'],/microphone=\(\)/);
 assert.match(securityHeaders['permissions-policy'],/geolocation=\(\)/);
});

test('security headers preserve response status, body and existing headers',async()=>{
 const response=await withSecurityHeaders(new Response('kept',{status:418,headers:{'x-test':'yes','content-type':'text/plain'}}));
 assert.equal(response.status,418);
 assert.equal(await response.text(),'kept');
 assert.equal(response.headers.get('x-test'),'yes');
 assert.equal(response.headers.get('content-type'),'text/plain');
 assert.equal(response.headers.get('x-frame-options'),'DENY');
 assert.match(response.headers.get('content-security-policy'),/frame-ancestors 'none'/);
});
