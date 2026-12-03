// Bounded release of previously hosted-verified guards. Password-strength
// promotion remains blocked on Free-plan CPU acceptance; no KDF is downgraded.
import {build} from 'esbuild';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const guardBase='f427470a9e51e0e5502ef748a03c3eb1143c094a';
const originalBase='2d5a81a01efa0e7a1866a9ea1a2af284a698456b';
const wrapperBase='1aefe1107013509025165604a67fac08fa76ab77';
const release='2026-12-03-account-quota-guards';
const root=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024});
const temporary=await mkdtemp(join(tmpdir(),'sidekick-guard-build-'));
await mkdir('qa/deploy',{recursive:true});
async function sources(ref,folder){
 const paths=git('ls-tree','-r','--name-only',ref,'--','sidekick/worker','sidekick/preview','sidekick/web').trim().split('\n').filter(p=>p.endsWith('.js'));
 for(const path of paths){const target=join(folder,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,git('show',ref+':'+path));}
 return join(folder,'sidekick');
}
try{
 const guard=await sources(guardBase,join(temporary,'guards'));
 const original=await sources(originalBase,join(temporary,'original'));
 await writeFile(join(guard,'preview/entry.js'),git('show',wrapperBase+':sidekick/preview/entry.js'));
 const embedded={};
 for(const [path,type] of Object.entries({'/research.js':'text/javascript; charset=utf-8','/help.js':'text/javascript; charset=utf-8','/privacy.html':'text/html; charset=utf-8','/storage.html':'text/html; charset=utf-8','/support.html':'text/html; charset=utf-8'})){
  let body=git('show',guardBase+':sidekick/web'+path);
  if(path==='/help.js')body=body.replace(/appRelease = '[^']+'/,'appRelease = '+JSON.stringify(release).replaceAll('"',"'"));
  embedded[path]={type,body};
 }
 const options={bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,define:{PHYSIOSIDEKICK_EMBEDDED_ASSETS:JSON.stringify(embedded)}};
 await build({...options,entryPoints:[join(guard,'preview/entry.js')],outfile:'qa/deploy/preview-guard-candidate.mjs'});
 await build({...options,stdin:{resolveDir:guard,contents:`import preview from './preview/entry.js';import {withSecurityHeaders} from './worker/security.js';export default {fetch(request,env,ctx){const path=new URL(request.url).pathname;if(request.method==='POST'&&(path==='/api/account'||path.startsWith('/api/account/')||path.startsWith('/__preview/account/')))return withSecurityHeaders(Response.json({error:'Account changes are briefly paused for a storage upgrade. Existing saved work remains available.'},{status:503,headers:{'cache-control':'no-store, private','retry-after':'60','x-robots-tag':'noindex, nofollow'}}));return preview.fetch(request,env,ctx);}}`},outfile:'qa/deploy/preview-guard-maintenance.mjs'});
 await build({...options,define:{},entryPoints:[join(original,'preview/entry.js')],outfile:'qa/deploy/preview-guard-rollback.mjs'});
 const artifacts=[];
 for(const file of ['preview-guard-candidate.mjs','preview-guard-maintenance.mjs','preview-guard-rollback.mjs']){
  const bytes=await readFile('qa/deploy/'+file);
  if(bytes.includes(Buffer.from('scrypt-v1$'))||bytes.includes(Buffer.from('node:crypto')))throw Error('Unaccepted password KDF entered guard-only release');
  if(gzipSync(bytes).length>=3*1024*1024)throw Error('Worker size gate');
  artifacts.push({file,bytes:bytes.length,gzipBytes:gzipSync(bytes).length,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
 await writeFile('qa/deploy/guard-manifest.json',JSON.stringify({release,guardBase,originalBase,wrapperBase,artifacts,embeddedTextPaths:Object.keys(embedded),passwordAlgorithmChanged:false,requiredMigrations:['0007_account_login_budgets.sql','0008_publication_budgets.sql'],excludedMigration:'0009_password_rehash.sql',anatomyAssetsChanged:false,liveBillingEnabled:false},null,2)+'\n');
 console.log(JSON.stringify({release,artifacts}));
}finally{await rm(temporary,{recursive:true,force:true});}
