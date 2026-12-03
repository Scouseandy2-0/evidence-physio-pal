// Versioned native scrypt record, using the hosted-tested OWASP parameter set.
// A small per-isolate admission guard prevents concurrent memory amplification.
const PREFIX='scrypt-v1$';
export const SCRYPT_PARAMETERS=Object.freeze({N:32768,r:8,p:3,maxmem:64*1024*1024});
export const MAX_PARALLEL_PASSWORD_KDFS=2;
let active=0;
export class PasswordKdfUnavailable extends Error {
 constructor(){super('Password verification is temporarily unavailable. Retry shortly.');this.name='PasswordKdfUnavailable';}
}
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function decode(value,length){
 if(typeof value!=='string'||!/^[A-Za-z0-9_-]+$/.test(value))return null;
 try {const bytes=Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));return bytes.length===length&&encode(bytes)===value?bytes:null;}catch{return null;}
}
export function isScryptRecord(row){return typeof row?.password_hash==='string'&&row.password_hash.startsWith(PREFIX);}
async function derive(password,salt){
 if(active>=MAX_PARALLEL_PASSWORD_KDFS)throw new PasswordKdfUnavailable();
 active++;
 try {
  const {scrypt}=await import('node:crypto');
  return await new Promise((resolve,reject)=>scrypt(new TextEncoder().encode(password),salt,32,SCRYPT_PARAMETERS,(error,key)=>error?reject(error):resolve(new Uint8Array(key))));
 }catch{throw new PasswordKdfUnavailable();}finally{active--;}
}
export async function hashScryptPassword(password){
 if(typeof password!=='string'||password.length<1||password.length>128)throw new TypeError('Invalid password length');
 const salt=crypto.getRandomValues(new Uint8Array(16));
 return {hash:PREFIX+encode(await derive(password,salt)),salt:encode(salt),iterations:0};
}
export async function verifyScryptPassword(password,row){
 if(typeof password!=='string'||password.length<1||password.length>128||!isScryptRecord(row)||row.password_iterations!==0)return false;
 const salt=decode(row.password_salt,16),expected=decode(row.password_hash.slice(PREFIX.length),32);
 if(!salt||!expected)return false;
 const actual=await derive(password,salt);let difference=0;
 for(let i=0;i<32;i++)difference|=actual[i]^expected[i];
 return difference===0;
}
