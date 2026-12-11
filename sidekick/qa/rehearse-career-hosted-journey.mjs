// Run the exact hosted browser journey against sealed modules and real SQLite,
// on loopback only. No provider credentials, writes or network are required.
import assert from 'node:assert/strict';
import {createServer} from 'node:https';
import {execFileSync} from 'node:child_process';
import {homedir} from 'node:os';
import {getCACertificates,setDefaultCACertificates} from 'node:tls';
import {DatabaseSync} from 'node:sqlite';
import {readFile,writeFile,mkdir,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {prepareCareerPilot,assertApprovedCareerPilot} from '../scripts/prepare-career-sync-hosted.mjs';
import {checkHostedCareer} from '../scripts/check-career-sync-hosted.mjs';
import {prepareWorkspaceBrowserTrust} from '../scripts/workspace-browser-trust.mjs';

const [sealedArg,outputArg,mode]=process.argv.slice(2);
assert.equal(process.argv.length,5);
assert.ok(['--reproduce-closed-chooser','--corrected'].includes(mode));
const output=resolve(outputArg),folder=join(output,'package');
await mkdir(output,{mode:0o700});
// A single-use loopback certificate is explicitly trusted by the executor's
// test Chromium and its Node child. TLS validation remains enabled everywhere.
const cert=join(output,'loopback.crt'),key=join(output,'loopback.key'),bundle=join(output,'loopback-ca-bundle.pem');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=PhysioSidekick loopback QA',
 '-addext','subjectAltName=IP:127.0.0.1','-addext','basicConstraints=critical,CA:TRUE','-keyout',key,'-out',cert],{stdio:'ignore'});
const releasePlatformTrust=prepareWorkspaceBrowserTrust(),nss='sql:'+join(homedir(),'.pki','nssdb');
const nickname='PhysioSidekick-loopback-'+process.pid;
execFileSync('certutil',['-A','-d',nss,'-n',nickname,'-t','C,,','-i',cert]);
const oldCA=process.env.NODE_EXTRA_CA_CERTS;
await writeFile(bundle,Buffer.concat([...(oldCA?[await readFile(oldCA)]:[]),await readFile(cert)]),{mode:0o600});
process.env.NODE_EXTRA_CA_CERTS=bundle;
const oldCertificates=getCACertificates('default');
setDefaultCACertificates([...oldCertificates,await readFile(cert,'utf8')]);
const manifest=await prepareCareerPilot({sealed:resolve(sealedArg),output:folder,
 worker:'physiosidekick-career-qa-1111111111111111',dbId:'11111111-1111-4111-8111-111111111111'});
assertApprovedCareerPilot(manifest);
const client=JSON.parse(await readFile(join(folder,'client.json'))),remoteHost=client.host;
const secrets=JSON.parse(await readFile(join(folder,'secrets.json')));
const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
sqlite.exec(await readFile(join(folder,'seed.sql'),'utf8'));
const statement=(sql,args=[])=>({bind:(...next)=>statement(sql,next),
 first:async()=>sqlite.prepare(sql).get(...args)??null,
 all:async()=>({results:sqlite.prepare(sql).all(...args)}),
 run:async()=>({success:true,meta:sqlite.prepare(sql).run(...args)})});
