// Exact integrated module in a protected fictional fixture; local SQLite, no network/provider.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {execFileSync} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm,cp} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {digest} from './prepare-integrated-feature-release.mjs';
import {checkMainScopedHostedDelta} from './check-main-scoped-hosted-delta.mjs';
import {emptyWorkspace,validateWorkspace} from '../web/workspace-data.js';
import {mappedAssetPath} from './check-full-asset-baseline-hosted.mjs';
import {checkedFixtureRequest} from './full-baseline-rollback-guard.mjs';
const [pkgArg,sealedArg]=process.argv.slice(2);assert.equal(process.argv.length,4);
const pkg=resolve(pkgArg),sealed=resolve(sealedArg),record=JSON.parse(await readFile(join(pkg,'release.json')));
assert.equal(digest(await readFile(join(pkg,'candidate.mjs'))),record.candidateSHA256);
assert.equal(digest(await readFile(join(pkg,'rollback-floor.mjs'))),record.rollbackSHA256);
const root=await mkdtemp(join(tmpdir(),'psk-integrated-')),source=join(root,'source'),fixture=join(root,'fixture');
const repo=execFileSync('git',['rev-parse','--show-toplevel'],{encoding:'utf8'}).trim();
const db=new DatabaseSync(':memory:'),priorFetch=globalThis.fetch;
const envProcess=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(TOKEN|SECRET|PASSWORD|COOKIE|CREDENTIAL|API_KEY)/i.test(k)));
const run=(args,cwd)=>execFileSync(process.execPath,args,{cwd,env:envProcess,stdio:'pipe'});
let attached=false,completedReceipt=null;
try{
 execFileSync('git',['worktree','add','--quiet','--detach',source,record.sealedSource],{cwd:repo,env:envProcess,stdio:'pipe'});attached=true;
 const old=join(source,'sidekick');
 assert.equal(digest(await readFile(join(old,'package-lock.json'))),record.lockfileSHA256);
 // esbuild emits resolved dependency paths: a node_modules symlink changes
 // sealed bytes even with the same lock. Install locked dependencies in place.
 execFileSync('npm',['ci','--no-audit','--no-fund'],{cwd:old,env:envProcess,stdio:'pipe'});
 run(['scripts/build.mjs'],old);run(['scripts/build-preview.mjs'],old);
 run(['scripts/prepare-main-scoped-delta-hosted.mjs',fixture,'physiosidekick-research-qa-00aabbccdd112233',
  '11111111-1111-1111-8111-111111111111','--full-baseline',join(sealed,'full-assets')],old);
 const expected=JSON.parse(await readFile(join(fixture,'expected.json')));
 expected.footer=Object.fromEntries(Object.entries(record.overlays).map(([p,s])=>[p.slice(1),{sha256:s.sha256,bytes:s.bytes}]));
 await writeFile(join(fixture,'expected.json'),JSON.stringify(expected));
 await cp(join(pkg,'full-assets','career-pathways.js'),join(fixture,'full-assets','career-pathways.js'));
 for(const variant of ['candidate','rollback']){
  await cp(join(pkg,variant==='candidate'?'candidate.mjs':'rollback-floor.mjs'),join(fixture,variant,'candidate.mjs'));
  const file=join(fixture,variant,'worker.mjs');let wrapper=await readFile(file,'utf8');
  const marker="const files=new Set(['/app.js'";assert.ok(wrapper.includes(marker));
  wrapper=wrapper.replace(marker,"const files=new Set(['/career-pathways.js','/app.js'");
  const a=wrapper.indexOf('const raw=new Map(')+'const raw=new Map('.length,b=wrapper.indexOf(');\nconst no=',a);
  assert.ok(a>0&&b>a);const raw=JSON.parse(wrapper.slice(a,b));raw.push(['/__qa/baseline/career-pathways.js','/career-pathways.js']);
  wrapper=wrapper.slice(0,a)+JSON.stringify(raw)+wrapper.slice(b);await writeFile(file,wrapper);
 }
 db.exec(await readFile(join(fixture,'seed.sql'),'utf8'));
 const secrets=JSON.parse(await readFile(join(fixture,'secrets.json'))),client=JSON.parse(await readFile(join(fixture,'client.json')));
 globalThis.fetch=()=>{throw Error('External request blocked in integrated local rehearsal');};
 let protectedAssets=0,overlayAssets=0,retainedDowngrade=null;
 const probe={...client.accounts[1],id:'fictional-downgrade',email:'downgrade@example.invalid'};
 const template=db.prepare('SELECT * FROM accounts WHERE id=?').get(client.accounts[1].id);
 const names=Object.keys(template);assert.ok(names.every(n=>/^[a-z_]+$/.test(n)));
 db.prepare('INSERT INTO accounts('+names.join(',')+') VALUES('+names.map(()=>'?').join(',')+')').run(...names.map(n=>n==='id'?probe.id:n==='email'?probe.email:template[n]));
 db.prepare('INSERT INTO memberships(owner_id,paid_until,trial_started_at,trial_ends_at) VALUES(?,?,?,0)').run(probe.id,Date.now()+86400000,Date.now());
 for(const variant of ['candidate','rollback']){
  const module=await import(pathToFileURL(join(fixture,variant,'worker.mjs')));
  const env={...secrets,PREVIEW_LOGIN_LIMITER:{limit:async()=>({success:true})},
   ASSETS:{fetch:async req=>{
    let name=new URL(req.url).pathname.slice(1)||'index.html';if(['support','terms','privacy','storage','cancellation'].includes(name))name+='.html';
    try{return new Response(await readFile(join(pkg,'full-assets',name)),{headers:{'content-type':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html':'application/octet-stream'}});}
    catch{return new Response(null,{status:404});}
   }},DB:{prepare(sql){return{bind(...args){return{
    first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),
    run:async()=>({meta:{changes:db.prepare(sql).run(...args).changes}})
   };}};}}};
  const send=req=>checkedFixtureRequest(req,variant,{send:q=>module.default.fetch(q,env,{}),wait:async()=>{}});
  const request=(path,operator,cookies='',method='GET',body)=>new Request(client.host+path,{method,body,redirect:'manual',
   headers:{origin:client.host,...(operator?{'x-sidekick-qa':client.token}:{}),...(cookies?{cookie:cookies}:{}),...(body?{'content-type':'application/x-www-form-urlencoded'}:{})}});
  // Both exact variants protect the new module, not only known legacy paths.
  assert.equal((await send(request('/career-pathways.js',false))).status,404);
  assert.equal((await send(request('/career-pathways.js',true))).status,401);
  for(const [path,spec]of Object.entries(record.backing)){
   const r=await send(request('/__qa/baseline'+path,true));assert.equal(r.status,200,path);
   const bytes=Buffer.from(await r.arrayBuffer());assert.equal(bytes.length,spec.bytes);assert.equal(digest(bytes),spec.sha256);protectedAssets++;
  }
  console.log(await checkMainScopedHostedDelta(fixture,variant,send));
  {
   const cookies=new Map();
   const login=async(path,form)=>{
    const r=await send(request(path,true,[...cookies].map(([k,v])=>k+'='+v).join('; '),'POST',new URLSearchParams(form)));
    assert.equal(r.status,303);for(const row of r.headers.getSetCookie()){const pair=row.split(';',1)[0],i=pair.indexOf('=');cookies.set(pair.slice(0,i),pair.slice(i+1));}
   };
   await login('/__preview/login',{password:client.gate,next:'/'});
   await login('/__preview/account/login',{email:variant==='candidate'?client.accounts[0].email:probe.email,password:variant==='candidate'?client.accounts[0].password:probe.password,next:'/'});
   const cookie=[...cookies].map(([k,v])=>k+'='+v).join('; ');
   if(variant==='candidate'){
   for(const [path,spec]of Object.entries(record.overlays)){
    const r=await send(request(mappedAssetPath(path),true,cookie));assert.equal(r.status,200,path);
    let bytes=Buffer.from(await r.arrayBuffer());
    if(path==='/index.html'){
     const insertion='<script defer src="/owner-account.js"></script></body>',text=bytes.toString();
     assert.equal(text.split(insertion).length,2);bytes=Buffer.from(text.replace(insertion,'</body>'));
    }
    assert.equal(digest(bytes),spec.sha256,path);overlayAssets++;
   }
   assert.equal((await send(request('/owner-account.js',true))).status,401);
   const owner=await send(request('/owner-account.js',true,cookie));assert.equal(owner.status,200);
   assert.equal(digest(Buffer.from(await owner.arrayBuffer())),record.ownerScript.sha256);
   cookies.clear();
   await login('/__preview/login',{password:client.gate,next:'/'});
   await login('/__preview/account/login',{email:probe.email,password:probe.password,next:'/'});
   }
   const probeCookie=[...cookies].map(([k,v])=>k+'='+v).join('; ');
   const getProbe=async()=>{const r=await send(request('/api/workspace',true,probeCookie));assert.equal(r.status,200);return r.json();};
   const putProbe=async(data,status)=>{const r=await send(new Request(client.host+'/api/workspace',{method:'PUT',redirect:'manual',
    headers:{origin:client.host,'x-sidekick-qa':client.token,cookie:probeCookie,'content-type':'application/json'},
    body:JSON.stringify({...data,accountId:probe.id,doiWorkspaceVersion:1,learningSourceVersion:1})}));assert.equal(r.status,status);return r.json();};
   if(variant==='candidate'){
    const before=await getProbe();assert.equal(before.membership.kind,'paid');
    const large=validateWorkspace({...emptyWorkspace(),saved:Array.from({length:11},(_,i)=>({id:'MED:'+(9876501+i),pmid:String(9876501+i),title:'Fictional downgrade source '+i}))});
    const paid=await putProbe({workspace:large,revision:before.revision},200);
    db.prepare('UPDATE memberships SET paid_until=? WHERE owner_id=?').run(Date.now()-1,probe.id);
    const free=await getProbe();assert.equal(free.membership.kind,'free');assert.deepEqual(free.workspace,large);
    const edited=structuredClone(large);edited.saved[0].notes='Existing work remains editable after downgrade';
    await putProbe({workspace:edited,revision:paid.revision},200);
    const extra=structuredClone(edited);extra.saved.push({...extra.saved[0],id:'MED:9876599',pmid:'9876599'});
    const after=await getProbe();await putProbe({workspace:extra,revision:after.revision,membership:{kind:'paid'}},402);
    retainedDowngrade=await getProbe();assert.deepEqual(retainedDowngrade.workspace,edited);assert.equal(retainedDowngrade.revision,after.revision);
   }else assert.deepEqual(await getProbe(),retainedDowngrade);

  }
 }
 const receipt={kind:'integrated-protected-feature-local-runtime',candidateSHA256:record.candidateSHA256,rollbackSHA256:record.rollbackSHA256,
  manifestSHA256:record.manifestSHA256,backingChecks:protectedAssets,overlayChecks:overlayAssets,ownerScript:true,
  downgradeReadEditRetained:true,overLimitNewWritesRejected:true,downgradePreservedOnFloor:true,newAssetAnonymousDenied:true,fictionalAuth:true,sameD1TypedRollback:true,accountIsolation:true,staleWriteProtection:true,
  networkRequests:0,localOnly:true,hostedVerified:false,physicalAcceptance:false,deploymentAllowed:false};
 assert.equal(protectedAssets,128);assert.equal(overlayAssets,33);
 completedReceipt=receipt;
}finally{
 globalThis.fetch=priorFetch;db.close();
 if(attached)execFileSync('git',['worktree','remove','--force',source],{cwd:repo,stdio:'pipe'});
 await rm(root,{recursive:true,force:true});
}

assert.ok(completedReceipt);completedReceipt.temporaryLocalResourcesRemoved=true;
await writeFile(join(pkg,'local-runtime.json'),JSON.stringify(completedReceipt,null,2)+'\n',{flag:'wx',mode:0o600});
console.log(JSON.stringify(completedReceipt,null,2));
