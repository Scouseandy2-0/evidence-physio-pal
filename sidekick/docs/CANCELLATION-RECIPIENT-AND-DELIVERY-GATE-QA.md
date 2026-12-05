# Cancellation notice: recipient provenance and stale-send gate

These are isolated QA fixtures. Neither Worker imports the gate, nothing is
deployed, and this work neither sends an email nor reads any real address.

## Independent billing recipient

`qa/cancellation-recipient-eligibility.mjs` models the minimum recipient proof
required by the future operator integration. It accepts only fictional
`@billing.example.invalid` addresses tied to the exact test run, owner and
Stripe customer. A proof must carry its own binding revision, billing-only
purpose, independent billing verification origin, verification and expiry
times, and a current unrevoked status. Recovery addresses, profile emails and
Stripe webhook contacts are never substituted. This fixture validates the
shape and scope of evidence supplied by a simulated trusted reader. It does
not issue a real proof, validate a real mailbox or store a real recipient.

## Current-state delivery gate

The rehearsal requires the same run's pending notice and the current
fictional provider snapshot to agree on subscription and paid-through date.
A risk hold, wrong customer, withdrawn item, missing/changed schedule, unpaid
invoice or explicit transactional delivery suppression blocks the check.
Marketing settings are not consulted. The QA approval is short-lived,
in-memory, single-use and bound to the recipient revision and exact notice.
It re-reads the state and rejects changed, revoked, expired, suppressed or
unavailable evidence. Concurrent confirmations cannot both use one approval.
Returned decisions expose fixed reason labels only; they don't expose the
proof, address, customer ID or notice content, and always say
`delivered: false`.

```sh
cd sidekick
node --test tests/cancellation-recipient-eligibility.test.js
```

Before production design, bind the proof to an actual independent billing
verification, including a clear revocation mechanism. Pair verified proof and
provider state with an atomic durable dispatch claim, and separately approve
actual recipient, message and sending. An in-memory rehearsal approval is not
authorisation and is not a durable production send claim.
