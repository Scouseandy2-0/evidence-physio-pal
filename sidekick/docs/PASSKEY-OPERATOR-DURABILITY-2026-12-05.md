# Invited-user recovery: local operator durability checkpoint

## Isolated real local D1 port · 12 December 2026

[Prototype](../qa/candidates/passkey-operator-d1-local.mjs) and [new evidence](../qa/evidence/passkey-operator-d1-2026-12-12.json) exercise the existing issuer/journal boundaries against actual local workerd D1, replacing the SQLite-only transaction assumption for this narrow proposal. Eight scenario groups pass, including lost committed-response discovery: concurrent instances, atomic failure, restart/reissue/replay, changed and consumed grants, strict independent-channel/realm/account bindings and minimised receipts. Sixteen affected existing operator cases also pass. No real proof, destination or credentials are logged; no live grant or delivery is issued.

The offline preflight previously compared approved channels by delimiter-joining strings. Distinct arrays containing that delimiter could compare equal. It now compares array length and each element exactly. This is a QA/operator metadata correction, not a main authentication change. Initial SQL-parser and fixture-check-constraint errors are retained with the successful correction evidence.

The D1 module is a fictional issuer/reconciliation prototype only. It has no application import, HTTP route, delivery adapter, hosting configuration or activation path. New `candidate_operator_jobs` schema is a proposal, not an approved migration. It does not establish end-to-end transport or every-account recovery. Current password hashing, sessions, native email recovery and deployed/R6 code remain unchanged. Existing challenge/origin/RP/credential/removal/recovery tests and native pilot evidence remain accepted; they were not replayed for reassurance.

Remaining main gates are unchanged: independently pre-established channels for every account; exact confidential delivery/operator integration; main RP/native multi-device acceptance; Free hosted CPU/memory/startup; security review and compatible post-activation rollback. Never derive identity from a newly supplied destination, weaken password/KDF settings or restore password-only code after passkey-only activation. See [release gates](PASSKEY-RELEASE-GATES-2026-12-04.md).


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
