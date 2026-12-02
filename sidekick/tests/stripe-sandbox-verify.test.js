import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyStripeSandbox } from '../scripts/verify-stripe-sandbox.mjs';

function env(overrides = {}) {
  return {
    STRIPE_SECRET_KEY: 'rk_test_fixture',
    STRIPE_MODE: 'test',
    STRIPE_ACCOUNT_ID: 'acct_test_sidekick',
    STRIPE_PLUS_MONTHLY_PRICE: 'price_month',
    STRIPE_PLUS_ANNUAL_PRICE: 'price_year',
    STRIPE_PORTAL_CONFIGURATION: 'bpc_fixture',
    STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
    STRIPE_WEBHOOK_ID: 'we_fixture',
    ...overrides
  };
}

function price(id, amount, interval) {
  return {
    id,
    active: true,
    currency: 'gbp',
    unit_amount: amount,
    tax_behavior: 'inclusive',
    livemode: false,
    recurring: { interval, interval_count: 1 }
  };
}

function fakeStripe(overrides = {}) {
  const calls = [];
  const stripe = {
    calls,
    accounts: {
      async retrieve() {
        calls.push('account');
        return { id: 'acct_test_sidekick' };
      }
    },
    prices: {
      async retrieve(id) {
        calls.push(`price:${id}`);
        return id === 'price_month' ? price('price_month', 799, 'month') : price('price_year', 7900, 'year');
      }
    },
    billingPortal: {
      configurations: {
        async retrieve(id) {
          calls.push(`portal:${id}`);
          return { id, active: true };
        }
      }
    },
    webhookEndpoints: {
      async retrieve(id) {
        calls.push(`webhook:${id}`);
        return { id, url: 'https://app.example/api/billing/webhook', status: 'enabled', livemode: false };
      }
    },
    ...overrides
  };
  return stripe;
}

test('a complete test-mode sandbox passes every read-only check', async () => {
  const stripe = fakeStripe();
  const result = await verifyStripeSandbox({ stripe, env: env() });
  assert.equal(result.ok, true);
  assert.equal(result.mode, 'test');
  assert.equal(result.accountId, 'acct_test_sidekick');
  assert.equal(result.checks.every(check => check.ok), true);
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(stripe.calls, ['account', 'price:price_month', 'price:price_year', 'portal:bpc_fixture', 'webhook:we_fixture']);
});

test('a live or publishable key is refused before any network request', async () => {
  for (const key of ['rk_live_fixture', 'sk_live_fixture', 'pk_test_fixture', '']) {
    const stripe = fakeStripe();
    const result = await verifyStripeSandbox({ stripe, env: env({ STRIPE_SECRET_KEY: key }) });
    assert.equal(result.ok, false, key);
    assert.equal(result.checks[0].name, 'test-mode secret key');
    assert.equal(result.checks[0].ok, false, key);
    assert.equal(stripe.calls.length, 0, key);
  }
});

test('a non-test mode is refused before any network request', async () => {
  const stripe = fakeStripe();
  const result = await verifyStripeSandbox({ stripe, env: env({ STRIPE_MODE: 'live' }) });
  assert.equal(result.ok, false);
  assert.equal(result.checks.find(check => check.name === 'test mode').ok, false);
  assert.equal(stripe.calls.length, 0);
});

test('account, price, portal, secret and endpoint mismatches fail closed', async () => {
  const cases = [
    ['account', { accounts: { async retrieve() { return { id: 'acct_other' }; } } }],
    ['monthly price', { prices: { async retrieve(id) { return id === 'price_month' ? { ...price('price_month', 800, 'month') } : price('price_year', 7900, 'year'); } } }],
    ['annual price', { prices: { async retrieve(id) { return id === 'price_month' ? price('price_month', 799, 'month') : { ...price('price_year', 7900, 'year'), tax_behavior: 'exclusive' }; } } }],
    ['portal', { billingPortal: { configurations: { async retrieve(id) { return { id, active: false }; } } } }],
    ['webhook endpoint', { webhookEndpoints: { async retrieve(id) { return { id, url: 'https://app.example/api/billing/webhook', status: 'disabled' }; } } }]
  ];
  for (const [name, override] of cases) {
    const result = await verifyStripeSandbox({ stripe: fakeStripe(override), env: env() });
    assert.equal(result.ok, false, name);
  }
  const missingSecret = await verifyStripeSandbox({ stripe: fakeStripe(), env: env({ STRIPE_WEBHOOK_SECRET: '' }) });
  assert.equal(missingSecret.ok, false);
  assert.equal(missingSecret.checks.find(check => check.name === 'webhook signing secret').ok, false);
});

test('a missing endpoint ID is a warning, while sales flags produce an activation warning', async () => {
  const result = await verifyStripeSandbox({
    stripe: fakeStripe(),
    env: env({ STRIPE_WEBHOOK_ID: '', PLUS_BILLING_ENABLED: 'true', PLUS_MERCHANT_READY: 'true' })
  });
  assert.equal(result.ok, true);
  assert.equal(result.warnings.some(warning => /endpoint status and URL were not checked/.test(warning)), true);
  assert.equal(result.warnings.some(warning => /Paid-sales flags are true/.test(warning)), true);
});
