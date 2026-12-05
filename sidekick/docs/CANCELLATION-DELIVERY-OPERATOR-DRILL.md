# Cancellation confirmation: operator restart and redacted evidence drill

This is local QA only. The Stripe portal action was separately verified in the
sandbox. This drill neither retests the portal nor checks a real inbox.

## 1. Resume-safe one-attempt rehearsal

The operator drill records an attempt in a fictional SQLite ledger before the
simulated reply. A new handler instance cannot make another attempt for that
fixture, even after the connection closes and the database is reopened. This
does not retry uncertain outcomes: a simulated interruption remains attempted
and a simulated ambiguous provider response remains uncertain. Both require
operator review. The ledger has no email address, provider ID, token, subject
or body. Neither Worker imports it, and there is no deployment migration.

## 2. Redacted delivery receipt

From `sidekick/`, using Node 24:

```sh
node qa/rehearse-cancellation-delivery.mjs received
node qa/rehearse-cancellation-delivery.mjs accepted
node qa/rehearse-cancellation-delivery.mjs uncertain
node qa/rehearse-cancellation-delivery.mjs interrupted
node --test tests/notice-delivery-ledger.test.js
```

The runnable drill uses a fresh private in-memory database and an injected
fake provider. It runs the existing dispatch guard but never loads a mail key,
contacts the network or opens any account database. It outputs only status
and booleans; no fixture IDs, customer identifiers, addresses, links, or
message content. Acceptance and independent receipt are distinct. Every
receipt is tagged `fictional-local-only` and reports
`liveReleaseReady: false`, including the simulated received case.

For an unresolved actual provider response, do not start a fresh run to bypass
uncertainty. Verify the provider's outcome in the approved sandbox account
and test inbox first. A real send is outside this drill and still requires
explicit approval of the exact draft, independently verified destination,
and actual delivery evidence. Live billing and the protected preview are
not changed by this drill.
