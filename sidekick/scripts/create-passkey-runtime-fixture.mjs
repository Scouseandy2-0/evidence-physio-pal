// Synthetic WebAuthn fixture only. The private key is generated in this
// process and never saved. These are not a real user's enrolled credentials.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {generateKeyPairSync,randomBytes,createHash,sign} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
const qa=createRequire(resolve(process.env.PHYSIOSIDEKICK_PASSKEY_MODULES||'qa/passkey-runtime/node_modules','package.json'));
const {encodeCBOR}=qa('@levischuck/tiny-cbor');
const b64=b=>Buffer.from(b).toString('base64url'),bytes=s=>new Uint8Array(Buffer.from(s,'base64url'));
const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'}),jwk=publicKey.export({format:'jwk'});
const cose=new Map([[1,2],[3,-7],[-1,1],[-2,bytes(jwk.x)],[-3,bytes(jwk.y)]]);
const credentialID=randomBytes(32),challenge=b64(randomBytes(32));
const rpID='public-key-fixture.invalid',origin='https://'+rpID;
const digest=b=>createHash('sha256').update(b).digest();
function authData({flags=0x1d,rp=rpID,counter=0}={}){const count=Buffer.alloc(4);count.writeUInt32BE(counter);return Buffer.concat([digest(rp),Buffer.from([flags]),count]);}
function assertion({flags=0x1d,rp=rpID,counter=0,clientOrigin=origin,clientChallenge=challenge,type='webauthn.get'}={}){
 const clientDataJSON=Buffer.from(JSON.stringify({type,challenge:clientChallenge,origin:clientOrigin,crossOrigin:false}));
 const authenticatorData=authData({flags,rp,counter});
 return {id:b64(credentialID),rawId:b64(credentialID),type:'public-key',clientExtensionResults:{},response:{clientDataJSON:b64(clientDataJSON),authenticatorData:b64(authenticatorData),signature:b64(sign('sha256',Buffer.concat([authenticatorData,digest(clientDataJSON)]),privateKey)),userHandle:null}};
}
const length=Buffer.alloc(2);length.writeUInt16BE(credentialID.length);
const registrationAuth=Buffer.concat([authData({flags:0x5d}),Buffer.alloc(16),length,credentialID,encodeCBOR(cose)]);
const registration={id:b64(credentialID),rawId:b64(credentialID),type:'public-key',clientExtensionResults:{},response:{clientDataJSON:b64(Buffer.from(JSON.stringify({type:'webauthn.create',challenge,origin,crossOrigin:false}))),attestationObject:b64(encodeCBOR(new Map([['fmt','none'],['attStmt',new Map()],['authData',new Uint8Array(registrationAuth)]]))),transports:['internal']}};
const good=assertion(),badSignature=structuredClone(good),sig=Buffer.from(badSignature.response.signature,'base64url');sig[sig.length-1]^=1;badSignature.response.signature=b64(sig);
const fixture={scope:'Synthetic software-authenticator fixture. No real account, real device enrollment, private key or provider identifier.',rpID,origin,challenge,credential:{id:b64(credentialID),publicKey:b64(encodeCBOR(cose)),counter:0,transports:['internal']},registration,authentication:good,invalid:{'wrong-origin':assertion({clientOrigin:'https://other-fixture.invalid'}),'wrong-challenge':assertion({clientChallenge:b64(randomBytes(32))}),'wrong-rp':assertion({rp:'other-fixture.invalid'}),'missing-uv':assertion({flags:0x19}),'bad-signature':badSignature,'replayed-counter':assertion({counter:7}),'wrong-type':assertion({type:'webauthn.create'})}};
await writeFile('qa/passkey-runtime/fixture.json',JSON.stringify(fixture,null,2)+'\n');
console.log('Created public-only synthetic fixture; private key discarded with this process.');
