# Sign-in hardening continuation — 3 December 2026

Post-recovery verification completed: 70/70 focused tests, syntax, both builds and both packaged checks pass. Existing local 8-browser/18-Workers reports are preserved; completed Stripe/restore QA was not repeated. Hosted 18/18 receipt and saved schedule cleanup are now confirmed below.

Baseline: bbc2f2f14df8aa5affc6b155dc567dc0b714d50c on fix/email-recovery-20261202-163755. Read DOT-QA-HANDOVER-2026-12-03.md first. No existing hosted preview or owner record was read or changed in this continuation. The source candidate below has not been promoted to that preview.

## Implemented

- Preview logout GET/HEAD now renders a read-only confirmation. Only a same-origin POST clears both cookies and revokes the account session. Native account sign-in provides a POST sign-out form; existing app links reach the safe confirmation page.
- Preview/account mutations share origin validation. Missing provenance, null/foreign Origin, contradictory cross-site Fetch Metadata and navigation-only `Sec-Fetch-Site: none` without Origin are rejected. Explicit same-origin metadata remains a fallback when browsers omit Origin. Native form pages retain same-origin referrer policy for legitimate submissions.
- A separate normalised-account login budget supplements the existing IP budget. It is shared by native/API login, also applies to unknown addresses, and fails closed before credential lookup when throttled or unavailable. Changing IP cannot reset that account bucket. Cloudflare rate limiting remains location-based/eventually consistent; this is not a claim of a global transactional lockout.
- Rejection telemetry contains only a fixed event, scope and status; no email, IP, password, session/token or limiter key. Provider alerting/retention is still a separate configuration task.
- Bound sign-in password length to the existing 128-character policy and reject malformed stored salt/hash lengths. Existing valid 100000-iteration account rows remain compatible. No password/reset/email/MFA change, migration or rehash occurs.
- Corrected the local browser harness to preserve separate Set-Cookie headers, so clearing two cookies is actually verified by Chromium.
- Corrected the business-page generator to preserve the account-closure clarification committed in dccb08d. A build had regenerated its older sentence; the generated storage page now remains identical to the baseline. This preserves the handover copy rather than introducing a new notice change.

## New verification only

| Check | Result | Boundary |
|---|---|---|
| Targeted auth/security/UI/target-guard Node suite | 66/66 | Disposable in-memory SQLite; no existing accounts |
| Packaged Worker native Chromium forms | 8/8 | New logout checks plus relevant native-form regressions; ordinary browser security, fictional credentials; signin-browser-local-2026-12-03.json |
| Actual local Workers runtime/D1/rate-limit bindings | 18/18 | workerd 1.20261129.1 through Miniflare; fresh temporary database, removed after run; signin-runtime-local-2026-12-03.json |
| PBKDF2 known answers | 100000 and 600000 iterations both correct locally | Local runtime success does not establish hosted support or hosted CPU cost |
| Syntax/build/package guards | Pass | Both builds, both packaged Worker checks and protected-preview target/billing guard |
| Wrangler isolated QA deployment dry-run | Pass | Wrangler 4.170.0 with fictional IDs/secrets; no upload/provider mutation |
| Hosted sign-in candidate | 18/18 passed on 3 December | Dedicated disposable Worker/D1; receipt saved in signin-hosted-r3-2026-12-03.json; temporary cron removed and saved absence verified |

Do not rerun the completed restore, Stripe monthly payment, localhost webhook, renewal/downgrade or broad device QA just to resume this task. Membership, workspace and billing implementation files are unchanged. The Free rule stays: existing records remain readable/exportable above the Free allowance, while additions above that allowance are blocked. Both billing flags remain false; anatomy is paused.

## Password hashing decision remains open

