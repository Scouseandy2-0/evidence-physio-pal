# PhysioSidekick: fifth set of ten improvements

Development branch, 5 December 2026. The protected app remains on version
`e8645bc5`. No deployment, live billing, customer email, public registration,
real workspace changes or anatomy work.

| # | Improvement | Verified scope |
|---|---|---|
| 1 | Rename a library collection explicitly across all its papers, including papers hidden by search. | Fictional UI checks; prevents silent rename-to-existing collection. |
| 2 | Give CPD a direct outcome entry action without replacing a draft already being edited. | Fictional UI and keyboard-focus checks. |
| 3 | Keep an unsent cross-device edit anchored to the revision it actually started from. | Reopen a conflicted device copy twice in local fixtures and prevent overwriting the newer account copy without a deliberate resolution. |
| 4 | Treat invalid stored cache values as recoverable data, not as an empty workspace. | Preserve the original snapshot and pause rather than claim it is saved. |
| 5 | Run paired Worker and asset acceptance on relevant GitHub changes. | Credential-free offline package checks; no provider or deployment access. |
| 6 | Rehearse learning-record reads and saves across the exact compatible rollback pair. | Fictional local records only; no live rollback or historical database restore. |
| 7 | Improve RIS identifier and metadata portability. | Actual local RIS output checked with fictional citation records. |
| 8 | Keep exported RIS records structurally intact despite irregular field text. | Fictional fixtures; no repeat of the earlier manual Zotero import. |
| 9 | Preserve reader-recorded study design in newly drafted appraisal-linked CPD entries. | Saved reflection retains the note if the appraisal later changes or is removed; no inferred study characteristics. |
| 10 | Verify that reading preferences were actually saved on the device. | Simulated blocked or silently ignored storage still allows the chosen size this visit without falsely claiming persistence. |

Integrated checks: 639/639 local tests passed, plus syntax checks, both builds and package checks, seven paired-package checks, and five saved-work rollback checks.

The current work does not promote mixed development source to the protected
app. Keep auth/recovery and reviewer sign-offs separate. The already
verified Stripe-to-Gmail sandbox path and Zotero import do not need to be
repeated for this release round. Prior verified app and its rollback are
documented in [the protected app release receipt](NEXT-TEN-AND-PROTECTED-APP-2026-12-05.md).
