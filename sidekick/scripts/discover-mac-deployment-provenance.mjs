// Read-only Mac discovery: no network, provider login, archive extraction,
// SQL, browser stores, token files, raw logs, or home paths in the output.
import {opendir,lstat,open,realpath} from 'node:fs/promises';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
import {homedir,tmpdir} from 'node:os';
import {join,basename} from 'node:path';
import {pathToFileURL} from 'node:url';

const sha=/^[0-9a-f]{64}$/i,commit=/^[0-9a-f]{40}$/i;
const version=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const fixedWorker='physiosidekick-preview';
const limit=96;
const acceptedAssetNames=new Set([
 'account.js','anatomy-catalog.js','anatomy-catalog.json','anatomy-coverage.md','anatomy-details.js','anatomy-inventory.js',
 'anatomy-parts.tsv','anatomy-practice.js','anatomy-source-license.txt','anatomy-third-party.txt','anatomy-upstream-attribution.md',
 'anatomy-upstream-manifest.json','anatomy-upstream-provenance.md','anatomy-viewer.js','anatomy.js','app.js','appraisal.js',
 'backup.js','cancellation.html','content.js','edit-drafts.js','export-third-party.txt','help.js','icon-180.png','icon-192.png',
 'icon-512.png','icon.svg','index.html','learning-documents.js','learning-library.js','learning-packs.js','lifecycle-saves.js',
 'manifest.webmanifest','muscles-catalog.js','muscles-manifest.json','muscles-source-license.txt','muscles-upstream-attribution.md',
 'muscles-upstream-code-license.txt','muscles-upstream-provenance.md','muscles.glb','navigation-diagnostics.js','paper-details.js',
 'plans.js','portfolio-exports.js','portfolio.js','privacy.html','readiness.js','reading.js','regional-anatomy.js','research.js',
 'skeleton.glb','storage.html','student-units.js','study.js','styles.css','support.html','sync.js','tab-navigation.js','teaching.js',
 'terms.html','trial.js','workspace-data.js','workspace-search.js','passkey-client.js','passkey-client.css','owner-account.js',
 'account-security.js','_headers','_redirects'
 ]);
const assetPath=value=>{
 if(typeof value!=='string')return null;
 const n=value.replace(/^(?:\/|web\/|assets\/)/,'');
 return acceptedAssetNames.has(n)?'/'+n:null;
};
const reportableTextFiles=['deployment.txt','deployments-before.json','deployments-after.json','wrangler.log','deploy.log',
 'asset-manifest.json','assets-manifest.json','wrangler-asset-manifest.json','upload-manifest.json','manifest.json'];
const dirsOK=/^(?:physiosidekick(?:[ _.-].{0,70})?|evidence-physio-pal(?:[ _.-].{0,70})?|sidekick(?:-private-qa|-device|-main|-release|-build|-preview)(?:[ _.-].{0,65})?)$/i;
const projectChild=/^(?:repo|source|sidekick|dist-preview|build|output|web|assets|release|deploy|deployment|logs|artifacts|rehearsal)$/i;
const backupId=/^2026120[1-6]T\d{6}Z-([0-9a-f]{7,12})$/;
const offsetLogs=/^wrangler-2026-12-0[1-6](?:[_T.-][0-9_ZT.-]{1,32})?\.log$/i;
const trunc={directories:false,files:false,logBytes:false};
const present=async(path,type)=>{
 try{const s=await lstat(path);return !s.isSymbolicLink()&&(type==='dir'?s.isDirectory():s.isFile());}catch{return false;}
};
async function entries(path,n=1400){
 const a=[];
 if(!await present(path,'dir'))return a;
 try{
  const d=await opendir(path);
  for await(const x of d){
   if(a.length>=n){trunc.directories=true;break;}
   if(!x.isSymbolicLink())a.push(x);
  }
 }catch{}
 return a.sort((x,y)=>x.name.localeCompare(y.name));
}
async function bytes(path,max,kind){
 if(!await present(path,'file'))return null;
 let f;
 try{
  f=await open(path,constants.O_RDONLY|constants.O_NONBLOCK|constants.O_NOFOLLOW);
  const s=await f.stat();
  if(!s.isFile()||s.size<=0)return null;
  if(s.size>max){if(kind==='log')trunc.logBytes=true;else trunc.files=true;return null;}
  const b=await f.readFile();return b.length<=max&&b.length===s.size?b:null;
 }catch{return null;}finally{await f?.close();}
}
const json=text=>{try{return JSON.parse(text);}catch{return null;}};

