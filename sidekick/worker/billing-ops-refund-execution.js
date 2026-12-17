// Offline rehearsal only. No HTTP callers or real provider implementation.
const linked = (a,b) => !!b && ['mode','providerAccount','appAccount','customer','invoice','charge','currency']
  .every(k => a[k] === b[k]);
const validAt = n => Number.isSafeInteger(n) && n > 0 && n <= 8640000000000000;
const hold = reason => ({state:'hold-and-reconcile',reason});

export function createFictionalRefundExecutor({store, provider, clock} = {}) {
  if (provider?.mode !== 'fictional' || typeof clock !== 'function' ||
      ['currentPayment','issue','readback'].some(k => typeof provider[k] !== 'function'))
    throw new Error('fictional refund executor requires rehearsal dependencies');

  function target(value) {
    const p = value.payment;
    if (p.mode !== 'test' || value.currency !== 'gbp' || !Number.isSafeInteger(value.amount) ||
        value.amount <= 0 || value.amount > p.amountPaid)
      throw new Error('unapproved fictional payment');
    const {mode,providerAccount,appAccount,customer,invoice,charge,currency} = p;
    return {mode,providerAccount,appAccount,customer,invoice,charge,currency,amount:value.amount};
  }

  async function reconcile(caseKey) {
    const row = await store.get(caseKey);
    if (!row?.value.attempt) return hold('no-claimed-attempt');
    const c = row.value;
    if (c.state === 'succeeded') return {state:'succeeded', revision:row.revision};
    try {
      const proof = await provider.readback({...target(c), attemptKey:c.attempt.key});
      const now = clock();
      if (!validAt(now) || proof?.attemptKey !== c.attempt.key ||
          !validAt(proof.observedAt) || proof.observedAt < c.attempt.claimedAt || proof.observedAt > now ||
          (proof.state === 'succeeded' && proof.issuedAt < c.attempt.claimedAt))
        return hold('readback-not-proven');
      const updated = await store.observe(caseKey, row.revision, proof);
      return {state:updated.value.state, revision:updated.revision};
    } catch {
      return hold('readback-not-proven');
    }
  }

  async function execute(caseKey, revision) {
    const row = await store.get(caseKey);
    if (!row || row.revision !== revision || row.value.state !== 'approved' || row.value.attempt)
      return hold('case-not-freshly-approved');
    const c = row.value, p = c.payment;
    let request;
    try {
      request = target(c);
      const current = await provider.currentPayment(request);
      if (current?.checked !== true || !linked(p,current) || current.amountPaid !== p.amountPaid ||
          current.chargedAt !== p.chargedAt || current.amountAlreadyRefunded !== 0 ||
          current.disputed !== false || current.refundInventoryEmpty !== true)
        return hold('payment-provenance-or-refund-inventory');
    } catch { return hold('payment-readback-unavailable'); }
    let claimed;
    try { claimed = await store.claimFictionalAttempt(caseKey, revision, {claimedAt:clock()}); }
    catch { return hold('durable-claim-unproven'); }
    try {
      await provider.issue({...request, attemptKey:claimed.value.attempt.key});
    } catch {
      // A timeout/error can conceal completion. Never resend, even with the key.
      return hold('attempt-outcome-unknown');
    }
    return reconcile(caseKey);
  }

  return Object.freeze({execute,reconcile});
}
