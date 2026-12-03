# Stripe sandbox runbook — 2 December 2026

**3 December status:** The isolated Mac CLI sandbox was verified. Both test prices and monthly Stripe-hosted Checkout/cancellation passed; real sandbox webhooks reached the isolated localhost app and passed 9/9. See [current QA evidence and remaining gates](DOT-QA-HANDOVER-2026-12-03.md). Preparation-only and access-blocker language below describes the original runbook baseline. The existing preview still hard-disables `/api/billing/*`; do not use it for billing tests. No real payment was taken.

This runbook defines the safe local and sandbox checks that can be run before any activation decision. It does not authorise live billing, real charges, tax changes, catalog changes in live mode, or a commercial launch.

## Safety rules

- Use only test-mode credentials: `rk_test_...` or `sk_test_...`. The verifier refuses live and publishable keys before making a request.
- Never use a real card. Use Stripe's documented test cards only in test mode.
- Never paste a secret key, webhook signing secret or customer data into chat, source, screenshots, issue trackers or documentation.
- Keep secrets in a local ignored file or the provider's secret store. `.env`, `.env.*`, `.dev.vars` and `.dev.vars.*` are git-ignored.
- Do not create or change live products, prices, portal configurations, webhooks or tax settings as part of this runbook.
- Keep `PLUS_BILLING_ENABLED=false` and `PLUS_MERCHANT_READY=false` everywhere until the activation gate is separately approved. A dedicated test environment may set them true only for the duration of the sandbox exercise.
- Do not use the preview Worker for billing. It returns `503 Billing is disabled in this private preview.` by design.
- Use fictional data. Do not attach identifiable patient information or real customer records.
- Existing records must remain readable and exportable after a trial ends, a subscription is cancelled or a payment fails.

## What is implemented

- `worker/billing.js` implements server-selected Checkout, Customer Portal, signed webhook processing, account pinning, price validation, idempotency keys, duplicate-event suppression, entitlement reconciliation and risk holds.
- `tests/membership.test.js` covers the adapter with an injected fake Stripe client, entitlement rules and closed-sales behaviour.
- `tests/stripe-sandbox.test.js` runs the real Stripe Node SDK against an in-process mock HTTP API. It checks request shape, API version, idempotency headers, customer/price pinning, Checkout reuse, portal creation, signed webhook processing, duplicate suppression, live-mode rejection, account mismatch, catalog mismatch, subscription-volume failure and closed-sales behaviour.
- `tests/stripe-sandbox-verify.test.js` covers the read-only verifier.
- `scripts/verify-stripe-sandbox.mjs` reads the account, catalog, portal configuration and optional webhook endpoint. It never creates customers, sessions, subscriptions or charges.

These checks prove adapter and SDK behaviour against a local mock. They do not prove Stripe's real API, webhook delivery, card authentication, tax handling, email delivery, dispute handling or production reliability.

## 1. Read-only configuration check

Set the values in the current shell or a local ignored file. Do not commit them.

```bash
export STRIPE_MODE=test
export STRIPE_SECRET_KEY=rk_test_...          # restricted test key preferred
export STRIPE_ACCOUNT_ID=acct_...
export STRIPE_PLUS_MONTHLY_PRICE=price_...
export STRIPE_PLUS_ANNUAL_PRICE=price_...
export STRIPE_PORTAL_CONFIGURATION=bpc_...
export STRIPE_WEBHOOK_SECRET=whsec_...
export STRIPE_WEBHOOK_ID=we_...               # optional
npm run verify:stripe
```

Expected result:

- `PASS test-mode secret key`
- `PASS test mode`
- `PASS account readable`
- `PASS account pinned`
- `PASS monthly price` (GBP 799, monthly, tax-inclusive, test mode)
- `PASS annual price` (GBP 7900, yearly, tax-inclusive, test mode)
- `PASS portal configuration` (active)
- `PASS webhook signing secret`
- `PASS webhook endpoint` when `STRIPE_WEBHOOK_ID` is set and the endpoint is enabled with a URL ending `/api/billing/webhook`

Use `npm run verify:stripe -- --json` for a machine-readable evidence record. A missing webhook endpoint ID produces a warning, not a pass for endpoint status. A paused endpoint fails the endpoint check.

The verifier does not prove that the key has exactly the intended restricted permissions, that the webhook secret belongs to the endpoint, or that the account is the correct merchant. Confirm those in the Stripe dashboard with the owner.

## 2. Local mock contract suite

```bash
node --test tests/stripe-sandbox.test.js tests/stripe-sandbox-verify.test.js
```

The mock server listens only on `127.0.0.1` and uses a fictional test key. It never contacts Stripe. The suite should pass without network access.

What it covers:

- Real SDK request path, `Stripe-Version`, bearer key and idempotency headers.
- Server-selected monthly/annual price, GBP amount, recurring interval, tax-inclusive flag and test-mode price.
- Customer creation and reuse; open Checkout reuse across a second interval.
- Portal session pinned to the stored customer and configured portal.
- Signed `invoice.paid`, subscription cancellation, payment failure, dispute hold and duplicate event handling.
- Live-mode event rejection, account mismatch, catalog mismatch and unexpected subscription volume.
- Closed sales returning `No payment has been taken` without contacting Stripe, while portal and webhook processing remain available.

