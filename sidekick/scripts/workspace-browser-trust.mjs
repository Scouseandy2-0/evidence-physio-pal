// Align this executor's test Chromium with its existing platform trust anchor.
// Never disable TLS validation or touch the user's connected browser profile.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,realpathSync,existsSync,mkdirSync,readdirSync,unlinkSync,rmdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {X509Certificate,createHash} from 'node:crypto';
export function prepareWorkspaceBrowserTrust(env=process.env,{databaseDirectory=join(homedir(),'.pki','nssdb')}={}){
 if(!env.CODEX_PROXY_CERT)return ()=>{};
 assert.equal(realpathSync(env.CODEX_PROXY_CERT),realpathSync(env.NODE_EXTRA_CA_CERTS),'Use only the platform anchor already trusted by Node.');
 const bytes=readFileSync(env.CODEX_PROXY_CERT),certificate=new X509Certificate(bytes);
 assert.equal(certificate.ca,true);assert.ok(Date.parse(certificate.validTo)>Date.now());
 const nickname='PhysioSidekick-workspace-'+createHash('sha256').update(certificate.raw).digest('hex').slice(0,16);
 const database='sql:'+databaseDirectory;
 const call=args=>execFileSync('certutil',args,{stdio:['ignore','pipe','pipe'],encoding:'utf8'});
 // A fresh executor can have certutil but no NSS database. Initialise only an
 // absent/empty executor directory; never repair or replace an existing store.
 const existed=existsSync(databaseDirectory),created=!existed||readdirSync(databaseDirectory).length===0;
 if(created){mkdirSync(databaseDirectory,{recursive:true,mode:0o700});call(['-N','--empty-password','-d',database]);}
 const removeOwnedDatabase=()=>{
  if(!created)return;
  const files=readdirSync(databaseDirectory);
  assert.ok(files.every(name=>['cert9.db','key4.db','pkcs11.txt'].includes(name)),'Unexpected NSS file; preserve for reconciliation');
  for(const name of files)unlinkSync(join(databaseDirectory,name));
  if(!existed)rmdirSync(databaseDirectory);
 };
 const initial=call(['-L','-d',database]);
 assert.ok(!initial.includes(nickname),'An earlier owned trust entry needs reconciliation before a new test.');
 call(['-A','-d',database,'-n',nickname,'-t','C,,','-i',env.CODEX_PROXY_CERT]);
 let removed=false;
 return ()=>{
  if(removed)return;
  call(['-D','-d',database,'-n',nickname]);
  assert.ok(!call(['-L','-d',database]).includes(nickname));removeOwnedDatabase();removed=true;
 };
}
