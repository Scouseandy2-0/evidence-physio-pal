# Cancellation notice: exact-copy and review-retention rehearsal

This is a local fictional exercise with no send route or API calls. It does
not change the app, Stripe, an inbox, or any stored customer record.

## Exact copy

The QA review calls the existing customer notice composer against the same
verified fictional billing snapshot it validates. A review covers the exact
subject/body bytes, paid-through date, provider cancellation occurrence, and
recipient proof version under the exact sandbox fixture scope. Confirmation
consumes that review and re-reads the current snapshot. A copy edit, even
whitespace, or a new event/proof that renders the same words requires another
review. A withdrawn cancellation, hold, or suppression fails independently.
The composed draft still identifies when Paid ends in UK time, preserves
read/export access on Free, and distinguishes cancellation from refund/account
closure. No send target is returned. The confirmation always returns
`delivered: false`.

## Review retention

The isolated vault keeps a bounded map of random one-use capabilities and SHA-256
digests with short expiries; it does not keep message bodies, proof IDs, or
addresses as separate records. It prunes expired entries on its next access,
refuses excess pending reviews instead of silently extending or replacing
them, and drops a review before a confirmation performs any async work. A
clock rollback cannot resurrect an entry already pruned. Status returns only a
pending count and its cap, not bearer capabilities or underlying digests.
Closing the process discards all entries. This models approval retention, not
the durable production send ledger or an inbox receipt.

```sh
cd sidekick
node --test tests/cancellation-exact-copy-review.test.js
```

A production operator would still need actual independently verified billing
provenance, human approval bound to the real destination and exact transport
payload, a durable dispatch claim, and permission to send. This QA review
cannot grant any of those permissions.
