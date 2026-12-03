// Deliberately impossible to enable on the main preview. Promotion needs a
// separately reviewed build/policy; a dashboard variable alone is insufficient.
export const QA_DATABASE = '4ba4483b-fd98-4b1b-84d6-269021c1d895';
export function passkeyCandidate(env) {
  return env.PASSKEY_INTEGRATION === 'disposable-v1' &&
    env.PHYSIOSIDEKICK_QA_ONLY === 'disposable-signin-v1' &&
    env.ACCOUNT_MODE === 'multi' && env.PLUS_BILLING_ENABLED === 'false' &&
    env.PLUS_MERCHANT_READY === 'false';
}

// If an integration flag is accidentally set outside QA, fail closed rather
// than reverting a passkey-only account to an old password implementation.
export function invalidPasskeyConfig(env) {
  return !!env.PASSKEY_INTEGRATION && !passkeyCandidate(env);
}
