# Atomic sign-in limit: interrupted hosted QA checkpoint

Post-recovery verification completed: 70/70 focused tests, syntax, both builds and both packaged checks pass. Existing local 8-browser/18-Workers reports are preserved; completed Stripe/restore QA was not repeated. Hosted 18/18 receipt and saved schedule cleanup are now confirmed below.

## Closed on 3 December morning

The cloud-browser fallback reached the already signed-in Cloudflare account. The dedicated disposable D1 report was read: **18/18 hosted sign-in checks passed**, including the sixth-attempt denial and unrelated-account access. Existing 100000-iteration sign-in passed. The hosted WebCrypto 600000-iteration probe returned unsupported / NotSupportedError. The hashing policy remains unchanged; selecting a stronger compatible authentication/hashing approach remains open. Native scheduled execution is not a real-device browser sign-in or penetration test.

The temporary QA cron was deleted, the global Save completed, and reloading Settings showed **No cron triggers configured**. The single-run guard retained exactly one recorded execution. No fixture data or QA resource deletion was needed. The existing preview/owner records, both false billing flags, Free downgrade rule and paused anatomy are unchanged.

Evidence: signin-hosted-r3-2026-12-03.json. Recovered local source was compared byte-for-byte against GitHub 248682d and matched; the original local JSON reports survived the environment outage and are now retained as well. The earlier pending-read/active-cron statements are historical. No Mac Terminal action is needed to close these two items.

## Historical interruption state

**A temporary one-minute cron is ACTIVE on the dedicated disposable sign-in QA Worker. Read its result and REMOVE the cron through Cloudflare Settings, then click the global Save and verify no cron remains.** The handler is guarded to execute its test once for revision signin-qa-r3, so repeated ticks only check that claim. This is still a temporary test configuration, not a production automation.

Browser access disconnected while waiting for Cloudflare's schedule delivery. The execution environment then became unavailable too. The hosted outcome has NOT been read. Do not mark 18/18 hosted checks passed, password-hashing limits resolved, or cleanup complete.

The user authorised Cloudflare access and necessary QA fixes, while requiring the existing preview/owner records untouched, live billing off, anatomy paused and the Free downgrade rule preserved. Those constraints remain.

## Find and verify the correct target

Use the already signed-in Cloudflare account. Select the dedicated Worker whose name starts physiosidekick-signin-qa- and the matching bound disposable D1 ending -db. Revalidate the visible name and DB binding before any mutation. The owner reported resuming the existing private Mac QA receipt, and the same pair was reused; no second pair was created by this continuation.

Do not select physiosidekick-preview, its database, Project Sherlock, or the earlier restore/billing QA resources. Provider account IDs, disposable resource IDs, secrets and private receipt paths are intentionally not published in this repository. The connected browser had the correct Worker Settings, D1 Console and Cron events pages marked for continuation.

## What changed and was applied

- The owner-supplied failure was Shared account budget attempt 6. The Cloudflare binding does not promise an exact sixth-attempt denial.
- worker/accounts.js now uses an atomic D1 UPSERT as the authoritative account budget, alongside the existing approximate IP/identity bindings. Both API and native login share the normalised-identity key. Unknown emails are also limited. The budget is five attempts per fixed 60-second window beginning with the first attempt; rejected attempts do not extend that window.
- Migration 0007_account_login_budgets.sql creates only the new counter table/index. On the disposable D1, the table/index and d1_migrations journal entry were applied and read back successfully. The main preview DB is unchanged.
- The compiled QA bundle was pasted into the disposable Worker editor, then copied back and compared for exact length/checksum before Deploy. The final bundle was 135354 characters, SHA-256 5c9b75eb7af0051f77b3c036073df7b0a6272a9197f9bc6bbc33f7ee00fe7c89. No source-map or credential extraction was used.
- qa/signin-entry.js includes a private native scheduled handler. It requires the QA-only configuration and existing secret presence, creates signin_qa_scheduled_result, and claims id signin-qa-r3 once. The report contains fixed check descriptions and runtime support/known-answer results, not fixture emails/passwords/cookies/tokens.
- The HTTP secret gate is unchanged. The original preview is not redeployed. No public route or new credential was created.
- A temporary every-minute cron was added and the Cloudflare global Save completed. A reload showed the saved schedule. No existing cron was replaced. Cron delivery can take up to 15 minutes to propagate; dashboard history can lag further.

## Read the result safely

On ONLY the dedicated disposable D1, first check:

```sql
SELECT name FROM sqlite_master WHERE name='signin_qa_scheduled_result';
```

If it exists:

```sql
SELECT id, started_at, report FROM signin_qa_scheduled_result WHERE id='signin-qa-r3';
```

A report with passed=true must contain all 18 checks. Record the 100000 and 600000 PBKDF2 supported/knownAnswerPassed fields separately; unsupported at 600000 is not itself an 18-check failure. The actual app password-hashing policy remains 100000 until a safe runtime-tested migration decision.

If the report is false, read its fixed failure label and diagnose it. If the row exists with report NULL, inspect scheduled-event failures; the invocation may have terminated. Do not blindly delete the claim or rerun repeatedly. If no table exists yet, the handler has not reached its recorder; inspect trigger delivery/configuration without touching the main preview.

Remove the temporary cron and SAVE even after failure, unless actively continuing a diagnosed isolated test. Verify the saved absence. Retain the fictional QA data for review; no resource/account deletion is needed.

## Verification already observed

- 69 targeted auth/guard/response tests passed before the outage.
- One additional scheduled single-run/report-privacy test passed.
- Eight native Chromium checks passed against the actual packaged Worker, using fictional credentials.
- 18 local workerd/D1/rate-binding checks passed with the new atomic counter.
- Production/preview builds and both packaged checks passed. QA-only scheduled recorder/probe were absent from the app bundles.
- The Free downgrade implementation, workspace schema behaviour, billing adapter, existing preview configuration and lockfile were unchanged.
- Completed hosted isolation/restore and Stripe tests from the Dot handover were not repeated.

The workspace transport failed before these newer JSON reports or a git commit were saved. Source was recovered from the recorded edits against c4fc295 using GitHub tools. Re-run affected sign-in source/build checks when execution returns before promoting this candidate. Do not invent a fresh post-recovery test result.

After reading the hosted receipt and removing the cron, update this checkpoint and the canonical status, save to GitHub, and tell the owner the result. The user should not need another full setup command just to read a Cloudflare-hosted report.
