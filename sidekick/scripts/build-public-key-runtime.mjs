// Build a QA-only passkey feasibility probe. Never a preview app release.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
await mkdir('qa/deploy',{recursive:true});
const built=await build({metafile:true,entryPoints:['qa/public-key-ticket-entry.js'],bundle:true,format:'esm',platform:'browser',target:'es2022',external:['node:crypto'],minify:true,outfile:'qa/deploy/public-key-qa.mjs'});
const dependencyNames=new Set(Object.keys(built.metafile.inputs).filter(x=>x.includes('/node_modules/')).map(x=>{const tail=x.split('/node_modules/').at(-1).split('/');return tail[0].startsWith('@')?tail.slice(0,2).join('/'):tail[0];}));
const notices=[];
for(const name of [...dependencyNames].sort()){
 const folder='qa/passkey-runtime/node_modules/'+name;
 const pkg=JSON.parse(await readFile(folder+'/package.json','utf8'));
 const files=(await readdir(folder)).filter(x=>/^(licen[cs]e|copying|notice)(\.|$)/i.test(x)).sort();
 notices.push(name+' '+pkg.version+' — '+String(pkg.license||'See package licence')+'\n'+(await Promise.all(files.map(x=>readFile(folder+'/'+x,'utf8')))).join('\n'));
}
await writeFile('qa/deploy/public-key-THIRD-PARTY-NOTICES.txt',notices.join('\n\n====================\n\n').replace(/\r\n/g,'\n')+'\n');
const bytes=await readFile('qa/deploy/public-key-qa.mjs');if(gzipSync(bytes).length>=3*1024*1024)throw Error('Worker size gate');
const manifest={file:'public-key-qa.mjs',bytes:bytes.length,gzipBytes:gzipSync(bytes).length,sha256:createHash('sha256').update(bytes).digest('hex'),library:'@simplewebauthn/server 14.1.0',fixtureSha256:createHash('sha256').update(await readFile('qa/passkey-runtime/fixture.json')).digest('hex'),scope:'QA-only synthetic public-key registration/assertion verification feasibility. No real passkey enrollment or account access. Main preview untouched.'};
await writeFile('qa/deploy/public-key-manifest.json',JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(manifest));
