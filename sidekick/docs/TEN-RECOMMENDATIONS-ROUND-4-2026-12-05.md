# PhysioSidekick: fourth set of ten improvements

Development branch, 5 December 2026. No protected-app deployment, live billing,
real record access, customer email, public registration, or anatomy changes.

| # | Improvement | Verified scope |
|---|---|---|
| 1 | Make it clear when current CPD filters hide a reflection just saved, with a deliberate way to reveal it. | Actual UI behavior with fictional records and account-save responses. |
| 2 | Give saved-library exports useful requested, unavailable and retry feedback. | Actual selected-record export entry point; no promise of an OS-level download result. |
| 3 | Issue privacy request intake and its receipt together rather than racing a second read. | Local SQLite and actual handler; duplicate submissions preserve the original reference and date. |
| 4 | Make repeat In review updates idempotent and reject impossible register transitions. | Local actual handler; no reopening closed requests or rewriting prior action time. |
| 5 | Check actual paired Worker and assets for owner privacy paging and current backup/search behavior. | Local disposable Worker and fictional records only. |
| 6 | Recheck the paired release's closed billing, invite-only and recovery boundaries. | Local paired package, not hosted approval. |
| 7 | Bind cancellation-notice review to the exact intended copy and cancellation occurrence. | Local QA; rejects draft, scope or underlying cancellation drift without sending. |
| 8 | Clear expired or consumed cancellation reviews without retaining draft text or addresses. | Local QA data lifecycle and repeat-safe review. |
| 9 | Verify Paid, scheduled stop-renewal and Free data/export preservation together. | Local provider fixture and actual app entitlement path; no Stripe operations. |
| 10 | Resolve pasted PubMed and DOI references in filtered CPD evidence appendices. | Actual export code; canonical links, correct warnings, exact selection, and no guesses when a DOI is missing or ambiguous. |

Integrated evidence: 626/626 local tests passed, plus syntax checks, both builds and both packaged verification suites. A separate paired development Worker and served-asset check passed 7/7, using a fictional SQLite database.

The most recent verified hosted interface version remains `e8645bc5`. The new
paired-package rehearsal builds confidence for a later bounded release, but
does not authorise compiling the development authentication Worker over that
version. The sandbox Stripe-to-Gmail proof, paid downgrade retention and
no-customer-sending boundary remain separate. Use the latest handover; do not
repeat completed real sandbox checks only to reconfirm.
