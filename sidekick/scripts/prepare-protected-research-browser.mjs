// Local-only, scoped research browser overlay on the exact protected Worker.
// The deployed login and original asset responses always run first.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {build,transform} from 'esbuild';
import {incumbentResearchAssets,compareResearchAsset,decodeProtectedAsset} from './audit-protected-research-assets.mjs';
import {prepareProtectedResearchBackend} from './prepare-protected-research-backend.mjs';
import {sha256} from './protected-preview-release.mjs';

const conflictRe=/^<<<<<<< served\n([\s\S]*?)^=======\n([\s\S]*?)^>>>>>>> research\n/gm;
const expectedConflicts={'app.js':1,'research.js':1,'workspace-search.js':1,'appraisal.js':1,'learning-documents.js':2};
function once(src,before,after){
 assert.equal(src.split(before).length,2,'Scoped resolution anchor changed');
 return src.replace(before,after);
}
export async function reconcileResearchBrowserAssets(){
 const {files:old,exportBundle}=incumbentResearchAssets(),result={};
 for(const [name,bytes] of Object.entries(old)){
  const merge=compareResearchAsset(name,bytes);
  assert.equal(merge.conflicts,expectedConflicts[name]||0,'Unexpected conflicts in '+name);
  let detected=0;
  let text=merge.text.replace(conflictRe,(_h,served,incoming)=>{
   detected++;
   if(name==='app.js'){
    assert.match(incoming,/clearOpenAlexState\(\);/);
    assert.match(served,/teachingDurationDrafts\.clear\(\);editDrafts\.clear\(\);/);
    return '  clearOpenAlexState();\n'+served; // current protected build has no draftReviewFocus variable
   }
   if(name==='learning-documents.js'&&detected===1){
    assert.match(incoming,/appraisalSourceURL/);
    return once(served,'{appraisalFields,basisLabels}','{appraisalFields,basisLabels,appraisalSourceURL}');
   }
   if(name==='learning-documents.js'&&detected===2){
    assert.match(incoming,/paper=source=>\{const url=appraisalSourceURL/);
    return served.split('\n').filter(line=>!line.startsWith(' const paper=')).join('\n')
      +incoming.split('\n').filter(line=>line.startsWith(' const paper=')).join('\n')+'\n';
   }
   return incoming;
  });
  assert.equal(detected,merge.conflicts);
  if(name==='research.js'){
   // This isolated search module was reviewed against the served source. The
   // branch's vetted changes supersede the older parser and search response
   // logic, including inherited exact-ID, pagination and citation safeguards.
   // It has no login, application-shell or persistence dependencies.
   const current=await readFile('web/'+name,'utf8');
   assert.doesNotMatch(current,/^import\b/m);
   assert.match(current,/export const publicationWords/);
   assert.match(current,/const lostSearchPage/);
   text=current;
  }
  assert.doesNotMatch(text,/^<<<<<<<|^=======|^>>>>>>>/m);
  await transform(text,{format:'esm',loader:'js',target:'es2022'});
  result[name]=Buffer.from(text);
 }
 const exportBuild=await build({entryPoints:['src/portfolio-exports.js'],bundle:true,format:'esm',platform:'browser',
  target:'es2022',minify:true,legalComments:'eof',write:false,metafile:true,plugins:[{name:'reconciled-research-inputs',
    setup(builder){builder.onLoad({filter:/\/web\/[^/]+\.js$/},args=>{
      const name=args.path.split('/').at(-1);
      if(result[name])return {contents:result[name].toString(),loader:'js'};
    });}
 }]});
 assert.ok(Object.keys(exportBuild.metafile.inputs).some(p=>p==='web/portfolio.js'));
 assert.deepEqual(Object.keys(exportBuild.metafile.inputs).filter(p=>p.startsWith('web/')).sort(),
  ['web/appraisal.js','web/learning-documents.js','web/portfolio.js','web/research.js','web/teaching.js','web/workspace-search.js'].sort());
 result['portfolio-exports.js']=Buffer.from(exportBuild.outputFiles[0].contents);
 return {old,result,exportBundle};
}

// Reconstruct the already verified export from its exact earlier bundle and
// the accepted CPD overlay, using source and dependency versions pinned in Git.
export async function reconstructProtectedExport(){
 const ref='d8895d6f50eab9240c345f206e9a076b8ab1d6a4';
 const built=await build({entryPoints:['src/portfolio-exports.js'],bundle:true,format:'esm',
   platform:'browser',target:'es2022',minify:true,legalComments:'eof',write:false,
   plugins:[{name:'historical-export',setup(builder){builder.onLoad({filter:/\/(web|src)\/[^/]+\.js$/},args=>{
    if(args.path.includes('/node_modules/'))return;
    const p=args.path.split('/').slice(-2).join('/');
    return {contents:execFileSync('git',['show',ref+':sidekick/'+p],{encoding:'utf8'}),loader:'js'};
   });}}]});
 const appendix=await readFile('release/cpd-pair-2026-12-05/appendix.txt','utf8');
 const receipt=JSON.parse(await readFile('release/cpd-pair-2026-12-05/manifest.json','utf8'));
 assert.equal(sha256(appendix),receipt.appendixSha256);
 const marker='Cq.fetch=protectedCPDPair(Cq.fetch.bind(Cq),';
 assert.equal(appendix.split(marker).length,2);
 const policy=JSON.parse(appendix.slice(appendix.indexOf(marker)+marker.length,appendix.lastIndexOf(');')))['/portfolio-exports.js'];
 assert.equal(policy.before,receipt.assets['/portfolio-exports.js'].before);
 assert.equal(policy.after,receipt.assets['/portfolio-exports.js'].after);
 return decodeProtectedAsset(Buffer.from(built.outputFiles[0].contents),policy);
}
// Bounded local byte delta. Workerd runs the existing verified decoder,
// copying long common runs rather than inflating the whole 2 MB export twice.
function delta(old,bytes){
 const width=32,stride=16,dict=new Map(),parts=[];
 const header=(n)=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
 for(let i=0;i+width<=old.length;i+=stride){
   const v=old.toString('latin1',i,i+width);
   if(!dict.has(v))dict.set(v,i);
 }
 let pos=0,start=0;
 const literals=()=>{if(pos>start)parts.push(header(0x80000000+pos-start),bytes.subarray(start,pos));};
 while(pos+width<=bytes.length){
   const at=dict.get(bytes.toString('latin1',pos,pos+width));
   if(at===undefined){pos++;continue;}
   literals();
   let size=width;while(at+size<old.length&&pos+size<bytes.length&&old[at+size]===bytes[pos+size])size++;
   parts.push(header(size),header(at));pos+=size;start=pos;
 }
 pos=bytes.length;literals();
 return Buffer.concat(parts);
}

export async function prepareProtectedResearchBrowser(folder){
 await mkdir(folder,{mode:0o700});
 const backend=await prepareProtectedResearchBackend(join(folder,'backend'));
 const {old,result}=await reconcileResearchBrowserAssets();
 old['portfolio-exports.js']=await reconstructProtectedExport();
 // Use the existing checked overlay protocol for signed-in no-store JavaScript.
 // Literal-copy deltas remain compressed; no environment or auth code is added.
 const previous=Buffer.from((await readFile('release/ui-batch-2026-12-05/appendix.b64.txt','utf8')).trim(),'base64').toString();
 const start=previous.indexOf('function protectedUsabilityBatch'),end=previous.indexOf('\nCq.fetch=protectedUsabilityBatch');
 assert.ok(start>=0&&end>start);
 const transform=previous.slice(start,end).replaceAll('2026-12-05-workspace-research-cpd','2026-12-05-protected-research-browser');
 const policies={},assets={};
 const assetFolder=join(folder,'assets'), baselineFolder=join(folder,'incumbent-assets');
 await mkdir(assetFolder,{mode:0o700});await mkdir(baselineFolder,{mode:0o700});
 for(const [name,bytes] of Object.entries(result)){
  if(old[name]&&old[name].equals(bytes))continue;
  const before={sha:sha256(old[name]),size:old[name].length};
  assets[name]={before:before.sha,beforeBytes:before.size,after:sha256(bytes),afterBytes:bytes.length};
  policies['/'+name]={...assets[name],transfer:gzipSync(delta(old[name],bytes),{level:9,mtime:0}).toString('base64')};
  assert.deepEqual(decodeProtectedAsset(old[name],policies['/'+name]),bytes);
  await writeFile(join(baselineFolder,name),old[name],{flag:'wx',mode:0o600});
  await writeFile(join(assetFolder,name),bytes,{flag:'wx',mode:0o600});
 }
 const suffix='\n;{\n'+transform+'\nCq.fetch=protectedUsabilityBatch(Cq.fetch.bind(Cq),'+JSON.stringify(policies)+');\n}\n';
 const bundles={};
 for(const [out,base] of [['research-flags-off.mjs','backend-flags-off.mjs'],['DO-NOT-DEPLOY-research-active-fixture.mjs','DO-NOT-DEPLOY-active-local-fixture.mjs']]){
  const code=Buffer.concat([await readFile(join(folder,'backend',base)),Buffer.from(suffix)]);
  assert.ok(gzipSync(code).length<3*1024*1024,'Free Worker bundle size exceeded');
  await writeFile(join(folder,out),code,{flag:'wx',mode:0o600});
  assert.deepEqual(await readFile(join(folder,out)),code);
  bundles[out]={sha256:sha256(code),bytes:code.length,gzipBytes:gzipSync(code).length};
 }
 const receipt={scope:'local combined research artifact only',incumbent:backend.incumbentVersion,
  incumbentSha256:backend.incumbentSha256,assets,bundles,authPreserved:true,migrations:false,deploymentAllowed:false};
 await writeFile(join(folder,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
 return receipt;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 assert.equal(process.argv.length,3,'Specify a new private artifact directory');
 console.log(JSON.stringify(await prepareProtectedResearchBrowser(process.argv[2])));
}
