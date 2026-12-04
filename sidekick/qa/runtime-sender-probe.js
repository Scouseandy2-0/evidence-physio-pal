// Dashboard-only scheduled diagnostic. Never imported into the normal release.
export const RUNTIME_SENDER = 'PhysioSidekick <notifications@mail.physiosidekick.com>';
export const RUNTIME_RECIPIENT = 'support@physiosidekick.com';
export const RUNTIME_SUBJECT = 'PhysioSidekick runtime sender check';
export const RUNTIME_IDEMPOTENCY_KEY = 'psk-runtime-sender-check-20261204-19ced99';
const text = 'This is the authorised non-secret runtime sender check for PhysioSidekick. No sign-in action is required. No recovery code or account record is included.';

export function createRuntimeSenderProbe({expiresAt, now = Date.now, fetchImpl = fetch,
  report = result => console.log('PSK_RUNTIME_SENDER_CHECK ' + JSON.stringify(result))}) {
  return async function scheduled(event, env) {
    const finish = result => { report(result); return result; };
    const stamp = now();
    if (!Number.isFinite(expiresAt) || stamp >= expiresAt || expiresAt - stamp > 7200000)
      return finish({status:'outside_window'});
    if (!Number.isFinite(event?.scheduledTime) || Math.abs(event.scheduledTime - stamp) > 60000)
      return finish({status:'stale_event'});
    if (env.ACCOUNT_MODE !== 'multi' || env.PREVIEW_OWNER_ID !== 'preview-owner'
      || env.PLUS_BILLING_ENABLED !== 'false' || env.PLUS_MERCHANT_READY !== 'false'
      || env.PHYSIOSIDEKICK_QA_ONLY)
      return finish({status:'configuration_refused'});
    if (typeof env.RESEND_API_KEY !== 'string' || !env.RESEND_API_KEY)
      return finish({status:'credential_unavailable'});
    const configuredSender = env.EMAIL_RECOVERY_FROM === RUNTIME_SENDER;
    const previousSender = typeof env.EMAIL_RECOVERY_FROM === 'string'
      && !/[\r\n]/.test(env.EMAIL_RECOVERY_FROM)
      && /(?:^|<)onboarding@resend\.dev>?$/.test(env.EMAIL_RECOVERY_FROM.trim());
    if (!configuredSender && !previousSender) return finish({status:'sender_configuration_refused'});
    try {
      const response = await fetchImpl('https://api.resend.com/emails', {
        method:'POST', redirect:'manual', signal:AbortSignal.timeout(10000),
        headers:{authorization:`Bearer ${env.RESEND_API_KEY}`, 'content-type':'application/json',
          'Idempotency-Key':RUNTIME_IDEMPOTENCY_KEY},
        body:JSON.stringify({from:configuredSender ? env.EMAIL_RECOVERY_FROM : RUNTIME_SENDER,
          to:[RUNTIME_RECIPIENT], reply_to:[RUNTIME_RECIPIENT], subject:RUNTIME_SUBJECT, text})
      });
      const result = {status:response.ok ? 'accepted' : 'provider_refused',
        httpStatus:response.status, configuredSender};
      await response.body?.cancel();
      return finish(result);
    } catch {
      return finish({status:'transport_failed', configuredSender});
    }
  };
}
