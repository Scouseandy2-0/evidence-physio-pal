import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawn} from 'node:child_process';
import {mkdtempSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {clockRunOptions,stopStripeForwarder} from '../scripts/run-stripe-clock-sandbox.mjs';
test('default sandbox clock command is inert with no CLI available and never prints a supplied secret',()=>{
 const dir=mkdtempSync(join(tmpdir(),'sidekick-clock-inert-'));
 try{
  const out=execFileSync(process.execPath,[resolve('scripts/run-stripe-clock-sandbox.mjs'),'--plan'],{cwd:dir,encoding:'utf8',env:{...process.env,PATH:'/missing',PSK_STRIPE_CLOCK_RESTRICTED_KEY:'sk_live_NEVERPRINT'}});
  assert.equal(JSON.parse(out).providerRequests,0);assert.doesNotMatch(out,/NEVERPRINT|sk_live_/);assert.deepEqual(readdirSync(dir),[]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('unknown commands, live mode and incomplete price/output scope cannot start a run',()=>{
 assert.equal(clockRunOptions([]),null);
 for(const args of [['--run'],['--live','price_a','price_b','monthly','out'],['--run-approved-sandbox','price_a','price_a','annual','out'],['--run-approved-sandbox','price_a','price_b','weekly','out']])assert.throws(()=>clockRunOptions(args));
 assert.equal(clockRunOptions(['--run-approved-sandbox','price_a','price_b','monthly','out']).interval,'monthly');
});
test('a live key is refused before CLI use or evidence/resource creation',()=>{
 const dir=mkdtempSync(join(tmpdir(),'sidekick-clock-live-refused-'));
 try{
  assert.throws(()=>execFileSync(process.execPath,[resolve('scripts/run-stripe-clock-sandbox.mjs'),'--run-approved-sandbox','price_a','price_b','monthly',join(dir,'proof.json')],
   {cwd:dir,encoding:'utf8',stdio:'pipe',env:{...process.env,PATH:'/missing',PSK_STRIPE_CLOCK_RESTRICTED_KEY:'sk_live_NEVERPRINT'}}),error=>error.status===1&&!String(error.stderr).includes('NEVERPRINT'));
  assert.deepEqual(readdirSync(dir),[]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('forwarder shutdown confirms the owned child exits',async()=>{
 const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'});
 await new Promise((ok,no)=>{child.once('spawn',ok);child.once('error',no);});
 await stopStripeForwarder(child);assert.ok(child.exitCode!==null||child.signalCode!==null);
 await stopStripeForwarder(child);
});
