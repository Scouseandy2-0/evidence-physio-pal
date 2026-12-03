// Synthetic authenticator for application QA only. Ephemeral private key stays
// in this request/test process and is never persisted or returned in a report.
import {isoCBOR,isoBase64URL} from '@simplewebauthn/server/helpers';
import {AsnSerializer} from '@peculiar/asn1-schema';
import {ECDSASigValue} from '@peculiar/asn1-ecc';
const b64=isoBase64URL.fromBuffer,bytes=isoBase64URL.toBuffer,utf8=s=>new TextEncoder().encode(s);
const digest=async bytes=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
const concat=(...arrays)=>{const out=new Uint8Array(arrays.reduce((s,a)=>s+a.length,0));let i=0;for(const a of arrays){out.set(a,i);i+=a.length;}return out;};
export async function authenticator({origin,rpID,handle,counter=0,flags=0x1d,id}={}){
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
  const credentialID=id?bytes(id):crypto.getRandomValues(new Uint8Array(32));
  const cose=isoCBOR.encode(new Map([[1,2],[3,-7],[-1,1],[-2,bytes(jwk.x)],[-3,bytes(jwk.y)]]));
  async function data(f,c,rp){const count=new Uint8Array(4);new DataView(count.buffer).setUint32(0,c);return concat(await digest(utf8(rp)),new Uint8Array([f]),count);}
  function client(type,challenge,overrides={}){return utf8(JSON.stringify({type,challenge,origin,crossOrigin:false,...overrides}));}
  const common={id:b64(credentialID),rawId:b64(credentialID),type:'public-key',clientExtensionResults:{}};
  return {id:common.id,handle,publicKey:b64(cose),
    async registration(challenge,overrides={}){
      const length=new Uint8Array(2);new DataView(length.buffer).setUint16(0,credentialID.length);
      const auth=concat(await data(overrides.flags??(flags|0x40),counter,overrides.rpID||rpID),new Uint8Array(16),length,credentialID,cose);
      return {...common,response:{clientDataJSON:b64(client('webauthn.create',challenge,overrides.client)),transports:['internal'],
        attestationObject:b64(isoCBOR.encode(new Map([['fmt','none'],['attStmt',new Map()],['authData',auth]])))}};
    },
    async assertion(challenge,overrides={}){
      const clientData=client('webauthn.get',challenge,overrides.client),auth=await data(overrides.flags??flags,overrides.counter??counter,overrides.rpID||rpID);
      const raw=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,concat(auth,await digest(clientData))));
      const sig=new ECDSASigValue({r:raw.slice(0,32).buffer,s:raw.slice(32).buffer});
      return {...common,response:{clientDataJSON:b64(clientData),authenticatorData:b64(auth),signature:b64(AsnSerializer.serialize(sig,ECDSASigValue)),userHandle:Object.hasOwn(overrides,'handle')?overrides.handle:handle}};
    }
  };
}
