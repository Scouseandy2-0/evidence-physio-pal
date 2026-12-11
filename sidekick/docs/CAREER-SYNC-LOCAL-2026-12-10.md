# Career preference sync · local gated implementation

## Approved career schema and inactive candidate · blocked before execution · 11 December 2026

The owner accepted the protected promotion through `9581d533` and closed that
release workstream. The exact additive career table on
`physiosidekick-preview-db` (`c8e0f027-6af8-420a-891d-5a6bd80b1fbd`) and one
inactive career candidate are now explicitly authorised, conditional on the
recorded read-only schema/configuration preflight. Promotion and activation remain
separate decisions; reuse floor `8a1c5c2e-549b-4434-9157-b684f9aaf0eb` only
within its recorded compatibility scope.

Preparation is saved at `dfe7836e48f12d82dbbcc762a3cbf95469d89816`.
The copy-only candidate is pinned by manifest SHA-256
`3a54fbf3d277638b262509fd2659645a263fd765686c6c7421ac3dedaf2fad9e`:
accepted corrected core/API, direct-export entry, existing 64 backing assets and
33 unchanged overlays. Four focused safety checks passed; no accepted application
rebuild, closed pilot, Stripe programme or 938-check rerun occurred.

[Access-blocker and revocation receipt](../qa/evidence/career-main-schema-staging-access-blocker-2026-12-11.json):
the owner approved the temporary four-scope grant, but collecting the CLI login
result failed with an execution-environment network-policy denial for
`https://dash.cloudflare.com:443`. Official Wrangler readback reports not
authenticated. The staging runner never started: no main read-only preflight,
DDL, backfill, asset registration, version upload or traffic change ran, and no
new version ID exists.

The owner separately approved revoking only Wrangler, last accessed 11 December
15:20 GMT, with Account Read, Workers Scripts Write and D1 Write. Connected
Applications confirmed its removal after a fresh reload; Cloudflare MCP Server
and the separate cf CLI connection remain. Browser sign-ins were retained.
This is provider UI revocation evidence, not an unavailable bearer-token replay.

Resume only when the approved CLI has permitted provider network access. Do not
mint more pairing codes to address the same policy denial, alter network/security
controls, substitute an unreviewed dashboard upload, or partially apply the table
while staging remains unavailable. Retain the prepared bytes and existing approvals.
Do not spend further allowance investigating 72-hour credentials. The last accepted
live version remains `8e5e9152` at 100%; it was not reverified in this blocked attempt.

## Earlier proposal · retained historical scope · 11 December 2026

The hosted career pilot is accepted and closed; do not repeat it. The current
protected application is `8e5e9152-beda-46c1-8514-1da1b4c9df39` at 100%, rollback
`8a1c5c2e-549b-4434-9157-b684f9aaf0eb`. Career sync remains off. The entry forces
the flag false; changing a binding alone cannot activate it.

[Offline activation decision](../release/career-main-activation-plan-2026-12-11.json)
and [two focused guard checks](../qa/evidence/career-main-activation-preparation-2026-12-11.json)
prepare the exact changes below. This is not a built/staged release or permission
to write the main database. The accepted pilot and full suite were not repeated.

| Element | Exact controlled proposal |
| --- | --- |
| Main database | `physiosidekick-preview-db`, `c8e0f027-6af8-420a-891d-5a6bd80b1fbd` only. |
| Additive schema | Existing `db/career-preferences-pilot.sql`, SHA-256 `7e5eedf485863f6d3284786866b75df4ab873093474e966f7787e24428894d04`: one `account_career_preferences` table, account primary/foreign key, choice allowlist and positive revision. |
| Before SQL | Read existing table/column/foreign-key metadata and account-key compatibility; stop on unexpected shape. No account identities or records exported. |
| Existing accounts | No updates/backfill. Missing preference means empty choice/revision zero. Local browser choices are never imported without explicit user selection/save. |
| Candidate code | Copy accepted corrected core `9f8ec0fa…c013` and API `91c7d28c…c98a`; use the small direct-export entry whose full source/hash are in the plan. Preserve sealed auth; no raw KDF/passkey build. |
| Candidate binding | One explicit `CAREER_PREFERENCE_SYNC=true` plain-text binding in the future inactive candidate; strictly inherit the other 15 bindings. All other optional flags/billing stay off. |
| Assets | Reuse the accepted 64-path backing manifest. All 33 candidate overlay hashes were compared equal to the current release; zero new frontend bytes. |
| Rollback | Retain existing `8a1c5c2e` rather than upload another floor. Accepted local exact-module evidence covers existing preference export, same-database preservation and deletion cascade; its entry forces off even with a true flag. No new hosted current-floor/row test is claimed. |
| Data rollback | Keep the additive table and rows; no DROP, D1 restore, destructive migration or stale choice resurrection. |
| Resource use | One small indexed row per participating account; bounded explicit conditional writes, no background polling. This is a design bound, not measured main capacity. |

