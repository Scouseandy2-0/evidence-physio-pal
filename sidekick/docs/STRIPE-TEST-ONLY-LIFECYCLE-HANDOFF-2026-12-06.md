# Stripe renewal and failure: test-only handoff

Existing sandbox receipts establish earlier checkout, portal, signed
webhook delivery, cancellation/refund, expiry and automatic cancellation
email on other fixtures. The [sandbox reconciliation code](../worker/billing.js)
has local/mock coverage; none of it proves the current app remains in sync
with a new Stripe test-clock renewal and subsequent failure. The available
connected account was previously confirmed as live-only. No Stripe account
was used, contacted, configured or charged for this work.

## Verified without credentials on 6 December

Ran 36 local tests across the isolated handler, Stripe test runner,
sandbox, receipt and private acceptance gates. The handler test uses
the actual checkout/webhook guard, real Stripe SDK signature verification,
synthetic D1 and a loopback Stripe provider double, not a live or
sandbox account. Valid signed renewal/replay, payment failure and expiry
passed. Invalid signatures, live events, wrong target and unsigned
webhook requests were rejected. No endpoint or Stripe resources were created.

The existing hosted Checkout runner does not implement this full
test-clock lifecycle. The authorised provider execution remains separate:
don't start it or request a key merely because the local test passed.
Use the named sandbox only; wait for `test_helpers.test_clock.ready` or
confirmed `ready` state after each advance, then correlate invoice,
subscription and signed seam at the same simulated time. Stop if any
expected provider observation is absent. [Stripe clock API guide](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage).

## Separately authorised sandbox run only

1. Use only the existing named CLI profile **physiosidekick-qa** and the
   independently confirmed PhysioSidekick sandbox **acct_1UgcxcJJqY1gvwew**.
   Confirm account and Stripe balance say test mode; check the exact
   existing £7.99 monthly and £79 annual test prices, GBP, active,
   inclusive recurring, and the approved sandbox portal. Never use
   default account credentials, make a new real customer, add a card,
   change tax settings, or connect to public billing. Do not request or
   send keys in chat. If a test-only restricted key is needed later,
   enter it only into the authorised hidden local prompt; use the smallest
   suitable scope and revoke a temporary key separately after verification.
2. Reuse the prior real receipts for their exact fixtures. For this
   missing **lifecycle** evidence, create one marked fictional sandbox
   customer and dedicated test clock. Use the official [Stripe Billing
   test scenarios](https://docs.stripe.com/billing/testing) and [test-clock
   controls](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage).
   The existing hosted runner's `--run` is not part of the beta command
   and does not, by itself, cover this scenario. The ordinary private
   preview always disables billing. For the lifecycle evidence, use an
   independently approved **isolated test-only handler** with synthetic
   app state and verified Stripe signing; do not forward to the main
   preview. Keep provider email disabled. If the separate handler cannot
   be verified, stop before creating a simulation.
3. Establish an initial paid invoice. Confirm it belongs to the one
   fictional subscription and app state shows the verified paid term.
   Advance the clock to a paid renewal; wait for the clock and invoice to
   settle, then confirm a new paid invoice and a later paid-through
   point. Record provider readback and acceptance by the signed test
   handler separately. Replay that exact delivery through approved
   sandbox forwarding and verify the entitlement remains unchanged.
4. Using only Stripe's documented test failure method, advance to the
   next invoice after the verified paid term. Confirm the failure is
   genuinely provider-generated for the same fixture, the signed handler
   processed it, and no additional term was granted. Verify the app shows
   Free at expiry. Confirm ended/canceled through provider readback
   plus the matching signed lifecycle event. Use the test clock time
   consistently when comparing observations; do not pretend local wall
   time has been advanced. If timing or linkage cannot be reconciled,
   report a failed or incomplete test, not a partial pass.
5. Stop/remove only the exact temporary handler/forwarder and its
   signing setup. Finish only the marked sandbox clock and verify its
   associated fictional resources no longer exist. If cleanup is
   uncertain, stop, retain the private incident/cleanup references, and
   never retry against an unconfirmed customer or account. Do not change
   the default sandbox portal or any live configuration.

## Local evidence check (no network)

Use from `sidekick/` with an operator-only local file:

```sh
node scripts/check-stripe-lifecycle-qa-receipt.mjs --template > stripe-test-evidence.json
# Fill in observed facts only. Never place real identifiers or secret material in this file.
node scripts/check-stripe-lifecycle-qa-receipt.mjs stripe-test-evidence.json
```

Use consistent opaque labels such as `QA-CLOCK01`, never raw customer,
invoice, subscription, event, webhook or card values. Preserve the same
fixture aliases across observations and the same invoice/event aliases
for the actual replay. Dates are integer milliseconds on the same
simulated clock timeline; `paidThrough=0` is the application's no-term
state, not a fake expiration. Store any full readback privately in the
sandbox, not in GitHub or chat.

A pass means the redacted **evidence contract** has the required fields
and consistency. The script does not authenticate Stripe, verify a
signature itself, execute any lifecycle action or authorise live billing.
All runner checks in this batch used synthetic evidence. Commercial
and tax settings are unchanged; confirm actual tax/VAT obligations
before any future paid UK launch.
