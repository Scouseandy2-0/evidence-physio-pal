# Password storage, capacity and authorised preview promotion — 3 December 2026

**Safety hold:** stronger-password hosted acceptance failed with confirmed CPU exhaustion on the existing Workers Free plan. Do not promote this candidate or apply 0009. The separately prepared guard-only release is tracked in GUARD-RELEASE-2026-12-03.md.

Baseline f427470a9e51e0e5502ef748a03c3eb1143c094a, branch fix/email-recovery-20261202-163755. The owner explicitly authorised password/capacity work and changes/deployment to the existing app on 3 December. This supersedes the earlier no-preview-promotion restriction for this bounded update. Preserve existing learning records and recovery options; keep the existing gate/invite model, Free downgrade rule, paused anatomy and disabled live billing.

## Implemented candidate

- New/changed passwords use native scrypt N32768/r8/p3, 32-byte output, random 16-byte salt, maxmem 64 MiB. Stored hash is purpose-versioned as scrypt-v1$ plus canonical base64url; the legacy-iteration field is zero for this version. Parameters are fixed and never taken from untrusted input. Legacy PBKDF2 verification remains supported.
- A correct legacy login can replace only the matching prior verifier using a compare-and-swap UPDATE. Wrong/disabled/concurrently changed credentials cannot trigger a successful upgrade/session. An operator can pause automatic upgrades with ACCOUNT_PASSWORD_UPGRADE=false; new and changed passwords remain strong.
- Migration 0009 distinguishes a verified same-password storage upgrade from a real password replacement. Its internal one-statement marker is automatically cleared by a trigger. Storage upgrades preserve existing sessions/emergency/email recovery; true password changes/resets continue revoking sessions and invalidating recovery codes. No plaintext password or recovery code is migrated offline.
- At most two memory-hard KDFs run per isolate, without an application queue. Excess work fails with controlled 503/back-pressure; admitted work releases its slot on success or failure. Account/IP attempt limits remain in place. A 503 is not a successful authentication.
- Native forms handle temporary KDF/storage failure safely. Fixed operational signals and existing public/no-store/security boundaries remain.

## Checks observed before hosted promotion

- 43 password/account tests passed, including independent Node known-answer comparison, malformed/oversized record rejection, legacy upgrade preservation, true password/recovery replacement and concurrent legacy-login CAS behaviour.
- An expanded 88-test relevant batch passed. These counts overlap and must not be added together.
- Actual local workerd/D1 HTTP dispatch checks exercise legacy sign-in/rehash, newly registered credentials, password change, emergency recovery, single-invocation burst back-pressure and eight concurrent HTTP requests. See password-runtime-local-2026-12-03.json for the exact current count/results. Local acceptance is not hosted acceptance.
- Both app builds and existing packaged guards pass; the new publication-package check still passes 11/11. This is targeted regression work, not repeated owner/device/Stripe/restore acceptance.

## Code transport and rollback preparation

scripts/build-password-deployment.mjs builds code-only artifacts and a checksum manifest under qa/deploy. They contain source and fictional QA logic, never runtime credentials, owner records or provider IDs. The QA bundle is separate from the app bundle. The preview bundle embeds only /research.js, /help.js, /privacy.html and /storage.html so the dashboard code deployment can ship the coupled text changes atomically; all other assets retain the existing asset binding. No anatomy asset is replaced. Candidate release: 2026-12-03-password-security.

The maintenance variant briefly pauses account mutation/sign-in POSTs while schema changes are applied; existing account sessions/workspace reads remain available. The compatible rollback variant retains scrypt reading/writing while disabling opportunistic upgrades. **Do not roll back to a PBKDF2-only Worker after any scrypt verifier has been stored.** No database restore or credential reset is an automatic rollback action.

## Required next steps — not yet claimed complete

