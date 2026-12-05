// Isolated QA only. There is deliberately no recipient, transport, or HTTP route.
const qaRun = env => env.STRIPE_MODE === 'test' && env.STRIPE_BILLING_NOTICE_QA === 'true' &&
  /^[a-f0-9]{24}$/.test(env.STRIPE_BILLING_NOTICE_QA_RUN ?? '') ? env.STRIPE_BILLING_NOTICE_QA_RUN : null;
const isId = (value, prefix) => typeof value === 'string' && value.length < 100 &&
  value.startsWith(prefix) && /^[a-zA-Z0-9_]+$/.test(value) && value.length > prefix.length;
const idOf = value => typeof value === 'string' ? value : value?.id;
const validSeconds = value => Number.isSafeInteger(value) && value > 0 && value < 8_640_000_000_000;
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  hour: '2-digit', minute: '2-digit', timeZoneName: 'short'
});

export function composeCancellationNotice(scheduledEnd) {
  if (!validSeconds(scheduledEnd)) throw new TypeError('Invalid paid period end');
  return {
    subject: 'Your PhysioSidekick+ subscription won’t renew',
    text: [
      'Your PhysioSidekick+ subscription won’t renew.',
      'Your paid access continues until ' + dateFormat.format(new Date(scheduledEnd * 1000)) + ' (UK time).',
      'After that, you’ll move to Free. Anything you’ve already saved remains readable and exportable, even if you’re over the Free limit. You won’t be able to add more above that limit.',
      'Stopping renewal doesn’t close your account or issue a refund.',
      'If you need help, contact support@physiosidekick.com.'
    ].join('\n\n')
  };
}

function scheduledEnd(sub, env) {
  if (sub.status !== 'active' || sub.pause_collection) return undefined;
  const items = sub.items?.data;
  if (!Array.isArray(items) || items.length !== 1 || sub.items.has_more) return undefined;
  const item = items[0], price = idOf(item.price), end = item.current_period_end ?? sub.current_period_end;
  if (!price || ![env.STRIPE_PLUS_MONTHLY_PRICE, env.STRIPE_PLUS_ANNUAL_PRICE].includes(price) ||
      !validSeconds(end) || typeof sub.cancel_at_period_end !== 'boolean') return undefined;
  // Portal's observed response: cancellation date set to the period end, flag false.
  if (sub.cancel_at === end || (sub.cancel_at == null && sub.cancel_at_period_end)) return end;
  if (sub.cancel_at == null && !sub.cancel_at_period_end) return null;
  return undefined; // An early cancellation is not the notice described by this flow.
}

export async function captureCancellationNotice(env, event, membership, customer, subscriptions, now = Date.now()) {
  const run = qaRun(env);
  if (!run || event?.type !== 'customer.subscription.updated' || event.livemode !== false ||
      !isId(event.id, 'evt_') || !validSeconds(event.created) || event.created > Math.floor(now / 1000) + 300 ||
      membership?.owner_id !== 'billing-qa-' + run || membership?.stripe_customer_id !== customer || membership.risk_hold ||
      !isId(customer, 'cus_')) return;
  const observed = event.data?.object;
  const withinFixture = sub => sub?.livemode === false && sub?.metadata?.sidekick_qa_run === run &&
    isId(sub.id, 'sub_') && idOf(sub.customer) === customer;
  if (!withinFixture(observed)) return;
  if (!Array.isArray(subscriptions)) return;
  const current = subscriptions.filter(sub => sub?.id === observed.id);
  if (current.length !== 1 || !withinFixture(current[0])) return;
  const fromEvent = scheduledEnd(observed, env), fromProvider = scheduledEnd(current[0], env);
  const itemFor = sub => sub.items?.data?.[0];
  if (idOf(itemFor(observed)?.price) !== idOf(itemFor(current[0])?.price)) return;
  if (fromEvent === undefined || fromEvent !== fromProvider ||
      (fromProvider !== null && (fromProvider <= Math.floor(now / 1000) || current[0].latest_invoice?.status !== 'paid'))) return;
  // D1 UPSERT updates the cursor and runs outbox triggers together. Duplicate or
  // out-of-order revisions cannot create another notice. No full payload stored.
  await env.DB.prepare(
    `INSERT INTO billing_cancel_notice_state
      (fixture_run, subscription_id, source_event_id, provider_revision, scheduled_end)
      VALUES (?, ?, ?, ?, ?) ON CONFLICT(fixture_run, subscription_id) DO UPDATE SET
        source_event_id = excluded.source_event_id, provider_revision = excluded.provider_revision,
        scheduled_end = excluded.scheduled_end
      WHERE excluded.provider_revision > billing_cancel_notice_state.provider_revision
      RETURNING source_event_id`
  ).bind(run, observed.id, event.id, event.created, fromProvider).first();
}

export async function verifyPendingCancellationNotices(env, now = Date.now()) {
  const run = qaRun(env);
  if (!run) return { verified: 0 };
  const { results } = await env.DB.prepare(
    `SELECT subscription_id, source_event_id, scheduled_end FROM billing_cancel_notices
      WHERE fixture_run = ? AND status = 'pending' AND scheduled_end > ? ORDER BY scheduled_end, source_event_id LIMIT 20`
  ).bind(run, Math.floor(now / 1000)).all();
  let verified = 0;
  for (const row of results) {
    // Pure rendering only. No addresses, service credentials, network or logs.
    composeCancellationNotice(row.scheduled_end);
    const marked = await env.DB.prepare(
      `UPDATE billing_cancel_notices SET status = 'dry_run_verified'
        WHERE fixture_run = ? AND subscription_id = ? AND source_event_id = ? AND status = 'pending'
        RETURNING source_event_id`
    ).bind(run, row.subscription_id, row.source_event_id).first();
    if (marked) verified++;
  }
  return { verified };
}
