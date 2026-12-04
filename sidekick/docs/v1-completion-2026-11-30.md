# V1 completion pass — 30 November 2026

Scope authority: V1-COMPLETION.md; no scope change. This pass continued V1-P/V1-U and preserved the full atlas requirement. No paid activation, new purchases or public invitations.

## Source implementation
- Direct Due reviews, Future reviews and No review date navigation clears conflicting portfolio filters.
- Explicit Remove review date in the existing date dialog preserves the record, time and outcome, uses existing account/revision/persist protections, and reveals the updated record in the undated view. Blank dates remain invalid for the assign action.
- Saved CPD reflection cards now visibly surface retained source-retraction warnings, not just exports.
- Regression test covers removal, invalid selection, immutable records, direct views and fictional server persistence. Source readback verified the changes.
- Commits: ce33de5 (portfolio helper), 02ee85e (app), 6597cdb (regression tests).
- Eight focused Node assertions passed on a standalone copy of the exact review-date helper code. This was not the repository test suite. The execution environment cannot resolve github.com to clone the branch, so full DOM test, build and hosted deployment remain unverified. Run npm test, npm run check, npm run build, npm run verify:deployment in the actual Sites development workspace before publication; retest on iPhone/Mac.

## Remaining fixed V1 criteria (no inferred closure)
| ID | Implemented | Outstanding acceptance |
|---|---|---|
| V1-R | Research, live-source audits, RIS export | Hosted iPhone research/recovery, actual reference-manager import |
| V1-A | Partial atlas and inventoried source-linked draft profiles | Licensed comprehensive whole-body atlas, per-side/head reference coverage, independent review, iPhone performance. Owner previously parked anatomy; BioDigital inbox search on 30 Nov returned no incoming reply. No purchase or scope reduction. |
| V1-S | Five units, 25 source-linked questions | Independent review, actual-device accessibility |
| V1-C | Appraisals and exports, linked reflection | Device/content checks |
| V1-P | CPD and exports, review-date source improvement | Full build, physical date/filtered exports/reload/Mac checks |
| V1-F | Six complete source-linked drafts and editable copies | Independent clinical review and corrections |
| V1-D | Identity/recovery/conflict handling | Actual devices, separate-account isolation and supplier-backed erasure/restore evidence |
| V1-U | Responsive UI, support and policy source | Actual-device/VoiceOver, verified deployment, final supplier/support controls |

The new changes are on the development branch only. Existing production version is not asserted to contain them. Governance, Stripe and later independent audit remain release gates, not substitutes for V1 completeness.
