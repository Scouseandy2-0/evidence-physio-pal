// Offline-only fixture preparation. No filesystem outside the new private
// directory is written. This script never invokes Wrangler or talks to Cloudflare.
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,chmodSync,existsSync} from 'node:fs';
import {randomBytes,randomInt} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const target=process.argv[2];
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const main=JSON.parse(readFileSync(join(root,'wrangler.jsonc'),'utf8'));
function readFixture(dir){
 const identity=JSON.parse(readFileSync(join(dir,'fixture.json'),'utf8'));
 assert.match(identity.name,/^physiosidekick-research-qa-[a-f0-9]{16}$/);
 assert.equal(identity.database,identity.name+'-db');
 assert.notEqual(identity.name,main.name);
 return identity;
}
function create(){
 const dir=mkdtempSync(join(tmpdir(),'sidekick-research-qa-'));chmodSync(dir,0o700);
 const name='physiosidekick-research-qa-'+randomBytes(8).toString('hex');
 const database=name+'-db';
 const privateWrite=(file,value)=>writeFileSync(join(dir,file),JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'});
 privateWrite('fixture.json',{name,database,namespace:String(randomInt(100000000,999999999))});
 privateWrite('secrets.json',{PREVIEW_PASSWORD:randomBytes(32).toString('base64url'),PREVIEW_SESSION_SECRET:randomBytes(32).toString('base64url')});
 console.log('Private fixture directory:',dir);
 console.log('New Worker:',name,'\nNew D1 database:',database);
}
function bind(dir,account,id,name,{dryRun=false,providerProbe=false}={}){
 assert.match(account,/^[a-f0-9]{32}$/i);assert.match(id,uuid);
 assert.ok(!main.d1_databases.some(db=>db.database_id.toLowerCase()===id.toLowerCase()),'Refusing the main preview database');
 const identity=readFixture(dir);
 assert.equal(name,identity.database,'Database name does not match the new fixture');
 const entry=join(root,'dist-preview/server/index.js');
 assert.ok(existsSync(entry),'Run both app builds before preparing deployment');
 const config={account_id:account,name:identity.name,main:entry,compatibility_date:'2026-11-30',compatibility_flags:['nodejs_compat'],
  workers_dev:false,preview_urls:false,observability:{enabled:false},
  assets:{directory:join(root,'web'),binding:'ASSETS',run_worker_first:true},
  ratelimits:[{name:'PREVIEW_LOGIN_LIMITER',namespace_id:identity.namespace,simple:{limit:5,period:60}}],
  d1_databases:[{binding:'DB',database_name:name,database_id:id,migrations_dir:join(root,'drizzle')}],
  vars:{ACCOUNT_MODE:'single',PREVIEW_OWNER_ID:'fictional-research-owner',PREVIEW_OWNER_EMAIL:'fictional@example.invalid',PREVIEW_OWNER_NAME:'Fictional Research QA',
    PLUS_BILLING_ENABLED:'false',PLUS_MERCHANT_READY:'false',DOI_WORKSPACE:'false',OPENALEX_PILOT:'false'}};
 for(const [file,value] of Object.entries(dryRun?{'dry-run.json':config}:providerProbe?{
  'provider-offline.json':config,
  'provider-probe.json':{...config,workers_dev:true,vars:{...config.vars,OPENALEX_PILOT:'true',OPENALEX_REQUIRE_KEY:'true'}}
 }:{
  'dark.json':config,'paused.json':{...config,workers_dev:true},
  'active.json':{...config,workers_dev:true,vars:{...config.vars,DOI_WORKSPACE:'true',OPENALEX_PILOT:'true'}}})){
   writeFileSync(join(dir,file),JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'});
 }
 console.log(dryRun?'Generated synthetic dry-run config only.':providerProbe?'Prepared provider-only and no-route configs. DOI writes remain off.':'Prepared dark, paused and active configs. Nothing has been deployed.');
}
if(target==='init'&&process.argv.length===3)create();
else if(target==='bind'&&process.argv.length===7)bind(resolve(process.argv[3]),process.argv[4],process.argv[5],process.argv[6]);
else if(target==='provider-config'&&process.argv.length===4){
 const dir=resolve(process.argv[3]),old=JSON.parse(readFileSync(join(dir,'dark.json'),'utf8'));
 assert.equal(old.account_id,'671951196d158c64338d275cbf853653');
 assert.equal(old.name,readFixture(dir).name);
 assert.equal(old.d1_databases?.length,1);
 const db=old.d1_databases[0];
 assert.equal(db.binding,'DB');
 bind(dir,old.account_id,db.database_id,db.database_name,{providerProbe:true});
} else if(target==='dry-run-config'&&process.argv.length===4){
 const dir=resolve(process.argv[3]),fixture=readFixture(dir);
 bind(dir,'0'.repeat(32),'00000000-0000-4000-8000-000000000001',fixture.database,{dryRun:true});
} else throw Error('Use init, bind <private-dir> <account-id> <new-db-id> <new-db-name>, provider-config <private-dir>, or dry-run-config <private-dir>.');
