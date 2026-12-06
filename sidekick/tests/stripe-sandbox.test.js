import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import Stripe from 'stripe';
import { billingAPI, processBillingEvent } from '../worker/billing.js';
import { membershipFor } from '../worker/membership.js';

const origin = 'https://app.example';
const apiVersion = '2026-11-18.endive';
const webhookSecret = 'whsec_fixture';

function db() {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync('drizzle').filter(file => file.endsWith('.sql')).sort()) sqlite.exec(readFileSync(`drizzle/${file}`, 'utf8'));
  return {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() { return sqlite.prepare(sql).get(...args) || null; },
            async run() {
              const result = sqlite.prepare(sql).run(...args);
              return { success: true, meta: { changes: result.changes } };
            }
          };
        }
      };
    }
  };
}

function ready(DB) {
  return {
    DB,
    PLUS_BILLING_ENABLED: 'true',
    PLUS_MERCHANT_READY: 'true',
    STRIPE_SECRET_KEY: 'rk_test_fixture',
    STRIPE_WEBHOOK_SECRET: webhookSecret,
    STRIPE_PLUS_MONTHLY_PRICE: 'price_month',
    STRIPE_PLUS_ANNUAL_PRICE: 'price_year',
    STRIPE_PORTAL_CONFIGURATION: 'bpc_fixture',
    STRIPE_MODE: 'test',
    STRIPE_ACCOUNT_ID: 'acct_test_sidekick'
  };
}

