// Rebuild from locked pdfmake sources, not its vendored webpack artifact.
// CVE-2026-151173: exact upstream backport to PDFKit 0.21.0 browser module.
// Review: https://github.com/foliojs/pdfkit/commit/67807fc509e739c0d8397ee5928a67b31692b0d6
import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const cwd=fileURLToPath(new URL('../',import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const pkg=async name=>JSON.parse(await readFile(resolve(cwd,'node_modules',name,'package.json'),'utf8'));
for(const [name,version] of [['pdfmake','0.3.15'],['pdfkit','0.21.0'],['fontkit','3.1.1'],['buffer','6.0.3'],['events','3.3.0']])assert.equal((await pkg(name)).version,version,name);
const original="const postscriptName = this.font.postscriptName?.replaceAll(' ', '_');";
const corrected=String.raw`const rawName = this.font.postscriptName?.replace(/[\0 \P{ASCII}]/gu, '_');
    const postscriptName = rawName && escapeName(rawName);`;
// Confirm the exact distributed browser code contains the three advisory
// fixes, not merely a package version with a different internal bundle.
const fontBrowser=resolve(cwd,'node_modules/fontkit/dist/browser');
const fontTTF=await readFile(resolve(fontBrowser,'formats/TTFFont.js'),'utf8');
const fontShaper=await readFile(resolve(fontBrowser,'shapers/DefaultShaper.js'),'utf8');
assert(fontTTF.includes('end = Math.min(end, 1114111)'));
assert(fontShaper.includes('budget.depth >= MAX_NESTING_LEVEL || budget.ops <= 0'));
assert(fontTTF.includes('if (depth > 10) throw new Error("CFF subroutine nesting too deep")'));
let patches=0;
const result=await build({absWorkingDir:cwd,entryPoints:['src/vendor/pdfmake-entry.js'],bundle:true,format:'esm',platform:'browser',target:'es2022',
  minify:true,legalComments:'eof',write:false,metafile:true,define:{__dirname:'"/"',global:'globalThis'},
  inject:['src/vendor/pdfmake-buffer.js'],plugins:[{name:'reviewed-pdfkit-backport',setup(b){
    b.onLoad({filter:/[\\/]pdfkit\.browser\.mjs$/},async args=>{
      const bytes=await readFile(args.path);
      assert.equal(sha(bytes),'948a15c0f0c309b247a1414b0afa5e0b6b6f375ff6bc4a4630bb2e45e9b2f06f','Unexpected upstream PDFKit browser artifact');
      const source=bytes.toString('utf8');assert.equal(source.split(original).length,2);
      assert(source.includes('const escapeName = function (name)'));
      patches++;
      return {contents:source.replace(original,corrected),loader:'js'};
    });
  }}]});
assert.equal(patches,1,'Exactly one PDFKit browser module must be backported');
const inputs=Object.keys(result.metafile.inputs);
assert(inputs.some(p=>p.includes('node_modules/fontkit/dist/browser/')));
assert(!inputs.some(p=>p.includes('pdfmake/build/pdfmake')||p.includes('node_modules/fontkit/dist/node/')));
assert(inputs.some(p=>p.includes('node_modules/pdfkit/js/pdfkit.browser.mjs')));
const output=result.outputFiles[0].contents, destination=resolve(cwd,'src/vendor/pdfmake-patched.mjs');
if(process.argv.includes('--check'))assert.deepEqual(Buffer.from(output),await readFile(destination),'Checked-in renderer differs from reviewed source rebuild');
else await writeFile(destination,output);
console.log(JSON.stringify({sha256:sha(output),bytes:output.length,pdfkitBackport:'67807fc509e739c0d8397ee5928a67b31692b0d6',fontkit:'3.1.1',inputs},null,2));
