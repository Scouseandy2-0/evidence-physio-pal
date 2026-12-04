# Owner migration rehearsal — 4 December 2026

R2 owner wrapper passed 20 hosted stages with all CPU samples 1–5 ms. Main is
unchanged. A distinct schema-only rehearsal is prepared for the existing
QA Worker/database. It cannot run against main through the provided runner.

Only migrations 0010 and 0011 are allowlisted by exact original byte hash.
The plan preserves their SQL statement order and changes identifiers only to a
fixed `owner_migration_r1_` namespace for hosted rehearsal. Separate fictional
accounts/session/workspace tables avoid altering existing fixtures or schema.
This is a D1 transaction/journal/schema rehearsal, not a second device/app test.

Ten checks passed in local bundled workerd/D1: atomic 0010 rollback including
journal, successful 0010, atomic 0011 ALTER/trigger rollback retaining 0010,
restart/resume, no-op replay, hash drift refusal, unexpected schema refusal,
legacy fields/sessions/record preservation, no-password-downgrade trigger,
namespace cleanup and unrelated state preservation. Repeated scheduled invocation
retains one receipt and does not recreate the namespace. Hosted evidence pending.
No cron is added. No code issuance, provider calls, messages or real enrollment.

The QA rehearsal records only a sanitized receipt. Existing QA state is compared
privately in memory and reported only as unchanged/changed, never raw contents.
A failed rehearsal leaves its own namespace for inspection and refuses overwrite.
After success only its owned fictional objects are removed; the receipt remains.
This does not prove main live schema/bindings, recoverable backup, exact migration
journal inventory, real-RP device enrollment or supplier account arrangements.

Default deployment remains blocked. Before optional main owner enrollment:
verify main metadata and recoverable provider point without exporting secrets;
prepare a reviewed main-specific migration journal execution path; keep the exact
compatible owner artifact plus fail-closed maintenance pinned. After ANY enrollment,
never roll back to password-only code that could misinterpret an enrollment session.
Real activation needs the owner to prove possession of their existing saved code,
create and test the main-origin passkey personally, and save new recovery privately.
