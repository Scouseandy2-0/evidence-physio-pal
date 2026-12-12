import test from 'node:test';
import assert from 'node:assert/strict';
import {premiumEntry,patchPremiumCore} from '../scripts/prepare-premium-refinement-release.mjs';

test('premium candidate cannot activate career/OpenAlex/Crossref through hostile inherited flags',async()=>{
 const stub="const protectedApplication={fetch(request,env){return {env,request};}};";
 const code=premiumEntry.replace("import protectedApplication from './protected-core.mjs';",stub);
 const app=(await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))).default;
 const db={fictional:true},secret={},env=Object.freeze({DB:db,PREVIEW_SESSION_SECRET:secret,DOI_WORKSPACE:'true',
  CAREER_PREFERENCE_SYNC:'true',OPENALEX_PILOT:'true',CROSSREF_DOI_STATUS:'true'});
 const req=new Request('https://local.invalid/'),result=app.fetch(req,env,{});
 for(const key of ['CAREER_PREFERENCE_SYNC','OPENALEX_PILOT','CROSSREF_DOI_STATUS']){assert.equal(result.env[key],'false');assert.equal(env[key],'true');}
 assert.equal(result.env.DB,db);assert.equal(result.env.PREVIEW_SESSION_SECRET,secret);assert.equal(result.env.DOI_WORKSPACE,'true');assert.equal(result.request,req);
});
test('premium packaging rejects unsealed application bytes before attempting any overlay',()=>{
 assert.throws(()=>patchPremiumCore(Buffer.from('unreviewed-authentication'),{},''),/Sealed core pin mismatch/);
});
