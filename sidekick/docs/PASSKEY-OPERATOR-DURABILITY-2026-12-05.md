# Invited-user recovery: local operator durability checkpoint

This continues [operator delivery](PASSKEY-OPERATOR-DELIVERY-2026-12-04.md)
without external sending or a hosted change. The existing delivered-recipient
and real-device tests are not repeated. Main and real accounts remain untouched.

## What is ready

- The offline `qa/passkey-operator-journal-local.js` runs only against guarded
  local SQLite and fictional fixture identities. The grant and private job
  are committed together, with one open job per account and no overwriting
  of an unknown grant. The exact approval is single-use.
- Two simulated, independently verified contact references are required.
  Only the combined proof digest and delivery count are written. No raw
  codes, destinations or response payloads are journaled. Raw proofs are
  held only in the test process during a simulated delivery.
- After a restart, the new connection sees the job but cannot resend its
  lost proofs. It can revoke the exact unconsumed grant, then a new job
  needs a fresh independently approved request. An absent, changed or
  consumed grant is left for explicit review; do not revoke legacy or
  verified sessions or assume delivery. Do not treat `review` as a reset.
- If an acknowledgement is queued, ambiguous, expired or duplicated, the
  same exact-match cleanup applies. A concurrent cancellation between
  channels stops the second call. The rehearsal has no live send adapter.

## Evidence

Run from `sidekick/` on Node 24 with locked dependencies installed:

```sh
node --test tests/{passkey-operator-journal-local,passkey-operator,passkey-assistance,passkey-recipient,passkey-recipient-ui}.test.js
```

**29/29 local tests passed** (10 new durability checks plus 19 related
regressions). Coverage includes two independently opened SQLite connections,
injected transaction failure, lost in-memory secrets, approval replay,
unknown grant preservation, delayed/duplicate/queued receipts, and
cancellation while waiting for a simulated receipt. This is not a deployed
D1 implementation, a real two-transport pilot, or release acceptance.
No migrations, account, DNS, Cloudflare plan, Stripe, anatomy or live preview
changes; no code sent and nothing purchased.

## Hold: real invited-user recovery

Verified owner recovery email is not an independent second channel and is not
approval to contact users. Do not use two addresses that reach the same mailbox,
or add a mobile number in response to a recovery request as proof of identity.
A potentially no-new-service pilot is a pre-established, independently verified
callback with an authorized operator, plus established email. This is an option,
not verified: recipient binding, operator identity check, secure delivery
and exact test-send approval must all be established separately. Until then no
hosted grant should be minted, and existing login/recovery stays unchanged.
Before production, port the transaction and journal boundaries to a scoped
durable operator implementation; independently review and verify that exact
build, transport receipt semantics and cleanup on a disposable target.
