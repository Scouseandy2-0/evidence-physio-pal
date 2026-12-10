// Offline only. A form is not staging/promotion permission or provider proof.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {explicitVersionMetadata} from './full-baseline-version-metadata.mjs';
const pin=()=>JSON.parse(readFileSync(new URL('../release/integrated-feature-release-2026-12-10.json',import.meta.url)));
const hash=b=>createHash('sha256').update(b).digest('hex');
export function integratedVersionForm({moduleBytes,manifestRequest,...input}){
 const record=pin();
 assert.ok(input.role==='candidate'||input.role==='rollback');
 assert.ok(Buffer.isBuffer(moduleBytes));
 assert.equal(hash(moduleBytes),input.role==='candidate'?record.candidateSHA256:record.rollbackSHA256);
 assert.equal(hash(JSON.stringify(manifestRequest)),record.manifestSHA256);
 assert.equal(Object.keys(manifestRequest.manifest).length,64);
 const bindings=new Map(input.bindings.map(b=>[b.name,b]));
 for(const [name,type]of Object.entries({ASSETS:'assets',DB:'d1',PREVIEW_LOGIN_LIMITER:'ratelimit',PREVIEW_PASSWORD:'secret_text',PREVIEW_SESSION_SECRET:'secret_text',ACCOUNT_MODE:'plain_text',PLUS_BILLING_ENABLED:'plain_text',PLUS_MERCHANT_READY:'plain_text'}))assert.equal(bindings.get(name)?.type,type,'Required protected binding '+name);
 assert.equal(bindings.get('DB').id??bindings.get('DB').database_id,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd');
 assert.equal(bindings.get('ACCOUNT_MODE').text,'multi');
 for(const name of ['PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY'])assert.equal(bindings.get(name).text,'false');
 for(const name of ['ACCOUNT_PASSWORD_UPGRADE','OPENALEX_PILOT','CROSSREF_DOI_STATUS','DOI_WORKSPACE','LIBRARY_PREFERENCE_SYNC','LEARNING_PREFERENCE_SYNC'])assert.ok(!bindings.has(name)||bindings.get(name).text==='false','Optional pilot must stay off');
 const metadata=explicitVersionMetadata(input);
 metadata.annotations['workers/message']='PhysioSidekick integrated feature release 2026-12-10: '+input.role;
 assert.ok(!Object.hasOwn(metadata,'keep_assets'));
 const form=new FormData();
 form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
 form.append(metadata.main_module,new Blob([moduleBytes],{type:'application/javascript+module'}),metadata.main_module);
 return form;
}
