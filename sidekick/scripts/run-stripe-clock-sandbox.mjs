// Inert by default. --run-approved-sandbox represents an already separately
// approved operation; the flag itself is never owner permission.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {createInterface} from 'node:readline/promises';
import {open} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import Stripe from 'stripe';
import {createStripeClockHandler} from '../qa/stripe-clock-handler-local.mjs';
import {runStripeClockLifecycle,sandboxAccount} from './stripe-clock-lifecycle.mjs';
import {createSandboxCliTransport} from './stripe-cli-sandbox-transport.mjs';
const profile='physiosidekick-qa';
export function clockRunOptions(args){
 if(!args.length||args.length===1&&args[0]==='--plan')return null;
 assert.equal(args.length,5);assert.ok(['--run-approved-sandbox','--run-approved-cli-sandbox'].includes(args[0]));
 const [,monthly,annual,interval,output]=args;
 assert.match(monthly,/^price_[A-Za-z0-9_]+$/);assert.match(annual,/^price_[A-Za-z0-9_]+$/);assert.notEqual(monthly,annual);
 assert.ok(['monthly','annual'].includes(interval));assert.ok(output&&!output.startsWith('--'));
 return {monthly,annual,interval,output,...(args[0]==='--run-approved-cli-sandbox'?{cliOAuth:true}:{})};
}
const childEnvironment=()=>Object.fromEntries(Object.entries({...process.env,STRIPE_NO_AUTO_UPDATE:'1'}).filter(([k])=>!/(?:STRIPE|PSK).*(?:KEY|SECRET|TOKEN)/i.test(k)));
async function restrictedKey(){
 const supplied=process.env.PSK_STRIPE_CLOCK_RESTRICTED_KEY;delete process.env.PSK_STRIPE_CLOCK_RESTRICTED_KEY;
 if(supplied)return supplied.trim();
 assert.ok(process.stdin.isTTY,'Secure restricted-key input required');
 const question=createInterface({input:process.stdin,output:process.stdout,terminal:false});
 assert.equal(spawnSync('stty',['-echo'],{stdio:'inherit'}).status,0);
 try{return (await question.question('Restricted sandbox key (hidden): ')).trim();}
 finally{spawnSync('stty',['echo'],{stdio:'inherit'});question.close();process.stdout.write('\n');}
}
function profileRead(path){
 assert.ok(['/v1/account','/v1/balance'].includes(path));
 const result=spawnSync('stripe',['get',path,'--project-name',profile],{env:childEnvironment(),encoding:'utf8',timeout:20000,maxBuffer:1048576});
 assert.equal(result.status,0,'Named sandbox CLI profile unavailable');return JSON.parse(result.stdout);
}
export async function stopStripeForwarder(child){
 if(!child||child.exitCode!==null||child.signalCode!==null)return;
 const done=once(child,'exit').catch(()=>{});child.kill('SIGTERM');
 let timer;await Promise.race([done,new Promise(r=>{timer=setTimeout(r,5000);})]);clearTimeout(timer);
 if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await done;}
 assert.ok(child.exitCode!==null||child.signalCode!==null,'Forwarder exit not confirmed');
}
async function main(){
 const config=clockRunOptions(process.argv.slice(2));
 if(!config){console.log(JSON.stringify({scope:'separate-approved-Stripe-sandbox-clock-only',account:sandboxAccount,profile,providerRequests:0,needs:['separate lifecycle execution approval','named sandbox CLI access','restricted test key','existing monthly and annual test price IDs'],publicHandler:false,cloudflareResources:0,previewBillingActivation:false}));return;}
 let key,collector,forwarder,proof,evidenceFile,cleanupFile;const cancellation=new AbortController();
 const stop=()=>cancellation.abort();process.on('SIGINT',stop);process.on('SIGTERM',stop);
 try{
  if(!config.cliOAuth){key=await restrictedKey();assert.match(key,/^rk_test_[A-Za-z0-9]+$/);}
  assert.equal(profileRead('/v1/account').id,sandboxAccount);assert.equal(profileRead('/v1/balance').livemode,false);
  evidenceFile=await open(config.output,'wx',0o600);
  cleanupFile=await open(config.output+'.cleanup-private.ndjson','wx',0o600);
  const stripe=config.cliOAuth?await createSandboxCliTransport():new Stripe(key,{apiVersion:'2026-11-18.endive',httpClient:Stripe.createFetchHttpClient(),maxNetworkRetries:0,timeout:10000});
  const run=randomBytes(12).toString('hex'),approval={executeSandboxLifecycle:true,profile,account:sandboxAccount};
  collector=await createStripeClockHandler({stripe,key,run,approval,eventSource:'stripe-cli-forwarded'});
  forwarder=spawn('stripe',['listen','--skip-update','--project-name',profile,'--events','invoice.paid,invoice.payment_failed,customer.subscription.deleted',
   '--events-from','@self','--latest','--forward-to',collector.origin+'/api/billing/webhook'],{env:childEnvironment(),stdio:['ignore','pipe','pipe']});
  await new Promise((ok,no)=>{
   let text='',settled=false;const timer=setTimeout(()=>finish(false),45000);
   const finish=success=>{if(settled)return;settled=true;clearTimeout(timer);success?ok():no(Error('Forwarder unavailable'));};
   const receive=chunk=>{if(settled)return;text=(text+chunk.toString()).slice(-16384);const match=text.match(/whsec_[A-Za-z0-9]+/);if(match){collector.setSigningSecret(match[0]);text='';finish(true);}};
   forwarder.stdout.on('data',receive);forwarder.stderr.on('data',receive);forwarder.once('error',()=>finish(false));forwarder.once('exit',()=>finish(false));
  });
  const handler={...collector,ready:async()=>{assert.equal(forwarder.exitCode,null);assert.equal(forwarder.signalCode,null);return collector.ready();},stop:async()=>{try{await stopStripeForwarder(forwarder);}finally{await collector.stop();}}};
  const saveProof=async value=>{const bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');await evidenceFile.write(bytes,0,bytes.length,0);await evidenceFile.truncate(bytes.length);await evidenceFile.sync();};
  proof=await runStripeClockLifecycle({stripe,handler,approval,key,...config,verifyRecovery:config.interval==='annual',run,signal:cancellation.signal,onCheckpoint:saveProof,onResource:async row=>{await cleanupFile.appendFile(JSON.stringify(row)+'\n');await cleanupFile.sync();}});
  proof.execution={transport:config.cliOAuth?'sandbox-only-official-CLI-OAuth':'named-sandbox-sdk-and-Stripe-CLI',applicationBoundary:config.cliOAuth?'signed-loopback-application-reconciler':'billing-api-route',profile,account:sandboxAccount,apiVersion:'2026-11-18.endive',genuineClockRunCompleted:proof.completed};
  // Opaque fixture labels only; no raw provider events, IDs, keys or secret.
  await saveProof(proof);
  console.log(JSON.stringify({completed:proof.completed,evidenceSaved:true,privateCleanupReferencesSaved:true,cleanup:proof.receipt.cleanup}));if(!proof.completed)process.exitCode=1;
 }finally{
  try{await stopStripeForwarder(forwarder);}finally{await collector?.stop();await evidenceFile?.close();await cleanupFile?.close();key=null;process.off('SIGINT',stop);process.off('SIGTERM',stop);}
 }
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main().catch(()=>{console.error('STOP: sandbox execution unavailable or incomplete. No live billing is authorised; preserve any cleanup evidence.');process.exitCode=1;});
}
