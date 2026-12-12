// Offline, pinned three-asset follow-up to sealed R4. No application/auth rebuild.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,cp} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {build} from 'esbuild';
import {gzipSync as gzip} from 'node:zlib';
import {gzipSync} from 'fflate';
import {digest,verifyDependencies} from './prepare-integrated-feature-release.mjs';
import {premiumOverlayLocation} from './prepare-premium-refinement-release.mjs';
assert.equal(process.version,'v24.22.3');assert.equal(process.argv.length,4,'SEALED_R4 NEW_OUTPUT');
const [base,out]=process.argv.slice(2).map(p=>resolve(p)),parentPin='59df0e4f5731a98f65f27a683ce6796b433a55b4bed572dc2e1f1eaf03f1378a';
const bytes=await readFile(join(base,'release.json'));assert.equal(digest(bytes),parentPin);const parent=JSON.parse(bytes),proof=JSON.parse(await readFile('qa/evidence/premium-academic-successor-r4-prepared-2026-12-12.json'));
assert.equal(Object.keys(proof.files).length,144);for(const [path,sha]of Object.entries(proof.files))assert.equal(digest(await readFile(join(base,path))),sha,'R4 drift: '+path);
assert.equal(execFileSync('git',['status','--porcelain','--untracked-files=no'],{encoding:'utf8'}).trim(),'');
const changed=['web/references.js','web/help.js','src/portfolio-exports.js'],regression=JSON.parse(await readFile('qa/evidence/academic-audit-focused-2026-12-12.json'));assert.deepEqual(regression.counts,{tests:31,pass:31,fail:0,skipped:0});
for(const p of changed)assert.deepEqual(await readFile(p),execFileSync('git',['show',regression.source+':sidekick/'+p],{maxBuffer:16*1024*1024}),'Changed tested input: '+p);
for(const [p,sha]of Object.entries(parent.sourceSHA256))if(!changed.includes(p))assert.equal(digest(await readFile(p)),sha,'Unreviewed source drift: '+p);
const built=await build({entryPoints:['src/portfolio-exports.js'],bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof'}),renderer=Buffer.from(built.outputFiles[0].contents);assert.deepEqual(renderer,await readFile('web/portfolio-exports.js'));
const assets={'/references.js':await readFile('web/references.js'),'/help.js':await readFile('web/help.js'),'/portfolio-exports.js':renderer},original=await readFile(join(base,'candidate/protected-core.mjs')),text=original.toString(),{start,end,packed}=premiumOverlayLocation(text),next={...packed};assert.equal(Object.keys(packed).length,38);
for(const [p,b]of Object.entries(assets)){next[p]=['text/javascript',Buffer.from(gzipSync(b,{level:9,mtime:0})).toString('base64')];assert.notDeepEqual(next[p],packed[p]);}
for(const p of Object.keys(packed))if(!Object.hasOwn(assets,p))assert.deepEqual(next[p],packed[p]);
const encoded=JSON.stringify(Object.fromEntries(Object.entries(next).sort(([a],[b])=>a<b?-1:a>b?1:0))),core=Buffer.from(text.slice(0,start)+encoded+text.slice(end));assert.equal(core.toString().slice(0,start)+text.slice(start,end)+core.toString().slice(start+encoded.length),text,'Non-overlay change');
const bound=gzip(core).length+Object.entries(parent.variants.candidate.modules).filter(([p])=>p!=='protected-core.mjs').reduce((n,[,s])=>n+s.bytes,0);assert.ok(bound<3*1024*1024,'Existing Free limit');
await mkdir(out,{mode:0o700});for(const p of ['candidate','rollback','candidate-assets','full-assets'])await cp(join(base,p),join(out,p),{recursive:true,errorOnExist:true,force:false});
await writeFile(join(out,'candidate/protected-core.mjs'),core);for(const [p,b]of Object.entries(assets))await writeFile(join(out,'candidate-assets',p),b);await cp(join(base,'manifest-plan.json'),join(out,'manifest-plan.json'),{force:false,errorOnExist:true});
const record=structuredClone(parent);record.source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();record.parentReleaseRecordSHA256=parentPin;record.academicAuditFollowup=true;record.deltaScope='Only effective references.js, portfolio-exports.js and help.js change. All 68 backing assets, other 35 overlays, authentication/API bytes and complete compatible rollback remain R4-identical.';
record.parentIntegratedRegression=record.integratedRegression;delete record.integratedRegression;record.focusedRegression=regression;record.fullIntegratedSourceRerun=false;record.compressedModuleUpperBoundBytes=bound;
for(const [p,b]of Object.entries(assets)){record.overlays[p]={type:'text/javascript',bytes:b.length,sha256:digest(b)};record.effectiveCandidate[p]={bytes:b.length,sha256:digest(b)};}
for(const p of [...changed,'scripts/prepare-academic-audit-successor.mjs'])record.sourceSHA256[p]=digest(await readFile(p));record.variants.candidate.modules['protected-core.mjs']={bytes:core.length,sha256:digest(core)};
record.dependencies=await verifyDependencies(join(out,'candidate-assets'),JSON.parse(await readFile(join(out,'manifest-plan.json'))).requestBody.manifest);record.localVerified=false;record.hostedVerified=false;record.stagingAllowed=false;record.promotionAllowed=false;record.nativeAcademicFormattingAccepted=false;
assert.deepEqual(record.backing,parent.backing);assert.deepEqual(record.variants.rollback,parent.variants.rollback);
for(const role of ['candidate','rollback']){for(const [p,s]of Object.entries(record.variants[role].modules))assert.equal(digest(await readFile(join(out,role,p))),s.sha256);await build({entryPoints:[join(out,role,'index.mjs')],bundle:true,write:false,platform:'browser',format:'esm',target:'es2022',external:['node:crypto'],logLevel:'silent'});}
await writeFile(join(out,'release.json'),JSON.stringify(record,null,2)+'\n');console.log(JSON.stringify({source:record.source,releaseSHA256:digest(await readFile(join(out,'release.json'))),compressedModuleUpperBoundBytes:bound,freeLimitBytes:3*1024*1024,backingUnchanged:68,otherOverlaysUnchanged:35,hostedVerified:false}));