function request(path = '/api/membership', owner = 'a', method = 'GET', body, extra = {}) {
  return new Request(`${origin}${path}`, {
    method,
    headers: {
      ...(owner ? { 'oai-authenticated-user-id': owner, 'oai-authenticated-user-email': `${owner}@example.invalid` } : {}),
      origin,
      'content-type': 'application/json',
      ...extra
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
}

function parseForm(raw) {
  const result = {};
  for (const [key, value] of new URLSearchParams(raw)) {
    const parts = key.replace(/\]/g, '').split('[');
    let target = result;
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      if (index === parts.length - 1) target[part] = value;
      else {
        if (typeof target[part] !== 'object' || target[part] === null) target[part] = {};
        target = target[part];
      }
    }
  }
  return result;
}

function price(id, amount, interval) {
  return {
    id,
    object: 'price',
    active: true,
    currency: 'gbp',
    unit_amount: amount,
    tax_behavior: 'inclusive',
    livemode: false,
    type: 'recurring',
    recurring: { interval, interval_count: 1, usage_type: 'licensed' }
  };
}

function subscription({ status = 'active', paid = true, periodEnd = Math.floor(Date.now() / 1000) + 86400, priceId = 'price_month' } = {}) {
  return {
    id: 'sub_mock',
    object: 'subscription',
    status,
    customer: 'cus_mock',
    items: { data: [{ price: { id: priceId }, current_period_end: periodEnd }] },
    latest_invoice: { id: 'in_mock', status: paid ? 'paid' : 'open' }
  };
}

async function startMockStripe(options = {}) {
  const state = {
    account: options.account ?? 'acct_test_sidekick',
    prices: options.prices ?? {
      price_month: price('price_month', 799, 'month'),
      price_year: price('price_year', 7900, 'year')
    },
    subscriptions: options.subscriptions ?? [],
    hasMoreSubscriptions: options.hasMoreSubscriptions ?? false,
    chargeCustomer: options.chargeCustomer ?? 'cus_mock',
    portalActive: options.portalActive ?? true,
    dropCheckoutResponses: options.dropCheckoutResponses ?? 0,
    providerClockSkewSeconds: options.providerClockSkewSeconds ?? 0,
    webhookStatus: options.webhookStatus ?? 'enabled',
    customers: 0,
    checkouts: 0,
    requests: [],
    idempotency: new Map(),
    checkoutPayloads: new Map(),
    sessions: new Map()
  };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('utf8');
    const url = new URL(req.url, 'http://127.0.0.1');
    state.requests.push({ method: req.method, path: url.pathname, query: url.searchParams, headers: req.headers, body });
    const send = (status, payload) => {
      res.writeHead(status, { 'content-type': 'application/json', connection: 'close' });
      res.end(JSON.stringify(payload));
    };
    try {
      if (req.method === 'GET' && url.pathname === '/v1/account') return send(200, { id: state.account, object: 'account' });
      if (req.method === 'GET' && url.pathname.startsWith('/v1/prices/')) {
        const id = decodeURIComponent(url.pathname.slice('/v1/prices/'.length));
        return state.prices[id] ? send(200, state.prices[id]) : send(404, { error: { type: 'invalid_request_error', message: 'No such price' } });
      }
      if (req.method === 'POST' && url.pathname === '/v1/customers') {
        const key = req.headers['idempotency-key'];
        if (key && state.idempotency.has(`customer:${key}`)) return send(200, state.idempotency.get(`customer:${key}`));
        const customer = { id: `cus_mock_${++state.customers}`, object: 'customer' };
        if (key) state.idempotency.set(`customer:${key}`, customer);
        return send(200, customer);
      }
      if (req.method === 'GET' && url.pathname === '/v1/subscriptions') {
        return send(200, { object: 'list', data: state.subscriptions, has_more: state.hasMoreSubscriptions });
      }
      if (req.method === 'POST' && url.pathname === '/v1/checkout/sessions') {
        const key = req.headers['idempotency-key'];
        if (key && state.idempotency.has(`checkout:${key}`)) {
          if (state.checkoutPayloads.get(key) !== body) return send(400, {error:{type:'idempotency_error',message:'Same key was reused with different parameters'}});
          return send(200, state.idempotency.get(`checkout:${key}`));
        }
        const expires = Number(new URLSearchParams(body).get('expires_at'));
        if (expires < Math.floor(Date.now()/1000) + state.providerClockSkewSeconds + 1800) return send(400, {error:{type:'invalid_request_error',message:'Expiry is less than 30 minutes after provider time'}});
        const id = `cs_test_${++state.checkouts}`;
        const session = { id, object: 'checkout.session', status: 'open', url: `https://checkout.stripe.com/c/pay/${id}`, expires_at: expires };
        state.sessions.set(id, session);
        if (key) {
          state.idempotency.set(`checkout:${key}`, session);
          state.checkoutPayloads.set(key, body);
        }
        if(state.dropCheckoutResponses>0){state.dropCheckoutResponses--;res.destroy();return;}
        return send(200, session);
      }
      if (req.method === 'GET' && url.pathname.startsWith('/v1/checkout/sessions/')) {
        const id = decodeURIComponent(url.pathname.slice('/v1/checkout/sessions/'.length));
        const session = state.sessions.get(id);
        return session ? send(200, session) : send(404, { error: { type: 'invalid_request_error', message: 'No such checkout session' } });
      }
      if (req.method === 'POST' && url.pathname === '/v1/billing_portal/sessions') {
        return send(200, { id: 'bps_test_mock', object: 'billing_portal.session', url: 'https://billing.stripe.com/p/session/test' });
      }
      if (req.method === 'GET' && url.pathname.startsWith('/v1/billing_portal/configurations/')) {
        return send(200, { id: decodeURIComponent(url.pathname.split('/').pop()), object: 'billing_portal.configuration', active: state.portalActive });
      }
      if (req.method === 'GET' && url.pathname.startsWith('/v1/charges/')) {
        return send(200, { id: decodeURIComponent(url.pathname.split('/').pop()), object: 'charge', customer: state.chargeCustomer });
      }
      if (req.method === 'GET' && url.pathname.startsWith('/v1/webhook_endpoints/')) {
        return send(200, {
          id: decodeURIComponent(url.pathname.split('/').pop()),
          object: 'webhook_endpoint',
          url: 'https://app.example/api/billing/webhook',
          status: state.webhookStatus,
          enabled_events: ['invoice.paid', 'customer.subscription.deleted']
        });
      }
      return send(404, { error: { type: 'invalid_request_error', message: `Unhandled ${req.method} ${url.pathname}` } });
    } catch (error) {
      return send(500, { error: { type: 'api_error', message: error.message } });
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  const stripe = new Stripe('rk_test_fixture', {
    apiVersion,
    host: '127.0.0.1',
    port,
    protocol: 'http',
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 0,
    timeout: 5000
  });
  return {
    state,
    stripe,
    requests: state.requests,
    async close() {
      server.closeAllConnections?.();
      await new Promise(resolve => server.close(resolve));
    }
  };
}

async function setCustomer(env, owner = 'a', customer = 'cus_mock') {
  await env.DB.prepare('INSERT INTO memberships (owner_id, stripe_customer_id) VALUES (?, ?) RETURNING owner_id').bind(owner, customer).first();
}

function signedWebhook(event, { livemode = false, secret = webhookSecret } = {}) {
  const payload = JSON.stringify({ ...event, livemode });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload, secret });
  return new Request(`${origin}/api/billing/webhook`, { method: 'POST', headers: { 'stripe-signature': signature }, body: payload });
}

