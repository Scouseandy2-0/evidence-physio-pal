# Stripe billing continuation — 29 November 2026

## Verified state

PhysioSidekick+ Stripe account: `acct_1Ugp82Jl2oQBmppi`, linked to theconfidentphysio@gmail.com. The merchant confirmed on 28 November that they are not VAT registered. No VAT collection or tax registration was enabled. This records current setup, not a determination about future/overseas obligations.

Stripe integration planner `iguide_61VqDfF1dtRHfax7B41Jl2oQBmppi` was accepted on 28 November: hosted Checkout, flat monthly/annual pricing, no-card Free/evaluation before explicit paid upgrade, Customer Portal, retry/email recovery guidance. The current no-tax branch reflects merchant confirmation. This supersedes earlier draft/tax-pending notes.

Created catalog, re-read and verified on 29 November:

| Object | Stripe ID | Configuration |
| --- | --- | --- |
| Product | physiosidekick_plus | PhysioSidekick+ educational workspace |
| Monthly | price_1UgpmZJl2oQBmppimoo0hWRo | GBP 799 every month |
| Annual | price_1UgpmrJl2oQBmppiWswakrQe | GBP 7900 every year |
| Portal | bpc_1Ugpj7Jl2oQBmppit9in84ui | Invoices, payment updates, period-end cancellation, price switching |
| Webhook | we_1UgpnpJl2oQBmppimwD9fBYJ | App /api/billing/webhook, API 2026-11-18.endive |

Both prices are tax-inclusive configuration so the agreed displayed amounts remain the consumer totals; no automatic tax or manual VAT rate is attached. Portal switches to shorter billing intervals are scheduled at period end; other price changes use Stripe’s invoice/proration flow. This configuration has not yet been exercised through a real sandbox purchase.

The webhook was created before runtime credentials were installed. Its signing secret was not persisted to server settings before the interrupted session; it is not recoverable through a webhook GET. On 29 November the endpoint was explicitly paused (Stripe status disabled) until credentials and tests are complete. No duplicate endpoint or secret was created, and no secret is committed here.

## Code changes

- Explicit flexible billing in Checkout subscription_data.
- Require the configured Stripe account ID and a server key matching the test/live mode. Retrieve Stripe account identity before creating a billing/customer session or processing an accepted webhook. A key for Project Sherlock or another account cannot be used silently.
- Separate availability of new paid sign-ups from existing subscription management/event processing. Closing checkout does not disable cancellation/payment updates or verified renewals/refunds/cancellation events when credentials are configured.
- Keep Manage subscription visible for an existing billing account while new sales are closed.
- Block a second subscription when the customer already has an active, trialing, incomplete, past-due, unpaid or paused subscription for a configured + price. The previous 30-minute Checkout cache alone was insufficient during a longer trial.

Runtime revision 2 now has the verified Stripe account/mode, price IDs and portal ID. PLUS_BILLING_ENABLED=false and PLUS_MERCHANT_READY=false remain explicit. Neither STRIPE_SECRET_KEY nor STRIPE_WEBHOOK_SECRET is currently configured. These non-secret settings need the matching next deployment to apply.

## Evidence

214 automated tests pass; syntax/build/diff checks pass. New regression coverage includes account pinning, publishable/wrong-mode key rejection, flexible billing parameters, duplicate-subscription prevention across lifecycle states, cancellation and signed webhook handling with new sales closed, and the existing-subscriber UI link. Locked dependencies and pinned anatomy assets were restored from authoritative source/download scripts after workspace maintenance. No fresh iPhone/VoiceOver or real Stripe sandbox pass is claimed.

Candidate release: 2026-11-29-billing-reliability. Publication result must be recorded separately.

## Remaining activation work

1. Add a restricted merchant server key and the signing secret for this existing webhook to protected Site runtime settings, not chat/source/browser code. Account pinning requires Account read plus the existing Customer/Price/Subscription/Checkout/Portal/Charge permissions. The Stripe chat connection cannot supply the app’s server key. Browser authentication inputs are not a channel for collecting API keys.
2. Connect an isolated Stripe sandbox with its own keys/catalog/portal/webhook and exercise Checkout, paid upgrade after the no-card evaluation, renewal/failure, period-end cancellation, price switch, refund/dispute and downgrade record retention. Only the live merchant account is currently exposed by the connector; no sandbox was fabricated from a live account ID and no test card was used in live mode.
3. Verify retry/email recovery settings and final merchant/support/refund/privacy arrangements. Tax collection remains off; revisit registrations and product tax classification before changing that policy.
4. Enable the verified webhook and explicitly turn on paid sales only after the full configuration and end-to-end checks pass. Existing trial/Free use remains available meanwhile.

## Publication result

Sites version 42 succeeded on 29 November 2026: source `3fd096159138a61995e0bdc0064ba51f00af4b36`, deployment `appgdep_6b0ca7da79f88191bdd60f7cfcd3c6c1`, runtime revision 2. URL: https://physiosidekick-workspace.andrew-lockhart.chatgpt.site. This note was added after packaging and does not alter runtime code.

## Sandbox preparation — 2 December 2026

A local mock Stripe HTTP contract suite now exercises the real Node SDK against a loopback server, and a read-only verifier (`npm run verify:stripe`) checks test-mode account/catalog/portal/webhook metadata without creating customers, Checkout sessions, subscriptions or charges. It refuses live and publishable keys before network access. The safe procedure, real-sandbox matrix, evidence template and activation gate are in [stripe-sandbox-runbook.md](stripe-sandbox-runbook.md).

No real sandbox was connected. The preview Worker hard-disables `/api/billing/*`; `PLUS_BILLING_ENABLED` and `PLUS_MERCHANT_READY` remain false. The live webhook remains paused and no payment was taken. The earlier 214-test count in this document is historical; current automated verification is 299 tests.
