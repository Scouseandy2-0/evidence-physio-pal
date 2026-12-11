# Stripe renewal and failure: test-only handoff

## Current sandbox lifecycle completion · 11 December 2026

**The remaining authorised Stripe sandbox lifecycle is complete.** The exact
sandbox `acct_1UgcxcJJqY1gvwew` was authorised through owner passkey pairing, with
only test mode available. The new annual fixture verified GBP 7900p first paid
term and renewal, genuine signed events, exact duplicate replay, expiry, failed
payment/Free downgrade, payment of that exact failed invoice with the original
success test method, signed recovery/Paid restoration, and terminal cancellation
with provider readback plus signed event and Free entitlement. The original
cancellation failure reproduced locally: the pinned CLI writes a warning before
JSON if DELETE has an idempotency key. The corrected command omits that flag only
for GET/DELETE and retains POST idempotency and strict JSON validation. Actual
provider cancellation now passes. Accepted monthly observations remain intact in
the correctly labelled partial receipt; they were not repeated or rewritten.
[Complete annual/recovery/terminal evidence](../qa/evidence/stripe-annual-genuine-complete-2026-12-11.json).

The annual clock/customer/payment methods and loopback handler/forwarder are
verified removed/detached/stopped. Official logout reported provider revocation
without warnings; CLI is unauthenticated. No token was extracted for independent
replay. The older lost grant still requires owner review using the app/account/time
window in the consolidated owner actions. No new API key, password request,
public billing route, main configuration change or live access was used.

The OAuth loopback evidence covers genuine Stripe SDK signatures and unchanged
application reconciliation/membership code in disposable SQLite, separately from
the production billingAPI key/configuration gate. Prior accepted checkout,
portal, cancellation/refund and downgrade/record/export evidence remains scoped
and preserved. This is sandbox verification, not live billing activation or
independent security approval.

Earlier handover entries below retain their original historical scope.

---

Latest owner correction: Stripe uses **passkey** authentication. The attempted
secure password prompt was declined. Do not request the password again. Native
passkey sign-in needs owner takeover in the supported browser; no browser cookie
extraction, credential reset or alternative account. Verify exact sandbox identity
and test-only runner access after sign-in; Dashboard sign-in alone is not that proof.

11 December: genuine monthly and annual execution is now owner-approved, conditional
on exact sandbox `acct_1UgcxcJJqY1gvwew` and secure test-only access. Official CLI
1.56.2 is installed outside the app; it currently reports no profiles. Secure
sign-in/password and authenticator succeeded earlier, but an additional email
device check was not completed and the partial session expired. No API key was
handled, no lifecycle object was created, and live connector access was not used.
Finish supported secure sign-in first, then verify identity/prices/restricted access.
Do not infer that Dashboard login alone provides the runner's restricted test key;
never request it in chat or extract browser cookies/private credential files.
Historical unapproved/unavailable wording below retains its original scope.

## 10 December implementation · provider execution still held

The executable [clock command](../scripts/run-stripe-clock-sandbox.mjs),
[bounded lifecycle core](../scripts/stripe-clock-lifecycle.mjs) and
[loopback signed handler](../qa/stripe-clock-handler-local.mjs) now implement this
handover. [Exact local evidence and hashes](../qa/evidence/local-stripe-clock-2026-12-10.json).
The protected application and billing flags remain unchanged.

**28/28 affected local checks passed.** Monthly and annual orchestration used
provider doubles. The loopback tests used the actual Stripe SDK signature verifier
and application billing/membership code, with synthetic signed events and local
SQLite. A synthetic collector cannot satisfy the genuine-provider gate. No Stripe
API was called, no real sandbox fixture was created, and no provider lifecycle
acceptance is claimed. The named CLI/session and restricted test credential are
not available here; the Stripe CLI executable is absent. No key is requested now.

The runner validates the named sandbox and exact GBP prices before creating a
single marked clock/customer/subscription. It awaits ready clock readback, scopes
invoice reads to the customer/subscription, allows the draft finalization interval,
checks paid amounts and terms, and verifies the subscription-level failure method.
It proves persisted Paid immediately before expiry and Free at expiry **before**
processing failure. It replays the original signed snapshot within its signature
window, without forging a fresh signature or calling that provider redelivery.
Failure and terminal cancellation require corresponding signed events/readback.
A late paid-event replay cannot re-grant access after failure in the real handler.

The collector binds only to `127.0.0.1`, exposes only the signed webhook route,
and filters the one fictional fixture. It creates no cloud resources/public URL,
uses no account workspace, sends no email, and never enables preview Checkout.
Synthetic and Stripe-CLI-forwarded origins remain distinct. Raw event/signature
snapshots stay in memory until stop. Mutation retries are disabled. Interruptions
stop further writes; cleanup removes only the exact marked clock and verifies
clock/customer removal and payment-method detachment. Unknown creation responses
remain incomplete, never retried or guessed away.

For a separately approved run only, using an available authorised execution host:

```sh
node scripts/run-stripe-clock-sandbox.mjs --plan
# After separate approval, verified named profile and secure restricted-key input:
node scripts/run-stripe-clock-sandbox.mjs --run-approved-sandbox PRICE_MONTH PRICE_YEAR monthly /private/path/run-evidence.json
```

Replace both price placeholders with the independently verified existing test
price IDs. Choose `annual` only for a separately approved annual clock scenario.
The run flag does not grant approval. The command takes a restricted test key
through a hidden local prompt or a task-scoped secure environment value; never
chat, arguments, source or child-process logs. It strips credential environment
values from CLI children, checks profile account/test balance, and privately
captures the CLI signing secret. TLS verification stays enabled. Do not enable
`--live`, skip verification, change accounts, prices, portal, tax or retry settings.

Keep evidence outside the checkout. Files are created exclusively with mode 0600;
existing evidence is not overwritten. The paired `.cleanup-private.ndjson` file
holds the exact new fixture IDs and marked creation attempt for incident recovery,
never keys, raw events or signatures. Keep it private, never GitHub/chat. Only the
redacted evidence-contract result is suitable for the engineering receipt. Stop
on any incomplete cleanup. Explicitly revoke a temporary restricted key after
provider execution; the tool does not claim server revocation on the operator's
behalf. No existing Stripe CLI session is silently removed.

Verified primary references: [clock readiness, draft timing and cleanup](https://docs.stripe.com/billing/testing/test-clocks/api-advanced-usage),
[attached-card decline fixture](https://docs.stripe.com/testing), and
[CLI local snapshot forwarding](https://docs.stripe.com/cli/listen). These document
API behaviour, not permission to execute this sandbox or grant commercial access.

---

## Preserved earlier handover and receipts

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
