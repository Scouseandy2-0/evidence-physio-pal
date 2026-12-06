import assert from 'node:assert/strict';
import test from 'node:test';
import {inspectMainReadback,incumbent} from '../scripts/read-main-scoped-promotion-preflight.mjs';
const demo=()=>{
 const versions={versions:[{version_id:incumbent,percentage:100}]};
 const record={id:incumbent,resources:{script_runtime:{compatibility_date:'2026-11-30',compatibility_flags:[]},bindings:[
  {name:'DB',type:'d1',id:'c8e0f027-6af8-420a-891d-5a6bd80b1fbd'},{name:'ASSETS',type:'assets'},
  {name:'PREVIEW_LOGIN_LIMITER',type:'ratelimit',simple:{limit:5,period:60}},
  {name:'PREVIEW_PASSWORD',type:'secret_text',text:'fictional-never-output'},
  {name:'PREVIEW_SESSION_SECRET',type:'secret_text'},{name:'ACCOUNT_MODE',type:'plain_text',text:'multi'},
  {name:'PLUS_BILLING_ENABLED',type:'plain_text',text:'false'},{name:'PLUS_MERCHANT_READY',type:'plain_text',text:'false'}
 ]}};return {versions,record};
};
test('known metadata confirms the pinned configuration but never authorises promotion or leaks a secret',()=>{
 const {versions,record}=demo();const r=inspectMainReadback(versions,record);
 assert.equal(r.readyForDeployment,false);assert.equal(r.routeSettingsAndFullAssetInventoryVerified,false);
 assert.equal(r.closedBillingAndPilotFlags,true);assert.doesNotMatch(JSON.stringify(r),/never-output/);
});
test('changes to traffic, D1, runtime and flags fail closed',()=>{
 for(const edit of [
  ({versions})=>{versions.versions[0].percentage=90;},
  ({record})=>{record.resources.bindings[0].id='fictional-other-database';},
  ({record})=>{record.resources.script_runtime.compatibility_flags=['nodejs_compat'];},
  ({record})=>{record.resources.bindings.push({name:'OPENALEX_PILOT',type:'plain_text',text:'true'});},
  ({record})=>{record.metadata={hasPreview:true};}
 ]){
  const d=demo();edit(d);assert.throws(()=>inspectMainReadback(d.versions,d.record));
 }
});