test('real Stripe SDK checkout pins catalog, customer, and idempotency with provider expiry margin', async t => {
  const mock = await startMockStripe({providerClockSkewSeconds:45});
  t.after(() => mock.close());
  const env = ready(db());
  const response = await billingAPI(request('/api/billing/checkout', 'a', 'POST', { interval: 'monthly' }), env, () => mock.stripe);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).url, 'https://checkout.stripe.com/c/pay/cs_test_1');

  const priceRequest = mock.requests.find(item => item.path === '/v1/prices/price_month');
  assert.equal(priceRequest.headers.authorization, 'Bearer rk_test_fixture');
  assert.equal(priceRequest.headers['stripe-version'], apiVersion);

  const customerRequest = mock.requests.find(item => item.method === 'POST' && item.path === '/v1/customers');
  assert.match(customerRequest.headers['idempotency-key'], /^physiosidekick-customer-[0-9a-f]{64}$/);

  const checkoutRequest = mock.requests.find(item => item.method === 'POST' && item.path === '/v1/checkout/sessions');
  assert.match(checkoutRequest.headers['idempotency-key'], /^physiosidekick-checkout-[0-9a-f]{64}-[0-9a-f-]{36}$/);
  const form = parseForm(checkoutRequest.body);
  assert.equal(form.mode, 'subscription');
  assert.equal(form.customer, 'cus_mock_1');
  assert.equal(form.line_items['0'].price, 'price_month');
  assert.equal(form.line_items['0'].quantity, '1');
  assert.equal(form.subscription_data.billing_mode.type, 'flexible');
  assert.equal(form.success_url, `${origin}/#plans`);
  assert.equal(form.cancel_url, `${origin}/#plans`);
  assert.equal(form.payment_method_types, undefined);
  assert.match(form.integration_identifier, /^physiosidekick_plus_[a-z]{8}$/);

  const row = await env.DB.prepare('SELECT stripe_customer_id, checkout_session_id, checkout_until FROM memberships WHERE owner_id = ?').bind('a').first();
  assert.equal(row.stripe_customer_id, 'cus_mock_1');
  assert.equal(row.checkout_session_id, 'cs_test_1');
  assert.ok(row.checkout_until > Date.now());
  assert.equal((await membershipFor(request(), env)).kind, 'free');
});

test('lost annual Checkout response replays the exact same provider request on a later monthly click', async t => {
  const mock=await startMockStripe({dropCheckoutResponses:1,providerClockSkewSeconds:45});
  t.after(()=>mock.close());
  const env=ready(db());
  const annual=request('/api/billing/checkout','a','POST',{interval:'annual'});
  assert.equal((await billingAPI(annual,env,()=>mock.stripe)).status,503);
  const pending=await env.DB.prepare('SELECT checkout_session_id FROM memberships WHERE owner_id=?').bind('a').first();
  assert.match(pending.checkout_session_id,/^pending-checkout-v1:/);
  const monthly=request('/api/billing/checkout','a','POST',{interval:'monthly'});
  const retry=await billingAPI(monthly,env,()=>mock.stripe);
  assert.equal(retry.status,200);
  assert.equal((await retry.json()).url,'https://checkout.stripe.com/c/pay/cs_test_1');
  const creates=mock.requests.filter(x=>x.method==='POST'&&x.path==='/v1/checkout/sessions');
  assert.equal(creates.length,2);
  assert.equal(creates[0].headers['idempotency-key'],creates[1].headers['idempotency-key']);
  assert.equal(creates[0].body,creates[1].body);
  assert.equal(parseForm(creates[1].body).line_items['0'].price,'price_year');
  assert.equal(mock.state.checkouts,1);
});

