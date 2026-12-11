import assert from 'node:assert/strict';
import {explicitVersionMetadata} from './full-baseline-version-metadata.mjs';
import {hash,database,schemaSHA256} from './career-main-schema-guard.mjs';
export function careerMainVersionForm({record,modules,manifestRequest,bindings,schemaVerified,configuration,completionToken}){
 assert.equal(record.kind,'protected-career-sync-inactive-candidate');assert.equal(record.target.databaseId,database);assert.equal(record.schemaSHA256,schemaSHA256);assert.equal(schemaVerified,true);
 assert.equal(hash(JSON.stringify(manifestRequest)),record.manifestSHA256);assert.equal(Object.keys(manifestRequest.manifest).length,64);
 assert.deepEqual(Object.keys(modules).sort(),['career-api.mjs','index.mjs','protected-core.mjs']);
 for(const [n,b]of Object.entries(modules)){assert.equal(b.length,record.modules[n].bytes);assert.equal(hash(b),record.modules[n].sha256);}
 const expected={ACCOUNT_MODE:'plain_text',ASSETS:'assets',DB:'d1',EMAIL_RECOVERY_ENABLED:'secret_text',EMAIL_RECOVERY_FROM:'secret_text',PLUS_BILLING_ENABLED:'plain_text',PLUS_MERCHANT_READY:'plain_text',PLUS_OWNER_EMAILS:'plain_text',PREVIEW_LOGIN_LIMITER:'ratelimit',PREVIEW_OWNER_EMAIL:'plain_text',PREVIEW_OWNER_ID:'plain_text',PREVIEW_OWNER_NAME:'plain_text',PREVIEW_PASSWORD:'secret_text',PREVIEW_SESSION_SECRET:'secret_text',RESEND_API_KEY:'secret_text'};
 assert.equal(bindings.length,15);assert.deepEqual(bindings.map(x=>x.name).sort(),Object.keys(expected).sort());for(const b of bindings)assert.equal(b.type,expected[b.name]);
 const byName=new Map(bindings.map(x=>[x.name,x]));assert.equal(byName.get('DB').id??byName.get('DB').database_id,database);assert.equal(byName.get('ACCOUNT_MODE').text,'multi');
 for(const n of ['PLUS_BILLING_ENABLED','PLUS_MERCHANT_READY'])assert.equal(byName.get(n).text,'false');
 assert.equal(byName.get('PREVIEW_LOGIN_LIMITER').namespace_id,'76030191');assert.deepEqual(byName.get('PREVIEW_LOGIN_LIMITER').simple,{limit:5,period:60});
 const metadata=explicitVersionMetadata({configuration,bindings,completionToken,role:'candidate'});metadata.main_module='index.mjs';metadata.annotations['workers/message']='PhysioSidekick career preference sync: inactive candidate';
 metadata.bindings.push({name:'CAREER_PREFERENCE_SYNC',type:'plain_text',text:'true'});
 const form=new FormData();form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}),'metadata.json');for(const [name,bytes]of Object.entries(modules))form.append(name,new Blob([bytes],{type:'application/javascript+module'}),name);return form;
}
