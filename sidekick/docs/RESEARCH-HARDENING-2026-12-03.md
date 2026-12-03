# Research and operations hardening — 3 December 2026

Continuation baseline: 5012cd561fbef048ef54c77d6af8e9d49d5b229b on fix/email-recovery-20261202-163755. The owner authorised autonomous non-anatomy work. Existing preview and owner records remain untouched; both billing flags stay false and the Free downgrade rule is unchanged.

## Candidate implemented

- Signed-in searches and original-abstract requests now share one atomic D1 budget: 30 validated API requests per fixed minute and 300 per fixed 24 hours, anchored to the first accepted request. The same trusted account ID shares both windows across query/cursor/IP/email changes, cache hits and pending requests. Provider failures consume a slot. This is an account-level research request limit, not a workspace/storage/paywall change.
- Missing or failing quota storage returns 503 before provider access; exhausted budgets return 429 with Retry-After. The browser respects both quota errors and does not launch its direct-provider fallback. Ordinary provider outages retain their existing fallback.
- Migration 0008_publication_budgets.sql adds the purpose-hashed subject, counters/timestamps and expiry index. No query/email/IP/portfolio is stored there. Bounded opportunistic cleanup and account-closure removal are documented in DATA-AND-SUPPORT.md and the candidate privacy notice. Schema declarations now include both handwritten counter tables.
- Both app routers pass DB bindings to publication handlers. The local development adapter supports the housekeeping statement. Fixed service/status outage signals are wired into both app packages; disabled billing and expected 4xx responses do not produce outage signals.
- Operations/configuration evidence and a safe incident sequence are recorded in OPERATIONS-READINESS-2026-12-03.md. Actual supplier configuration was read-only; alerts/retention/agreements are not marked complete.

## Verification

The final 172-test relevant Node batch passed after the operational/notice additions. A separate 32-test focused batch also passed; the batches overlap and must not be added together. Twelve new tests cover quota and operational behaviour. Existing account-deletion tests additionally check removal of only the closed account's research counter and preservation on last-owner denial.

Both builds and existing packaged guards passed. Eleven new checks against the actual production/preview packages verify shared limits, missing-migration denial, preserved workspace reads and absence of QA recorder/crypto code, with zero external publication requests. Evidence: publication-packages-local-2026-12-03.json.

Eleven checks passed in actual local workerd/D1, including 40 concurrent quota reservations and the scheduled single-run guard. Both node:crypto PBKDF2-SHA256 600000 and scrypt N32768/r8/p3 known answers passed locally. Evidence: security-runtime-local-2026-12-03.json. This is not hosted support or an HTTP CPU/memory/concurrency benchmark. No app hashing policy or existing credentials changed.

Completed owner/device/download, Stripe monthly/localhost-webhook, restore and earlier hosted sign-in acceptance were not manually repeated. Source-level regression checks use only fictional fixtures and temporary storage.

## Hosted QA completed

A separate new revision `security-qa-r1` was prepared on the existing disposable sign-in QA Worker/database. It does not rerun the completed signin-qa-r3 acceptance suite. Migration 0008 table/index/journal were applied and read back ONLY on that disposable database. Existing QA secrets were not exposed or changed. Explicit nodejs_compat was saved only on the QA Worker.

The prior minified 135354-character QA source was preserved exactly. A block-scoped append overrides only its scheduled handler, preserves the secret-gated HTTP handler and records fixed quota/crypto results. Its imported Node binding uses a unique name after a minified-name collision was diagnosed during QA packaging. Final append: 6672 characters, SHA-256 f4e730edbac6d5799b1b0cd24fa6a1293923cd66c87d637c5be9ff21ca2e54dd, FNV 41c1639d. Clipboard copy-back matched exactly before deployment; observed active QA version bb2d4932. Reproduction helper: scripts/build-security-qa-append.mjs, supplying the export identifier actually observed in the QA editor. Never guess that identifier or apply this to the main preview.

**11/11 new hosted quota/runtime checks passed.** The dedicated D1 report security-qa-r1 was read successfully. The 40 simultaneous reservations admitted exactly 30 and denied ten, an unrelated identity retained its allowance, fixed windows/Retry-After passed, and missing quota storage failed closed. Hosted node:crypto PBKDF2-SHA256 600000 was unsupported / NotSupportedError. Hosted node:crypto scrypt N32768/r8/p3 with maxmem 64 MiB passed the independently generated known answer. This selects a supported candidate for further authentication work; it does not approve changing existing passwords or establish HTTP capacity. Evidence: security-hosted-2026-12-03.json.

The temporary trigger was removed, the global Save completed, and reloading Settings showed **No cron triggers configured**. The prior signin-qa-r3 suite was not rerun. No further Mac Terminal action is needed for this test or cleanup. The dedicated QA resources/fictional rows remain protected for review.

## Remaining boundary

These per-account quotas do not establish aggregate NCBI/Europe PMC service-rate compliance, global anonymous protection, a bound on incoming Worker/D1 billing, public-scale abuse resistance or external penetration-test acceptance. Those controls still need assessment before wider exposure. Do not call the app release-ready from this batch alone.

Password-storage selection/migration, HTTP runtime capacity, MFA and compromised-password screening remain open. Supplier contracts/log retention, a verified operator alert destination, mailbox operations and independent release reviews remain separate evidence gaps. Anatomy is paused; no real Stripe action or external email was performed.
