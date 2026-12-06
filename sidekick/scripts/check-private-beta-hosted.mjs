// Same verification entry point for an operator's gated fixture and a local rehearsal.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {unzipSync,strFromU8} from 'fflate';
import {requiredAssets} from './check-private-beta-qa-receipt.mjs';
import {emptyWorkspace,mergeWorkspaces} from '../web/workspace-data.js';

const read=async (dir,name)=>JSON.parse(await readFile(join(dir,name),'utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');
export async function verify(dir,mode,send=req=>fetch(req,{signal:AbortSignal.timeout(12000)})){
 assert.ok(['candidate','rollback'].includes(mode));
 const {host,token,gate,accounts}=await read(dir,'client.json');
 const specs=await read(dir,'expected.json');
 assert.match(host,/^https:\/\/physiosidekick-research-qa-[a-f0-9]{16}\.theconfidentphysio\.workers\.dev$/);
 assert.match(token,/^[A-Za-z0-9_-]{43}$/);
 const noStore=r=>assert.match(r.headers.get('cache-control')??'',/\bno-store\b/);
 const client=(operator=true)=>{
  const jar=new Map();
  return async(path,status,{method='GET',form,body}={})=>{
   const h=new Headers({origin:host,'sec-fetch-site':'same-origin',accept:'application/json'});
   if(operator)h.set('x-sidekick-qa',token);
   if(jar.size)h.set('cookie',[...jar].map(k=>k.join('=')).join('; '));
   if(form||body)h.set('content-type',form?'application/x-www-form-urlencoded':'application/json');
   const r=await send(new Request(host+path,{method,headers:h,redirect:'manual',body:form?new URLSearchParams(form):body?JSON.stringify(body):undefined}));
   assert.equal(r.status,status,path+' status');
   for(const raw of r.headers.getSetCookie()){
    const item=raw.split(';',1)[0],i=item.indexOf('=');
    if(i>0)jar.set(item.slice(0,i),item.slice(i+1));
   }
   return r;
  };
 };
 const nobody=client(false),signedOut=client();
 for(const name of ['','api/workspace',...Object.keys(specs[mode])])noStore(await nobody('/'+name,404));
 for(const name of requiredAssets)noStore(await signedOut('/'+name,401));
 await signedOut('/api/workspace',401);
 const login=async account=>{
  const c=client();
  await c('/__preview/login',303,{method:'POST',form:{password:gate,next:'/'}});
  await c('/api/workspace',401);
  const r=await c('/api/account/login',200,{method:'POST',body:{email:account.email,password:account.password}});
  assert.equal((await r.json()).account.id,account.id);
  return c;
 };
 const [a,b]=[await login(accounts[0]),await login(accounts[1])];
 const workspace=async c=>(await c('/api/workspace',200)).json();
 const put=(workspace,revision,status,modern=true)=>a('/api/workspace',status,{method:'PUT',body:{workspace,revision,
  ...(modern?{doiWorkspaceVersion:1,learningSourceVersion:1}:{})}});
 const owner=await workspace(a),member=await workspace(b);
 assert.equal(owner.account.id,accounts[0].id);assert.equal(member.account.id,accounts[1].id);
 assert.deepEqual(member.workspace,emptyWorkspace());
 assert.equal(owner.workspace.saved[0].id,'DOI:10.1234/qa-only');
 assert.equal(owner.workspace.teachingPlans[0].sources[0].paperId,'DOI:10.1234/qa-only');
 assert.equal(owner.workspace.studySets[0].cards[0].source.retracted,true);
 for(const path of ['/api/billing/checkout','/api/account/register','/api/research']){
  await a(path,404,{method:'POST',body:{}});
 }
 let exportBytes;
 for(const name of requiredAssets){
  const r=await a('/'+name,200); noStore(r);
  const bytes=Buffer.from(await r.arrayBuffer());assert.equal(digest(bytes),specs[mode][name].sha256,name+' hash');
  if(name==='portfolio-exports.js')exportBytes=bytes;
 }
 if(mode==='rollback'){
  const expected=await read(dir,'workspace-proof.json');
  assert.equal(digest(JSON.stringify(owner)),expected.owner);
  assert.equal(digest(JSON.stringify(member)),expected.member);
  const unsafe=await put(emptyWorkspace(),owner.revision,409,false);
  assert.equal((await unsafe.json()).code,'DOI_CLIENT_RELOAD');
  assert.deepEqual(await workspace(a),owner);
  return 'ROLLBACK PASSED: prior asset versions and identical DOI workspaces on the same fictional D1.';
 }
 const unsafe=await put(emptyWorkspace(),owner.revision,409,false);
 assert.equal((await unsafe.json()).code,'DOI_CLIENT_RELOAD');
 const next=structuredClone(owner.workspace);
 next.saved.push({...next.saved[0],id:'DOI:10.1234/qa-paused',doi:'10.1234/qa-paused'});
 const denied=await put(next,owner.revision,409);
 assert.equal((await denied.json()).code,'DOI_WORKSPACE_PAUSED');
 assert.deepEqual(await workspace(a),owner);
 const revised=structuredClone(owner.workspace);
 revised.reflections[0].outcome='Fictional hosted follow-up';
 await put(revised,owner.revision,200);
 const after=await workspace(a);
 await put(owner.workspace,owner.revision,409);
 assert.deepEqual(await workspace(a),after);
 assert.deepEqual(await workspace(b),member);
 const fixtureBackup={...after.workspace,reflections:after.workspace.reflections.map((x)=>x.id==='excluded'?{...x,outcome:'Older fictional backup'}:x)};
 const imported=mergeWorkspaces(after.workspace,fixtureBackup);
 assert.equal(imported.reflections.length,after.workspace.reflections.length+1);
 await put(imported,after.revision,200);
 const stored=await workspace(a);
 assert.deepEqual(mergeWorkspaces(stored.workspace,fixtureBackup),stored.workspace);
 // The Worker delivered this exact browser module. Exports execute on the operator's machine.
 const exports=await import('data:text/javascript;base64,'+exportBytes.toString('base64'));
 const filter={from:'2026-01-01'},day=new Date('2026-12-06T12:00:00Z');
 const pdf=Buffer.from(await exports.portfolioPDF(after.workspace,filter,day)).toString('latin1');
 assert.match(pdf,/^%PDF-/); assert.ok(pdf.includes('https://doi.org/10.1234/qa-only'));
 const doc=unzipSync(await exports.portfolioWord(after.workspace,filter,day));
 const body=strFromU8(doc['word/document.xml']);
 assert.match(body,/Fictional hosted follow-up/);assert.doesNotMatch(body,/EXCLUDED-FICTIONAL-RECORD/);
 assert.match(strFromU8(doc['word/_rels/document.xml.rels']),/https:\/\/doi.org\/10\.1234\/qa-only/);
 await b('/api/account/logout',200,{method:'POST',body:{}});
 await b('/api/workspace',401);
 assert.deepEqual(await workspace(a),stored);
 await writeFile(join(dir,'workspace-proof.json'),JSON.stringify({owner:digest(JSON.stringify(stored)),member:digest(JSON.stringify(member))}),{flag:'wx',mode:0o600});
 return 'CANDIDATE PASSED: private guard, 10 asset pairs, legacy login, isolation, DOI guard, stale save, repeat import, and PDF/Word.';
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{assert.equal(process.argv.length,4);console.log(await verify(process.argv[2],process.argv[3]));}
 catch(e){const field=String(e?.message??'').match(/^\/[a-z.-]+(?:\/[a-z.-]+)* status/);
  console.error('STOP: QA verification did not pass'+(field?' at '+field[0]:'')+'. No private response printed.');process.exitCode=1;}
}
