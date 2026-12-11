import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {runInNewContext} from 'node:vm';import {parseHTML} from 'linkedom';
import {normalizeEmail,cleanDisplayName,readCookie} from '../worker/account-identifiers.js';import * as original from '../worker/accounts.js';
import {verifySession} from '../preview/session-verifier.js';import {createSession} from '../preview/auth.js';import {verifyCleanOwnerRelease} from '../scripts/verify-clean-owner-release.mjs';
test('isolated identifiers and preview verification preserve accepted semantics',async()=>{
 for(const v of [null,' A@EXAMPLE.invalid ','invalid','a\u0000b',' A  B ','a'.repeat(255)]){assert.equal(normalizeEmail(v),original.normalizeEmail(v));assert.equal(cleanDisplayName(v),original.cleanDisplayName(v));}
 for(const cookie of ['', '__Host-psk_account=fictional; other=value','x=y; __Host-psk_account=a=b']){const request=new Request('https://example.invalid',{headers:{cookie}});assert.equal(readCookie(request),original.readCookie(request));}
 const secret='F'.repeat(43),token=await createSession(secret,1000,10000);assert.equal(await verifySession(secret,token,2000,10000),true);assert.equal(await verifySession(secret,token,12000,10000),false);assert.equal(await verifySession('X'.repeat(43),token,2000,10000),false);
});
test('normal account dialog receives safe passkey controls and status, without generating credentials',async()=>{
 const {document,window}=parseHTML('<html><body><div id="dialog"><div><button id="account-export">Export</button></div><h3>Close your account</h3><p>Closure help</p><button id="account-delete">Delete</button><h3>Invite a reviewer</h3><p>Invite help</p><form id="invite-form"></form><div id="invite-list"></div></div></body></html>');const calls=[];
 runInNewContext(await readFile('release/account-controls.js','utf8'),{document,MutationObserver:window.MutationObserver,fetch:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({passkeys:1,recoveryReady:true,passkeyOnly:false})};}});
 await new Promise(setImmediate);assert.equal(calls.length,1);assert.equal(calls[0].url,'/api/account/security-status');assert.equal(calls[0].options.method,undefined);
 const link=document.getElementById('account-passkeys');assert.equal(link.getAttribute('href'),'/owner-setup');assert.equal(link.target,'_blank');assert.match(link.rel,/noopener/);
 assert.match(document.getElementById('account-security-status').textContent,/Recovery code configured/);assert.equal(document.getElementById('account-delete').hidden,true);assert.equal(document.getElementById('invite-form').hidden,true);
 document.body.append(document.createElement('p'));await new Promise(setImmediate);assert.equal(calls.length,1);
});
test('selected owner release refuses source drift and leaves default source blocked',async()=>{
 const current=await verifyCleanOwnerRelease();
 assert.equal(current.prepared,false);
 // The dev-only selector security update also invalidates the old owner's
 // pinned dependency source. Preserve both refusals; do not re-pin that held
 // authentication release or weaken its production verifier.
 assert.deepEqual(current.errors,['SOURCE_DRIFT:package-lock.json','SOURCE_DRIFT:worker/passkey-close.js']);
 assert.equal(current.defaultSourcePromotionAllowed,false);
 const altered=await verifyCleanOwnerRelease((p,e)=>p==='release/account-controls.js'?'changed':readFile(p,e));assert.ok(altered.errors.some(x=>x.startsWith('SOURCE_DRIFT')));assert.equal(altered.defaultSourcePromotionAllowed,false);
});
test('owner security client starts without unavailable forms and only reads status',async()=>{
 const {passkeyPage}=await import('../worker/passkey-page.js'),{build}=await import('esbuild');const {document,window}=parseHTML(await passkeyPage({owner:true}).text());window.PublicKeyCredential=function(){};const calls=[];
 const client=await build({entryPoints:['web/passkey-client.js'],bundle:true,format:'iife',platform:'browser',write:false});
 runInNewContext(client.outputFiles[0].text,{document,window,console,fetch:async(url,options)=>{calls.push({url,method:options.method});return {ok:true,json:async()=>({mode:'legacy',level:'passkey',recoveryReady:true,credentials:[{id:'fictional-key',device_type:'multiDevice',created_at:1}]})};}});
 await new Promise(setImmediate);assert.equal(calls.length,1);assert.equal(calls[0].method,'GET');assert.match(document.getElementById('recovery-status').textContent,/configured/);assert.equal(document.getElementById('bootstrap').hidden,true);assert.equal(document.getElementById('invite'),null);assert.equal(document.getElementById('close-account'),null);assert.equal(document.querySelector('#credentials button').disabled,true);
});
