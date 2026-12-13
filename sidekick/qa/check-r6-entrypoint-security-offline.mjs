import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,copyFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';
import {verifyWranglerPin,verifyWranglerDependencies,childEnvironment} from '../scripts/r6-cloudflare-readonly-preflight.mjs';
const checks=[],failures=[];const check=(name,fn)=>{try{fn();checks.push(name);}catch{failures.push(name);}};
const temp=mkdtempSync(join(tmpdir(),'psk-entrypoint-'));
try{
 const root=join(temp,'node_modules'),p=join(root,'wrangler');mkdirSync(join(p,'wrangler-dist'),{recursive:true});mkdirSync(join(p,'bin'));
 const vendor=resolve(process.argv[2]);
 for(const n of ['package.json','bin/wrangler.js','wrangler-dist/cli.js'])copyFileSync(join(vendor,n),join(p,n));
 check('Official metadata/entrypoint/full CLI/auth fingerprints pass without code loading',()=>assert.equal(verifyWranglerPin(p),join(p,'bin/wrangler.js')));
 check('Altered executed bin refused even when reviewed CLI is intact',()=>{writeFileSync(join(p,'bin/wrangler.js'),'throw Error("PRIVATE_SENTINEL")');assert.throws(()=>verifyWranglerPin(p),/ENTRYPOINT_MISMATCH/);});copyFileSync(join(vendor,'bin/wrangler.js'),join(p,'bin/wrangler.js'));
 check('Altered package metadata refused even with same version',()=>{const v=JSON.parse(readFileSync(join(p,'package.json')));v.main='unreviewed.cjs';writeFileSync(join(p,'package.json'),JSON.stringify(v));assert.throws(()=>verifyWranglerPin(p),/PACKAGE_METADATA_MISMATCH/);});copyFileSync(join(vendor,'package.json'),join(p,'package.json'));
 const versions={cloudflare:'5.2.0',undici:'7.30.2',esbuild:'0.28.2',miniflare:'5.20261127.1-beta',workerd:'1.20261127.1'};
 const paths={};for(const[name,version]of Object.entries(versions)){const dir=join(root,name);mkdirSync(dir);writeFileSync(join(dir,'package.json'),JSON.stringify({name,version}));writeFileSync(join(dir,'index.js'),'throw Error("EXTERNAL_CODE_MUST_NOT_LOAD")');paths[name]=join(dir,'index.js');}
 check('All five startup dependency versions/resolution checked without requiring code',()=>assert.equal(verifyWranglerDependencies(p,n=>paths[n]),true));
 check('Wrong startup dependency version stops',()=>{writeFileSync(join(root,'undici/package.json'),JSON.stringify({name:'undici',version:'0.0.0'}));assert.throws(()=>verifyWranglerDependencies(p,n=>paths[n]));});writeFileSync(join(root,'undici/package.json'),JSON.stringify({name:'undici',version:versions.undici}));
 const outside=join(temp,'outside');mkdirSync(outside);writeFileSync(join(outside,'index.js'),'throw Error("MUST_NOT_LOAD")');writeFileSync(join(outside,'package.json'),JSON.stringify({name:'cloudflare',version:versions.cloudflare}));
 check('Resolution outside selected cache rejected',()=>assert.throws(()=>verifyWranglerDependencies(p,n=>n==='cloudflare'?join(outside,'index.js'):paths[n])));
 const link=join(root,'linked');symlinkSync(outside,link,'dir');check('Symlink escape rejected',()=>assert.throws(()=>verifyWranglerDependencies(p,n=>n==='cloudflare'?join(link,'index.js'):paths[n])));
 check('Missing required dependency stops; no install or runtime require',()=>assert.throws(()=>verifyWranglerDependencies(p,()=>{throw Error('PRIVATE_SENTINEL');})));
 check('New Node/loader/TLS aliases rejected by main wrapper too',()=>{for(const key of ['NODE_DEBUG','NODE_COMPILE_CACHE','NODE_ICU_DATA','DYLD_INSERT_LIBRARIES','LD_PRELOAD','OPENSSL_CONF','OPENSSL_MODULES','BASH_ENV','ENV'])assert.throws(()=>childEnvironment({[key]:'PRIVATE_SENTINEL'},'product-tokens','deployment_status'));});
}finally{rmSync(temp,{recursive:true,force:true});}
writeFileSync(process.argv[3],JSON.stringify({date:'2026-12-13',checks,passed:checks.length,failed:failures.length,skipped:0,failures,realWranglerInvoked:false,credentialsRead:false,cloudflareRequests:0,scope:'Startup version/resolution checks are not full byte-level dependency-tree attestation'},null,2)+'\n');console.log(JSON.stringify({passed:checks.length,failed:failures.length,failures}));if(failures.length)process.exitCode=1;
