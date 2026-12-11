import test from 'node:test';
import assert from 'node:assert/strict';
import {careerFixtureResponse} from '../scripts/career-fixture-response.mjs';
test('documented empty Worker DELETE success accepts 200 and 204 without a JSON parse failure',async()=>{
 for(const status of [200,204])assert.equal(await careerFixtureResponse(new Response(null,{status}),'DELETE'),true);
 assert.equal(await careerFixtureResponse(Response.json({success:true,result:null}),'DELETE'),null);
});
test('empty error or read responses cannot masquerade as successful deletion or inventory readback',async()=>{
 for(const [status,method]of [[403,'DELETE'],[500,'DELETE'],[200,'GET'],[200,'POST']]){
  await assert.rejects(careerFixtureResponse(new Response(null,{status}),method),e=>e.providerStatus===status);
 }
 await assert.rejects(careerFixtureResponse(Response.json({success:false,errors:[{code:9109}]},{status:403}),'DELETE'),e=>e.providerCodes[0]===9109);
});
