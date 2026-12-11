// Offline multipart factory. No token loader, cloud client, upload or deploy.
import assert from 'node:assert/strict';
import {sha} from './prepare-career-sync-hosted.mjs';
import {explicitVersionMetadata} from './full-baseline-version-metadata.mjs';
export function nonAnatomyCoreVersionForm({record,role,modules,manifestRequest,...input}){
 assert.equal(record?.kind,'protected-nonanatomy-core-release');assert.equal(record.careerSyncForcedOff,true);
 assert.equal(record.rejectedRawAuthIncluded,false);assert.equal(record.schemaApplied,false);
 assert.ok(['candidate','rollback'].includes(role));assert.equal(sha(JSON.stringify(manifestRequest)),record.manifestSHA256);
 assert.equal(Object.keys(manifestRequest.manifest).length,64);
 const expected=record.variants[role];assert.equal(expected.mainModule,'index.mjs');
 assert.deepEqual(Object.keys(modules).sort(),['career-api.mjs','index.mjs','protected-core.mjs']);
 for(const [file,bytes]of Object.entries(modules)){assert.ok(Buffer.isBuffer(bytes));assert.equal(bytes.length,expected.modules[file].bytes);assert.equal(sha(bytes),expected.modules[file].sha256);}
 const bindings=new Map(input.bindings.map(b=>[b.name,b]));
 for(const [name,type]of Object.entries({ASSETS:'assets',DB:'d1',PREVIEW_LOGIN_LIMITER:'ratelimit',PREVIEW_PASSWORD:'secret_text',PREVIEW_SESSION_SECRET:'secret_text',ACCOUNT_MODE:'plain_text',PLUS_BILLING_ENABLED:'plain_text',PLUS_MERCHANT_READY:'plain_text'}))assert.equal(bindings.get(name)?.type,type);
 assert.equal(bindings.get('DB').id??bindings.get('DB').database_id,'c8e0f027-6af8-420a-891d-5a6bd80b1fbd');
 assert.equal(bindings.get('ACCOUNT_MODE').text,'multi');
 for(const name of ['PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY'])assert.equal(bindings.get(name).text,'false');
 for(const name of ['CAREER_PREFERENCE_SYNC','OPENALEX_PILOT','CROSSREF_DOI_STATUS','DOI_WORKSPACE','LIBRARY_PREFERENCE_SYNC','LEARNING_PREFERENCE_SYNC'])assert.ok(!bindings.has(name)||bindings.get(name).text==='false');
 assert.ok([...bindings.keys()].every(n=>!n.startsWith('QA_')),'Disposable credentials cannot enter a main form');
 const metadata=explicitVersionMetadata({...input,role});metadata.main_module='index.mjs';
 metadata.annotations['workers/message']='PhysioSidekick non-anatomy core: '+role;
 assert.ok(!Object.hasOwn(metadata,'keep_assets'));
 const form=new FormData();form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');
 for(const [file,bytes]of Object.entries(modules))form.append(file,new Blob([bytes],{type:'application/javascript+module'}),file);
 return form;
}
