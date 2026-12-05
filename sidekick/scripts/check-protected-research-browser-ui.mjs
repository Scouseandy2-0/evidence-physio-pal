// Apply the generated module allowlist to an isolated copy for focused DOM tests.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {cp,mkdtemp,rm,readdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {prepareProtectedResearchBrowser} from './prepare-protected-research-browser.mjs';
const temp=await mkdtemp(join(tmpdir(),'psk-protected-research-dom-')), out=join(temp,'bundle'), fixture=join(temp,'fixture');
try{
 const result=await prepareProtectedResearchBrowser(out);
 assert.equal(result.deploymentAllowed,false);
 for(const name of ['package.json','web','qa','worker','tests'])await cp(name,join(fixture,name),{recursive:true});
 await symlink(resolve('node_modules'),join(fixture,'node_modules'),'dir');
 for(const file of await readdir(join(out,'assets')))await cp(join(out,'assets',file),join(fixture,'web',file));
 const run=(...args)=>execFileSync(process.execPath,['--test',...args],{cwd:fixture,stdio:'inherit'});
 run('tests/research-access-handoff.test.js','tests/research-discovery-edges.test.js','tests/research-pagination-ui.test.js',
   'tests/doi-only-workspace.test.js','tests/workspace-identifier-search.test.js');
 run('--test-name-pattern=OpenAlex','tests/paper-pages-ui.test.js');
 console.log('Scoped browser checks passed (local DOM emulation, not a physical device or hosted acceptance).');
}finally{await rm(temp,{recursive:true,force:true});}
