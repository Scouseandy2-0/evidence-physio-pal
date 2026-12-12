// Offline flags-off derivative. Six academic-export assets only; preserve sealed R3.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {gzipSync as gzip,gunzipSync} from 'node:zlib';
import {gzipSync} from 'fflate';
import {digest,verifyDependencies} from './prepare-integrated-feature-release.mjs';
import {premiumOverlayLocation} from './prepare-premium-refinement-release.mjs';
assert.equal(process.version,'v24.22.3');assert.equal(process.argv.length,4,'SEALED_R3 NEW_OUTPUT');
const [base,out]=process.argv.slice(2).map(p=>resolve(p)),parentSHA='3cfef8a1c11f859f8a6dee4fa0ea65f4bcae081b5029820c0db43ff1a76ac057';
const parentBytes=await readFile(join(base,'release.json'));assert.equal(digest(parentBytes),parentSHA);
const parent=JSON.parse(parentBytes),proof=JSON.parse(await readFile('qa/evidence/premium-pagination-successor-r3-prepared-2026-12-12.json'));
assert.equal(Object.keys(proof.files).length,144);for(const [path,sha]of Object.entries(proof.files))assert.equal(digest(await readFile(join(base,path))),sha,'Parent drift: '+path);
assert.equal(execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim(),'','Save source before packaging');
const assets=['app.js','help.js','references.js','styles.css','portfolio-exports.js','export-third-party.txt'];
const changedSources=[...assets.filter(p=>!['portfolio-exports.js','export-third-party.txt'].includes(p)).map(p=>'web/'+p),'src/portfolio-exports.js','src/academic-fonts.js','docs/liberation-font-license.txt','scripts/export-notices.mjs','scripts/prepare-academic-reference-successor.mjs'];
for(const [path,sha]of Object.entries(parent.sourceSHA256))if(!changedSources.includes(path))assert.equal(digest(await readFile(path)),sha,'Unreviewed source delta: '+path);
const bundled=await build({entryPoints:['src/portfolio-exports.js'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof'});
const renderer=Buffer.from(bundled.outputFiles[0].contents);assert.deepEqual(renderer,await readFile('web/portfolio-exports.js'),'Build review files from this exact renderer');
const original=await readFile(join(base,'candidate/protected-core.mjs')),text=original.toString(),{start,end,packed}=premiumOverlayLocation(text),next={...packed};assert.equal(Object.keys(packed).length,38);
const changes={};for(const name of assets){const bytes=name==='portfolio-exports.js'?renderer:await readFile('web/'+name),path='/'+name;assert.ok(Object.hasOwn(packed,path));const type=name.endsWith('.css')?'text/css':name.endsWith('.txt')?'text/plain':'text/javascript';next[path]=[type,Buffer.from(gzipSync(bytes,{level:9,mtime:0})).toString('base64')];assert.notDeepEqual(next[path],packed[path],name+' did not change');changes[path]={type,bytes:bytes.length,sha256:digest(bytes)};}
for(const path of Object.keys(packed))if(!Object.hasOwn(changes,path))assert.deepEqual(next[path],packed[path]);
const encoded=JSON.stringify(Object.fromEntries(Object.entries(next).sort(([a],[b])=>a<b?-1:a>b?1:0))),core=Buffer.from(text.slice(0,start)+encoded+text.slice(end));
assert.equal(core.toString().slice(0,start)+text.slice(start,end)+core.toString().slice(start+encoded.length),text,'Non-overlay bytes changed');
const gzipModuleBytes=gzip(core).length+Object.entries(parent.variants.candidate.modules).filter(([p])=>p!=='protected-core.mjs').reduce((n,[,s])=>n+s.bytes,0);assert.ok(gzipModuleBytes<3*1024*1024,'Free tier compressed module limit');
await mkdir(out,{mode:0o700});for(const dir of ['candidate','rollback','candidate-assets','full-assets'])await cp(join(base,dir),join(out,dir),{recursive:true,errorOnExist:true,force:false});
await writeFile(join(out,'candidate/protected-core.mjs'),core);for(const name of assets)await writeFile(join(out,'candidate-assets',name),gunzipSync(Buffer.from(next['/'+name][1],'base64'),{maxOutputLength:8*1024*1024}));
const manifest=await readFile(join(base,'manifest-plan.json'));await writeFile(join(out,'manifest-plan.json'),manifest);assert.equal(digest(JSON.stringify(JSON.parse(manifest).requestBody)),parent.manifestSHA256);
const record=structuredClone(parent);record.source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();record.parentReleaseRecordSHA256=parentSHA;record.academicReferenceRefinement=true;
record.deltaScope='Only effective app.js, help.js, references.js, styles.css, portfolio-exports.js and font/export notices change. All backing assets, other overlays, authentication/API modules and complete rollback retained from R3.';
record.integratedRegression=JSON.parse(await readFile('qa/evidence/academic-integrated-final-2026-12-12.json'));assert.equal(record.integratedRegression.exitCode,0);assert.equal(record.integratedRegression.counts.fail,0);assert.equal(record.integratedRegression.testFiles,183);
for(const path of changedSources.filter(p=>p!=='scripts/prepare-academic-reference-successor.mjs'))assert.deepEqual(await readFile(path),execFileSync('git',['show',record.integratedRegression.source+':sidekick/'+path],{maxBuffer:16*1024*1024}),'Changed application input after regression: '+path);
for(const p of changedSources)record.sourceSHA256[p]=digest(await readFile(p));
for(const [path,spec]of Object.entries(changes)){record.overlays[path]=spec;record.effectiveCandidate[path]={bytes:spec.bytes,sha256:spec.sha256};}
record.variants.candidate.modules['protected-core.mjs']={bytes:core.length,sha256:digest(core)};record.compressedModuleUpperBoundBytes=gzipModuleBytes;
record.dependencies=await verifyDependencies(join(out,'candidate-assets'),JSON.parse(manifest).requestBody.manifest);
record.localVerified=false;record.hostedVerified=false;record.stagingAllowed=false;record.promotionAllowed=false;record.nativeAcademicFormattingAccepted=false;
for(const role of ['candidate','rollback']){for(const [file,spec]of Object.entries(record.variants[role].modules))assert.equal(digest(await readFile(join(out,role,file))),spec.sha256);await build({entryPoints:[join(out,role,'index.mjs')],bundle:true,write:false,platform:'browser',format:'esm',target:'es2022',external:['node:crypto'],logLevel:'silent'});}
assert.deepEqual(record.variants.rollback,parent.variants.rollback);assert.deepEqual(record.backing,parent.backing);
await writeFile(join(out,'release.json'),JSON.stringify(record,null,2)+'\n');console.log(JSON.stringify({source:record.source,releaseSHA256:digest(await readFile(join(out,'release.json'))),gzipModuleBytes,overlays:38,backingUnchanged:68,hostedVerified:false}));
