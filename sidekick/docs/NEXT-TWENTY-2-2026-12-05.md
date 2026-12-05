# PhysioSidekick: twenty more improvements

Development checkpoint after [the previous twenty](NEXT-TWENTY-2026-12-05.md),
5 December 2026. Changes were tested with fictional records, not deployed.

| # | Improvement |
|---|---|
| 1 | Saved Papers has a separate Without a collection view, distinct from a collection with that name. |
| 2 | Saved Papers supports accessible sorting; exports keep the selected on-screen order. |
| 3 | Saving a note or collection change refreshes the filtered list and offers to reveal a record without silently clearing the filters. |
| 4 | Opening other saved record types from Workspace Search offers a return to the originating result, retaining the search context. |
| 5 | A supported personal account export can recover the learning workspace without importing account, plan or privacy-request data. |
| 6 | Backup import distinguishes an explicitly invalid null collection from a section legitimately absent in an older format. |
| 7 | Backup import refuses invalid flag values rather than silently changing a warning or setting to false. |
| 8 | Large eligible backups use compact JSON if pretty formatting alone would exceed the import limit. |
| 9 | Saving a revision card without a meaningful change preserves the original citation attachment and recall history. |
| 10 | A teaching or revision attachment does not take the reading basis or retraction warning from a different paper's appraisal. |
| 11 | Revision Markdown now carries recall labels, review attempts, last-review and last-edit information. |
| 12 | Learning documents label blank optional fields without trimming meaningful text the user wrote. |
| 13 | Getting Started suggestions reflect what the user has saved and explain that a CPD reflection does not require a paper. |
| 14 | The app checks that its Getting Started hide/show preference was actually stored before claiming it will persist. |
| 15 | Owner review guidance replaces the paused anatomy exercise with an enlarged-text and focus check, scoped to the device and tools actually used. |
| 16 | Reports retain safe Plans and Account settings labels without recording full URLs or account identifiers. |
| 17 | Manual release plan and observations reject invalid or unexpected fields and avoid leaking raw values in diagnostics. |
| 18 | Release checks require fresh observations and verify the same staged version is the one activated. |
| 19 | Local preparation verifies candidate and rollback checksums from disk and only writes a complete readiness receipt. |
| 20 | The source comparison distinguishes forward, reversed, diverged and inconclusive shallow history rather than assuming all changes move a release forward. |

## Evidence

- Full Node suite: 706 passed, zero failures or skips. Syntax checks, both builds
  and package checks passed, including seven paired release, three paired
  inbox and five historical workspace rollback checks.
- [Local Chromium evidence](usability-round8-2026-12-05.json): 11 checks and
  60 layout cases. Separate narrow Chromium workflows exercised the unfiled
  filter, downloaded citation ordering, note save/reveal and return focus.
  These do not stand in for physical-device or VoiceOver acceptance.
- [Generated PDF and Word](filtered-exports-round8-2026-12-05.json) checked
  from the test app, with two selected and five excluded records. A separate
  backup-to-export regression verified retained recall history and source
  warnings in a generated Word document and Markdown after restore.
- [Backup portability](BACKUP-PORTABILITY-2026-12-05.md) includes checks of the
  actual local account export handler and a near-limit 8,900-card workspace.
- [Release observations and ancestry](RELEASE-OBSERVATION-AND-ANCESTRY-2026-12-05.md):
  28 targeted tests, including seven new cases. Local rehearsal and
  preparation read back both historical artifacts by checksum; that
  historical pair is not the current hosted release.

No changes to the protected Worker, production billing, public registration,
recovery rollout, customer email, anatomy or real account data. Manual device
and independent review are not inferred from automation. Preserve the current
protected release; do not deploy the mixed development branch wholesale.
