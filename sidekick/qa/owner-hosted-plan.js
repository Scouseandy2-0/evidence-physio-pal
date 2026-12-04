export const origin='https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev';
export const revision='owner-transition-bridge-r1';
export const fixtureEmergencyCode='E'.repeat(43),fixturePassword='',recoveryResumeQA=false;
export const plan={
 'initial-account':['/api/account',200,'GET'],
 'legacy-recovery':['/__preview/account/recovery',200,'GET'],
 bootstrap:['/api/account/passkeys/bootstrap',200],
 'restricted-account':['/api/account',200,'GET'],
 'register-options':['/api/account/passkeys/register/options',200],
 'register-finish':['/api/account/passkeys/register/finish',201],
 'login-options':['/api/account/passkeys/auth/options',200],
 'login-finish':['/api/account/passkeys/auth/finish',200],
 'legacy-still-available':['/__preview/account/recovery',200,'GET'],
 'activate-without-recovery':['/api/account/passkeys/activate',409],
 'recovery-code':['/api/account/passkeys/recovery-code',200],
 activate:['/api/account/passkeys/activate',200],
 'activation-invalidates':['/api/account',401,'GET'],
 'login2-options':['/api/account/passkeys/auth/options',200],
 'login2-finish':['/api/account/passkeys/auth/finish',200],
 account:['/api/account',200,'GET'],
 export:['/api/account/export',200,'GET'],
 'legacy-refused':['/api/account/login',409],
 workspace:['/api/workspace',200,'GET'],
 'invitations-paused':['/api/account/invites',409]
};