The production default is deliberately still 100000 PBKDF2-HMAC-SHA-256 iterations. The reviewed OWASP guidance recommends 600000 for PBKDF2-SHA-256. Cloudflare documents WebCrypto support but that alone does not verify a hosted iteration/CPU limit. The local 600000 known-answer result is not migration approval. The hosted receipt now confirms that the 600000 WebCrypto probe is unsupported (NotSupportedError). Select and test a compatible stronger hashing/authentication approach on a disposable target before changing the default; do not repeat this completed WebCrypto probe. Do not silently fall back to a weaker hash for newly configured stronger credentials, chain custom PBKDF2 constructions, reset the owner password or alter existing hashes to manufacture a pass.

Primary references reviewed: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html ; https://developers.cloudflare.com/workers/runtime-apis/web-crypto/ ; https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/ . MFA, compromised-password screening and broader identity/monitoring arrangements remain separately open for wider access; this batch does not claim to complete them or an external penetration test.

## Guarded hosted QA

scripts/bootstrap-mac-signin-qa.sh downloads one reviewed full source SHA into a new temporary checkout and installs pinned Wrangler 4.170.0 outside the application dependencies. scripts/deploy-signin-qa.mjs verifies the logged-in account, creates a NEW physiosidekick-signin-qa-<random> Worker and a matching NEW EU disposable D1, validates the target before migration/upload, applies migrations only there and deploys qa/signin-entry.js. It never loads the production wrangler.jsonc or .dev.vars. The exact preview name, database ID, production entry point, other routes/services and enabled billing fail guard validation.

The QA Worker has no asset deployment, public registration, email or payment credentials. Its test-only endpoint requires a separate random secret, a QA-only marker and disabled billing flags. The guarded self-test exercises the actual preview/account handlers with newly created fictional rows and records hosted PBKDF2 support/known-answer results. That endpoint and its probe are not imported into either production build.

Account/provider IDs, generated secrets, setup logs and the receipt stay in a private Mac folder. The runner prints only pass counts and the non-sensitive hashing result. A setup error stops without falling back to another database/Worker or the existing preview. Multiple Cloudflare accounts require explicitly selecting one of the accounts returned by Wrangler; no account is guessed. If Wrangler is not logged in, sign in locally and rerun the isolated runner. The authenticated session/token is never copied into this repository.

The new QA Worker/database remain protected with fictional records for inspection. No automatic deletion of resources occurs. Review their exact private config before any later cleanup. The original protected preview is intentionally unchanged even after hosted QA succeeds; promotion remains a separate action.

Local reproduction (optional QA dependencies stay outside package-lock.json):

```sh
PHYSIOSIDEKICK_QA_MODULES=/path/to/qa/node_modules node scripts/check-signin-runtime.mjs
PHYSIOSIDEKICK_QA_MODULES=/path/to/qa/node_modules node scripts/check-browser-preview-auth.mjs docs/new-signin-browser-report.json
```

The updated general hosted checker expects read-only logout confirmation; do not run it against the old preview and interpret the expected old behaviour as a regression. Hosted QA is now complete; use NON-ANATOMY-NEXT-STEPS-2026-12-03.md for the next action. The runner history below is retained for diagnosis, not a request to rerun it.

## QA runner correction after the first Mac attempt

The owner reported `Unexpected token '<', "<!DOCTYPE "... is not valid JSON` after setup started. That shows HTML was parsed where JSON was expected; the exact HTTP status/provider cause was not captured and is not claimed diagnosed. The previous runner read the hosted response with response.json() immediately.

The runner now checks authenticated, non-mutating readiness before its one self-test POST, allowing the newly deployed revision to become available. It validates response type/size and reports the phase, HTTP status and a provider error number when present. It never echoes HTML or response bodies into the terminal. A failed self-test is not retried automatically because it may have created fictional fixture rows.

The Mac bootstrap finds the most recent valid dedicated sign-in QA receipt. The runner revalidates its Worker/database/account/secrets and resumes that pair instead of creating a second pair, updates only its QA entry point and keeps new logs/results in an attempt subdirectory. Partial/mistargeted receipts fail closed. Existing preview resources remain excluded. An explicit PHYSIOSIDEKICK_QA_RECEIPT_DIR can select the correct private receipt if needed.

