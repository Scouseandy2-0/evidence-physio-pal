// Pure local decision/evidence helpers. No I/O, requester authentication,
// provider API, email, payment or access/learning-record mutation.
// Inputs must come from reviewed server-side evidence, never a public request.
// Durable compare-and-swap and genuine provider reconciliation are separate gates.

const clockTriggers = Object.freeze({
  'ccr-cancellation': 'trader-informed-of-cancellation',
  'cra-entitlement': 'trader-agreed-entitlement',
  'subscription-cancellation': 'contract-cancelled',
  'voluntary-first-charge': 'qualifying-request-received',
  'voluntary-unintended-renewal': 'qualifying-request-received',
  'other-reviewed-obligation': 'reviewed-trigger'
});
const validRef = s => typeof s === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(s);
const validTime = n => Number.isSafeInteger(n) && n > 0 && n <= 8640000000000000;
const validMoney = n => Number.isSafeInteger(n) && n > 0;
const good = (ok, reason) => { if (!ok) throw new Error(reason); };
const copy = s => structuredClone(s);
const verified = source => source?.checked === true && validRef(source?.sourceRef);
const providerStates = Object.freeze(['pending', 'unknown', 'failed', 'succeeded']);

function linked(a, b) {
  return !!a && !!b && ['mode','providerAccount','appAccount','customer','invoice','charge','currency']
    .every(k => a[k] === b[k]);
}
async function digest(x) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(x)));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
}

// One refund case slot per exact mode / merchant / charge. Repeated messages,
// other case labels and stale retry receipts must not open a duplicate slot.
// A partial, prior or exceptional multi-refund must be handled explicitly.
async function openRefundCase({ requestRef, receivedAt, payment } = {}) {
  good(validRef(requestRef) && validTime(receivedAt), 'invalid request evidence');
  good(verified(payment) && payment.mode === 'test' && ['providerAccount','appAccount','customer','invoice','charge']
    .every(k => validRef(payment[k])), 'unverified fictional payment provenance');
  good(payment.currency === 'gbp' && validMoney(payment.amountPaid) &&
    Number.isSafeInteger(payment.amountAlreadyRefunded) && payment.amountAlreadyRefunded >= 0 &&
    payment.amountAlreadyRefunded <= payment.amountPaid, 'invalid payment amount or currency');
  good(validTime(payment.chargedAt), 'missing charge timestamp evidence');
  const paymentKey = await digest(['refund-case-v1',payment.mode,payment.providerAccount,payment.charge]);
  const { mode,providerAccount,appAccount,customer,invoice,charge,currency,amountPaid,amountAlreadyRefunded,chargedAt,sourceRef } = payment;
  return { caseKey: 'refund-v1-'+paymentKey, requestRef, receivedAt, state:'review-needed',
    payment: { mode,providerAccount,appAccount,customer,invoice,charge,currency,amountPaid,amountAlreadyRefunded,chargedAt,sourceRef } };
}

function reviewRefundCase(existing, decision) {
  good(existing?.state === 'review-needed', 'case not awaiting review');
  good(verified(decision) && decision.eligible === true && decision.allApplicableClocksChecked === true &&
    validRef(decision.reviewerRef) && validTime(decision.reviewedAt) && decision.reviewedAt >= existing.receivedAt && decision.reviewedAt >= existing.payment.chargedAt,
    'eligibility and all applicable clocks require review');
  good(linked(existing.payment, decision.payment) && verified(decision.payment) &&
    decision.payment.amountPaid === existing.payment.amountPaid &&
    decision.payment.amountAlreadyRefunded === existing.payment.amountAlreadyRefunded &&
    decision.payment.chargedAt === existing.payment.chargedAt, 'payment changed or mismatched on review');
  good(decision.payment.amountAlreadyRefunded === 0, 'prior refund requires manual reconciliation');
  good(validMoney(decision.amount) && decision.amount <= existing.payment.amountPaid &&
    decision.currency === existing.payment.currency, 'invalid reviewed amount or currency');
  good(Array.isArray(decision.clocks) && decision.clocks.length > 0 &&
    decision.clocks.length <= Object.keys(clockTriggers).length, 'reviewed clocks required');
  const clocks = decision.clocks.map(c => {
    good(c && Object.hasOwn(clockTriggers,c.rule) && c.trigger === clockTriggers[c.rule] &&
      validRef(c.sourceRef) && validTime(c.triggerAt) && validTime(c.dueAt) &&
      c.triggerAt <= decision.reviewedAt &&
      c.dueAt >= c.triggerAt, 'reviewed trigger or deadline invalid');
    if (c.trigger === 'qualifying-request-received') {
      good(c.triggerAt === existing.receivedAt, 'voluntary clock must retain original receipt');
      good(decision.amount === existing.payment.amountPaid, 'voluntary promise requires full reviewed payment');
    }
    return { rule:c.rule, trigger:c.trigger, triggerAt:c.triggerAt, dueAt:c.dueAt, sourceRef:c.sourceRef };
  });
  good(new Set(clocks.map(c => c.rule)).size === clocks.length, 'duplicate reviewed clock');
  return { ...copy(existing), state:'approved', reviewedAt:decision.reviewedAt,
    reviewerRef:decision.reviewerRef, reviewRef:decision.sourceRef, amount:decision.amount,
    currency:decision.currency, dueAt:Math.min(...clocks.map(c => c.dueAt)), clocks };
}

