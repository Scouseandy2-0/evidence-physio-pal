export const assistedQA=typeof PHYSIOSIDEKICK_ASSISTED_QA!=='undefined'&&PHYSIOSIDEKICK_ASSISTED_QA;
export const assistedPlan={
 'signed-out-account':['/api/account',200,'GET'],
 'assist-one-code':['/api/account/passkeys/assist',403],
 'assist-wrong-account':['/api/account/passkeys/assist',403],
 'assist-redeem':['/api/account/passkeys/assist',200],
 'restricted-account':['/api/account',200,'GET'],
 'assist-replay':['/api/account/passkeys/assist',403],
 'register-options':['/api/account/passkeys/register/options',200],
 'register-finish':['/api/account/passkeys/register/finish',201],
 'login-options':['/api/account/passkeys/auth/options',200],
 'login-finish':['/api/account/passkeys/auth/finish',200],
 'verified-account':['/api/account',200,'GET'],
 'recovery-code':['/api/account/passkeys/recovery-code',200],
 'activate':['/api/account/passkeys/activate',200],
 'activation-invalidates':['/api/account',200,'GET'],
 'resume-login-options':['/api/account/passkeys/auth/options',200],
 'resume-login-finish':['/api/account/passkeys/auth/finish',200],
 'final-account':['/api/account',200,'GET']
};
