# PhysioSidekick: non-anatomy development batch 4

5 December 2026. Development source only, building on `00d91f8`.
The protected preview remains on `e7de026e` (the separately verified knee
osteoarthritis wording release). Nothing in this batch opens access or changes
the hosted deployment, live Stripe, anatomy, recovery, or existing records.

| # | Improvement |
|---|---|
| 1 | Research accepts official Europe PMC and legacy PubMed article links and MED identifiers for exact PubMed lookups. |
| 2 | Copied citations and RIS recover a missing year from a valid indexed date without inventing other date detail. |
| 3 | Existing retraction warnings travel with copied citations and RIS notes without altering titles or the source link. |
| 4 | Old abstract refresh results cannot overwrite newer verified saved abstract details. |
| 5 | An inconsistent empty follow-up page keeps loaded papers and explains what happened; exact PMID searches no longer show redundant paging. |
| 6 | CPD text search tolerates accents, case and word order across fields, with the same selection used in exports. |
| 7 | Invalid or pre-learning review dates count consistently as undated in filters, counts and exports. |
| 8 | CPD exports include appraisal notes only when the appraisal and linked paper both match. The reflection itself stays intact. |
| 9 | Printable portfolio HTML offers jump links to the selected reflections only. |
| 10 | Word portfolio exports use nested navigation headings for reflections and appraisals. |
| 11 | Text size settings enlarge from the browser or existing inline baseline, and Standard restores it. |
| 12 | Comfortable spacing also applies to glossary terms, captions, quotes and summary text. |
| 13 | Reading preferences sync across tabs in the same browser without re-writing the change or syncing learning data. |
| 14 | Scrollable navigation pages to the next clipped tab instead of moving a fixed distance. |
| 15 | Keyboard focus returns to a visible tab when a navigation arrow disappears or becomes disabled. |
| 16 | Support adds same-page quick links to keyboard-focusable section headings. |
| 17 | Support guidance distinguishes interrupted saves, conflicts, blocked local storage and account switches, and advises preserving unsaved work. |
| 18 | The support report builder honours the form's navigation selection; a stale context object cannot add events by itself. |
| 19 | Support reports describe unknown storage or pending-save states as unconfirmed. |
| 20 | Readiness text distinguishes device observations, local automated checks and work that needs an independent reviewer. |

Detailed checks: [research](RESEARCH-REFERENCE-CONTINUITY-2026-12-05.md),
[CPD portfolio](CPD-PORTFOLIO-PRACTICAL-IMPROVEMENTS-QA.md) and
[support/readiness](SUPPORT-RELEASE-READINESS-2026-12-05.md). The generated
learning library was also brought up to date with the already verified
knee wording; the other supplied content and review flags stayed unchanged.

## Evidence and boundary

- Full Node suite: **752/752**. Syntax, Sites and independent Worker builds,
  packaged checks, and paired fictional workflows passed.
- The combined local Chromium workflow passed **11/11**, with eight PDF/Word downloads. The separate usability run passed **11/11** across **60** layout cases. Inspection of the downloaded 4-page PDF and DOCX confirmed two selected and five excluded reflections, correct links and no excluded content. The workflow fixture now resets the earlier review-date filter and uses the current owner-inbox empty text.
- All five reading/navigation changes received a separate local Chromium
  check using temporary records; no hosted session, Safari/iPhone or actual
  assistive-technology acceptance is claimed for this batch.
- Clinical sample: five draft items accepted as written; one revised item
  received favourable follow-up and its hosted bytes were verified. This
  does not sign off the rest of the supplied curriculum.
- [Last protected deployment receipt](PROTECTED-KNEE-COPY-HANDOVER-2026-12-05.md).
  Package an allowlisted, reversible release separately against that exact
  incumbent before any preview promotion; do not promote the mixed branch.
- Remaining: complete independent clinical and security reviews and finish
  the operating decisions in the [draft paid-launch checklist](UK-PAID-LAUNCH-POLICY-DRAFT-2026-12-05.md)
  before widening access. Public registrations, real invited-user recovery,
  live billing, and anatomy remain unchanged.