1. Pin/save the candidate and artifacts to GitHub, inspect current QA Worker/database identity, and apply only migration 0009 there. The dashboard does not expose the required self-fetch routing flag. Use the QA-only browser driver with a short-lived one-use execution code instead; the existing encrypted QA secret stays unchanged and is never revealed.
2. Deploy qa/deploy/password-qa.mjs only to that disposable Worker. Its gated HTTP cases operate only on new fictional rows. A guarded scheduled bootstrap issues one short-lived operator execution code; consuming it creates purpose-scoped one-use child codes for the normal QA web page. The page makes actual browser HTTP requests; the server aggregates its own recorded case results, ignoring any client pass claim. The operator code is cleared on use, codes expire, and final aggregation invalidates remaining codes. This does not create a real app account/session or expose a provider secret. Read password_qa_result for password-http-ticket-r1, record success/failure/status/capacity evidence, then remove the temporary trigger, Save and verify saved absence.
3. Before the real preview changes: record its existing Worker version and provider recovery bookmark/window privately, inspect migrations and compare non-content record metadata. This dashboard path uses provider Time Travel; do not claim a new local SQL export or byte-for-byte portfolio backup unless one is actually obtained. Do not read learning-note content into development tools just to create a fingerprint.
4. Only after hosted acceptance and a usable recovery point: enable required Node compatibility on the existing preview, deploy the maintenance variant, verify the pause, apply pending 0007/0008/0009, read back schema/triggers/journal and compare existing account credentials/recovery/session and workspace metadata. Abort on unexplained differences; do not overwrite the owner's work or automatically restore an entire database.
5. Promote the exact verified candidate, confirm active version/traffic and release header, public security/billing closure and relevant authenticated/session behaviour available to the operator. A fresh owner password entry cannot be invented; distinguish fixture compatibility and preserved account state from an actual owner login if the owner is not present. Save actual deployment evidence and remaining limitations to GitHub.

No public/paid launch, anatomy activation, supplier email, password reset or new provider contract is authorised by this deployment. Independent review/monitoring/supplier gaps remain in the broader release record.

QA driver follow-up: the one-use execution-code path passes 36 local workerd checks, plus replay rejection, operator-code clearing, server-side aggregation and repeated-schedule single-run checks. Evidence: password-ticket-runtime-local-2026-12-03.json. The original self-fetch driver is retained as local engineering history; no global routing flag was saved. Migration 0009 was applied and its column, three triggers and journal read back ONLY on the existing disposable QA database. Actual preview migration/deployment is still pending.

## Hosted attempt and safety hold — 3 December, afternoon

Pinned source 54961d29d163200516d0ce068f58e55d447db918 was deployed ONLY to the disposable QA Worker (active short version a897248b). The native controller initially rejected its POST because no-referrer can make Chrome omit the usable Origin header. The QA-only HTML policy was corrected to same-origin, retaining the exact-origin check. Its corrected local workerd run passed 36 checks. Cloudflare's editor Trigger scheduled event issued the one-use job; the temporary cron was removed, Save completed and saved absence verified.

The actual hosted HTTP run failed acceptance: legacy login/upgrade and preserved recovery/sessions/workspace passed, but registration/change/recovery/burst did not persist results, eight concurrent derivations returned one accepted/seven busy, and derive-after remained busy. See password-runtime-hosted-failed-r1-2026-12-03.json. No claim of a passing hosted password/capacity suite is valid. The candidate must not be promoted until this is understood and resolved. The main preview still has its original Worker and migrations through 0006 only. A provider recovery bookmark and original full Worker version have been saved in a private recovery reference; no portfolio contents were exported.

Diagnostic driver r2 records fixed failure-stage/type labels and displays the browser's response status alongside the server-aggregated result. It never treats client diagnostics as acceptance. Do not infer CPU/memory exhaustion or a platform bug from missing reports alone.

The guard-only release was subsequently deployed (see GUARD-RELEASE-2026-12-03.md and its deployment JSON). The stronger-password candidate was not. The owner explicitly rejects paying for Cloudflare unless the project becomes very successful; pursue a secure Free-compatible authentication design using existing services, without reducing password strength.
