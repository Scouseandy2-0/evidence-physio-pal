// Offline factory for the two exact release modules. Contains no Cloudflare client.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {staticRetentionMetadata} from './prepare-static-asset-retention.mjs';

const pin=JSON.parse(readFileSync(new URL('../release/full-asset-baseline-v1.json',import.meta.url),'utf8'));

export function explicitVersionMetadata({configuration,bindings,completionToken,role}){
 assert.ok(role==='candidate'||role==='rollback');
 assert.match(completionToken,/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
 assert.ok(completionToken.length<=16384);
 const {keep_assets,...metadata}=staticRetentionMetadata({
  configuration,bindings,mainModule:'index.js',annotation:'PhysioSidekick full asset baseline v1: '+role
 });
 assert.equal(keep_assets,true);
 return {...metadata,assets:{...metadata.assets,jwt:completionToken}};
}
export function explicitVersionForm({moduleBytes,...input}){
 assert.ok(Buffer.isBuffer(moduleBytes));
 const digest=createHash('sha256').update(moduleBytes).digest('hex');
 assert.equal(digest,input.role==='rollback'?pin.typedRollbackSHA256:pin.candidateSHA256);
 const metadata=explicitVersionMetadata(input);
 const form=new FormData();
 form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
 form.append(metadata.main_module,new Blob([moduleBytes],{type:'application/javascript+module'}),metadata.main_module);
 return form;
}
