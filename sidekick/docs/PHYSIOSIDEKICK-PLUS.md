# PhysioSidekick+ implementation and billing handover

28 November 2026. Candidate release: `2026-11-28-physiosidekick-plus`.

## Product policy

Free includes live research/original links, 10 saved papers, three appraisals, three reflections, one teaching plan, one revision set with 10 cards, the first student unit and first FCP pack. Accessibility, backup/export and existing-record access remain available. Free users cannot add new records beyond a limit; existing over-limit records can still be edited/deleted/exported after downgrade. Structural/2 MB storage limits still apply to Plus.

PhysioSidekick+ contains the expanded workspace, remaining supplied learning drafts and interactive anatomy. The current anatomy remains incomplete; independent content review remains pending. No accredited-content or complete-atlas claim was added. Prices displayed as planned while billing is disabled: GBP 7.99 monthly or GBP 79 annually.

One explicit, durable 14-day no-card trial per signed-in account. It cannot be restarted by reload, workspace clearing or backup import. Anonymous browser demos have Free limits and remain tab-local. Builder access is granted only by a server-side trusted-email setting; it is not saved in workspace backups.

## Security and storage

`memberships` holds the authenticated owner ID, trial dates, Stripe Customer ID, paid-through time, risk hold, reconciliation ordering time and current Checkout reference. `billing_events` stores event IDs/times for retry deduplication; full payment events, card details and billing identity are not copied into workspaces or browser code.

Server enforcement covers workspace writes/imports, premium learning text, geometry and the interactive viewer. Public learning modules contain summaries, source maps and free samples; full premium text is fetched through authenticated API checks. Protected responses are private/no-store. CC source attribution and software notices remain accessible; subscription access does not remove recipients’ licence rights.

DB migration: `drizzle/0001_clean_lilith.sql`; schema and Drizzle journal/snapshot committed together. No production workspace rows were edited for verification.

## Implemented billing adapter (not live)

Stripe Node SDK 23.2.0, API 2026-11-18.endive, Worker fetch client. Server-created Checkout uses only configured recurring prices, verifies GBP/amount/interval/tax-inclusive settings/mode, maps a dedicated Stripe Customer to the authenticated account without browser-supplied customer IDs, reuses open Checkout, and uses idempotency keys. App trials are independent of card collection; qualifying remaining trial time carries into Checkout. Billing portal sessions use the mapped customer and configured portal. A success URL never grants Plus.

Signed, bounded webhook processing handles checkout.session.completed, checkout.session.async_payment_succeeded, customer.subscription.created/updated/deleted/paused/resumed, invoice.paid/payment_failed, charge.dispute.created, charge.refunded and radar.early_fraud_warning.created. Current Stripe subscriptions/paid invoices and configured prices determine paid-through time; old event payloads do not directly overwrite current state. Customer-ID ownership mapping is used instead of trusting metadata. Disputes, full refunds and early fraud signals impose a persistent review hold; renewals do not silently remove it. Partial refunds reconcile current entitlement without automatically revoking it. Holds need operator review before removal. No copied customer profile means no customer.updated handler is needed.

Only mocked Stripe and cryptographically signed fictional events have been tested so far. A real isolated Stripe sandbox Checkout, subscription renewal, failure, refund/dispute, cancellation, portal and webhook delivery exercise is still required before enabling live payments.

## Activation requirements

Use the correct PhysioSidekick Stripe account, not Project Sherlock. Runtime values (never source/client code):

- STRIPE_MODE: test or live, with matching account, keys, catalog and webhook.
- STRIPE_SECRET_KEY: preferably a restricted key with only required Customer, Price read, Subscription read, Checkout, portal, Charge read and webhook verification-related access.
- STRIPE_WEBHOOK_SECRET for this Site’s `/api/billing/webhook` destination.
- STRIPE_PLUS_MONTHLY_PRICE / STRIPE_PLUS_ANNUAL_PRICE, same PhysioSidekick+ Product, GBP 799/month and 7900/year, inclusive tax behavior.
- STRIPE_PORTAL_CONFIGURATION, cancellation/payment update/invoice history enabled; catalog switching verified if offered.
- PLUS_MERCHANT_READY=true only after business/operator identity, support/refund terms, tax treatment, payment statement descriptor and end-to-end tests are verified.
- PLUS_BILLING_ENABLED=true only when ready to collect payments.
- PLUS_OWNER_EMAILS is a server-only builder allowance; no sensitive values belong in GitHub.