function observeRefundState(existing, evidence) {
  good(existing && ['approved', ...providerStates].includes(existing.state), 'approved case required');
  good(verified(evidence) && evidence.kind === 'current-linked-refund-readback' &&
    evidence.caseKey === existing.caseKey && linked(existing.payment,evidence.payment) &&
    evidence.amount === existing.amount && evidence.currency === existing.currency &&
    providerStates.includes(evidence.state) && validTime(evidence.observedAt) &&
    evidence.observedAt >= existing.reviewedAt, 'unverified or cross-case provider outcome');
  const {state,observedAt,sourceRef,refundRef = null,issuedAt = null} = evidence;
  good(refundRef === null ? state === 'unknown' : validRef(refundRef), 'invalid refund receipt reference');
  good(existing.refundRef == null || refundRef === null || refundRef === existing.refundRef,
    'different refund receipt requires manual reconciliation');
  if (state === 'succeeded') {
    good(validTime(issuedAt) && issuedAt >= existing.payment.chargedAt && issuedAt <= observedAt,
      'verified issuance timestamp required');
  } else {
    good(issuedAt === null, 'non-success state cannot supply issuance');
  }
  if (existing.observation?.sourceRef === sourceRef) {
    good(['state','observedAt','sourceRef','refundRef','issuedAt'].every(k => 
      existing.observation[k] === ({state,observedAt,sourceRef,refundRef,issuedAt})[k]), 'conflicting replay receipt');
    return copy(existing);
  }
  good(observedAt > (existing.observation?.observedAt ?? existing.reviewedAt - 1), 'stale or simultaneous observation');
  good(existing.state !== 'succeeded' || (state === 'succeeded' && issuedAt === existing.issuedAt),
    'verified success cannot be downgraded');
  return { ...copy(existing), state, refundRef:refundRef ?? existing.refundRef ?? null,
    issuedAt, observation:{state,observedAt,sourceRef,refundRef,issuedAt} };
}

export function describeRefundCase(existing, now) {
  good(validTime(now) && existing, 'assessment time required');
  if (existing.state === 'review-needed') return { state:existing.state, resolution:'review', deadline:'unresolved' };
  if (existing.state === 'succeeded') return {
    state: existing.state, resolution:'issued', deadline:existing.issuedAt <= existing.dueAt ? 'met' : 'missed'
  };
  return { state:existing.state, resolution:'hold-and-reconcile', deadline:now >= existing.dueAt ? 'due-or-overdue' : 'open' };
}

// Internal use only. Scope and evidence must come from trusted, authenticated
// server-side services. This store has no provider command and cannot issue money.
export function createRefundCaseStore(db, { providerAccount, appAccount } = {}) {
  good(db?.prepare && validRef(providerAccount) && validRef(appAccount), 'trusted refund scope required');
  const scope = p => p?.mode === 'test' && p.providerAccount === providerAccount && p.appAccount === appAccount;
  const validKey = k => typeof k === 'string' && /^refund-v1-[a-f0-9]{64}$/.test(k);
  async function get(key) {
    good(validKey(key), 'invalid refund case key');
    const row = await db.prepare(`SELECT revision, snapshot FROM billing_refund_case
      WHERE case_key = ? AND provider_account = ? AND app_account = ?`)
      .bind(key, providerAccount, appAccount).first();
    if (!row) return null;
    const value = JSON.parse(row.snapshot);
    good(Number.isSafeInteger(row.revision) && row.revision > 0 &&
      value.caseKey === key && scope(value.payment), 'refund case integrity hold');
    return { revision: row.revision, value };
  }
  async function open(input) {
    good(scope(input?.payment), 'refund payment scope mismatch');
    const value = await openRefundCase(input);
    await db.prepare(`INSERT INTO billing_refund_case(case_key, provider_account, app_account, revision, snapshot)
      VALUES (?, ?, ?, 1, ?) ON CONFLICT(case_key) DO NOTHING`)
      .bind(value.caseKey, providerAccount, appAccount, JSON.stringify(value)).run();
    const saved = await get(value.caseKey);
    good(saved && linked(saved.value.payment, value.payment) &&
      ['amountPaid','chargedAt'].every(k => saved.value.payment[k] === value.payment[k]),
      'refund case provenance conflict');
    good(value.receivedAt >= saved.value.receivedAt, 'earlier refund receipt requires manual reconciliation');
    return saved;
  }
  async function change(key, revision, evidence, transform) {
    const before = await get(key);
    good(before && before.revision === revision, 'refund case revision conflict');
    const value = transform(before.value, evidence);
    const snapshot = JSON.stringify(value);
    if (snapshot === JSON.stringify(before.value)) return before;
    const result = await db.prepare(`UPDATE billing_refund_case SET revision = revision + 1, snapshot = ?
      WHERE case_key = ? AND provider_account = ? AND app_account = ? AND revision = ?`)
      .bind(snapshot, key, providerAccount, appAccount, revision).run();
    good(result?.meta?.changes === 1, 'refund case revision conflict');
    return { revision: revision + 1, value };
  }
  return Object.freeze({
    open, get,
    review: (key, rev, evidence) => change(key, rev, evidence, reviewRefundCase),
    observe: (key, rev, evidence) => change(key, rev, evidence, observeRefundState),
    claimFictionalAttempt: (key, rev, { claimedAt } = {}) =>
      change(key, rev, claimedAt, (value, at) => {
        good(value.state === 'approved' && !value.attempt && validTime(at) && at >= value.reviewedAt,
          'refund attempt unavailable');
        return {...value, attempt:{key:'psk-test-' + key, claimedAt:at}};
      })
  });
}
