// Builds an app.js-only candidate without modifying the pinned auth runtime or
// Cloudflare. An operator must separately verify the current hosted version.
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {gzipSync} from 'node:zlib';
import {loadRehearsal,sha256} from './protected-preview-release.mjs';

const baseline='310cfe26e3931d79843e33d816405e3413bcb439';
const check=(ok,message)=>{if(!ok)throw Error(message);};
function apply(original,pairs){
 let text=original;
 for(const [from,to] of pairs){
  const at=text.indexOf(from);
  check(at>=0&&at===text.lastIndexOf(from),'NON_UNIQUE_OR_MISSING_BASELINE_ANCHOR');
  text=text.slice(0,at)+to+text.slice(at+from.length);
 }
 return text;
}
export function unifiedAnchors(diff){
 const hunks=[];let old,newer;
 for(const line of diff.split('\n')){
  if(line.startsWith('@@ ')){
   if(old)hunks.push([old.join('\n')+'\n',newer.join('\n')+'\n']);
   old=[];newer=[];continue;
  }
  if(!old||!line)continue;
  check(line!=='\\ No newline at end of file','RELEASE_FILES_REQUIRE_TRAILING_NEWLINE');
  check([' ','+','-'].includes(line[0]),'INVALID_UNIFIED_DIFF');
  if(line[0]!=='+')old.push(line.slice(1));
  if(line[0]!=='-')newer.push(line.slice(1));
 }
 if(old)hunks.push([old.join('\n')+'\n',newer.join('\n')+'\n']);
 return hunks;
}
const out=resolve('dist-appjs-candidate');
const incumbent=await loadRehearsal();
const config=await readFile('release/usability/patch-input.json','utf8');
const input=JSON.parse(config);
const past=execFileSync('git',['show',baseline+':sidekick/web/app.js'],{encoding:'utf8'});
const present=await readFile('web/app.js','utf8');
check(past.endsWith('\n')&&present.endsWith('\n'),'RELEASE_FILES_REQUIRE_TRAILING_NEWLINE');
const projected=apply(past,input.changes['/app.js']);
const folder=await mkdtemp(join(tmpdir(),'psk-release-hunks-'));
try{
 await writeFile(join(folder,'before.js'),projected);
 await writeFile(join(folder,'after.js'),present);
 let diff;
 try{diff=execFileSync('git',['diff','--no-index','--no-color','--no-ext-diff','-U3',join(folder,'before.js'),join(folder,'after.js')],{encoding:'utf8'});}
 catch(e){check(e.status===1,'DIFF_FAILED');diff=e.stdout;}
 const added=unifiedAnchors(diff);
 check(added.length>0&&added.length<=45,'UNEXPECTED_PATCH_COUNT');
 check(apply(projected,added)===present,'CANDIDATE_APP_BYTES_DO_NOT_MATCH');
 input.changes['/app.js'].push(...added);
 check(apply(past,input.changes['/app.js'])===present,'COMBINED_ASSET_PATCH_MISMATCH');
 const transformer=(await readFile('release/usability/overlay.mjs','utf8')).replace('export function usabilityAssets','function usabilityAssets');
 const suffix='\n;{\n'+transformer+'\nCq.fetch=usabilityAssets(Cq.fetch.bind(Cq),'+JSON.stringify(input)+');\n}\n';
 const backend=await readFile('qa/deploy/owner-transition-main.mjs');
 check(sha256(backend)===incumbent.manifest.backendSha256,'UNACCEPTED_BACKEND');
 const candidate=Buffer.concat([backend,Buffer.from(suffix)]);
 const compressed=gzipSync(candidate).length;
 check(compressed<3*1024*1024,'FREE_TIER_PACKAGE_TOO_LARGE');
 await mkdir(out,{mode:0o700});
 const receipt={scope:'app.js only; auth source and prior CSS and PDF patches unchanged',
  incumbentVersion:incumbent.manifest.accepted.version,incumbentSha256:sha256(incumbent.code),
  backendSha256:sha256(backend),candidateSha256:sha256(candidate),appSha256:sha256(present),
  addedAnchoredHunks:added.length,compressedBytes:compressed,hostedChanges:false};
 await writeFile(join(out,'index.mjs'),candidate,{flag:'wx',mode:0o600});
 await writeFile(join(out,'patch-input.json'),JSON.stringify(input,null,2)+'\n',{flag:'wx',mode:0o600});
 await writeFile(join(out,'local-receipt.json'),JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(JSON.stringify(receipt));
}finally{await rm(folder,{recursive:true,force:true});}
