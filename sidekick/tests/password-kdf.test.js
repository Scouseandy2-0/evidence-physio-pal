import test from 'node:test';
import assert from 'node:assert/strict';
import {scryptSync} from 'node:crypto';
import {hashPassword,verifyPassword} from '../worker/accounts.js';
import {hashScryptPassword,verifyScryptPassword,PasswordKdfUnavailable,SCRYPT_PARAMETERS} from '../worker/password-kdf.js';
const row=record=>({password_hash:record.hash,password_salt:record.salt,password_iterations:record.iterations});
test('new password records use fixed scrypt parameters with fresh per-password salt and match Node independently',async()=>{
 const password='Fictional long test password';
 const first=await hashPassword(password),second=await hashPassword(password);
 assert.equal(first.iterations,0);assert.match(first.hash,/^scrypt-v1\$[A-Za-z0-9_-]{43}$/);assert.notEqual(first.salt,second.salt);assert.notEqual(first.hash,second.hash);
 const expected=scryptSync(password,Buffer.from(first.salt,'base64url'),32,SCRYPT_PARAMETERS).toString('base64url');
 assert.equal(first.hash,'scrypt-v1$'+expected);assert.equal(await verifyPassword(password,row(first)),true);assert.equal(await verifyPassword('wrong fictional password',row(first)),false);
});
test('legacy PBKDF2 remains readable and explicit legacy construction is not the default',async()=>{
 const legacy=await hashPassword('Fictional legacy password',100000);
 assert.equal(legacy.iterations,100000);assert.ok(!legacy.hash.includes('$'));
 assert.equal(await verifyPassword('Fictional legacy password',row(legacy)),true);
 assert.equal(await verifyPassword('Wrong legacy password',row(legacy)),false);
 await assert.rejects(hashPassword('Fictional legacy password',999),TypeError);
});
test('invalid versions, parameters, encodings and oversized passwords fail before invoking scrypt',async()=>{
 const fixture=await hashScryptPassword('Fictional password for malformed rows'),valid=row(fixture);
 for(const changed of [{password_hash:'scrypt-v2$'+fixture.hash.split('$')[1]},{password_hash:fixture.hash+'='},{password_hash:fixture.hash.slice(0,-1)},{password_salt:'invalid!'},{password_salt:Buffer.alloc(15).toString('base64url')},{password_iterations:100000},{password_iterations:'0'}])assert.equal(await verifyScryptPassword('Fictional password for malformed rows',{...valid,...changed}),false);
 assert.equal(await verifyPassword('x'.repeat(129),valid),false);
 assert.equal(await verifyPassword('',valid),false);
 await assert.rejects(hashScryptPassword('x'.repeat(129)),TypeError);
});
test('an eight-way burst admits at most two memory-hard KDFs without queuing; capacity recovers after completion',async()=>{
 const attempts=await Promise.allSettled(Array.from({length:8},()=>hashScryptPassword('Fictional capacity password')));
 assert.equal(attempts.filter(r=>r.status==='fulfilled').length,2);
 const refused=attempts.filter(r=>r.status==='rejected');assert.equal(refused.length,6);assert.ok(refused.every(r=>r.reason instanceof PasswordKdfUnavailable));
 assert.match((await hashScryptPassword('Fictional post-burst password')).hash,/^scrypt-v1\$/);
});
