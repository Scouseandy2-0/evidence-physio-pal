// Read-only source-delta inventory for an operator. Never use this report as
// release approval or as a substitute for exact artifact and hosted checks.
import {execFileSync,spawnSync} from 'node:child_process';
import {realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const checkout=fileURLToPath(new URL('../../',import.meta.url));
const sha=/^[a-f0-9]{40}$/;
const fail=code=>{throw new Error(code);};
const categories=[
 'schema','account-and-recovery','billing-and-notices','deployment-and-packaging','worker-api',
 'compiled-browser-source','app-assets','local-test-and-ci','documentation','unclassified'
];
const runtime=new Set(categories.slice(0,7).concat('unclassified'));
const knownRisk=category=>runtime.has(category)&&category!=='app-assets';
export function categoryFor(path){
 if(path.startsWith('sidekick/drizzle/')||path.startsWith('sidekick/db/'))return 'schema';
 if(/^sidekick\/(?:preview\/|worker\/(?:accounts|account-identifiers|password-kdf|passkeys?|sms-recovery|security|request-origin|passkey-)[^/]*\.js$|web\/passkey-client\.js$)/.test(path))return 'account-and-recovery';
 if(/^sidekick\/worker\/(?:billing|membership)[^/]*\.js$/.test(path)||/^sidekick\/web\/(?:plans|trial)\.js$/.test(path))return 'billing-and-notices';
 if(/^sidekick\/(?:release\/|ops\/|\.openai\/|qa\/deploy\/|scripts\/(?:build|deploy|bootstrap|prepare-protected|protected-)[^/]*$|wrangler[^/]*$|package(?:-lock)?\.json$)/.test(path))return 'deployment-and-packaging';
 if(path.startsWith('sidekick/worker/'))return 'worker-api';
 if(path.startsWith('sidekick/src/'))return 'compiled-browser-source';
 if(path.startsWith('sidekick/web/'))return 'app-assets';
 if(/^\.github\/workflows\//.test(path)||/^sidekick\/(?:qa\/|tests\/|scripts\/(?:audit|check|verify|review)-)/.test(path))return 'local-test-and-ci';
 if(/^sidekick\/docs\//.test(path)||/^(?:sidekick\/)?[A-Za-z0-9_.-]+\.md$/.test(path))return 'documentation';
 return 'unclassified';
}

export function parseNameStatus(text){
 if(text==='')return [];
 if(typeof text!=='string'||!text.endsWith('\0'))fail('INCOMPLETE_GIT_DIFF');
 const parts=text.slice(0,-1).split('\0');
 const validPath=p=>typeof p==='string'&&p.length>0&&!p.startsWith('/')&&!p.split('/').some(x=>!x||x==='.'||x==='..')&&!/[\u0000-\u001f\u007f]/.test(p);
 const out=[];
 for(let i=0;i<parts.length;){
  const status=parts[i++];
  const paired=/^[RC](?:[0-9]|[0-9]{2}|100)$/.test(status);
  if(!paired&&!/^[ADMT]$/.test(status))fail('UNSUPPORTED_GIT_CHANGE_KIND');
  const before=parts[i++];
  if(!validPath(before))fail('UNSAFE_OR_MISSING_PATH');
  if(!paired){out.push({status,path:before});continue;}
  const after=parts[i++];
  if(!validPath(after)||before===after)fail('UNSAFE_OR_MISSING_PATH');
  out.push({status,path:after,from:before});
 }
 return out;
}

export function summarizeDelta(records){
 const groups=new Map();
 const pathsByCategory=new Map();
 for(const record of records){
  const paths=(record.from?[record.from,record.path]:[record.path]);
  for(const category of new Set(paths.map(categoryFor))){
   if(!groups.has(category))groups.set(category,[]);
   if(!pathsByCategory.has(category))pathsByCategory.set(category,new Set());
   groups.get(category).push(record);
   for(const path of paths)if(categoryFor(path)===category)pathsByCategory.get(category).add(path);
  }
 }
 const touched=categories.filter(category=>groups.has(category));
 const reviewReasons=touched.filter(knownRisk);
 const surface=touched.filter(category=>runtime.has(category));
 const assets=[...(pathsByCategory.get('app-assets')??[])].sort();
 const pairedReview=assets.length>0&&reviewReasons.length>0;
 const assessment=!surface.length?'no-runtime-file-changes':reviewReasons.length?
  (pairedReview?'paired-or-broader-review-required':'non-asset-review-required'):'asset-only-paths-not-artifact-verified';
 const namedAssetOnly=!reviewReasons.length&&assets.length===1?assets[0]:null;
 return {assessment,namedAssetOnly,pairedReview,reviewReasons,changedRecords:records.length,
  groups:touched.map(category=>({category,changes:groups.get(category)})),releaseApproved:false,hostedChecksPerformed:false};
}

const localGitOptions={cwd:checkout,encoding:'utf8',
 env:{...process.env,GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0'},stdio:['ignore','pipe','ignore'],maxBuffer:4*1024*1024};
export function previewSourceDelta(base,next,{run=(args)=>execFileSync('git',args,localGitOptions)}={}){
 if(!sha.test(base??'')||!sha.test(next??'')||base===next)fail('TWO_DISTINCT_FULL_COMMIT_IDS_REQUIRED');
 try{
  for(const commit of [base,next])if(run(['cat-file','-t',commit]).trim()!=='commit')fail('COMMIT_OBJECT_REQUIRED');
  const records=parseNameStatus(run(['diff','--no-ext-diff','--no-textconv','--name-status','-z','--find-renames',base,next,'--']));
  return {base,next,...summarizeDelta(records)};
 }catch(error){if(/^[A-Z_]+$/.test(error?.message??''))throw error;fail('LOCAL_COMMIT_DIFF_UNAVAILABLE');}
}

// Keep tree/path scope separate from direction. A shallow clone can prove
// ancestry it can see, but lack of a path there does not prove divergence.
export function previewDeltaOrientation(base,next,{run=args=>spawnSync('git',args,localGitOptions)}={}){
 if(!sha.test(base??'')||!sha.test(next??'')||base===next)fail('TWO_DISTINCT_FULL_COMMIT_IDS_REQUIRED');
 const forward=run(['merge-base','--is-ancestor',base,next]);
 if(forward.status===0)return 'forward-ancestry-confirmed';
 if(forward.status!==1)fail('LOCAL_COMMIT_ANCESTRY_UNAVAILABLE');
 const reverse=run(['merge-base','--is-ancestor',next,base]);
 if(reverse.status===0)return 'reversed-ancestry-confirmed';
 if(reverse.status!==1)fail('LOCAL_COMMIT_ANCESTRY_UNAVAILABLE');
 const shallow=run(['rev-parse','--is-shallow-repository']);
 const state=shallow.stdout?.trim();
 if(shallow.status!==0||!['true','false'].includes(state))fail('LOCAL_COMMIT_ANCESTRY_UNAVAILABLE');
 return state==='true'?'ancestry-unknown-in-shallow-checkout':'diverged-or-unrelated-history';
}
export function previewReleaseDelta(base,next,options={}){
 const report=previewSourceDelta(base,next,options);
 const ancestry=previewDeltaOrientation(base,next,{run:options.ancestryRunner});
 // Preserve the inventory, but don't imply a forward candidate for a
 // backward or insufficiently evidenced comparison.
 return {...report,ancestry,baseIsAncestor:ancestry==='forward-ancestry-confirmed'};
}

const invokedDirectly=()=>{try{return !!process.argv[1]&&realpathSync(process.argv[1])===fileURLToPath(import.meta.url);}catch{return false;}};
if(invokedDirectly()){
 try{
  if(process.argv.length!==4)fail('TWO_DISTINCT_FULL_COMMIT_IDS_REQUIRED');
  console.log(JSON.stringify(previewReleaseDelta(process.argv[2],process.argv[3]),null,2));
 }catch(error){
  process.exitCode=1;
  console.error('STOP: '+error.message);
 }
}
