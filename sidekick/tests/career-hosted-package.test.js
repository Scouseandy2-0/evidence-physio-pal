import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareCareerPilot,patchCareerPilot,forbiddenDBs,assertApprovedCareerPilot} from '../scripts/prepare-career-sync-hosted.mjs';
import {prepareWorkspaceBrowserTrust} from '../scripts/workspace-browser-trust.mjs';
import {mkdtempSync,existsSync,readdirSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
test('career pilot refuses existing databases, main Worker names and unbounded lifetime before reading or writing files',async()=>{
 const base={sealed:'/does-not-exist',output:'/must-not-be-created',worker:'physiosidekick-career-qa-1234567890abcdef',dbId:'11111111-1111-4111-8111-111111111111'};
 for(const dbId of forbiddenDBs)await assert.rejects(prepareCareerPilot({...base,dbId}),{name:'AssertionError'});
 for(const worker of ['physiosidekick-preview','physiosidekick-career-qa','project-sherlock'])await assert.rejects(prepareCareerPilot({...base,worker}),{name:'AssertionError'});
 for(const cutoff of [Date.now()-1,Date.now()+7200000])await assert.rejects(prepareCareerPilot({...base,cutoff}),{name:'AssertionError'});
});
test('sealed source patch fails closed when exact reviewed function location is absent',()=>{
 assert.throws(()=>patchCareerPilot('export default {}',{}),/Sealed patch location changed/);
});
test('corrected hosted run refuses a different core before any hosted write',()=>{
 assert.throws(()=>assertApprovedCareerPilot({workerModuleSHA256:'0'.repeat(64)}),/Owner-approved corrected core mismatch/);
});
test('fresh executor NSS database is created for the existing platform CA and fully removed after use',{skip:!process.env.CODEX_PROXY_CERT},()=>{
 const root=mkdtempSync(join(tmpdir(),'sidekick-nss-fresh-')),databaseDirectory=join(root,'nssdb');
 try{
  assert.equal(existsSync(databaseDirectory),false);
  const release=prepareWorkspaceBrowserTrust(process.env,{databaseDirectory});
  assert.ok(readdirSync(databaseDirectory).includes('cert9.db'));
  release();assert.equal(existsSync(databaseDirectory),false);release();
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('a nonempty invalid NSS store is preserved rather than repaired or replaced',{skip:!process.env.CODEX_PROXY_CERT},()=>{
 const root=mkdtempSync(join(tmpdir(),'sidekick-nss-preserve-')),databaseDirectory=join(root,'nssdb');
 try{
  mkdirSync(databaseDirectory);writeFileSync(join(databaseDirectory,'preserve-evidence.txt'),'unchanged');
  assert.throws(()=>prepareWorkspaceBrowserTrust(process.env,{databaseDirectory}),/SEC_ERROR_BAD_DATABASE|Command failed/);
  assert.deepEqual(readdirSync(databaseDirectory),['preserve-evidence.txt']);
 }finally{rmSync(root,{recursive:true,force:true});}
});
