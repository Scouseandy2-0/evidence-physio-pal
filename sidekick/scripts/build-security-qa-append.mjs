// Optional dashboard transport for an already-built, disposable signin-entry.js.
// Does not touch a deployed Worker. Only append after checking its actual export.
import {readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
const budget=(await readFile('worker/publication-budget.js','utf8')).replaceAll('export ','');
const entry=(await readFile('qa/security-entry.js','utf8')).replace(/^import .*;\n/gm,'').replaceAll('export async function','async function').replace('export default {','const securityCandidate = {');
const source=`import * as securityNodeCrypto from 'node:crypto';\n{\nconst {pbkdf2,scrypt}=securityNodeCrypto;\nconst signin=signin_entry_default;\n${budget}\n${entry}\nsignin_entry_default.scheduled=securityCandidate.scheduled;\n}\n`;
const result=await build({stdin:{contents:source,sourcefile:'security-qa-append.js'},write:false,minify:true,format:'esm',target:'es2022',treeShaking:false});
const identifier=process.argv[3]||'signin_entry_default';
if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(identifier)) throw new Error('Invalid observed export identifier');
if (!result.outputFiles[0].text.startsWith('import*as O from\"node:crypto\";')) throw new Error('Unexpected transport import; review the generated module before use');
const append=result.outputFiles[0].text.replace('import*as O from','import*as __pskSecurityNodeCrypto from').replace('}=O,g=signin_entry_default','}=__pskSecurityNodeCrypto,g=signin_entry_default').replaceAll('signin_entry_default',identifier);
await writeFile(process.argv[2]||'/tmp/physiosidekick-security-append.js','\n'+append);
console.log(JSON.stringify({scope:'QA-only append; no deployment',characters:result.outputFiles[0].text.length}));
