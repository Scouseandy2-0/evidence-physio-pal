import {build} from 'esbuild';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const recoveryOnly=process.argv.includes('--resume'),assisted=process.argv.includes('--assist'),stem=assisted?'passkey-assistance':recoveryOnly?'passkey-resume':'passkey-app';
const variantDefine={PHYSIOSIDEKICK_RECOVERY_RESUME_QA:recoveryOnly?'true':'false',PHYSIOSIDEKICK_ASSISTED_QA:assisted?'true':'false'};
const browser=await build({define:variantDefine,entryPoints:[assisted?'qa/passkey-assistance-client.js':recoveryOnly?'qa/passkey-resume-client.js':'qa/passkey-app-client.js'],bundle:true,platform:'browser',format:'iife',target:'es2022',minify:true,write:false,legalComments:'eof'});
const realClient=await build({entryPoints:['web/passkey-client.js'],bundle:true,platform:'browser',format:'iife',target:'es2022',minify:true,write:false,legalComments:'eof'});
await mkdir('qa/deploy',{recursive:true});
const built=await build({entryPoints:['qa/passkey-app-entry.js'],bundle:true,platform:'browser',format:'esm',target:'es2022',minify:true,metafile:true,loader:{'.sql':'text'},external:['node:crypto'],
  define:{...variantDefine,PHYSIOSIDEKICK_QA_APP_CLIENT:JSON.stringify(browser.outputFiles[0].text),PHYSIOSIDEKICK_PASSKEY_CLIENT:JSON.stringify(realClient.outputFiles[0].text)},outfile:'qa/deploy/'+stem+'-qa.mjs',legalComments:'eof'});
const names=new Set(Object.keys(built.metafile.inputs).filter(x=>x.includes('node_modules/')).map(x=>{const parts=x.split('node_modules/').at(-1).split('/');return parts[0].startsWith('@')?parts.slice(0,2).join('/'):parts[0];}));
// Include browser fixture and actual browser helper licences as well.
names.add('@simplewebauthn/browser');
const notices=[];for(const name of [...names].sort()){
  const folder='node_modules/'+name,pkg=JSON.parse(await readFile(folder+'/package.json','utf8'));
  const files=(await readdir(folder)).filter(x=>/^(licen[cs]e|copying|notice)(\.|$)/i.test(x));
  notices.push(name+' '+pkg.version+' — '+pkg.license+'\n'+(await Promise.all(files.map(f=>readFile(folder+'/'+f,'utf8')))).join('\n'));
}
await writeFile('qa/deploy/passkey-app-THIRD-PARTY-NOTICES.txt',notices.join('\n\n====================\n\n')+'\n');
const artifact=await readFile('qa/deploy/'+stem+'-qa.mjs');
if(gzipSync(artifact).length>=3*1024*1024)throw Error('Free Worker size exceeded');
const manifest={file:stem+'-qa.mjs',bytes:artifact.length,gzipBytes:gzipSync(artifact).length,sha256:createHash('sha256').update(artifact).digest('hex'),
  scope:'Existing disposable QA Worker/database ONLY; full preview routes and synthetic browser authenticator; not production acceptance.',forbiddenMainDatabase:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd',
  targetWorker:'physiosidekick-signin-qa-8762a559982e',targetDatabase:'4ba4483b-fd98-4b1b-84d6-269021c1d895',migrationsAdded:assisted?['0010','0011','0012']:['0010','0011'],migration0009Required:false,cronAdded:false};
await writeFile('qa/deploy/'+stem+'-manifest.json',JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest));
