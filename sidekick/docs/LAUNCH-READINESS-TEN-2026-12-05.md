# PhysioSidekick | ten development improvements, 5 December 2026

These changes are for the development branch. No Cloudflare deployment, real
account or workspace change, vendor communication, customer notice, public
registration, live billing, or anatomy work was carried out. The last verified
protected preview is the earlier usability-only release. Do not promote the mixed
source build as a result of these tests.

| # | Improvement | Local verification |
|---|---|---|
| 1 | Write the stop-renewal notice with the exact UK paid-through date and preserve access and exports on Free. | Compose against winter/summer fictional dates; distinguish stop-renewal, refund and account closure. |
| 2 | Record cancellation notices in an isolated, durable QA outbox, with deduplication. | The real handler receives signed synthetic events; a matching provider readback and tagged sandbox fixture are required. Replay, stale state, undo and re-cancellation are covered. |
| 3 | Add a no-send verification step for the notice outbox. | Verify unexpired notices once using local SQLite; no addresses, transport, message sent status or provider calls. |
| 4 | Point app support and privacy drafts to the branded support address and warn against including sensitive details. | Exercise support and privacy dialogs locally, including the manual draft link and no-send copy. |
| 5 | Make saved-paper collection filters and keyword/DOI/PMID search work together. | Check real app UI handlers with fictional papers; retain search focus and make RIS/citation exports match the visible selection. |
| 6 | Tighten privacy-register actions and count only expired, closed cases actually removed. | Verify atomic local deletion, date boundaries, exact request scope, and separate fallback wording for users and operators. |
| 7 | Reduce outage alert noise while covering membership and actual account routes. | Exercise the gated Worker locally; known 5xx paths emit only fixed category/status, while unrelated routes aren't reported as account outages. |
| 8 | Add a protected package admission check to the build verifier. | Nine assertions verify ordinary signed-out and invalid invite attempts do not register an account or create a session. |
| 9 | Keep the cancellation-notice schema out of normal deployments and rollback. | Separate QA schema tests check migration isolation and preserve fictional workspace data and revisions. |
| 10 | Stop incomplete or malformed backups being imported as if missing records were empty. | Reject missing sections in current-format backups, accept older supported layouts, and keep real file-format round-trip tests for fictional records. |

The outdated deployment-runner test fixture was also aligned with the current
source and migration stops; it asserts those protections without changing either
production guard. Integrated verification: 559/559 local tests; syntax checks, both Worker builds, both packaged checks and diff validation passed.

## Handover

- [Cancellation notice implementation and limits](CANCELLATION-NOTICE-QA-2026-12-05.md)
- [Privacy and operations checks](PRIVACY-OPERATIONS-GUARDRAILS-2026-12-05.md)
- [Protected admission and schema isolation](PROTECTED-ADMISSION-AND-NOTICE-ISOLATION-2026-12-05.md)
- [Already-passed Stripe portal and prior cancellation/refund evidence](STRIPE-PORTAL-CANCEL-QA-2026-12-05.md)

A separate owner-approved test notice was delivered via Resend to Gmail.\n**Automatic sending remains off**; this was not dispatched from the app.\nBefore a paid launch, agree how an
authoritative billing recipient is verified and mapped, implement the real
transport with clear delivery status and suppression controls, and test actual
receipt only via a separately approved test inbox. Keep invited-user recovery
off; do not reuse personal numbers or recovery contacts. Independent reviews,
final terms and release approval are still separate gates. Do not repeat the
completed Stripe sandbox, Zotero or iPhone checks merely to reconfirm them.
