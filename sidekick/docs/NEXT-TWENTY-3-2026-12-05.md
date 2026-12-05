# PhysioSidekick: another twenty improvements

Development checkpoint, 5 December 2026, after the
[previous twenty](NEXT-TWENTY-2-2026-12-05.md).

| # | Improvement |
|---|---|
| 1 | Removing a saved research shortcut asks for confirmation and distinguishes the shortcut from papers and notes. |
| 2 | Loading more research results keeps keyboard users oriented: Stop while waiting, then the first new result or Retry if focus has stayed in that part of the page. |
| 3 | CPD exports do not silently use an old selection while changes to the filters are still unapplied. |
| 4 | Current month and current year shortcuts fill the CPD learning-date filters without implicitly applying them. |
| 5 | Combining copies of a saved paper fills missing bibliography and full-text links without replacing established account values. |
| 6 | A matching original abstract keeps its verified source metadata when copies of a workspace are combined. |
| 7 | Recombining the same saved copy does not repeatedly append its note or collection annotation. |
| 8 | Workspace Search finds a standalone CPD reflection by an exact PMID or DOI in its Source field, without inferring a link from surrounding prose. |
| 9 | Indexed titles and metadata decode common named and numeric entities once, preserving scientific symbols and literal text. |
| 10 | Both research query paths preserve combining marks and curly apostrophes, and reject punctuation-only input. |
| 11 | Plain citations include available issue details, collective author fallback and a canonical publication URL. |
| 12 | Missing or malformed abstract responses have distinct, readable outcomes without fabricating content or retraction warnings. |
| 13 | Keyboard focus reveals the focused tab inside its scrollable row. |
| 14 | Tab overflow controls update when enlarged text changes the content width, including when ResizeObserver is unavailable. |
| 15 | Adding or removing the tab-scroll hint preserves other existing accessibility descriptions. |
| 16 | Standard reading size restores the original font setting instead of forcing an inline percentage. |
| 17 | Both built apps verify install manifests, icon bytes/dimensions and browser icon aliases. |
| 18 | Packaged business/help pages verify internal paths, fragment destinations and safe GET/HEAD behaviour. |
| 19 | Packaged CSS verification follows its dependencies and checks that expected files are included. |
| 20 | Paired package receipts give a reproducible per-asset hash inventory and identify exact changes among the assets covered by two local receipts. |

## Evidence

- 731/731 automated tests passed, zero failures or skips. Syntax checks,
  both builds and their packaged checks passed. Paired workflows, owner
  inbox and historical rollback were verified with fictional local data.
- [Chromium regression](usability-round9-2026-12-05.json): 11 checks and 60
  layout cases. Four targeted local Chromium workflows also exercised saved
  searches, pagination focus, blocking stale Word downloads and date presets.
- [Generated CPD exports](filtered-exports-round9-2026-12-05.json) were
  inspected, with two included and five excluded records in PDF and Word.
- The saved paper → combine → backup restore regression verified citation,
  original abstract provenance and exact lookup of a standalone reflection.
  See [combine safety](SAVED-RECORD-COMBINE-FIDELITY-2026-12-05.md) and
  [reading and tab QA](READING-AND-TAB-ACCESS-QA.md) for the focused evidence.
- [Asset receipts](PAIRED-DELIVERY-EVIDENCE-2026-12-05.md): the
  [two local builds](paired-delivery-round9-2026-12-05.json) matched on 19
  assets, six HTML documents and the stylesheet. The actual check produced
  identical receipts on repeat. The existing separate JS-module graph
  checks also passed. No live provider requests were needed.

This is a development branch checkpoint. The protected app, payment flags,
registration, recovery, email, anatomy and real account data were not changed.
Fictional regression tests do not replace real Safari/VoiceOver acceptance,
clinical sign-off or a separate protected release decision.
