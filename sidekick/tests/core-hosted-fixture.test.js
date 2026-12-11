import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareCoreFixture,verifyCorePackage} from '../scripts/prepare-core-hosted-fixture.mjs';
test('core fixture rejects main names, existing databases and unbounded lifetime before any file preparation',async()=>{
 const input={sealed:'/missing',output:'/must-not-be-created',worker:'physiosidekick-core-qa-1111111111111111',dbId:'11111111-1111-4111-8111-111111111111'};
 for(const patch of [{worker:'physiosidekick-preview'},{dbId:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd'},{dbId:'4ba4483b-fd98-4b1b-84d6-269021c1d895'},{cutoff:Date.now()-1},{cutoff:Date.now()+7200000}])await assert.rejects(prepareCoreFixture({...input,...patch}),{name:'AssertionError'});
});
test('a different release pin is refused before modules can be copied',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'core-pin-refusal-'));
 try{await writeFile(join(dir,'release.json'),'{}');await assert.rejects(verifyCorePackage(dir),{name:'AssertionError'});}
 finally{await rm(dir,{recursive:true,force:true});}
});
