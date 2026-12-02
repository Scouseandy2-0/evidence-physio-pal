// Read-only Stripe sandbox configuration verifier.
//
// This script never creates customers, Checkout sessions, subscriptions or
// charges. It only reads the account, catalog prices, portal configuration and
// optional webhook endpoint for a test-mode key. It refuses live keys before
// making any network request.
import Stripe from 'stripe';
import { pathToFileURL } from 'node:url';

export const expectedPrices = {
  monthly: { amount: 799, interval: 'month' },
  annual: { amount: 7900, interval: 'year' }
};

function keyIsTestMode(value) {
  return /^(rk|sk)_test_/.test(value || '');
}

async function checkPrice(stripe, env, interval, checks) {
  const id = interval === 'monthly' ? env.STRIPE_PLUS_MONTHLY_PRICE : env.STRIPE_PLUS_ANNUAL_PRICE;
  const expected = expectedPrices[interval];
  const name = `${interval} price`;
  if (!id) {
    checks.push({ name, ok: false, detail: 'missing price ID' });
    return;
  }
  try {
    const price = await stripe.prices.retrieve(id);
    const reasons = [];
    if (price.active !== true) reasons.push('not active');
    if (price.currency !== 'gbp') reasons.push(`currency ${price.currency}`);
    if (price.unit_amount !== expected.amount) reasons.push(`amount ${price.unit_amount}`);
    if (price.recurring?.interval !== expected.interval) reasons.push(`interval ${price.recurring?.interval}`);
    if (price.recurring?.interval_count !== 1) reasons.push(`interval count ${price.recurring?.interval_count}`);
    if (price.tax_behavior !== 'inclusive') reasons.push(`tax behaviour ${price.tax_behavior}`);
    if (price.livemode !== false) reasons.push('not a test-mode price');
    checks.push({
      name,
      ok: reasons.length === 0,
      detail: reasons.length ? `${price.id}: ${reasons.join(', ')}` : `${price.id}: GBP ${price.unit_amount} / ${price.recurring?.interval}`
    });
  } catch (error) {
    checks.push({ name, ok: false, detail: `could not retrieve: ${error.message}` });
  }
}

export async function verifyStripeSandbox({ stripe, env }) {
  const checks = [];
  const warnings = [];
  const key = env.STRIPE_SECRET_KEY || '';
  const testKey = keyIsTestMode(key);
  checks.push({
    name: 'test-mode secret key',
    ok: testKey,
    detail: testKey ? 'restricted or secret test-mode prefix' : 'expected rk_test_ or sk_test_ prefix'
  });
  checks.push({
    name: 'test mode',
    ok: env.STRIPE_MODE === 'test',
    detail: env.STRIPE_MODE === 'test' ? 'STRIPE_MODE=test' : `STRIPE_MODE=${env.STRIPE_MODE || 'unset'}`
  });
  if (!testKey || env.STRIPE_MODE !== 'test') {
    return { ok: false, mode: env.STRIPE_MODE || null, accountId: null, checks, warnings };
  }

  let account;
  try {
    account = await stripe.accounts.retrieve();
    checks.push({ name: 'account readable', ok: true, detail: account.id });
  } catch (error) {
    checks.push({ name: 'account readable', ok: false, detail: `could not retrieve: ${error.message}` });
    return { ok: false, mode: 'test', accountId: null, checks, warnings };
  }
  checks.push({
    name: 'account pinned',
    ok: !!env.STRIPE_ACCOUNT_ID && account.id === env.STRIPE_ACCOUNT_ID,
    detail: env.STRIPE_ACCOUNT_ID ? `expected ${env.STRIPE_ACCOUNT_ID}` : 'missing STRIPE_ACCOUNT_ID'
  });

  await checkPrice(stripe, env, 'monthly', checks);
  await checkPrice(stripe, env, 'annual', checks);

  if (!env.STRIPE_PORTAL_CONFIGURATION) {
    checks.push({ name: 'portal configuration', ok: false, detail: 'missing portal configuration ID' });
  } else {
    try {
      const portal = await stripe.billingPortal.configurations.retrieve(env.STRIPE_PORTAL_CONFIGURATION);
      checks.push({
        name: 'portal configuration',
        ok: portal.active !== false,
        detail: `${portal.id}: ${portal.active === false ? 'inactive' : 'active'}`
      });
    } catch (error) {
      checks.push({ name: 'portal configuration', ok: false, detail: `could not retrieve: ${error.message}` });
    }
  }

  checks.push({
    name: 'webhook signing secret',
    ok: /^whsec_/.test(env.STRIPE_WEBHOOK_SECRET || ''),
    detail: /^whsec_/.test(env.STRIPE_WEBHOOK_SECRET || '') ? 'present' : 'expected whsec_ prefix'
  });

  if (!env.STRIPE_WEBHOOK_ID) {
    warnings.push('STRIPE_WEBHOOK_ID is not set; endpoint status and URL were not checked.');
  } else {
    try {
      const endpoint = await stripe.webhookEndpoints.retrieve(env.STRIPE_WEBHOOK_ID);
      const reasons = [];
      if (endpoint.status !== 'enabled') reasons.push(`status ${endpoint.status}`);
      if (!/\/api\/billing\/webhook$/.test(endpoint.url || '')) reasons.push(`URL ${endpoint.url}`);
      if (endpoint.livemode === true) reasons.push('live-mode endpoint');
      checks.push({
        name: 'webhook endpoint',
        ok: reasons.length === 0,
        detail: reasons.length ? reasons.join(', ') : `${endpoint.id}: enabled`
      });
    } catch (error) {
      checks.push({ name: 'webhook endpoint', ok: false, detail: `could not retrieve: ${error.message}` });
    }
  }

  if (env.PLUS_BILLING_ENABLED === 'true' || env.PLUS_MERCHANT_READY === 'true') {
    warnings.push('Paid-sales flags are true. This verifier is read-only; confirm activation is intentional and separately approved.');
  }

  return {
    ok: checks.every(check => check.ok),
    mode: 'test',
    accountId: account.id,
    checks,
    warnings
  };
}

async function main() {
  const json = process.argv.includes('--json');
  const env = process.env;
  if (!keyIsTestMode(env.STRIPE_SECRET_KEY)) {
    console.error('Refusing to run: STRIPE_SECRET_KEY must start with rk_test_ or sk_test_. Live and publishable keys are not accepted.');
    process.exitCode = 2;
    return;
  }
  if (env.STRIPE_MODE !== 'test') {
    console.error('Refusing to run: STRIPE_MODE must be exactly "test".');
    process.exitCode = 2;
    return;
  }
  const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: '2026-11-18.endive',
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 0,
    timeout: 15000
  });
  const result = await verifyStripeSandbox({ stripe, env });
  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    for (const check of result.checks) console.log(`${check.ok ? 'PASS' : 'FAIL'} ${check.name}${check.detail ? ` — ${check.detail}` : ''}`);
    for (const warning of result.warnings) console.log(`WARN ${warning}`);
    console.log(result.ok ? 'Sandbox configuration checks passed. No payment was taken.' : 'Sandbox configuration checks failed. No payment was taken.');
  }
  process.exitCode = result.ok ? 0 : 1;
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) await main();