Seven focused response/readiness/target/resume regression tests pass, including a fake-CLI/fake-HTTP full resume run that returns HTML/HTTP 500/provider 1102, invokes only account lookup and QA deployment, creates no second database pair and emits no secrets or HTML. That 1102 is a test fixture, not a diagnosis of the actual Mac failure. The updated isolated Wrangler bundle dry-run also passes. The original 66/8/18 local engineering results remain historical evidence; the already completed restore/billing/device QA was not repeated for this runner correction. Hosted QA is still pending the successful receipt; if HTML persists, the new phase/status/code is needed to identify the provider/runtime failure rather than guessing.

## Atomic account-budget continuation

The owner supplied the failed hosted label `Shared account budget attempt 6`. Cloudflare's official rate-limit documentation confirms the binding is approximate, location-specific and eventually consistent. The earlier sixth-request guarantee was invalid. The candidate now supplements the binding with a single atomic D1 UPSERT, rather than weakening the acceptance criterion. It allows five attempts per fixed 60-second window anchored at the first attempt; stores a hash-based key, not plaintext email/password/IP; caps the counter at six; resets an expired window atomically; and fails closed when storage/migration is unavailable. Session-creation housekeeping prunes up to 100 counters older than one day, using an expiry index. Cleanup is opportunistic, not an exact deletion-time guarantee.

Migration 0007_account_login_budgets.sql is required before this candidate can sign accounts in. It was applied and journalled only on the disposable sign-in QA D1 through Cloudflare's authenticated dashboard, with table/index/journal readback. The existing preview and its database were not migrated or redeployed. No password rehash, owner recovery, billing or downgrade changes occurred.

Observed before the workspace outage: 69 focused auth/target tests passed; the additional scheduled-result/single-run test passed; eight native-browser checks passed; 18 disposable local Workers checks passed; both builds and packaged checks passed. The local 100000/600000 PBKDF2 known answers both passed. These are local results, not a hosted pass. Full local JSON artifacts could not be persisted before the execution environment disconnected. Recovery restored the logged source edits against c4fc295; rerun the affected source/build checks when the environment is available before any broader promotion. Do not repeat completed Stripe/restore QA.

See SIGNIN-ATOMIC-CHECKPOINT-2026-12-03.md for the historical temporary QA schedule and its verified removal. The dashboard manual Schedule test did not execute the handler. A guarded native scheduled run records a non-sensitive report in the disposable DB; it claims one row per revision, so later ticks cannot rerun the learning/account fixture checks. HTTP QA authentication remains unchanged and no QA secret was extracted or changed.

Primary source: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/ (Accuracy/Locality, reviewed 3 December). Cloudflare documents that cron changes can take up to 15 minutes to propagate: https://developers.cloudflare.com/workers/configuration/cron-triggers/ . Do not infer completion from the schedule existing or from deployment success.

## Closed on 3 December morning

The cloud-browser fallback reached the already signed-in Cloudflare account. The dedicated disposable D1 report was read: **18/18 hosted sign-in checks passed**, including the sixth-attempt denial and unrelated-account access. Existing 100000-iteration sign-in passed. The hosted WebCrypto 600000-iteration probe returned unsupported / NotSupportedError. The hashing policy remains unchanged; selecting a stronger compatible authentication/hashing approach remains open. Native scheduled execution is not a real-device browser sign-in or penetration test.

The temporary QA cron was deleted, the global Save completed, and reloading Settings showed **No cron triggers configured**. The single-run guard retained exactly one recorded execution. No fixture data or QA resource deletion was needed. The existing preview/owner records, both false billing flags, Free downgrade rule and paused anatomy are unchanged.

Evidence: signin-hosted-r3-2026-12-03.json. Recovered local source was compared byte-for-byte against GitHub 248682d and matched; the original local JSON reports survived the environment outage and are now retained as well. The earlier pending-read/active-cron statements are historical. No Mac Terminal action is needed to close these two items.