test('concurrent annual and monthly requests elect one durable Checkout attempt', async t => {
  const mock=await startMockStripe({providerClockSkewSeconds:45});
  t.after(()=>mock.close());
  const env=ready(db());
  const results=await Promise.all(['annual','monthly'].map(interval=>billingAPI(request('/api/billing/checkout','a','POST',{interval}),env,()=>mock.stripe)));
  assert.deepEqual(results.map(r=>r.status),[200,200]);
  for(const result of results)assert.equal((await result.json()).url,'https://checkout.stripe.com/c/pay/cs_test_1');
  const creates=mock.requests.filter(x=>x.method==='POST'&&x.path==='/v1/checkout/sessions');
  assert.equal(new Set(creates.map(x=>x.headers['idempotency-key'])).size,1);
  assert.equal(new Set(creates.map(x=>x.body)).size,1);
  assert.equal(mock.state.checkouts,1);
});

test('an expired Checkout gets a fresh idempotency key and may choose a new interval', async t => {
  const mock=await startMockStripe({providerClockSkewSeconds:45});
  t.after(()=>mock.close());
  const env=ready(db());
  assert.equal((await billingAPI(request('/api/billing/checkout','a','POST',{interval:'monthly'}),env,()=>mock.stripe)).status,200);
  mock.state.sessions.get('cs_test_1').status='expired';
  const next=await billingAPI(request('/api/billing/checkout','a','POST',{interval:'annual'}),env,()=>mock.stripe);
  assert.equal(next.status,200);
  assert.equal((await next.json()).url,'https://checkout.stripe.com/c/pay/cs_test_2');
  const creates=mock.requests.filter(x=>x.method==='POST'&&x.path==='/v1/checkout/sessions');
  assert.equal(creates.length,2);
  assert.notEqual(creates[0].headers['idempotency-key'],creates[1].headers['idempotency-key']);
  assert.equal(parseForm(creates[1].body).line_items['0'].price,'price_year');
});

test('open Checkout is reused through the real SDK and the portal is pinned to the stored customer', async t => {
  const mock = await startMockStripe();
  t.after(() => mock.close());
  const env = ready(db());
  assert.equal((await billingAPI(request('/api/billing/checkout', 'a', 'POST', { interval: 'monthly' }), env, () => mock.stripe)).status, 200);
  assert.equal((await billingAPI(request('/api/billing/checkout', 'a', 'POST', { interval: 'annual' }), env, () => mock.stripe)).status, 200);
  assert.equal(mock.requests.filter(item => item.method === 'POST' && item.path === '/v1/checkout/sessions').length, 1);
  assert.equal(mock.requests.filter(item => item.method === 'GET' && item.path === '/v1/checkout/sessions/cs_test_1').length, 1);

  const portal = await billingAPI(request('/api/billing/portal', 'a', 'POST'), env, () => mock.stripe);
  assert.equal(portal.status, 200);
  const portalRequest = mock.requests.find(item => item.path === '/v1/billing_portal/sessions');
  const form = parseForm(portalRequest.body);
  assert.equal(form.customer, 'cus_mock_1');
  assert.equal(form.configuration, 'bpc_fixture');
  assert.equal(form.return_url, `${origin}/#plans`);

  const unlinked = await billingAPI(request('/api/billing/portal', 'b', 'POST'), env, () => mock.stripe);
  assert.equal(unlinked.status, 409);
});

test('signed lifecycle webhooks through the real SDK grant, revoke and hold entitlement', async t => {
  const mock = await startMockStripe();
  t.after(() => mock.close());
  const env = ready(db());
  await setCustomer(env);
  mock.state.subscriptions = [subscription()];

  let response = await billingAPI(signedWebhook({ id: 'evt_paid', type: 'invoice.paid', data: { object: { customer: 'cus_mock' } } }), env, () => mock.stripe);
  assert.equal(response.status, 200);
  assert.equal((await membershipFor(request(), env)).kind, 'paid');

  mock.state.subscriptions = [];
  response = await billingAPI(signedWebhook({ id: 'evt_canceled', type: 'customer.subscription.deleted', data: { object: { customer: 'cus_mock' } } }), env, () => mock.stripe);
  assert.equal(response.status, 200);
  assert.equal((await membershipFor(request(), env)).kind, 'free');

  mock.state.subscriptions = [subscription({ paid: false })];
  response = await billingAPI(signedWebhook({ id: 'evt_failed', type: 'invoice.payment_failed', data: { object: { customer: 'cus_mock' } } }), env, () => mock.stripe);
  assert.equal(response.status, 200);
  assert.equal((await membershipFor(request(), env)).kind, 'free');

  mock.state.subscriptions = [subscription()];
  await billingAPI(signedWebhook({ id: 'evt_paid_again', type: 'invoice.paid', data: { object: { customer: 'cus_mock' } } }), env, () => mock.stripe);
  assert.equal((await membershipFor(request(), env)).kind, 'paid');

  response = await billingAPI(signedWebhook({ id: 'evt_dispute', type: 'charge.dispute.created', data: { object: { charge: 'ch_mock' } } }), env, () => mock.stripe);
  assert.equal(response.status, 200);
  assert.equal((await membershipFor(request(), env)).kind, 'free');
  assert.equal((await env.DB.prepare('SELECT risk_hold FROM memberships WHERE owner_id = ?').bind('a').first()).risk_hold, 1);

  await billingAPI(signedWebhook({ id: 'evt_after_hold', type: 'invoice.paid', data: { object: { customer: 'cus_mock' } } }), env, () => mock.stripe);
  assert.equal((await membershipFor(request(), env)).kind, 'free');
  assert.equal(mock.requests.some(item => item.path === '/v1/charges/ch_mock'), true);
});

