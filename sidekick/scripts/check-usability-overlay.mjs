import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile,mkdtemp,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {randomUUID,pbkdf2Sync} from 'node:crypto';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {usabilityAssets} from '../release/usability/overlay.mjs';
const candidate=process.argv[2]==='--appjs-candidate';
assert.ok(process.argv.length===2||(candidate&&process.argv.length===3),'Unexpected overlay verifier arguments');
const input=JSON.parse(await readFile(candidate?'dist-appjs-candidate/patch-input.json':'release/usability/patch-input.json','utf8'));
const origin='https://physiosidekick-preview.theconfidentphysio.workers.dev';
const baseline='310cfe26e3931d79843e33d816405e3413bcb439';
const base=p=>execFileSync('git',['show',baseline+':sidekick/'+p],{encoding:'utf8'});
const css=base('web/styles.css'),js=base('web/app.js');
const buildOptions={bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,legalComments:'eof',write:false};
const before=(await build({...buildOptions,stdin:{contents:base('src/portfolio-exports.js'),resolveDir:resolve('src'),sourcefile:'portfolio-exports.js'}})).outputFiles[0].contents;
const html='<html><body>fictional preview asset</body></html>';
const data={'/app.js':js,'/styles.css':css,'/portfolio-exports.js':before,'/index.html':html};
const headersBase={'cache-control':'no-store, private','vary':'Cookie','x-content-type-options':'nosniff','content-security-policy':"default-src 'self'",'etag':'"before"'};
const types={'/app.js':'text/javascript','/styles.css':'text/css','/portfolio-exports.js':'text/javascript','/index.html':'text/html'};
const assets=req=>{const path=new URL(req.url).pathname;return new Response(data[path],{status:data[path]?200:404,headers:{...headersBase,'content-type':types[path]||'text/plain'}});};
const allowed=usabilityAssets(assets,input);
let checks=0;
for(const file of ['/app.js','/styles.css']){
 const r=await allowed(new Request(origin+file+'?v=example'));assert.equal(await r.text(),await readFile('web'+file,'utf8'));
 assert.equal(r.headers.get('x-physiosidekick-usability'),'2026-12-05-voiceover-polish');assert.equal(r.headers.get('content-security-policy'),headersBase['content-security-policy']);assert.equal(r.headers.get('etag'),null);checks++;
}
for(const status of [302,401,403,404,503]){
 const deny=new Response('gated',{status,headers:{...headersBase,'content-type':'text/javascript'}});
 const response=await usabilityAssets(()=>deny,input)(new Request(origin+'/app.js'));
 assert.equal(response,deny);assert.equal(await response.text(),'gated');checks++;
}
for(const u of [origin+'/index.html',origin+'/api/account','https://else.example.invalid/app.js']){
 const r=await allowed(new Request(u));assert.equal(r.headers.get('etag'),'"before"');assert.equal(r.headers.has('x-physiosidekick-usability'),false);checks++;
}
const str=new TextDecoder().decode(before),[needle,replacement]=input.changes['/portfolio-exports.js'][0];
assert.ok(str.includes(needle));
const expected=str.replace(needle,replacement);
const compare=async (body,expectedText)=>{
 const reply=await usabilityAssets(()=>new Response(body,{headers:{...headersBase,'content-type':'text/javascript'}}),input)(new Request(origin+'/portfolio-exports.js'));
 assert.equal(await reply.text(),expectedText);checks++;
};
await compare(before,expected);
for(const size of [260,8192,65535]){
 const stream=new ReadableStream({start(c){for(let i=0;i<before.length;i+=size)c.enqueue(before.subarray(i,i+size));c.close();}});
 await compare(stream,expected);
}
const unknown=str.replace(needle,'/* fixture: unmatched renderer */'+needle.replace('pageSize:','pageSize /* changed */:'));
await compare(unknown,unknown);
const bad=await usabilityAssets(()=>new Response(js.replace(input.changes['/app.js'].at(-1)[0],'// broken'),{headers:{...headersBase,'content-type':'text/javascript'}}),input)(new Request(origin+'/app.js'));
assert.equal(bad.headers.has('x-physiosidekick-usability'),false);assert.match(await bad.text(),/broken/);checks++;
const requireRuntime=createRequire(resolve('qa/passkey-runtime/node_modules/package.json')),{Miniflare,convertV4MiniflareOptions}=requireRuntime('miniflare');
const dir=await mkdtemp(join(tmpdir(),'psk-overlay-workerd-'));let mf;
try{
 const scriptPath=join(dir,'index.mjs');
 await writeFile(scriptPath,await readFile(candidate?'dist-appjs-candidate/index.mjs':'dist-usability/index.mjs'));
 const options={rootPath:dir,modules:true,scriptPath,compatibilityDate:'2026-11-30',compatibilityFlags:['nodejs_compat'],
  d1Databases:{DB:randomUUID()},ratelimits:{PREVIEW_LOGIN_LIMITER:{namespace_id:'445566',simple:{limit:100,period:60}}},
  serviceBindings:{ASSETS:assets},outboundService:()=>{throw Error('Provider access forbidden');},
  bindings:{ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'preview-owner',PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',
   PREVIEW_SESSION_SECRET:'fictional-preview-secret-001-do-not-use',PREVIEW_PASSWORD:'fictional-test-password'}};
 mf=new Miniflare(convertV4MiniflareOptions?convertV4MiniflareOptions(options):options);
 for(const path of ['/','/app.js','/styles.css','/portfolio-exports.js','/api/account','/api/billing/checkout']){
  const r=await mf.dispatchFetch(origin+path,{redirect:'manual',headers:{accept:'text/html'}});
  assert.ok([302,401,404,503].includes(r.status),path+': '+r.status);
  assert.equal(r.headers.has('x-physiosidekick-usability'),false);checks++;
 }
 const db=await mf.getD1Database('DB');
 for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')&&!/^0009|^0012/.test(x)).sort()){
  const sql=(await readFile('drizzle/'+file,'utf8')).replace(/--[^\n]*/g,'');
  for(const m of sql.matchAll(/\s*(CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g))await db.prepare(m[1]).run();
 }
 const pw='fictional-user-password',salt=Buffer.alloc(16,1),now=Date.now();
 await db.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,recovery_code_hash,created_at,updated_at) VALUES('preview-owner','fiction@example.invalid','Fiction','owner',?,?,100000,'fictional-emergency-hash',?,?)").bind(pbkdf2Sync(pw,salt,100000,32,'sha256').toString('base64url'),salt.toString('base64url'),now,now).run();
 await db.prepare("INSERT INTO workspaces VALUES('preview-owner','fictional-record',1,'unchanged')").run();
 const workspace=await db.prepare('SELECT * FROM workspaces').first(),jar=new Map();
 const call=async(path,body)=>{
  const response=await mf.dispatchFetch(origin+path,{redirect:'manual',method:body?'POST':'GET',headers:{origin,accept:'text/html','cf-connecting-ip':'192.0.2.88',
   cookie:[...jar].map(x=>x.join('=')).join('; '),...(body?{'content-type':'application/x-www-form-urlencoded'}:{})},...(body?{body:new URLSearchParams(body).toString()}:{})});
  for(const c of response.headers.getSetCookie()){const pair=c.split(';')[0],i=pair.indexOf('=');jar.set(pair.slice(0,i),pair.slice(i+1));}
  return response;
 };
 assert.equal((await call('/__preview/login',{password:'fictional-test-password',next:'/owner-setup'})).status,303);
 assert.equal((await call('/__preview/account/login',{email:'fiction@example.invalid',password:pw,next:'/owner-setup'})).status,303);checks++;
 const ready=await call('/owner-setup');assert.equal(ready.status,200);assert.match(await ready.text(),/Verify enrollment access/);checks++;
 for(const [p,wanted] of [['/app.js',await readFile('web/app.js','utf8')],['/styles.css',await readFile('web/styles.css','utf8')],['/portfolio-exports.js',expected]]){
  const r=await call(p);assert.equal(r.status,200,p);assert.equal(await r.text(),wanted);checks++;
 }
 assert.deepEqual(await db.prepare('SELECT * FROM workspaces').first(),workspace);
 assert.equal((await db.prepare('SELECT count(*) n FROM passkey_credentials').first()).n,0);checks++;
 console.log(JSON.stringify({passed:true,checks,scope:'Exact incumbent + asset-only appendix, local workerd and synthetic assets; no Cloudflare changes'}));
}finally{await mf?.dispose();await rm(dir,{recursive:true,force:true});}
