import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {checkFullAssetBaseline,branding,mappedAssetPath} from '../scripts/check-full-asset-baseline-hosted.mjs';
import {verifyIntegratedPackage} from '../scripts/prepare-integrated-hosted-fixture.mjs';
const pkg=process.env.INTEGRATED_RELEASE_PACKAGE;
test('64-file verifier audits every backing byte and rejects a damaged response',async()=>{
 const record=await verifyIntegratedPackage(pkg),root=await mkdtemp(join(tmpdir(),'psk-64-'));
 try{
  await writeFile(join(root,'client.json'),JSON.stringify({host:'https://physiosidekick-research-qa-1122334455667788.theconfidentphysio.workers.dev',token:'a'.repeat(43)}));
  await writeFile(join(root,'full-baseline.json'),JSON.stringify({files:record.backing}));
  let damage=false,checks=0;
  const send=async req=>{
   const path=new URL(req.url).pathname,operator=req.headers.has('x-sidekick-qa');
   if(!operator)return new Response(null,{status:404});
   if(path.startsWith('/__qa/baseline/')){
    const name=path.slice('/__qa/baseline'.length);
    if(!record.backing[name])return new Response(null,{status:404});
    const bytes=await readFile(join(pkg,'full-assets',name));checks++;
    return new Response(damage&&name==='/career-pathways.js'?Buffer.from('damaged'):bytes);
   }
   const aliases={'/favicon.ico':'/icon.svg','/apple-touch-icon.png':'/icon-180.png','/apple-touch-icon-precomposed.png':'/icon-180.png'};
   if(aliases[path])return new Response(await readFile(join(pkg,'full-assets',aliases[path])));
   if(branding.has(path))return new Response(await readFile(join(pkg,'full-assets',path)));
   return new Response(null,{status:401});
  };
  assert.match(await checkFullAssetBaseline(root,send,{expectedFiles:64}),/64 backing/);assert.equal(checks,64);
  damage=true;await assert.rejects(checkFullAssetBaseline(root,send,{expectedFiles:64}));
  await assert.rejects(checkFullAssetBaseline(root,send)); // default old 63 gate cannot silently accept 64
 }finally{await rm(root,{recursive:true,force:true});}
});

test('browser transport honours the host proxy without exposing credentials in its server URL',async()=>{
 const {workspaceBrowserProxy}=await import('../scripts/check-integrated-hosted-journey.mjs');
 assert.deepEqual(workspaceBrowserProxy({HTTPS_PROXY:'http://qa-user:qa-pass@proxy.example.invalid:8080'}),{server:'http://proxy.example.invalid:8080',username:'qa-user',password:'qa-pass'});
 assert.equal(workspaceBrowserProxy({}),undefined);
 assert.throws(()=>workspaceBrowserProxy({HTTPS_PROXY:'file:///tmp/invalid'}));
});
