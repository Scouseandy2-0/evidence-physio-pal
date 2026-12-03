export const revision='passkey-app-http-r2';
export const origin='https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev';
export const fixturePassword='Fictional-passkey-application-only-20261203';
export const fixtureEmergencyCode='Q'.repeat(43);
export const plan={
 'initial-account':['/api/account',200,'GET'],
 'bootstrap':['/api/account/passkeys/bootstrap',200],
 'restricted-account':['/api/account',200,'GET'],
 'register-options':['/api/account/passkeys/register/options',200],
 'register-finish':['/api/account/passkeys/register/finish',201],
 'login-options':['/api/account/passkeys/auth/options',200],
 'login-finish':['/api/account/passkeys/auth/finish',200],
 'replay':['/api/account/passkeys/auth/finish',400],
 'account':['/api/account',200,'GET'],
 'last-remove':['/api/account/passkeys/remove',409],
 'recovery-code':['/api/account/passkeys/recovery-code',200],
 'activate':['/api/account/passkeys/activate',200],
 'activation-invalidates':['/api/account',200,'GET'],
 'login2-options':['/api/account/passkeys/auth/options',200],
 'login2-finish':['/api/account/passkeys/auth/finish',200],
 'wrong-options':['/api/account/passkeys/auth/options',200],
 'wrong-finish':['/api/account/passkeys/auth/finish',401],
 'reauth-options':['/api/account/passkeys/auth/options',200],
 'reauth-finish':['/api/account/passkeys/auth/finish',200],
 ...Object.fromEntries(Array.from({length:8},(_,i)=>['burst-options-'+i,['/api/account/passkeys/auth/options',200]])),
 ...Object.fromEntries(Array.from({length:8},(_,i)=>['burst-'+i,['/api/account/passkeys/auth/finish',[200,429]]])),
 'after-options':['/api/account/passkeys/auth/options',200],
 'after-finish':['/api/account/passkeys/auth/finish',200],
 'recover':['/api/account/passkeys/recover',200],
 'recover-replay':['/api/account/passkeys/recover',403],
 'recovery-restricted':['/api/account',200,'GET'],
 'replacement-options':['/api/account/passkeys/register/options',200],
 'replacement-finish':['/api/account/passkeys/register/finish',201],
 'replacement-login-options':['/api/account/passkeys/auth/options',200],
 'replacement-login-finish':['/api/account/passkeys/auth/finish',200],
 'final-account':['/api/account',200,'GET']
};
