# Cancellation confirmation: composition and durable sandbox rehearsal

The previous Stripe portal test showed the paid subscription remained active
and Stripe set its original paid-through date as `cancel_at`, without setting
`cancel_at_period_end`. No customer email was verified in that test.

## Implemented for fictional local QA

1. The plain-text cancellation confirmation has an explicit UK date, time and
   time-zone marker. It explains when Paid ends, what remains available on Free,
   and that this doesn't close the account or issue a refund.
2. The actual billing webhook's signature, Stripe account and test/live guards
   are followed by a second, exact fixture guard. A fresh provider readback
   must agree with the signed update's date, same single subscription, same
   Stripe customer, agreed price/term, active state and paid invoice. The QA
   state cursor and destination-free outbox update atomically in SQL. Replays
   dedupe; observed undo withdraws a pending notice; a subsequent distinct
   cancellation can queue again. Conflicting same-second events must not be
   treated as ordered proof; only a strictly newer provider revision can
   replace a recorded state.
3. The dry-run renderer verifies an unexpired pending item and marks it once
   using a conditional update. It has no recipient, send API, provider key,
   public endpoint, schedule, or network access. A failed render does not mark
   the item verified. Unverified and withdrawn items must not be treated as sent.

## Run the local entry point tests

From `sidekick/`, after `npm ci`:

```bash
node --test tests/billing-cancellation-notices.test.js
```

The test uses the real `/api/billing/webhook` handler, signed synthetic Stripe
events, simulated Stripe API readback and a disposable in-memory SQLite
database. It verifies authentication/mode/account, schedule-date agreement,
dedupe, no cross-fixture entry, undo/re-cancellation, optional-schema
isolation, retry after schema failure, and at-most-once dry-run marking.
No provider calls, real recipients or delivered emails occurred.

## Guardrails for any future disposable hosted check

The optional schema is in `qa/billing-cancellation-notice-schema.sql`, not in
the release migration folder. Don't copy it into a deployed database. A
separately approved disposable sandbox Worker would need `STRIPE_MODE=test`,
`STRIPE_BILLING_NOTICE_QA=true`, a unique 24-character lower-case hex
`STRIPE_BILLING_NOTICE_QA_RUN`, a matching fictional membership ID prefixed
with `billing-qa-`, and a freshly created Stripe test subscription carrying
matching `metadata.sidekick_qa_run`. The correct isolated test account,
application Stripe key and signed webhook are required, without changing
the normal preview. The state stores no recipient, full webhook, card,
clinical content, or notice body.

## Remaining release gate

Actual cancellation-confirmation delivery is not enabled. Before any
delivery work, establish a verified billing recipient independent of app
recovery, choose a durable sender and outbox retry/idempotency policy, and
validate retention, revocation, message observability and end-to-end delivery.
Send only to a named, authorised test inbox after approval and verify actual
receipt separately from the provider's acceptance. Don't switch on live
billing or turn a dry-run state into claimed email delivery.