const types={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const env={...secrets,DB:{prepare:statement,batch:async items=>{
 sqlite.exec('BEGIN');try{const rows=[];for(const item of items)rows.push(await item.all());sqlite.exec('COMMIT');return rows;}
 catch(error){sqlite.exec('ROLLBACK');throw error;}
}},PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},ASSETS:{fetch:async req=>{
 const name=new URL(req.url).pathname.slice(1)||'index.html';
 assert.match(name,/^[a-zA-Z0-9_.-]+$/);
 try{return new Response(await readFile(join(folder,'assets',name)),{headers:{'content-type':types[name.split('.').at(-1)]||'application/octet-stream'}});}
 catch{return new Response(null,{status:404});}
}}};
const candidate=(await import(pathToFileURL(join(folder,'candidate/worker.mjs')))).default;
const floor=(await import(pathToFileURL(join(folder,'rollback/worker.mjs')))).default;
let phase=candidate,origin;const failures=[];
const server=createServer({key:await readFile(key),cert:await readFile(cert)},async(req,res)=>{
 try{
  const chunks=[];for await(const part of req)chunks.push(part);
  const headers=new Headers();for(const [key,value]of Object.entries(req.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(','):value);
  if(headers.get('origin')===origin)headers.set('origin',remoteHost);
  const response=await phase.fetch(new Request(remoteHost+req.url,{method:req.method,headers,
   ...(chunks.length?{body:Buffer.concat(chunks),duplex:'half'}:{})}),env,{});
  const out=Object.fromEntries(response.headers);const cookies=response.headers.getSetCookie();
  if(cookies.length)out['set-cookie']=cookies;
  res.writeHead(response.status,out);res.end(Buffer.from(await response.arrayBuffer()));
 }catch(error){failures.push(error.message);res.writeHead(500);res.end('Local sealed rehearsal failed');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='https://127.0.0.1:'+server.address().port;
await writeFile(join(folder,'client.json'),JSON.stringify({...client,host:origin}),{mode:0o600});
const snapshot=async()=>({accounts:sqlite.prepare('SELECT id FROM accounts ORDER BY id').all(),
 preferences:sqlite.prepare('SELECT account_id,choice,revision FROM account_career_preferences ORDER BY account_id').all(),
 workspaces:sqlite.prepare('SELECT owner_id,data,revision,updated_at FROM workspaces ORDER BY owner_id').all()});
const receipt={kind:'local-sealed-career-browser-journey',hosted:false,physicalDevice:false,providerWrites:0,mode,coreSHA256:manifest.workerModuleSHA256};
try{
 // The historical verifier itself is reproduced unchanged, with local-only
 // transport handling copied from the corrected verifier. This switch is used
 // solely by the one-off reproduction below, never by the hosted runner.
 let journey=checkHostedCareer;
 if(mode==='--reproduce-closed-chooser'){
  const source=await readFile(new URL('../scripts/check-career-sync-hosted.mjs',import.meta.url),'utf8');
  const needle="await open(a);await save(a,'advanced');await a.page.locator('#career-account-status').getByText(/Changed elsewhere/)";
  assert.equal(source.split(needle).length,2);
  const file=new URL('../scripts/.career-closed-chooser-reproduction.mjs',import.meta.url);
  await writeFile(file,source.replace(needle,"await save(a,'advanced');await a.page.locator('#career-account-status').getByText(/Changed elsewhere/)"),{flag:'wx',mode:0o600});
  try{journey=(await import(file.href)).checkHostedCareer;}
  finally{await rm(file);}
 }
 try{
  receipt.journey=await journey(folder,{localRehearsal:true,snapshot,switchToFloor:async()=>{phase=floor;},
   onCheckpoint:async partial=>{receipt.partial=partial;await writeFile(join(output,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');}});
  assert.equal(mode,'--corrected','The original verifier must reproduce its closed-dialog failure');
  assert.equal(receipt.journey.completed,true);assert.deepEqual(failures,[]);receipt.passed=true;
 }catch(error){
  receipt.failure={stage:error.pilotStage,cause:error.pilotCause};receipt.partial=error.pilotPartialProof??receipt.partial;
  await writeFile(join(output,'failure-private.txt'),error.privateCause??error.stack,{mode:0o600});
  if(mode!=='--reproduce-closed-chooser')throw error;
  assert.equal(error.pilotStage,'conflict and explicit reload');assert.equal(error.pilotCause,'TimeoutError');
  assert.match(error.privateCause,/#career-pathway/);receipt.reproduced=true;
 }
}finally{
 await new Promise(r=>server.close(r));sqlite.close();
 execFileSync('certutil',['-D','-d',nss,'-n',nickname]);releasePlatformTrust();
 if(oldCA===undefined)delete process.env.NODE_EXTRA_CA_CERTS;else process.env.NODE_EXTRA_CA_CERTS=oldCA;
 setDefaultCACertificates(oldCertificates);
 for(const file of [cert,key,bundle])await rm(file);
 await rm(join(folder,'client.json'));await rm(join(folder,'secrets.json'));
 receipt.cleanup={loopbackClosed:!server.listening,sqliteClosed:true,plaintextClientAndSecretsRemoved:true,temporaryTrustAndKeyRemoved:true};
 await writeFile(join(output,'receipt.json'),JSON.stringify(receipt,null,2)+'\n');
}
console.log(JSON.stringify(receipt,null,2));