test('duplicate signed events are recorded once and do not reprocess', async t => {
  const mock = await startMockStripe();
  t.after(() => mock.close());
  const env = ready(db());
  await setCustomer(env);
  mock.state.subscriptions = [subscription()];
  const event = { id: 'evt_duplicate', type: 'invoice.paid', data: { object: { customer: 'cus_mock' } } };
  assert.equal((await billingAPI(signedWebhook(event), env, () => mock.stripe)).status, 200);
  const reconciliationCalls = mock.requests.filter(item => item.path === '/v1/subscriptions').length;
  assert.equal((await billingAPI(signedWebhook(event), env, () => mock.stripe)).status, 200);
  assert.equal((await env.DB.prepare('SELECT count(*) AS n FROM billing_events').bind().first()).n, 1);
  assert.equal(mock.requests.filter(item => item.path === '/v1/subscriptions').length, reconciliationCalls);
});

test('webhook rejects a live-mode event while the app is in test mode', async t => {
  const mock = await startMockStripe();
  t.after(() => mock.close());
  const env = ready(db());
  const response = await billingAPI(signedWebhook({ id: 'evt_live', type: 'invoice.paid', data: { object: { customer: 'cus_mock' } } }, { livemode: true }), env, () => mock.stripe);
  assert.equal(response.status, 400);
  assert.equal((await env.DB.prepare('SELECT count(*) AS n FROM billing_events').bind().first()).n, 0);
  assert.equal(mock.requests.length, 0);
});

test('a test key for another Stripe account cannot create a customer or Checkout', async t => {
  const mock = await startMockStripe({ account: 'acct_other_project' });
  t.after(() => mock.close());
  const env = ready(db());
  const response = await billingAPI(request('/api/billing/checkout', 'a', 'POST', { interval: 'monthly' }), env, () => mock.stripe);
  assert.equal(response.status, 503);
  assert.equal(mock.requests.some(item => item.method === 'POST' && item.path === '/v1/customers'), false);
  assert.equal(mock.requests.some(item => item.path === '/v1/checkout/sessions'), false);
});

test('catalog mismatches fail closed before customer or Checkout creation', async () => {
  const cases = [
    ['inactive price', { active: false }],
    ['wrong currency', { currency: 'usd' }],
    ['wrong monthly amount', { unit_amount: 800 }],
    ['wrong recurring interval', { recurring: { interval: 'year', interval_count: 1 } }],
    ['wrong interval count', { recurring: { interval: 'month', interval_count: 2 } }],
    ['exclusive tax behaviour', { tax_behavior: 'exclusive' }],
    ['live price in test mode', { livemode: true }]
  ];
  for (const [name, patch] of cases) {
    const mock = await startMockStripe();
    mock.state.prices.price_month = { ...price('price_month', 799, 'month'), ...patch };
    const env = ready(db());
    const response = await billingAPI(request('/api/billing/checkout', 'a', 'POST', { interval: 'monthly' }), env, () => mock.stripe);
    assert.equal(response.status, 503, name);
    assert.equal(mock.requests.some(item => item.method === 'POST' && item.path === '/v1/customers'), false, name);
    assert.equal(mock.requests.some(item => item.path === '/v1/checkout/sessions'), false, name);
    await mock.close();
  }
});