Three distinct gates remain: approve exact additive main schema; prepare/review and
approve the exact new inactive candidate carrying its explicit flag; approve its
resulting exact ID for protected promotion/activation. The current serving entry
stays forced off during preparation. The closed pilot's functional evidence can
be reused for byte-identical modules; verify only genuinely new release composition,
provider metadata and controlled acceptance at the relevant future gates.

No normal migrations, records, subscription state, credentials, main flags or cloud
resources were changed. No extra Worker, service or database is proposed.

## Remaining synchronisation inventory

| Data | Existing functionality/evidence | Held requirement |
| --- | --- | --- |
| Main workspace papers, appraisals and CPD | Existing account workspace saving is deployed; preservation/export and cross-device evidence retained. | No redesign or repeat pilot justified. |
| Career pathway | Full isolated hosted conflict/clear/lost-ack/isolation/export/delete/rollback programme accepted. | Main schema and exact candidate activation decisions above. |
| Preferred library route | Local `account_library_preferences` row stores only empty/NHS/MyAthens preference and revision; it stores no credentials or entitlement. | Separate schema/flag/hosted approval; institutional integration and written permissions remain held. |
| CPD monthly goal and learning bookmarks | Local `account_learning_preferences` supports allowlisted goal minutes, bounded unit/pack bookmark IDs and revision; export retains retired stored IDs. | Separate hosted/schema/activation gates. Current UI remains browser-specific where disclosed. |
| Other preference state | No new arbitrary settings sync is introduced. | Review an actual requirement before adding fields or duplicating shared workspace records. |

The following 10 December narrative retains its original local-only scope.

The accepted protected candidate and compatible floor remain pinned to
`1a4cee63-1ea0-4183-99ac-4ca8c48d0caf` / `5ed77f21-5639-4b18-9c8a-969ab7f72e28`.
This development delta is not deployed and does not replace their artifacts.

The stable source returns 404 for `/api/career-preference`. The new route is
independently gated by `CAREER_PREFERENCE_SYNC=true` **and** multi-account mode;
otherwise it returns 503 before database access. No default configuration enables
it. The additive SQL is outside normal migrations and was applied only to local
fictional SQLite databases. It stores only an allowlisted pathway and revision.

The server derives identity from the existing trusted account boundary. A client
must echo its account/revision; conditional SQL blocks concurrent overwrites.
Clear is an empty choice at a newer revision, preventing stale resurrection.
Bounded JSON, same-origin writes, exact fields and disabled-account checks apply.
No credentials, institutional session, subscription, role or workspace record is
stored here. Deleting an account cascades the row. Private account export retains
stored preferences even while the pilot is off; an absent pilot table is safe.

The app uses the server-advertised capability only. It loads an account choice
without uploading browser state; copying a browser choice requires explicit
selection and save. Local preferences stay separate. Unknown/conflicting/lost
acknowledgements block editing until explicit readback; no write is retried.
Account changes dispose the old client so late replies cannot restore its choice.
With the gate off the existing browser-only pathway behaviour remains in place.

[Local evidence](../qa/evidence/local-career-sync-2026-12-10.json): 60 affected
SQL/client/account/learning/library checks, 50 actual-app DOM checks and one new
real account export/closure check passed. Real Chromium with three fictional
browser contexts used the actual route and SQLite: conflict, clear, lost committed
acknowledgement, explicit recovery, isolated accounts, mobile 200% text and keyboard
return passed. Browser/server/database cleanup was verified. Authentication and
workspace replies in that harness are fictional; this is not hosted or physical
cross-device acceptance. Existing 900-test release evidence is retained, not rerun.

A clean worktree could not run the protected preview build because generated
portfolio code was absent; the suggested full build also enters the held anatomy
pipeline. `npm run build:core-preview` now builds only the portfolio dependency
and protected development Worker, with no model fetch, anatomy processing, schema
application or upload. The build passed. Raw development auth/KDF/passkey release
gates still apply; this bundle is not an approved promotion artifact.

Next gate: review this exact delta and additive schema, then separately approve
one isolated hosted preference pilot and its cleanup if desired. No activation,
main schema change, public access, billing or new hosted resource is authorised.