Do not assume Stripe Tax collects VAT merely because automatic_tax is enabled. Verify the operator’s tax obligations and registrations/tax-inclusive catalog setup first. This build leaves automatic_tax off and paid billing disabled; no real charge was attempted.

Stripe Billing generates subscription invoices. Individual customers can view them through the portal. Separate manual/clinic invoicing is a future workflow, not currently added as a new way to grant Plus.

## Stripe connection and planning

The installed Stripe connector currently exposes one live account whose email is hello@projectsherlock.co.uk. Andrew requested the account associated with theconfidentphysio@gmail.com and is setting it up. No Sherlock products/settings/customers were changed. Account reconnection link was supplied; wait for confirmation, refresh the account list, then run the preferred Stripe integration planner with Andrew’s explicitly supplied business description and Billing/Invoicing requirements. Do not claim a planner guide is accepted before it actually is.

An earlier CLI planner attempt was blocked by automatic approval review because it would send derived private project details to Stripe. It was not retried indirectly. Public Stripe documentation supported the independent implementation review. Andrew subsequently explicitly requested a connector-generated plan using his supplied business description; that request is awaiting the correct account connection, rather than fallback skill installation.

## Verification

209 automated tests pass, including new membership/quota and billing security tests plus Free UI upgrade checks. Syntax/build/diff checks pass. Tests cover one-time trials, expiry, account isolation, server quota enforcement against forged claims, retained over-limit records, protected learning/geometry access, fixed checkout price/customer mapping, disabled-billing guard, signed/tampered webhook messages, cancellation/payment failure, replay, refunds and risk holds.

Cloud Chromium suffered renderer failures and browser-control timeouts during this pass; fresh rendered visual/mobile checks could not be completed. Application DOM/event and server tests are not a substitute for physical-iPhone/VoiceOver or live Stripe sandbox verification. Publication state must be recorded from Sites separately.

Public Stripe references: https://docs.stripe.com/billing/subscriptions/webhooks, https://docs.stripe.com/api/checkout/sessions/create, https://docs.stripe.com/customer-management/integrate-customer-portal, https://docs.stripe.com/events/manage-webhook-endpoints.

## Publication outcome

Sites version 41 succeeded on 28 November 2026 at https://physiosidekick-workspace.andrew-lockhart.chatgpt.site. Source `34a6b05fdc002acb176f8539ca72e1c014c73fb4`, deployment `appgdep_6b0b0e5e066c81918524c316a334fb04`, runtime revision 1. Billing remains disabled. This publication evidence was appended after packaging and does not change runtime behavior.

## Correct Stripe connection verified

The account for theconfidentphysio@gmail.com is now connected and verified: acct_1Ugp82Jl2oQBmppi. A period-end cancellation/invoice/payment-update portal configuration was created: bpc_1Ugpj7Jl2oQBmppit9in84ui. The preferred planner guide iguide_61VqDfF1dtRHfax7B41Jl2oQBmppi is draft pending merchant tax confirmation; it has not been accepted. This supersedes the earlier connection-pending status. Details and next steps: docs/stripe-review-2026-11-28.md. Live app billing remains disabled.

## Latest billing checkpoint — 29 November 2026

The plan is now accepted and the GBP 7.99/month and GBP 79/year catalog exists. Merchant confirmed not VAT registered; VAT collection remains off. The existing webhook is paused pending secure runtime credentials and real sandbox testing. Billing code now pins account/mode, uses flexible billing, prevents duplicate subscriptions during trials/retries and preserves cancellation/events when sales close. 214 tests pass. See docs/stripe-billing-2026-11-29.md for the authoritative current billing state; historical pending notes above remain as history.