What it does not cover:

- Stripe's real API, test clocks, SCA/3-D Secure, receipts, email recovery, tax, invoicing, refunds, disputes or webhook retry schedule.
- Browser Checkout, Customer Portal UI or return-URL behaviour.
- Cloudflare Worker deployment, secrets, D1 persistence or real network latency.

## 3. Real sandbox exercise — blocked until credentials exist

Current blockers: no isolated sandbox account, test-mode restricted key, sandbox catalog, portal configuration, webhook endpoint/signing secret or Stripe CLI/dashboard access is available to this workspace. Do not fabricate these or reuse live objects.

Prerequisites:

1. A separate Stripe sandbox or test-mode environment. If using the merchant account's test mode, create test-mode prices and a test-mode portal configuration; do not modify live objects.
2. Test-mode catalog: monthly GBP 799 and annual GBP 7900, both tax-inclusive, recurring, active. Confirm the amounts are the intended consumer totals.
3. A test-mode webhook endpoint pointing at a test-only deployment or a local tunnel. Keep the signing secret private.
4. A test-only runtime with `STRIPE_MODE=test`, the test key, the test catalog/portal IDs and `PLUS_BILLING_ENABLED=true`. Set `PLUS_MERCHANT_READY=true` only for the test runtime. Never enable these on the preview Worker.
5. Stripe CLI or dashboard access for forwarding and replaying test events.

Suggested test matrix:

| Area | Case | Expected |
| --- | --- | --- |
| Checkout | Monthly and annual sessions | Correct price, GBP amount, quantity 1, no client price override |
| Checkout | Second tab or repeated request | Existing open session reused; no duplicate subscription |
| Checkout | Closed sales | `503` with no payment message; no Stripe customer/session created |
| Trial | Upgrade during app trial | `trial_end` set to the app trial end when more than 48 hours remain |
| Webhook | Valid signature | Event accepted; entitlement reconciled from paid invoice |
| Webhook | Invalid signature or wrong secret | `400`; no entitlement change |
| Webhook | Live-mode event in test runtime | `400`; no entitlement change |
| Webhook | Duplicate event ID | Processed once; no duplicate entitlement change |
| Webhook | Subscription created/updated/deleted/paused/resumed | Entitlement follows the current paid state |
| Webhook | Invoice paid/failed | Paid access granted/revoked only from the configured price and a paid invoice |
| Webhook | Refund, dispute, early fraud warning | Risk hold; no later renewal clears it |
| Entitlement | Cancellation at period end | Access remains until the paid period ends, then Free |
| Entitlement | Payment failure | Paid access ends; existing records remain readable/exportable |
| Entitlement | Account mismatch | Billing request fails closed before customer/session creation |
| Portal | Payment method, invoices, cancellation, plan switch | Portal opens for the stored customer only |
| Cleanup | Test subscriptions/customers | Cancel/remove test objects; keep evidence IDs |

Use only Stripe test cards. Do not enter real card details. Record the test clock, Checkout session, subscription, invoice, payment intent and event IDs in private evidence, not in this repository.

## 4. Evidence template

Keep the completed record in the private operations file or another approved private location.

```text
Date/time:
Operator:
Environment (local/test deployment):
Stripe account ID:
Mode: test
API version:
Monthly price ID:
Annual price ID:
Portal configuration ID:
Webhook endpoint ID/status:
Test clock IDs:
Checkout session IDs:
Subscription IDs:
Invoice/payment intent IDs:
Webhook event IDs:
Read-only verifier result:
Mock suite result:
Sandbox matrix result:
Failures and retries:
Limitations:
Owner approval reference:
```

## 5. Activation gate

Do not enable paid sales because the mock suite or read-only verifier passes. Activation requires, at minimum:

1. A completed real sandbox exercise with the matrix above and retained evidence.
2. Confirmation that the webhook endpoint is enabled, the signing secret is installed and the account/key permissions are correct.
3. Merchant, tax, refund, privacy, support and email-recovery arrangements confirmed by the owner.
4. Independent review and explicit owner approval for the release.
5. A monitored first live transaction and a documented rollback owner.

Rollback:

- Set `PLUS_BILLING_ENABLED=false` to close new Checkout while keeping the portal and lifecycle webhooks available.
- Set `PLUS_MERCHANT_READY=false` if the merchant setup is no longer valid.
- Pause the webhook only if signature verification or processing is failing; existing subscribers still need portal access and cancellation.
- Do not delete prices, customers or subscription records to roll back a release.
- The preview Worker needs no billing rollback because billing is hard-disabled there.

## Limits

This runbook is developer preparation, not a payment-provider certification, tax determination, legal review or penetration test. No real sandbox result, live charge, refund, dispute, tax filing or customer communication is claimed. The merchant remains responsible for tax, consumer, refund and privacy obligations.
