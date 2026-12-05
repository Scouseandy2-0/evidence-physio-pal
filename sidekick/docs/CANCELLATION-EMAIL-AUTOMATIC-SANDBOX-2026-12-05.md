# Cancellation email: automatic sandbox delivery harness

A single manually dispatched test already reached the owner's verified Gmail
inbox. This separate harness proves more: a real Stripe sandbox cancellation
is forwarded by Stripe CLI into the app's actual signature-verifying billing
handler on loopback, the tagged local QA outbox queues one notice, and optional
one-shot Resend dispatch follows that result. It uses the existing CLI
profile and a disposable £7.99 test subscription with no Stripe customer
email. No Checkout, portal config, hosted endpoint, Cloudflare deployment,
customer sending or live billing is used.

- A random test tag scopes the Stripe customer, subscription and in-memory
  SQLite state. Unrelated snapshots are discarded before app handling and
  no webhook bodies or signing secrets are printed. A fresh provider
  readback verifies the same paid period and scheduled stop-renewal.
- Dry run does not require a Resend key and makes no Resend call. Send mode
  requires a Gmail test inbox and a hidden, domain-scoped Resend sending-only
  key. Only the exact draft shown in Terminal can be approved by typing
  `SEND TEST`. No addresses or keys are committed. The key is read by the
  local process only, removed from the inherited environment before child
  commands and never written to disk by the launcher.
- The dispatch function checks exact draft equality, the tagged pending row
  and authoritative sandbox readback again, then gives Resend a stable
  idempotency key. It refuses duplicate in-process dispatch. Outcome
  uncertainty requires checking Gmail/Resend before any other attempt; the
  fixture is not a production delivery ledger.
- Cleanup targets only the tagged customer and its subscription. Sandbox
  transaction history can remain; keep any final STOP or cleanup line.
  Newly created Resend test API keys should be revoked after use. Never share
  keys, event bodies, or webhook signing secrets.

Local evidence: 14/14 targeted tests (including existing notice and release
isolation tests). A loopback run with a local Stripe CLI double delivered a
correctly signed event through the actual handler and passed both dry-run
and approved-send modes using an intercepted, fictional Resend response.
No real webhook forwarding or provider send was executed in that rehearsal.

## Acceptance

On the authorised Mac run, a successful final line proves Stripe forwarding,
notice creation and provider acceptance, not mailbox receipt. Separately
check the actual inbox. This is still a one-recipient QA harness; production
requires verified billing-recipient mapping, a persistent send-status and
retry policy, monitoring, and an explicit release decision.

References: [Stripe CLI forwarding](https://docs.stripe.com/cli/listen);
[Resend API keys](https://resend.com/docs/dashboard/api-keys/introduction);
[Resend send API](https://resend.com/docs/api-reference/emails/send-email).