test('unexpected subscription volume fails closed rather than granting from a partial list', async t => {
  const mock = await startMockStripe({ hasMoreSubscriptions: true });
  t.after(() => mock.close());
  const env = ready(db());
  await setCustomer(env);
  await assert.rejects(() => processBillingEvent({ id: 'evt_volume', type: 'invoice.paid', data: { object: { customer: 'cus_mock' } } }, mock.stripe, env), /Unexpected subscription volume/);
  assert.equal((await membershipFor(request(), env)).kind, 'free');
});

test('closed sales return a no-payment message without contacting Stripe but keep portal and webhooks available', async t => {
  const mock = await startMockStripe();
  t.after(() => mock.close());
  const env = { ...ready(db()), PLUS_BILLING_ENABLED: 'false', PLUS_MERCHANT_READY: 'false' };
  await setCustomer(env);
  const checkout = await billingAPI(request('/api/billing/checkout', 'a', 'POST', { interval: 'monthly' }), env, () => mock.stripe);
  assert.equal(checkout.status, 503);
  assert.match((await checkout.json()).error, /No payment has been taken/);
  assert.equal(mock.requests.length, 0);

  assert.equal((await billingAPI(request('/api/billing/portal', 'a', 'POST'), env, () => mock.stripe)).status, 200);
  mock.state.subscriptions = [subscription()];
  const webhook = await billingAPI(signedWebhook({ id: 'evt_closed_sales', type: 'invoice.paid', data: { object: { customer: 'cus_mock' } } }), env, () => mock.stripe);
  assert.equal(webhook.status, 200);
  assert.equal((await membershipFor(request(), env)).kind, 'paid');
});

test('non-actionable checkout and portal requests do not initialise Stripe or create membership rows',async()=>{
 const DB=db(),env=ready(DB);
 let factories=0;
 const client=()=>{factories++;throw new Error('No provider call expected');};
 assert.equal((await billingAPI(request('/api/billing/portal',null,'POST'),env,client)).status,401);
 assert.equal((await billingAPI(request('/api/billing/portal','a','POST',undefined,{origin:'https://other.example'}),env,client)).status,403);
 assert.equal((await billingAPI(request('/api/billing/portal','a','POST'),env,client)).status,409);
 assert.equal((await billingAPI(request('/api/billing/checkout','a','POST',{interval:'invalid'}),env,client)).status,400);
 assert.equal((await billingAPI(request('/api/billing/checkout','a','POST'),env,client)).status,400);
 assert.equal(await DB.prepare('SELECT owner_id FROM memberships WHERE owner_id = ?').bind('a').first(),null);
 assert.equal(factories,0);
});

test('multi-account checkout preflight cannot recreate a closed account billing row',async()=>{
 const DB=db(),env={...ready(DB),ACCOUNT_MODE:'multi'};
 await DB.prepare("INSERT INTO accounts(id,email,display_name,role,password_hash,password_salt,password_iterations,created_at,updated_at) VALUES ('a','a@example.invalid','Fictional','member','none','none',0,1,1)").bind().run();
 let customerCreates=0;
 const client={
  accounts:{retrieve:async()=>({id:env.STRIPE_ACCOUNT_ID})},
  prices:{retrieve:async()=>{
   await DB.prepare("DELETE FROM accounts WHERE id='a'").bind().run();
   return price('price_month',799,'month');
  }},
  customers:{create:async()=>{customerCreates++;throw Error('Unexpected Stripe write');}}
 };
 const r=await billingAPI(request('/api/billing/checkout','a','POST',{interval:'monthly'}),env,()=>client);
 assert.equal(r.status,409);
 assert.equal(customerCreates,0);
 assert.equal(await DB.prepare("SELECT owner_id FROM memberships WHERE owner_id='a'").bind().first(),null);
});

