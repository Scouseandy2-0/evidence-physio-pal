# PhysioSidekick: non-anatomy development batch 5

5 December 2026. Development source only, based on `668b979`. The separately
verified protected preview remains on `e7de026e`. No changes to Stripe,
payments, anatomy, public access, accounts, provider settings or real records.

| # | Improvement |
|---|---|
| 1 | Workspace Search finds saved papers using individual author names, indexed dates and indexed publication types. |
| 2 | CPD reflections are searchable by their review date as well as learning date. No reminders are created. |
| 3 | Teaching sessions are searchable by attached source titles, even if the paper is not separately saved. |
| 4 | Restore rejects a sectionless JSON object instead of mistaking it for an empty workspace; genuine empty backups still work. |
| 5 | Restore rejects explicit false or zero full-text links instead of silently treating them as absent. |
| 6 | Teaching exports flag over-, under- and unallocated agenda time, without deleting unrecognised agenda lines. |
| 7 | Teaching exports summarise recorded reading basis and retractions without inventing a quality rating. |
| 8 | Revision filters recognise exact PMID and DOI identifiers and use the original attached source snapshot. |
| 9 | Markdown, PDF and Word put revision questions first, then retain answers and sources below. |
| 10 | Formatting-only revisions retain the recall rating and date; substantive wording or source edits still reset the current rating. |
| 11 | Unsubmitted paper notes and collection input survive navigation in the current tab, including composed text. |
| 12 | Reverting individual draft fields removes only those changes and avoids a duplicate save. |
| 13 | The named draft summary returns focus to the exact editor and keeps unchanged status elements stable during typing. |
| 14 | An unavailable saved record leaves its draft separately downloadable and discardable only by explicit confirmation. |
| 15 | One guarded save attempt resumes recoverable queued work on reconnect or when returning online, without retrying conflicts or incomplete replacements. |
| 16 | Clinical review inventory identifies the exact current six FCP packs and four non-anatomy student units. |
| 17 | Content fingerprints catch wording or source changes even when a version number did not change. |
| 18 | Review intake flags stale drafts, duplicate items, invalid dates and inconsistent reviewer decisions. |
| 19 | Coverage reports distinguish owner, developer, pilot and fictional feedback from claimed independent review; nobody is automatically signed off. |
| 20 | Bounded read-only review checks avoid echoing private evidence references and require manual sign-off. |

## Verification

- Full Node suite: **771/771**. Syntax, two Worker builds and packaged/paired checks passed.
- The combined local Chromium fixture passed **11/11** and downloaded eight PDF/Word files across appraisal, filtered portfolio, teaching and revision.
- A separate Chromium fixture at 375×760 checked a composed note across navigation, stable draft controls, exact focus and one acknowledged save on reconnect. It simulated composition events; it is not native IME, Safari, VoiceOver or hosted acceptance.
- The review intake verified ten non-anatomy drafts without reading real reviewer evidence or issuing sign-off.

## Reproduce and hand over

- [Workspace Search and backup evidence](WORKSPACE-SEARCH-AND-BACKUP-READINESS-2026-12-05.md)
- [Teaching and revision evidence](TEACHING-AND-REVISION-PRACTICAL-QA.md)
- [Clinical review intake and safety limits](CLINICAL-REVIEW-INTAKE-2026-12-05.md)

Real reviewer identity, scope, corrections and the exact reviewed versions
must still be checked privately. This tool does not make clinical or security
decisions and does not widen access. Reuse previous owner and device evidence;
do not repeat Stripe sandbox testing. Keep the existing signed-in preview
intact until a separate, reversible package has passed its release checks.
