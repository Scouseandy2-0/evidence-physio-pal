import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxCliTransport,assertClockTransport,sandboxCliArgs} from '../scripts/stripe-cli-sandbox-transport.mjs';
const account='acct_1UgcxcJJqY1gvwew';
const identity={authorized:true,account_id:account,mode:'test',authorized_accounts:[{id:account,modes:['test']}]};
test('OAuth transport rejects wrong, extra and live grants before billing reads or mutations',async()=>{
 for(const patch of [{account_id:'acct_other'},{mode:'live'},{authorized_accounts:[{id:account,modes:['test','live']}]},{authorized_accounts:[...identity.authorized_accounts,{id:'acct_other',modes:['test']}]},{authorized:false}]){
  const calls=[];await assert.rejects(createSandboxCliTransport({execute:async args=>{calls.push(args);return {...identity,...patch};}}));
  assert.equal(calls.length,1);assert.equal(calls[0][0],'whoami');
 }
 assert.throws(()=>assertClockTransport({},undefined));
 assert.throws(()=>assertClockTransport({},'sk_live_invalid'));
});
test('only account and test-balance readback establish the in-memory OAuth capability',async()=>{
 for(const bad of ['account','balance',null]){
  const calls=[];const execute=async args=>{calls.push(args);if(args[0]==='whoami')return identity;
   if(args[1]==='/v1/account')return {id:bad==='account'?'acct_other':account};
   if(args[1]==='/v1/balance')return {livemode:bad==='balance'};
   return {id:'clock_fictional',livemode:false};};
  if(bad){await assert.rejects(createSandboxCliTransport({execute}));continue;}
  const stripe=await createSandboxCliTransport({execute});assert.equal(assertClockTransport(stripe),'sandbox-only-cli-oauth');
  await stripe.testHelpers.testClocks.create({name:'Fictional only',frozen_time:1800000000},{idempotencyKey:'psk-clock-'+'a'.repeat(24)+'-clock'});
  const command=calls.at(-1);assert.equal(command[0],'post');assert.equal(command[command.indexOf('--stripe-context')+1],account);
  assert.ok(!command.includes('--live'));assert.ok(!JSON.stringify(command).includes('api-key'));
  assert.throws(()=>stripe.subscriptions.retrieve('sub_wrong/../../../account'));
 }
});
test('CLI transport pins context/version, flattens nested fields and rejects arbitrary paths and keys',()=>{
 const args=sandboxCliArgs('post','/v1/subscriptions',{items:[{price:'price_month'}],metadata:{sidekick_qa_run:'a'.repeat(24)},proration_behavior:'none'});
 assert.ok(args.includes('items[0][price]=price_month'));assert.ok(args.includes('metadata[sidekick_qa_run]='+'a'.repeat(24)));
 assert.ok(args.includes('2026-11-18.endive'));assert.ok(args.includes('--confirm'));
 for(const path of ['https://api.stripe.com/v1/customers','/v1/accounts/acct_other','/v1/payouts','/v1/prices/price_x?live=true'])assert.throws(()=>sandboxCliArgs('post',path));
 assert.throws(()=>sandboxCliArgs('post','/v1/customers',{}, {idempotencyKey:'unreviewed'}));
});
