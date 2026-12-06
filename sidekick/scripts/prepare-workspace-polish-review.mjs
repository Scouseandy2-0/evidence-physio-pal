// Verify and package the scoped source files for local review.
// This does not read account data or Cloudflare configuration, and is not a deployer.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';

const [destination,mode]=process.argv.slice(2);
const profiles={
 'workspace-polish':{assets:['app.js','portfolio.js','styles.css'],serverSources:[],qaSources:[]},
 'workspace-account-recovery':{assets:['app.js','help.js','portfolio.js','study.js','styles.css','support.html','sync.js'],serverSources:['billing.js'],qaSources:[]},
 'account-lifecycle':{assets:['app.js','backup.js','help.js','portfolio.js','study.js','styles.css','support.html','sync.js'],
   serverSources:['accounts.js','api.js','billing.js','membership.js','passkey-close.js','privacy.js'],
   qaSources:['run-hosted-billing-sandbox.mjs']},
 'billing-closure':{assets:['app.js','backup.js','help.js','plans.js','portfolio.js','study.js','styles.css','support.html','sync.js'],
   serverSources:['accounts.js','api.js','billing-closure.js','billing.js','membership.js','passkey-close.js','privacy.js'],
   qaSources:['run-hosted-billing-sandbox.mjs']},
 'visual-lifecycle':{assets:['app.js','backup.js','help.js','plans.js','portfolio.js','study.js','styles.css','support.html','sync.js'],
   serverSources:['accounts.js','api.js','billing-closure.js','billing.js','membership.js','passkey-close.js','privacy.js'],
   qaSources:['run-hosted-billing-sandbox.mjs']}
};
const profileName=mode==='--visual-lifecycle'?'visual-lifecycle':mode==='--billing-closure'?'billing-closure':mode==='--account-recovery'?'workspace-account-recovery':mode==='--account-lifecycle'?'account-lifecycle':'workspace-polish';
assert.ok(destination&&[undefined,'--account-recovery','--account-lifecycle','--billing-closure','--visual-lifecycle'].includes(mode)&&process.argv.length===(mode?4:3),
 'Supply a fresh output directory and optional --account-recovery, --account-lifecycle, --billing-closure or --visual-lifecycle.');
const profile=profiles[profileName],manifestName=profileName+'-review-2026-12-06.json';
const manifestBytes=await readFile(new URL('../release/'+manifestName,import.meta.url));
const manifest=JSON.parse(manifestBytes),verified=[];
assert.equal(manifest.deploymentAllowed,false);
for(const [field,dir,dest] of [['assets','web',''],['serverSources','worker','worker/'],['qaSources','scripts','scripts/']]){
 const entries=manifest[field]??{};
 assert.deepEqual(Object.keys(entries),profile[field]);
 for(const name of profile[field]){
  const bytes=await readFile(new URL('../'+dir+'/'+name,import.meta.url));
  const measured={sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length};
  assert.deepEqual(measured,entries[name],name+' does not match the reviewed source.');
  verified.push([dest+name,bytes]);
 }
}
const out=resolve(destination);
await mkdir(out,{mode:0o700});
if(profile.serverSources.length)await mkdir(join(out,'worker'),{mode:0o700});
if(profile.qaSources.length)await mkdir(join(out,'scripts'),{mode:0o700});
for(const [name,data] of [...verified,['manifest.json',manifestBytes]]){
 await writeFile(join(out,name),data,{mode:0o600,flag:'wx'});
}
console.log(`Verified ${profileName}: ${verified.length} source files. Local files only; no deployment.`);
