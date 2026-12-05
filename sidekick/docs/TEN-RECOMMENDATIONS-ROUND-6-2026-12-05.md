# PhysioSidekick: sixth set of ten improvements

Development and local verification, 5 December 2026. The main protected app
was not changed in this round. No account records, live billing, customer
email, public registration or anatomy changes.

| # | Improvement | Scope |
|---|---|---|
| 1 | Isolate the prior save-conflict fix in an exact, reversible protected sync.js candidate. | Passes 19 local checks; independently verify the hosted runtime and authenticated asset before promotion. |
| 2 | Prevent one device's old account recovery from being shown after a verified session change. | Local fictional accounts and delayed requests; prior recovery remains under its original account. |
| 3 | Treat temporarily unreadable browser recovery storage as unknown rather than empty. | Local failure and recovery checks; no overwrite while storage cannot be verified. |
| 4 | Keep pending topic/author edits through loading more research results or leaving and returning to the results. | Fictional actual UI; only a deliberate new search replaces the applied query. |
| 5 | Resume or retry the same interrupted research-results page without losing already loaded papers. | Fictional UI with abort, retry and duplicate results. |
| 6 | Generate an offline, grouped release change inventory for review. | It separates affected areas and does not grant deployment approval. |
| 7 | Exercise the built owner inbox UI against its paired development Worker. | Fictional owner/member and real local UI and API paging, not hosted. |
| 8 | Find fully linked learning records by exact attached DOI even when the standalone saved paper is gone. | Local exact lookup and stored citation snapshots. |
| 9 | Recognise supported Europe PMC and older PubMed link formats in Workspace Search. | Safe local parsing, no research network calls. |
| 10 | Preserve retraction warnings in revision-card source snapshots and exports. | Editing the same paper does not remove a warning; different sources do not inherit it. |

Integrated evidence: 658/658 local tests passed, both builds and packaged verification suites passed, plus 7 paired package, 3 paired inbox UI, 5 rollback, and 19 isolated sync candidate checks.

Priority for the next protected release is the
[sync conflict hotfix candidate](PROTECTED-SYNC-HOTFIX-2026-12-05.md),
not automatic promotion of the engineering branch. The earlier
Stripe-to-Gmail sandbox proof and Zotero import are still valid and did not
need repeating. No beta/public sign-off is implied.
