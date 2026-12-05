# PhysioSidekick: next 20 improvements

Development checkpoint, 5 December 2026. These changes build on the completed
isolated [protected sync release](PROTECTED-SYNC-HOTFIX-2026-12-05.md). This is
a development branch checkpoint, not a promotion of the combined Worker.

| # | What changed |
|---|---|
| 1 | Paper details now offer a Back link near the top, including while loading, and restore the exact Workspace Search opener and scroll position on return. |
| 2 | Saving or removing papers keeps focus on the corresponding control where possible; the warning for a paper with notes or a collection has an explicit Keep paper action. |
| 3 | CPD form errors explain which field needs attention, focus the first invalid field, and keep the user's draft. |
| 4 | Review date edits keep the current CPD filters, offer to reveal a newly filtered-out record, and avoid a redundant write when the date is already saved. |
| 5 | Portfolio exports summarise the selected entries and minutes by activity type. |
| 6 | Portfolio exports include a review-date checklist from selected entries; it is not a reminder schedule or a completion claim. |
| 7 | Recognised publication identifiers in the selected export are linked to PubMed or DOI; unsupported identifiers remain text. |
| 8 | PDF and Word contents link to the selected reflections within the document. |
| 9 | Pasted DOI resolver links resolve to the literal identifier without tracking text or anchors. |
| 10 | The two- and five-year search filters use the same leap-day anniversary rule on both indexes. |
| 11 | Incomplete research metadata no longer crashes result display or adds invented text. Collective authors, retraction types and available open-access HTML links survive normalisation. |
| 12 | PubMed fallback rejects contradictory counts and stale pages instead of presenting a misleading empty result. |
| 13 | The Help page uses the verified branded address for routine support. |
| 14 | The Help page separates signed-in privacy requests from the email fallback and asks users not to send ID or records in their first message. |
| 15 | Problem-report guidance explains what to include, what to redact, and that nothing is sent automatically. |
| 16 | Export troubleshooting explains the Save file step, where to find downloads, and the difference between a portfolio and workspace backup. |
| 17 | The hosted preview smoke runner now uses anonymous GET requests only, to the pinned origin, and does not POST to sign-in or follow redirects. |
| 18 | The smoke runner checks exact redirect, cache and security policies, stable release headers and signed-out asset coverage. |
| 19 | The D1 backup verifier requires a reviewed local SQL file and checks restoration in memory with restricted SQLite operations and redacted errors. |
| 20 | The D1 verifier fails on absent, ambiguous or mismatched expected workspace, revision, row counts or checksums instead of treating missing evidence as a pass. |

## Verification

- 680 of 680 automated tests passed (Node 24; fictional inputs), with zero
  failures or skips. Syntax checks and Git diff checks also passed.

- Both Workers built successfully and passed their packaged verifiers, including
  seven paired release checks, three paired owner inbox checks, and five saved
  workspace rollback checks. These used fictional local data.
- [Chromium evidence](usability-round20-2026-12-05.json): 11 checks and 60
  layout cases. Four additional narrow-layout Chromium workflows exercised
  return focus, paper save/removal, form validation and filtered review dates.
- [PDF and Word inspection](filtered-exports-round20-2026-12-05.json): both
  downloads kept two selected reflections and excluded five; direct reference
  links and in-document destinations were checked in the generated files.
- The updated smoke runner passed 23 anonymous GET checks on the existing
  protected app. This rechecks access gates, not deployment of these changes.
- [Release evidence notes](READ-ONLY-RELEASE-EVIDENCE-2026-12-05.md) cover
  backup verification scope and operation. The paired-release GitHub workflow
  now executes the research, support and release-evidence tests without
  credentials or provider calls.

The browser run is desktop Chromium automation with emulated mobile layouts,
not acceptance on real iPhone Safari or VoiceOver. The research cases use
fictional provider replies and don't establish provider availability. The D1
restore used reviewed fictional and schema fixtures, not real records. All
business and independent review gates remain outside this batch.

The protected app stays on sync-only version `154e8f2f`. No live billing,
public registration, recovery rollout, real account records, customer email,
or anatomy work was enabled or modified. For a later release, compare the
exact protected incumbent to the selected changes; do not deploy the mixed
branch wholesale.