export function extractManifest(raw){
 const map=raw?.manifest??raw?.assets??raw;
 if(!map||typeof map!=='object'||Array.isArray(map))return null;
 const assets={};let unrecognised=0;
 for(const [p,x] of Object.entries(map)){
  const name=assetPath(p);
  const hash=x?.sha256??x?.hash, count=x?.size??x?.bytes;
  if(typeof hash!=='string'||!(/^[a-f0-9]{32}$/i.test(hash)||sha.test(hash))||
   !Number.isSafeInteger(count)||count<0||count>100000000)continue;
  if(!name){unrecognised++;continue;}
  if(Object.hasOwn(assets,name))return null;
  assets[name]={hash:hash.toLowerCase(),bytes:count};
 }
 if(Object.keys(assets).length<2)return null;
 return {assets:Object.fromEntries(Object.entries(assets).sort()),unrecognisedAssetCount:unrecognised};
}
function balancedObject(text,start){
 let depth=0,quoted=false,escaped=false;
 for(let i=start;i<text.length;i++){
  const c=text[i];
  if(quoted){
   if(escaped){escaped=false;continue;}
   if(c==='\\'){escaped=true;continue;}
   if(c==='"')quoted=false;
   continue;
  }
  if(c==='"')quoted=true;
  else if(c==='{')depth++;
  else if(c==='}'&&--depth===0)return json(text.slice(start,i+1));
 }
 return null;
}
export function extractLog(raw,{allowTargetReceipt=false}={}){
 // Eligibility is only for the known Worker/receipt. Never emit a source line.
 if(!allowTargetReceipt&&!raw.includes(fixedWorker))return null;
 const text=raw.replace(/\x1b\[[\d;]*[A-Za-z]/g,'');
 const sourceCommits=new Set(),versionIds=new Set(),assets=new Set(),inventoryCounts=new Set();
 let sawUploadSession=false,sawExplicitRetention=false;
 const loggedManifests=[];
 // Pinned Wrangler emits a JSON INIT for API requests. Recover only the
 // body.manifest shape inside the exact main asset-upload-session POST.
 // Never expose any other field from INIT (headers, tokens, etc.).
 const requestMarker=/-- START CF API REQUEST:\s*POST\s+[^\s]+\/workers\/scripts\/physiosidekick-preview\/assets-upload-session(?=[?\s]|$)/gi;
 for(const hit of text.matchAll(requestMarker)){
  const end=text.indexOf('-- END CF API REQUEST',hit.index+hit[0].length);
  if(end<0||end-hit.index>210000)continue;
  const block=text.slice(hit.index,end);
  const from=block.indexOf('INIT:');
  if(from<0)continue;
  const start=block.indexOf('{',from);
  if(start<0)continue;
  const init=balancedObject(block,start);
  const body=typeof init?.body==='string'?json(init.body):init?.body;
  const m=body?.manifest&&extractManifest(body);
  if(m&&loggedManifests.length<6)loggedManifests.push(m);
 }

 for(const line of text.split(/\r?\n/)){
  if(line.length>8192)continue;
  const source=line.match(/\bProtected preview source ([0-9a-f]{40})\b/i)?.[1];
  if(source&&commit.test(source))sourceCommits.add(source.toLowerCase());
  const id=line.match(/^\s*(?:Current Version ID|Worker Version ID|Version ID)\s*:\s*([0-9a-f-]{36})\s*$/i)?.[1];
  if(id&&version.test(id))versionIds.add(id.toLowerCase());
  if(line.includes('/workers/scripts/'+fixedWorker+'/assets-upload-session'))sawUploadSession=true;
  if(/^\s*"?keep_assets"?\s*:\s*true[,\s]*$/.test(line))sawExplicitRetention=true;
  const count=line.match(/(?:Found|Read)\s+(\d{1,5})\s+files?\s+(?:in|from)\s+the\s+assets directory/i)?.[1];
  if(count)inventoryCounts.add(Number(count));
  const match=line.match(/^\s*(?:\+|-)\s+(\/[a-zA-Z0-9_.-]+)\s*$/)?.[1]??line.match(/^\s*(?:Uploading|Uploaded|✨)\s+(\/[a-zA-Z0-9_.-]+)\s*$/)?.[1]??line.match(/^\s*(\/[a-zA-Z0-9_.-]+)\s*$/)?.[1];
  const p=assetPath(match);if(p)assets.add(p);
 }
 if(!assets.size&&!sourceCommits.size&&!versionIds.size&&!inventoryCounts.size&&!sawUploadSession&&!sawExplicitRetention)return null;
 return {sourceCommits:[...sourceCommits].slice(0,24),versionIds:[...versionIds].slice(0,24),listedAssetPaths:[...assets].sort(),
  inventoryCounts:[...inventoryCounts].sort((a,b)=>a-b),sawUploadSession,sawExplicitRetention,loggedManifests};
}

function deployments(raw){
 const rows=Array.isArray(raw)?raw:raw?.deployments??raw?.result?.deployments??(Array.isArray(raw?.result)?raw.result:[]);
 if(!Array.isArray(rows))return [];
 return rows.slice(0,40).flatMap(row=>{
  if(!version.test(row?.id??'')||!Array.isArray(row?.versions))return [];
  const used=row.versions.filter(v=>version.test(v?.version_id??'')&&Number.isFinite(v?.percentage)&&v.percentage>=0&&v.percentage<=100)
   .map(({version_id,percentage})=>({versionId:version_id,percentage}));
  if(!used.length||used.length!==row.versions.length)return [];
  const iso=/^2026-12-0[1-6]T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;
  return [{deploymentId:row.id,at:iso.test(row.created_on??'')?row.created_on:undefined,versions:used}];
 });
}
async function sourceHead(root){
 // Read only conventional Git HEAD and matching ref, never .git/config.
 const dir=join(root,'.git');if(!await present(dir,'dir'))return undefined;
 const head=(await bytes(join(dir,'HEAD'),512))?.toString().trim();
 if(commit.test(head??''))return head;
 const ref=head?.match(/^ref: (refs\/heads\/[a-zA-Z0-9_/-]{1,140})$/)?.[1];
 const value=ref?(await bytes(join(dir,ref),512))?.toString().trim():null;
 return commit.test(value??'')?value:undefined;
}
export async function discover(home,temp){
 const out={schema:'physiosidekick-deployment-provenance-v1',readOnly:true,
  completeLiveInventoryProved:false,builds:[],receipts:[],manifests:[],archiveCandidates:[],wrangler:[]};
 const roots=[join(home,'Documents'),join(home,'Desktop'),join(home,'Downloads'),temp];
 const candidates=new Map(), seen=new Set(), processed=new Set(), logs=[];
 function add(p,kind,depth=0){if(candidates.size>=limit){trunc.directories=true;return;}if(!candidates.has(p))candidates.set(p,{kind,depth});}
 for(const r of roots)for(const e of await entries(r)){
  if(e.isDirectory()&&dirsOK.test(e.name))add(join(r,e.name),e.name==='PhysioSidekick-Backups'?'backup-root':'app-tree');
  if(e.isFile()&&/^physiosidekick[ _.-].{0,80}(?:release|build|upload|deploy)[ _.-]?.{0,28}\.(?:zip|tgz|tar\.gz)$/i.test(e.name))
   out.archiveCandidates.push({kind:'named-application-release-archive',contentsRead:false});
 }
 // The documented backups include private D1 and recovery files.
 // Inspect only these exact, non-data receipt names.
 const backup=join(home,'Documents','PhysioSidekick-Backups');add(backup,'backup-root');
 const codex=join(home,'Documents','Codex');
 for(const e of await entries(codex,300)){
  if(!e.isDirectory())continue;
  const d=join(codex,e.name);
  if(dirsOK.test(e.name))add(d,'app-tree');
  if(/^2026-12-0[1-6]$/.test(e.name))for(const x of await entries(d,200))if(x.isDirectory()&&dirsOK.test(x.name))add(join(d,x.name),'app-tree');
 }
 for(const [p,{kind,depth}] of candidates){
  if(seen.has(p)||depth>5)continue;seen.add(p);
  if(kind==='backup-root'){
   for(const e of await entries(p))if(e.isDirectory()&&backupId.test(e.name))add(join(p,e.name),'backup-receipt',1);
   continue;
  }
  if(basename(p)==='web'||basename(p)==='assets'){
   const entriesHere=await entries(p,300);
   if(entriesHere.filter(x=>x.isFile()&&acceptedAssetNames.has(x.name)).length>=4&&out.builds.length<12){
    const files={};let unknown=0;
    for(const a of entriesHere){
     if(!a.isFile()||!acceptedAssetNames.has(a.name)){unknown++;continue;}
     const b=await bytes(join(p,a.name),30*1024*1024);
     if(b)files['/'+a.name]={sha256:createHash('sha256').update(b).digest('hex'),bytes:b.length};else unknown++;
    }
    const head=await sourceHead(join(p,'..'))??await sourceHead(join(p,'..','..'));
    out.builds.push({kind:'local-build-directory',sourceHead:head,files,unknownOrSkippedEntries:unknown});
   }
  }
  for(const n of reportableTextFiles){
   const f=join(p,n);if(processed.has(f))continue;processed.add(f);
   if(kind==='backup-receipt'&&!['deployment.txt','deployments-before.json','deployments-after.json',
    'asset-manifest.json','assets-manifest.json','wrangler-asset-manifest.json','upload-manifest.json'].includes(n))continue;
   if((n==='manifest.json')&&kind!=='app-tree')continue;
   const b=await bytes(f,n.endsWith('.json')?3*1024*1024:5*1024*1024,'log');
   if(!b)continue;
   const s=b.toString('utf8');
   if(n.startsWith('deployments-')){
    const d=deployments(json(s));if(d.length&&out.receipts.length<30)out.receipts.push({kind:'deployment-history',records:d,receiptId:kind==='backup-receipt'?basename(p):undefined});
   }else if(n.endsWith('.json')){
    const m=extractManifest(json(s));if(m&&out.manifests.length<16)out.manifests.push({kind:'local-manifest',...m});
   }else{
    const hit=extractLog(s,{allowTargetReceipt:n==='deployment.txt'&&kind==='backup-receipt'});
    if(hit&&out.receipts.length<30)out.receipts.push({kind:'sanitised-deployment-text',receiptId:kind==='backup-receipt'?basename(p):undefined,...hit});
   }
  }
  if(kind==='backup-receipt')continue;
  for(const x of await entries(p,350))if(x.isDirectory()&&(projectChild.test(x.name)||dirsOK.test(x.name)))add(join(p,x.name),'app-tree',depth+1);
 }
 for(const root of [join(home,'.wrangler','logs'),join(home,'.config','.wrangler','logs'),
  join(home,'Library','Preferences','.wrangler','logs'),join(home,'Library','Application Support','.wrangler','logs'),
  join(home,'Library','Logs','Wrangler')]){
   for(const e of await entries(root))if(e.isFile()&&offsetLogs.test(e.name))logs.push(join(root,e.name));
 }
 for(const f of logs.slice(0,60)){
  const b=await bytes(f,6*1024*1024,'log');
  const hit=b&&extractLog(b.toString('utf8'));
  if(hit&&out.wrangler.length<22)out.wrangler.push({kind:'sanitised-wrangler-debug',...hit});
 }
 if(logs.length>60)trunc.files=true;
 out.archiveCandidates=out.archiveCandidates.slice(0,12);
 out.scanLimitsReached=trunc;
 return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(await realpath(process.argv[1]).catch(()=>process.argv[1])).href){
 try{
  if(process.argv.length!==2)throw Error();
  console.log(JSON.stringify(await discover(homedir(),tmpdir())));
 }catch{
  // A path, raw error object, or environment variable is never printed.
  console.error('STOP: local deployment evidence could not be discovered. No files changed.');
  process.exitCode=1;
 }
}
