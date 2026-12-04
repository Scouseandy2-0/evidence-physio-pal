// Build TWO separately pinned artifacts; never modifies main config or deploys.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
const sha=data=>createHash('sha256').update(data).digest('hex');
if(sha(await readFile('release/baselines/guard.mjs'))!=='6ac337d9541af1185847f2785c2e5d755838a0c36cea85aea31cf20701553148')throw Error('Accepted guard integrity changed');
const client=await build({entryPoints:['web/passkey-client.js'],bundle:true,format:'iife',platform:'browser',target:'es2022',write:false,minify:true});
await mkdir('qa/deploy',{recursive:true});const artifacts=[],sourceInputs=new Set();
for(const [name,origin] of [['qa','https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev'],['main','https://physiosidekick-preview.theconfidentphysio.workers.dev']]){
 const file='owner-transition-'+name+'.mjs',ownerId=name==='main'?'preview-owner':'owner-transition-fixture-v2',inventoryClause=name==='main'?'':" AND id='owner-transition-fixture-v2'";
 const result=await build({metafile:true,entryPoints:['release/owner-entry.js'],bundle:true,minify:true,platform:'browser',format:'esm',target:'es2022',external:['node:crypto'],define:{OWNER_ACCOUNT_ENHANCEMENT:JSON.stringify(await readFile('release/account-controls.js','utf8')),OWNER_ACCOUNT_UI:'true',OWNER_TRANSITION_ORIGIN:JSON.stringify(origin),OWNER_TRANSITION_OWNER:JSON.stringify(ownerId),OWNER_TRANSITION_INVENTORY_SQL:JSON.stringify('SELECT count(*) n FROM accounts WHERE disabled_at IS NULL'+inventoryClause),PHYSIOSIDEKICK_PASSKEY_CLIENT:JSON.stringify(client.outputFiles[0].text)},plugins:[{name:'separate-owner-policy',setup(builder){builder.onResolve({filter:/passkey-policy\.js$/},()=>({path:resolve('release/owner-policy.js')}));builder.onLoad({filter:/worker\/passkeys\.js$/},async args=>({contents:await (async()=>{let text=await readFile(args.path,'utf8');const credentialWhere='WHERE c.id=? AND a.disabled_at IS NULL',activationWhere="AND mode='legacy' AND recovery_hash IS NOT NULL";if(text.split(credentialWhere).length!==2||text.split(activationWhere).length!==2)throw Error('Reviewed scope anchor changed');return text.replace(credentialWhere,"WHERE c.id=? AND c.account_id='"+ownerId+"' AND a.disabled_at IS NULL").replace(activationWhere,"AND (SELECT count(*) FROM accounts WHERE disabled_at IS NULL"+inventoryClause+")=1 AND mode='legacy' AND recovery_hash IS NOT NULL");})(),loader:'js'}));}}],outfile:'qa/deploy/'+file,legalComments:'eof'});
 for(const input of Object.keys(result.metafile.inputs))if(!input.includes('node_modules/'))sourceInputs.add(input);
 if(Object.keys(result.metafile.inputs).some(p=>/password-kdf|worker\/accounts\.js|preview\/auth\.js/.test(p)))throw Error('Unreviewed password/account source in owner release graph');
 let text=await readFile('qa/deploy/'+file,'utf8');const license=text.lastIndexOf('/*! Bundled license information:');if(license>=0)text=text.slice(0,license)+text.slice(license).replace(/[ \t]+$/gm,'');await writeFile('qa/deploy/'+file,text);
 const bytes=await readFile('qa/deploy/'+file);
 if(bytes.includes(Buffer.from('scrypt-v1$'))||bytes.includes(Buffer.from('N:32768'))||gzipSync(bytes).length>=3*1024*1024)throw Error('Unaccepted KDF or Worker size');
 artifacts.push({file,origin,ownerId,sha256:sha(bytes),bytes:bytes.length,gzipBytes:gzipSync(bytes).length});
}
await writeFile('qa/deploy/owner-transition-manifest.json',JSON.stringify({artifacts,guardBaseSha256:'6ac337d9541af1185847f2785c2e5d755838a0c36cea85aea31cf20701553148',requiredMigrations:['0010_passkey_candidate.sql','0011_passkey_recovery_resume.sql'],migration0009Required:false,assistedEnrollment:false,mainDeployed:false,hostedAcceptance:false,scope:'Owner-only optional transition candidate. Existing guard handles legacy access before explicit activation. No default source promotion or global account transition.'},null,2)+'\n');
console.log(JSON.stringify({built:artifacts.map(a=>({file:a.file,gzipBytes:a.gzipBytes})),mainDeployed:false}));

sourceInputs.add('release/account-controls.js');sourceInputs.add('scripts/build-owner-release.mjs');sourceInputs.add('package-lock.json');
const sources=[];for(const file of [...sourceInputs].sort())sources.push({file,sha256:sha(await readFile(file))});
await writeFile('release/owner-release-manifest.json',JSON.stringify({kind:'owner-only-free-release',sources,artifacts,forbiddenSourceModulesAbsent:true,guardBaseSha256:'6ac337d9541af1185847f2785c2e5d755838a0c36cea85aea31cf20701553148',target:{worker:'physiosidekick-preview',database:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd'},defaultSourcePromotionAllowed:false,credentialsReset:false,migrationsRequired:[],automaticDeployment:false},null,2)+'\n');
