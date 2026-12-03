import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const filename='qa/deploy/passkey-safe-maintenance.mjs';
const result=await build({entryPoints:['qa/passkey-maintenance-entry.js'],bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,metafile:true,outfile:filename});
assert.deepEqual(Object.keys(result.metafile.inputs).sort(),['qa/passkey-maintenance-entry.js','worker/security.js']);
const artifact=await readFile(filename);
const {default:worker}=await import('../'+filename+'?validation='+Date.now());
const env=new Proxy({},{get(){throw Error('Maintenance must not read credentials, storage or bindings');}});
const paths=['/api/account/login','/__preview/account/login','/__preview/account/recovery','/api/account/passkeys/auth/options','/api/account'];
for(const path of paths){const response=await worker.fetch(new Request('https://maintenance-fixture.invalid'+path,{method:'POST'}),env,{});assert.equal(response.status,503);assert.equal(response.headers.get('set-cookie'),null);assert.equal(response.headers.get('retry-after'),'300');}
const manifest={file:'passkey-safe-maintenance.mjs',bytes:artifact.length,sha256:createHash('sha256').update(artifact).digest('hex'),packagedChecks:paths.length,scope:'Fail-closed maintenance only. No legacy password handler, DB/binding access, cookie clearing, migrations or provider calls. Not a main-preview promotion approval.',deployed:false};
await writeFile('qa/deploy/passkey-maintenance-manifest.json',JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest));
