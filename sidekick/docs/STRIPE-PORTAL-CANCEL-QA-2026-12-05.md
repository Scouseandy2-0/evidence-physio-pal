# Self-service cancellation and customer notices: QA checkpoint

## Portal cancellation: PASS, real sandbox, 5 December 2026

The v4 fixture opened the sandbox portal. After Andrew confirmed cancellation,
Stripe's tagged event history showed the subscription move from active with
no cancellation date to active with `cancel_at` equal to the original paid
period end (`1799147482` in both fields). Stripe kept
`cancel_at_period_end=false`; the v4 launcher incorrectly required that
specific flag, leading to a false negative. The final deletion event was
fixture cleanup, not immediate portal cancellation. The temporary test
configuration was deactivated. No real payments, email, deployment, or
change to the original sandbox default.

The checker now verifies the original date, item, price, invoice and active
state, rather than insisting on the flag. A signed synthetic app test replayed
this response and kept Paid until the paid term ended, then verified Free
reading and exports. This app result is local, not a new hosted webhook test.
Do not rerun the portal just to reconfirm. Scheduled expiry with no further
invoice was previously verified independently in the provider API rehearsal.

**Mac v2 attempt rejected:** the sandbox Workbench receipt confirmed HTTP
400 `parameter_missing` for
`features[subscription_cancel][cancellation_reason][options]`. Stripe did not
create the configuration; no cleanup was needed for that attempt. No fixture
customer, subscription or portal session was attempted. The v3 request was also rejected with HTTP 400: Stripe requires at least two
reasons across the options lists even with reason collection disabled. No
configuration or subscriber was created by v3. V4 sends three valid options
and verifies reason collection stays off.

The Mac read-only check confirmed one active sandbox default: cancellation
disabled, period end, no proration. V2 uses `--run --isolated` to explicitly
require that same baseline and create a new tagged non-default configuration
with only period-end cancellation enabled. It archives only that exact tagged
configuration after the run; an inactive sandbox record can remain. Do not
change the default portal or live settings to pass this test. The subsequent real portal cancellation passed as documented above.

The previous hosted QA proved that the app opens a sandbox portal and that the
return link works. Separately, a real Stripe sandbox API run proved cancellation at
term end and both refunds. Neither exercised the customer clicking Cancel.

Run `node scripts/check-stripe-portal-cancel.mjs --preflight` for read-only checks,
or `--run` in Mac Terminal with the existing `physiosidekick-qa` Stripe CLI profile.
The run requires the precise sandbox ID and test balance, existing £7.99 price,
and an existing, active sandbox portal configuration that cancels at period end
without proration. An eligible default wins; otherwise exactly one eligible
configuration is required. It never changes shared portal settings.

The launcher creates one tagged test customer without email and one sandbox
subscription with Stripe's built-in test payment method. No Checkout, bank card,
new real customer or Cloudflare deployment. It opens only the Stripe-verified
sandbox portal session for the fixture. In the browser, find **Cancel
subscription**, verify the displayed end date, confirm and look for the
scheduled-cancellation confirmation. Type `cancelled` in Terminal. Stripe
readback must independently show an active subscription with cancellation set
for its original end date and the same invoice. The script then cancels/deletes
only its tagged fixture; test payment history can remain. If cleanup is flagged,
do not retry blindly. Share only PASS/STOP and any cleanup line, not the portal
URL or raw data.

A pass covers only the selected sandbox test configuration, not live settings or a newly deployed app.

## Durable customer notice: still a launch blocker

Repository review: the billing handler creates portal sessions and processes
subscription webhooks for entitlements. It does not currently send a durable
PhysioSidekick cancellation confirmation. The recovery sender is separate.
Stripe's [sandbox customer-email testing guidance](https://docs.stripe.com/billing/revenue-recovery/customer-emails#test-your-configuration)
lists certain supported notifications to a confirmed active team member. Do not
infer that a sandbox portal click proves cancellation email delivery or that a
Stripe payment receipt substitutes for a contract or cancellation confirmation.
This fixture deliberately has no email recipient.

Proposed implementation and acceptance:
- Use a verified, established billing recipient and a signed provider event
  for the exact customer/subscription and mode. Queue a plain transactional
  stop-renewal confirmation with a stable key for that cancellation occurrence.
  Handle retries, out-of-order events, undo and later re-cancellation; never
  send a second confirmation for the same occurrence.
- Record separate evidence of the portal UI confirmation, durable message
  creation, provider acceptance, and actual receipt. No credentials, portal
  sessions, clinical data or access codes in notices or ordinary logs.
- When sending is separately approved, verify suppression and retries locally
  with fictional recipients, then actual delivery only to a named,
  approved and verified test inbox. No real subscriber, live billing,
  launch, or change to account recovery is approved here.

Draft stop-renewal confirmation (not published or sent):

> Your PhysioSidekick+ subscription won’t renew. Your paid access continues
> until [date and time, UK time]. After that, you’ll move to Free. Any work
> you’ve already saved will still be available to read and export, even if
> you’re over the Free limit. You won’t be able to add more above that limit.
> This stops renewal; it doesn’t delete your account or issue a refund.
> If you need help, contact support@physiosidekick.com.
