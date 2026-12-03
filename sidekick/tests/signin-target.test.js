import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {assertSigninTarget} from '../qa/signin-target.js';
const name='physiosidekick-signin-qa-012345abcdef',root=process.cwd();
const config=()=>({name,main:resolve(root,'qa/signin-entry.js'),account_id:'a'.repeat(32),workers_dev:true,preview_urls:false,vars:{PHYSIOSIDEKICK_QA_ONLY:'disposable-signin-v1',ACCOUNT_MODE:'multi',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false'},d1_databases:[{binding:'DB',database_name:`${name}-db`,database_id:'11111111-2222-4333-8444-555555555555',migrations_dir:resolve(root,'drizzle')}]});
test('sign-in deployment guard rejects existing preview/database and broader routes or billing',()=>{
 assert.doesNotThrow(()=>assertSigninTarget(config(),name,root));
 for(const mutate of [c=>c.name='physiosidekick-preview',c=>c.main=resolve(root,'preview/entry.js'),c=>c.d1_databases[0].database_name='physiosidekick-preview-db',c=>c.d1_databases[0].database_id='c8e0f027-6af8-420a-891d-5a6bd80b1fbd',c=>c.vars.PLUS_BILLING_ENABLED='true',c=>c.routes=['*/*'],c=>c.env={production:{}},c=>c.services=[{binding:'PREVIEW',service:'physiosidekick-preview'}]]){
  const c=config();mutate(c);assert.throws(()=>assertSigninTarget(c,name,root));
 }
});
