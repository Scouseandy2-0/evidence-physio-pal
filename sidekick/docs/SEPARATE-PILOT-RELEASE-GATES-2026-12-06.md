# Independent release gates · no flag changes in base preview

The scoped base package forces new DOI creation and provider/sync
pilots off. Existing DOI-linked work remains readable. Each row below
needs an independently built and approved *one-switch* candidate, a
fictional test scope and its own preflight/rollback receipt. A local
rehearsal or another feature's receipt is never activation permission.

| Separate decision | Bounded evidence before activation | Rollback |
| --- | --- | --- |
| OpenAlex provider | Reconfirm the existing approved free key privately on a disposable copy only. One bounded lookup and one fallback observation are enough if the keyed/failed-provider evidence still applies. Keep 40/day and 4/minute; no quota increase, keys in chat, unkeyed fallback or DOI writes. | Provider off; remove its temporary secret and verify ordinary search still works. |
| Crossref notice lookup | On-demand exact DOI only; use the existing attributed lookup. Test a recorded notice, unknown result and 429/outage distinctly. Keep the 30/day and 15-second gap, no enrichment or indexing. | Flag off; no provider call. Preserve prior status and don't reinterpret unknown as confirmed. |
| DOI-only creation | Before new writes, verify a same-D1 typed-compatible rollback version on the authorised floor. Check fictional add/read/appraisal/CPD/export and legacy rejection. Typing an identifier doesn't grant access. Separate teaching/revision attachment creation stays paused. | Stop new writes; retain read/edit/export. Never switch to the old active Worker for typed records or restore a pre-DOI D1. |
| Institutional preference sync | Verify isolated additive library-preference schema, account identity and conflict protection, two devices, export, logout/clear and deletion. Only the allowlisted shortcut and revision; no library credentials. | Disable sync, allow browser shortcut, preserve existing data/export. No D1 reversal. |
| Learning preference sync | Verify isolated additive schema separately: goals, bookmarks, stale and switched-account writes, reversibility, export/delete, screen-reader labels. Normal workspace sync is not this pilot. | Disable endpoint, preserve export/read compatibility, no destructive migration rollback. |

Do not use the main protected package or accepted test claims to
approve pilot enablement. Free quotas and paywall/access obligations
are unchanged. No healthcare data or real accounts in test fixtures.

## Stripe sandbox only

The [test-only lifecycle handoff](STRIPE-TEST-ONLY-LIFECYCLE-HANDOFF-2026-12-06.md)
now has an additional local boundary test composed of the existing
guarded sandbox Worker, real SDK signature verification, fictional D1
and a loopback provider double. It accepts a correctly signed paid
renewal, keeps entitlement stable on replay, revokes on mocked payment
failure/expiry and rejects invalid signatures or a live event. This
proves local composition, not an actual provider-generated test-clock
event. The real test-clock exercise remains separate, with the exact
named sandbox, separately signed temporary handler, no charge or live
mode, and the existing redacted evidence checker. No main billing
routing or Stripe API call was made.
