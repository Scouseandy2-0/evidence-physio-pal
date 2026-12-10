// QA-only byte audit. This diagnostic route and its bearer never go to main.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

export const branding=new Set(['/manifest.webmanifest','/icon.svg','/icon-180.png','/icon-192.png','/icon-512.png']);
export const rawPrefix='/__qa/baseline';
export const mappedAssetPath=path=>path==='/index.html'?'/':path.endsWith('.html')?path.slice(0,-5):path;
export async function checkFullAssetBaseline(dir,send=req=>fetch(req,{signal:AbortSignal.timeout(15000)}),{expectedFiles=63}={}){
 const {host,token}=JSON.parse(await readFile(join(dir,'client.json'),'utf8'));
 const {files}=JSON.parse(await readFile(join(dir,'full-baseline.json'),'utf8'));
 assert.match(host,/^https:\/\/physiosidekick-research-qa-[a-f0-9]{16}\.theconfidentphysio\.workers\.dev$/);
 assert.match(token,/^[A-Za-z0-9_-]{43}$/);
 const get=(path,bearer,method='GET')=>send(new Request(host+path,{method,redirect:'manual',
  headers:bearer?{'x-sidekick-qa':token,accept:'application/json'}:{accept:'application/json'}}));
 const rows=Object.entries(files);
 assert.ok([63,64].includes(expectedFiles));
 assert.equal(rows.length,expectedFiles);
 for(const [path,{sha256,bytes}] of rows){
  const asset=mappedAssetPath(path);
  assert.equal((await get(asset,false)).status,404,'outer gate: '+path);
  assert.equal((await get(rawPrefix+path,false)).status,404,'raw gate: '+path);
  const gated=await get(asset,true);
  assert.equal(gated.status,branding.has(path)?200:401,'app gate: '+path);
  if(branding.has(path))await gated.body?.cancel();
  const response=await get(rawPrefix+path,true);
  assert.equal(response.status,200,'bound asset: '+path);
  const data=Buffer.from(await response.arrayBuffer());
  assert.equal(data.length,bytes,'length: '+path);
  assert.equal(createHash('sha256').update(data).digest('hex'),sha256,'digest: '+path);
 }
 for(const [alias,asset] of [['/favicon.ico','/icon.svg'],['/apple-touch-icon.png','/icon-180.png'],['/apple-touch-icon-precomposed.png','/icon-180.png']]){
  assert.equal((await get(alias,false)).status,404);
  const icon=await get(alias,true);
  assert.equal(icon.status,200);
  assert.equal(createHash('sha256').update(Buffer.from(await icon.arrayBuffer())).digest('hex'),files[asset].sha256);
 }
 assert.equal((await get(rawPrefix+'/not-in-the-release.js',true)).status,404);
 return 'BASELINE PASSED: '+expectedFiles+' backing asset hashes, outer gate and app gate.';
}
