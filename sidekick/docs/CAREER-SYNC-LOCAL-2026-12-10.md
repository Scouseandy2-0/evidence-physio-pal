# Career preference sync · local gated implementation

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
