# Privacy-request receipts and review transitions

Development-only checks using the actual privacy handler and fictional SQLite
records. No production register, requests, storage, notifications or operator
policy was changed.

## Stable intake acknowledgement

The intake write now returns the receipt in the same SQLite statement. This
removes the gap where another operator could close a just-recorded request and
leave the requester with a false "could not confirm" response. A duplicate for
the same owner and request type returns the same reference, first received date
and initial response target. It does not reset verification details or replace
the first contact. A mismatched stored owner/type never produces a receipt.
A later submission after closure starts a new record. This acknowledgement
describes the intake point; the signed-in request list is the status readback.

## Stale review controls

Only an open, recognized state can move to In review or Closed. Retrying In
review confirms the existing state without rewriting its activity timestamp.
A stale action cannot reopen a closed item or move its retention start. Clock
skew cannot move confirmed review or closure before the prior activity time.
The initial response target still comes from the first receipt. No status
action sends email, releases information or erases a workspace; see
[privacy operations](PRIVACY-OPERATIONS.md) for the manual process.

## Local proof

```sh
node --test tests/privacy-intake-transition.test.js tests/privacy.test.js tests/privacy-operation-guardrails.test.js tests/privacy-inbox-pagination.test.js tests/support-ops-rehearsal.test.js
```

24 checks passed. Five new tests cover a simulated concurrent closure, two
same-kind submissions, subsequent retries, wrong-owner collision handling,
stale operator actions, clock skew, and an inconsistent register state.
