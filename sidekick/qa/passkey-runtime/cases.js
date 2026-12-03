import './prime-parsers.js';
import {verifyRegistrationResponse,verifyAuthenticationResponse} from '@simplewebauthn/server';
import fixture from './fixture.json' with {type:'json'};
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
export const sequentialCases=['register','auth','wrong-origin','wrong-challenge','wrong-rp','missing-uv','bad-signature','replayed-counter','wrong-type'];
export const plans=[...sequentialCases,...Array(8).fill('auth'),'auth-after'];
export async function executeCase(kind){
 const start=Date.now();
 const common={expectedOrigin:fixture.origin,expectedRPID:fixture.rpID,expectedChallenge:fixture.challenge,requireUserVerification:true};
 let label;
 if(kind==='register'){
  const result=await verifyRegistrationResponse({...common,response:fixture.registration,supportedAlgorithmIDs:[-7]});
  if(!result.verified||result.registrationInfo?.credential.id!==fixture.credential.id||!result.registrationInfo?.userVerified)throw Error('QA_ASSERT:Valid UV registration rejected');
  label='Standards library verifies the synthetic ES256 registration and required UV flag';
 }else if(kind==='auth'||kind==='auth-after'){
  const result=await verifyAuthenticationResponse({...common,response:fixture.authentication,credential:{...fixture.credential,publicKey:decode(fixture.credential.publicKey)}});
  if(!result.verified||!result.authenticationInfo?.userVerified)throw Error('QA_ASSERT:Valid authentication rejected');
  label='Standards library verifies a synthetic ES256 assertion with required UV';
 }else{
  if(!Object.hasOwn(fixture.invalid,kind))throw Error('QA_ASSERT:Unknown public-key case');
  let accepted=false;
  try{accepted=(await verifyAuthenticationResponse({...common,response:fixture.invalid[kind],credential:{...fixture.credential,publicKey:decode(fixture.credential.publicKey),counter:kind==='replayed-counter'?7:0}})).verified;}catch{}
  if(accepted)throw Error('QA_ASSERT:Invalid '+kind+' accepted');
  label='Standards library rejects '+kind;
 }
 return {passed:true,checks:[label],wallTimeMs:Date.now()-start};
}
