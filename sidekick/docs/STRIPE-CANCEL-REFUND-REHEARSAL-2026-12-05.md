# Stripe cancellation and refunds | protected preview QA

Provider execution pending a signed-in **PhysioSidekick sandbox**. The
connected Stripe account enumeration exposed live mode only and was not
used for read/write calls against billing data. No Stripe resources or real
charges/refunds were created by the local rehearsal. Do not rerun the prior
checkout, hosted webhook or portal-opening tests just to reconfirm.

## Passed locally

53/53 targeted tests, including nine new cases. The actual local app handlers
used signed synthetic events and two fictional accounts: ordinary scheduled
cancellation retained Paid until the paid term ended; full refunds put only
the affected account on hold; repeat events or a late paid notice did not
restore access. Both returned to Free while retaining read access, JSON
backup and Markdown portfolio, and new over-limit saves were refused.
Existing PDF/Word downgrade tests are retained. This is isolated test evidence,
not a fresh hosted webhook result, portal cancellation, or provider refund.

The mocked provider harness exercised first-charge and renewal refunds,
idempotent replay, no further renewal after cancellation and scoped cleanup.
Wrong account, live mode, wrong charge ownership, duplicate refunds and
foreign cleanup targets failed closed. A provider reply still has to be
observed.

## Real sandbox-only provider run when the Mac is available

From `sidekick/`: `node scripts/check-stripe-sandbox-cancel-refunds.mjs --run`.
Uses the named existing Stripe CLI profile `physiosidekick-qa`, first checking
the exact authorised sandbox, its test balance and the existing catalog.
`--preflight` is read-only; the normal run includes it. No key in chat or
command arguments, no live flag, card entry, browser Checkout, recipients,
Cloudflare or normal preview changes. If CLI access is stale, securely
reauthorize only the named sandbox profile on the Mac, not the live account.

The run uses two tagged test subscribers with no email addresses, Stripe's
built-in test payment method, and a disposable test clock for the annual
renewal. It verifies an exact £7.99 first invoice refund, the active
subscription's stop-renewal date, the exact £79 renewal refund, and final
cancellation without another invoice. It submits each refund twice with the
same idempotency key and reads back exactly one refund for each charge.
Provider checks keep all changes confined to the exact tagged sandbox
customers, invoices and charges. Cleanup confirms deletion of the tagged
customers and clock and cancellation of the temporary subscriptions; Stripe
test-payment/refund history can remain. If the script stops, keep Terminal
open through cleanup and share only the PASS/STOP and any cleanup line, not
session URLs, raw provider payloads or credentials. Do not rerun blindly
when the script reports uncertain cleanup.

This is provider API acceptance, not self-service portal cancellation UI
or delivery of durable customer notices. Those still need a bounded review
before paid launch. Application deployment and live billing remain off.

References: [Stripe CLI POST and idempotency](https://docs.stripe.com/cli/post),
[Billing test clocks](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage),
[invoice payment records](https://docs.stripe.com/api/invoice-payment/list),
[Stripe refund object](https://docs.stripe.com/api/refunds/object),
[subscription cancellation](https://docs.stripe.com/billing/subscriptions/cancel).
