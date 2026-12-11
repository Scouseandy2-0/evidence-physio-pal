// One exact interrupted fictional fixture, recovered from its private journal.
// No new provider resources, event forgery, credential reads or write retries.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createSandboxCliTransport} from '../scripts/stripe-cli-sandbox-transport.mjs';
const [journal,output,approval]=process.argv.slice(2);
assert.equal(process.argv.length,5);assert.equal(approval,'--reconcile-approved-fictional-clock');
const rows=(await readFile(journal,'utf8')).trim().split('\n').map(x=>JSON.parse(x));
const one=kind=>{const found=rows.filter(x=>x.kind===kind);assert.equal(found.length,1);return found[0];};
const attempt=one('clock-attempt'),clock=one('clock'),customer=one('customer'),subscription=one('subscription');
assert.match(attempt.run,/^[a-f0-9]{24}$/);assert.equal(attempt.name,'PhysioSidekick fictional lifecycle '+attempt.run);
assert.equal(clock.run,attempt.run);assert.equal(clock.name,attempt.name);assert.equal(customer.clock,clock.id);
assert.equal(subscription.clock,clock.id);assert.equal(subscription.customer,customer.id);
const receipt={kind:'stripe-interrupted-fictional-clock-reconciliation',account:'acct_1UgcxcJJqY1gvwew',newResources:0,completed:false,cleanup:{}};
const save=()=>writeFile(output,JSON.stringify(receipt,null,2)+'\n',{mode:0o600});
await writeFile(output,'',{flag:'wx',mode:0o600});
let phase='sandbox-only OAuth verification';
try{
 const stripe=await createSandboxCliTransport();
 phase='exact clock ownership';const c=await stripe.testHelpers.testClocks.retrieve(clock.id);
 assert.equal(c.livemode,false);assert.equal(c.name,attempt.name);
 phase='exact customer ownership';const user=await stripe.customers.retrieve(customer.id);
 assert.equal(user.livemode,false);assert.equal(user.test_clock,clock.id);assert.equal(user.metadata.sidekick_qa_run,attempt.run);assert.ok(!user.email);
 phase='exact subscription ownership';const sub=await stripe.subscriptions.retrieve(subscription.id,{expand:['latest_invoice']});
 assert.equal(sub.livemode,false);assert.equal(sub.customer,customer.id);assert.equal(sub.metadata.sidekick_qa_run,attempt.run);
 receipt.providerReadback={clockStatus:c.status,subscriptionStatus:sub.status,latestInvoiceStatus:sub.latest_invoice?.status,
  latestInvoiceAmountPaid:sub.latest_invoice?.amount_paid,latestInvoiceCurrency:sub.latest_invoice?.currency};
 receipt.limits='Provider readback only; the interrupted process left no durable signed-handler lifecycle receipt.';await save();
 phase='delete exact fictional clock';const deleted=await stripe.testHelpers.testClocks.del(clock.id);
 assert.equal(deleted.id,clock.id);assert.equal(deleted.deleted,true);
 phase='verify clock absence';await assert.rejects(stripe.testHelpers.testClocks.retrieve(clock.id),e=>e.statusCode===404&&e.code==='resource_missing');
 receipt.cleanup.clockRemoved=true;
 phase='verify fictional customer deletion';assert.equal((await stripe.customers.retrieve(customer.id)).deleted,true);receipt.cleanup.customerRemoved=true;
 phase='verify payment methods detached';
 for(const row of rows.filter(x=>x.kind==='payment-method')){
  assert.equal(row.customer,customer.id);
  try{assert.ok(!(await stripe.paymentMethods.retrieve(row.id)).customer);}
  catch(error){if(error.statusCode!==404||error.code!=='resource_missing')throw error;}
 }
 receipt.cleanup.paymentMethodsDetached=true;receipt.completed=true;
}catch(error){receipt.failure={phase,type:error.name,...(error.code?{providerCode:error.code}:{}),...(error.statusCode?{providerStatus:error.statusCode}:{})};process.exitCode=1;}
finally{await save();}
console.log(JSON.stringify(receipt,null,2));
