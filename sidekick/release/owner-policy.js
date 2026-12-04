// Only substituted by the separate owner-transition artifact build. Never
// imported by default source or enabled by changing a dashboard QA flag.
export const QA_DATABASE='4ba4483b-fd98-4b1b-84d6-269021c1d895';
export function passkeyCandidate(env){return env.PASSKEY_INTEGRATION==='owner-pilot-v1'&&env.ACCOUNT_MODE==='multi'&&env.PLUS_BILLING_ENABLED==='false'&&env.PLUS_MERCHANT_READY==='false'&&env.PASSKEY_ORIGIN===OWNER_TRANSITION_ORIGIN&&env.PASSKEY_RP_ID===new URL(OWNER_TRANSITION_ORIGIN).hostname;}
export function invalidPasskeyConfig(env){return !!env.PASSKEY_INTEGRATION&&!passkeyCandidate(env);}
export function assistedEnrollmentCandidate(){return false;}
