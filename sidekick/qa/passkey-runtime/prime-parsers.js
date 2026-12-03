// Compile the synchronous CBOR/ASN.1 parsing paths during isolate startup.
// This performs no cryptography, I/O, verification, enrollment or authentication.
// Dummy syntax bytes are discarded; request validation remains unchanged.
import {isoCBOR,isoBase64URL,parseAuthenticatorData,decodeAttestationObject,decodeCredentialPublicKey,decodeClientDataJSON,convertAAGUIDToString} from '@simplewebauthn/server/helpers';
import {AsnParser} from '@peculiar/asn1-schema';
import {ECDSASigValue} from '@peculiar/asn1-ecc';
const key=isoCBOR.encode(new Map([[1,2],[3,-7],[-1,1],[-2,new Uint8Array(32).fill(1)],[-3,new Uint8Array(32).fill(1)]]));
const syntax=new Uint8Array(56+key.length);syntax[32]=0x45;syntax[54]=1;syntax[55]=1;syntax.set(key,56);
parseAuthenticatorData(syntax);
decodeCredentialPublicKey(key);
decodeAttestationObject(isoCBOR.encode(new Map([['fmt','none'],['attStmt',new Map()],['authData',syntax]])));
decodeClientDataJSON(isoBase64URL.fromBuffer(new TextEncoder().encode(JSON.stringify({type:'webauthn.create',challenge:'AA',origin:'https://parser-syntax.invalid',crossOrigin:false}))));
convertAAGUIDToString(new Uint8Array(16));
AsnParser.parse(new Uint8Array([0x30,0x06,0x02,0x01,0x01,0x02,0x01,0x01]),ECDSASigValue);
