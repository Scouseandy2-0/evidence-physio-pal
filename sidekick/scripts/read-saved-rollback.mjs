// GET-only diagnostic for an already saved rollback. No clipboard or Cloudflare writes.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,existsSync} from 'node:fs';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';
import {incumbent,inspectMainReadback} from './read-main-scoped-promotion-preflight.mjs';
const prefix=process.argv[2];
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
if(process.argv.length!==3||!/^[a-f0-9]{8}$/.test(prefix??'')){
 console.error('ROLLBACK CHECK STOP: Invalid version prefix.');process.exit(1);
}
const dir=mkdtempSync(join(tmpdir(),'sidekick-settings-'));
const env={...process.env,CLOUDFLARE_ACCOUNT_ID:'671951196d158c64338d275cbf853653',
 WRANGLER_LOG_PATH:join(dir,'wrangler.log'),WRANGLER_SEND_METRICS:'false',NO_COLOR:'1'};
for(const k of ['CLOUDFLARE_API_TOKEN','CLOUDFLARE_API_KEY','CLOUDFLARE_EMAIL','CF_API_TOKEN','CF_API_KEY','CF_EMAIL','CF_ACCOUNT_ID']) delete env[k];
let step='deployment status';
const get=(...args)=>{
 const j=JSON.parse(execFileSync('npx',['--yes','wrangler@4.169.1',...args,'--name','physiosidekick-preview','--json'],
  {cwd:homedir(),env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:90000,maxBuffer:2097152}));
 return j.result??j;
};
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
const same=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
try {
 const active=get('deployments','status');
 step='active version settings';
 const base=get('versions','view',incumbent);
 inspectMainReadback(active,base);
 step='saved version list';
 const rows=get('versions','list');
 const matches=rows.filter(x=>uuid.test(x.id??'')&&x.id.startsWith(prefix+'-'));
 if(matches.length!==1) throw Error();
 const id=matches[0].id;
 step='saved rollback settings';
 const ver=get('versions','view',id);
 if(ver.id!==id||!Array.isArray(ver.resources?.bindings)||!ver.resources?.script_runtime) throw Error();
 const shape=x=>x.type==='secret_text'||x.type==='secret_key'?{name:x.name,type:x.type}:x;
 const map=v=>new Map(v.resources.bindings.map(x=>[x.name,shape(x)]));
 const a=map(base),b=map(ver);
 if(a.size!==base.resources.bindings.length||b.size!==ver.resources.bindings.length) throw Error();
 const keys=[...new Set([...a.keys(),...b.keys()])];
 const diffs=keys.filter(k=>!same(a.get(k),b.get(k))).map(k=>/^[A-Z_][A-Z0-9_]{0,63}$/.test(k)?k:'other');
 const saved=existsSync(join(tmpdir(),'sidekick-private-qa.k1tGv9Tl','main-inactive-2026-12-06','verified-rollback.json'));
 console.log('ROLLBACK CHECK: '+JSON.stringify({active100:true,saved:id,
  expectedOrder:rows.at(-1)?.id===id&&rows.at(-2)?.id===incumbent,bindingDifferences:diffs,
  runtimeMatches:same(base.resources.script_runtime,ver.resources.script_runtime),
  versionPreviewEnabled:ver.metadata?.hasPreview===true||ver.metadata?.has_preview===true,
  localRollbackReceiptExists:saved}));
} catch { console.log('ROLLBACK CHECK STOP: '+step+'. No changes made.');process.exitCode=1; }
finally { rmSync(dir,{recursive:true,force:true}); }