test('signed renewal uses the verified new paid period; incomplete readback leaves the earlier term unchanged',async t=>{
 const mock=await startMockStripe();t.after(()=>mock.close());
 const env=ready(db());await setCustomer(env);
 const now=Math.floor(Date.now()/1000),paidUntil=()=>env.DB.prepare("SELECT paid_until FROM memberships WHERE owner_id='a'").bind().first();
 const deliver=(id,type)=>billingAPI(signedWebhook({id,type,data:{object:{customer:'cus_mock'}}}),env,()=>mock.stripe);
 mock.state.subscriptions=[subscription({periodEnd:now+3600})];
 assert.equal((await deliver('evt_first','invoice.paid')).status,200);
 assert.equal((await paidUntil()).paid_until,(now+3600)*1000);
 mock.state.subscriptions=[subscription({periodEnd:now+7200})];
 assert.equal((await deliver('evt_renew','invoice.paid')).status,200);
 assert.equal((await paidUntil()).paid_until,(now+7200)*1000);
 mock.state.subscriptions=[subscription({periodEnd:'unknown'})];
 assert.equal((await deliver('evt_readback','invoice.paid')).status,400);
 assert.equal((await paidUntil()).paid_until,(now+7200)*1000);
 mock.state.subscriptions=[subscription({status:'past_due',paid:false})];
 assert.equal((await deliver('evt_expired','invoice.payment_failed')).status,200);
 assert.equal((await paidUntil()).paid_until,0);
});

test('protected sandbox boundary and real signature verifier compose across renewal, replay and expiry',async t=>{
 const {createStripeHostedFixture}=await import('../qa/stripe-hosted-entry.js');
 const account='acct_1UgcxcJJqY1gvwew',run='c'.repeat(24), marker='a'.repeat(64), control='b'.repeat(64);
 const host='https://physiosidekick-billing-qa-'+run.slice(0,12)+'.theconfidentphysio.workers.dev';
 const mock=await startMockStripe({account});t.after(()=>mock.close());
 const D=db(),id='billing-qa-'+run, now=Math.floor(Date.now()/1000);
 await D.prepare('CREATE TABLE billing_qa_guard(run_id TEXT PRIMARY KEY, marker TEXT)').bind().run();
 await D.prepare('INSERT INTO billing_qa_guard(run_id,marker) VALUES (?,?)').bind(run,marker).run();
 const env={...ready(D),STRIPE_ACCOUNT_ID:account,QA_MODE:'stripe-hosted-fixture-v1',QA_ORIGIN:host,QA_RUN_ID:run,
  QA_DEADLINE_MS:String(Date.now()+60000),QA_DB_MARKER:marker,QA_CONTROLLER_TOKEN:control,
  ACCOUNT_MODE:'multi',PREVIEW_OWNER_ID:'unused-fixture-admin'};
 await setCustomer(env,id);
 const edge=createStripeHostedFixture({billing:(request,env)=>billingAPI(request,env,()=>mock.stripe)});
 const mark=()=>D.prepare('SELECT paid_until FROM memberships WHERE owner_id=?').bind(id).first();
 const body=(id,type,livemode=false)=>JSON.stringify({id,type,livemode,data:{object:{customer:'cus_mock'}}});
 const signed=(payload,secret=webhookSecret)=>new Request(host+'/api/billing/webhook',{method:'POST',body:payload,
  headers:{'stripe-signature':Stripe.webhooks.generateTestHeaderString({payload,secret})}});
 mock.state.subscriptions=[subscription({periodEnd:now+1000})];
 assert.equal((await edge.fetch(signed(body('evt_first','invoice.paid'),'whsec_incorrect'),env)).status,400);
 assert.equal((await edge.fetch(signed(body('evt_live','invoice.paid',true)),env)).status,400);
 assert.equal(mock.requests.length,0);
 assert.equal((await edge.fetch(signed(body('evt_first','invoice.paid')),env)).status,200);
 assert.equal((await mark()).paid_until,(now+1000)*1000);
 mock.state.subscriptions=[subscription({periodEnd:now+2000})];
 const renewal=body('evt_second','invoice.paid');
 assert.equal((await edge.fetch(signed(renewal),env)).status,200);
 assert.equal((await mark()).paid_until,(now+2000)*1000);
 const afterRenewal=mock.requests.length;
 assert.equal((await edge.fetch(signed(renewal),env)).status,200);
 assert.ok(mock.requests.slice(afterRenewal).every(r=>r.method==="GET"&&r.path==="/v1/account"));
 assert.equal((await mark()).paid_until,(now+2000)*1000);
 mock.state.subscriptions=[subscription({status:'past_due',paid:false})];
 assert.equal((await edge.fetch(signed(body('evt_fail','invoice.payment_failed')),env)).status,200);
 assert.equal((await mark()).paid_until,0);
 mock.state.subscriptions=[];
 assert.equal((await edge.fetch(signed(body('evt_end','customer.subscription.deleted')),env)).status,200);
 assert.equal((await mark()).paid_until,0);
});
