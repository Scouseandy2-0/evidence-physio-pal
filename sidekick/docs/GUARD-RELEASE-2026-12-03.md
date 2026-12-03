# Guard-only release — 3 December 2026

Status: **deployed to the existing preview at 15:40:13 UTC on 3 December 2026**, version `99fc31b1-db29-4755-a575-495c74aaf98c`, rollout-history allocation **100%**. Exact candidate SHA-256 `6ac337d9541af1185847f2785c2e5d755838a0c36cea85aea31cf20701553148`. This is the bounded fallback after hosted stronger-password acceptance failed. The owner has explicitly authorised updates to the existing app.

## What can ship

Pinned guard source f427470a9e51e0e5502ef748a03c3eb1143c094a contains the previously passed hosted sign-in guards (18/18) and research quota checks (11/11). Build-time text overrides and a release header use the wrapper from 1aefe1107013509025165604a67fac08fa76ab77. The new release label is `2026-12-03-account-quota-guards`.

- Exact-origin checks, safe native-form provenance and server-revoking POST logout. GET logout remains a confirmation page.
- Atomic normalised-account sign-in budget, five attempts per minute, shared across Worker instances/IPs; existing IP limiting retained.
- Shared signed-in research allowance of 30 requests/minute and 300/day, including search/abstract/cache/failure attempts. Missing guard storage fails closed, with no client direct-provider bypass.
- Fixed service/status operational signals and truthful privacy/storage/support text. Disabled billing does not create a false outage signal.

No password algorithm, owner credential, recovery code, Free downgrade rule, anatomy asset or billing readiness change is included. This is not public-launch approval or a penetration-test certificate.

## What must not ship

Actual browser HTTP password tests failed on the disposable Worker. The live trace explicitly returned `exceededCpu` and “Worker exceeded CPU time limit.” One traced invocation used 811 ms CPU. The account's Workers plan page showed **Free** as Current plan, up to **10 ms CPU/request**, and Paid at **USD 5/month plus usage**. No plan was purchased or changed. See password-runtime-hosted-cpu-limit-2026-12-03.json. Do not rely on temporary Free-plan burst tolerance, reduce scrypt strength, promote the strong-password candidate, or apply migration 0009. Existing owner sign-in working once is not sustained-capacity acceptance.

The multi-operation QA cases themselves do more work than one user action. This does not prove that every individual password action fails; it does prove that the required hosted acceptance has not passed. Any later password promotion needs an explicitly agreed capacity solution and a passing realistic per-action HTTP suite on that solution. A paid plan also needs owner acceptance of its recurring cost/terms.

## Reproducible artifacts and checks

`node scripts/build-guard-deployment.mjs` reads pinned Git source and builds the candidate, optional account-writer maintenance variant and original-source rollback under qa/deploy. guard-manifest.json pins checksums. It embeds only research.js, help.js, privacy.html, storage.html and support.html; all other files retain the existing asset binding. Rollback source is the actual original preview source 2d5a81a01efa0e7a1866a9ea1a2af284a698456b. No strong hashes have been written to the existing preview, so that original rollback remains compatible for this release. This ceases to be true after any later scrypt promotion.

The exact candidate is checked with local workerd/D1 and fictional records: existing legacy login without credential/recovery replacement, workspace/revision preservation, coupled assets, no unexpected provider calls, origin/logout behaviour, quota blocking and eight racing attempts across separate IPs sharing the exact five-attempt account budget. See guard-release-local-2026-12-03.json. This targeted transport verification is separate from prior owner/device/export/Stripe/restore acceptance and does not repeat those checks.

## Actual preview promotion sequence

1. Reuse the existing private provider recovery bookmark and original full Worker version; refresh non-content preservation metadata. No new local SQL export or byte-for-byte portfolio backup is claimed.
2. Add ONLY migration 0007 account_login_budgets and 0008 publication_budgets, their expiry indexes and journal entries. Read back schema/journal. These are additive new tables unused by the old Worker; there is no account-column/trigger change, so an account-writer pause is unnecessary for this fallback. The maintenance variant remains available if a pause becomes necessary.
3. Compare existing owner credential/recovery/session state privately and workspace revision/length/update metadata; do not read learning-note contents for fingerprinting. Stop on unexplained differences.
4. Deploy the exact guard candidate to the existing preview, retaining bindings, encrypted settings, compatibility settings, gate and all original assets. Confirm the active version/100% traffic and release/public-security checks. Do not invent a fresh owner-password login.
5. Record actual deployment evidence and any limitations here and in the handover. Do not auto-restore the whole database or change Workers/Stripe plans.

## Completed promotion and current constraint

Only 0007/0008 and their indexes/journal entries were applied and read back. Private comparisons before schema changes, after schema changes and after deployment matched the existing owner credential/recovery/session state and workspace revision/length/update metadata. Workspace revision remained 8, stored byte length 321; no learning-note contents were read. The exact pinned bundle was pasted and read back before Deploy. Cloudflare confirmed Version saved, Active/Latest, and the rollout-history row recorded 100%. The actual origin remained reachable behind its existing private preview gate. Details and limitations: guard-release-deployed-2026-12-03.json.

**Owner budget constraint:** Cloudflare must remain Free; no paid upgrade unless the project becomes very successful. Do not ask to buy a paid plan as the routine next step. Assess a secure no-cost authentication path using existing services first, preserving existing owner access and recovery. Do not weaken scrypt parameters or claim the failed strong-password candidate is deployed. No new provider contract/account, real email delivery or wider account access is implied by this assessment.

The fresh owner-password path remains untested in this operator session. Live-origin header verification passed 6/6 at 16:00:09 UTC, GitHub Actions run 47145294067, with the exact deployed release label and expected public/gated status codes. See guard-release-hosted-2026-12-03.json. Completed device/PDF/Word/Stripe/restore/clinical acceptance must not be repeated.

The full-source Mac deployment script is now blocked by preview-source-promotion.json while the engineering source still contains the CPU-failing password candidate. Its --check-only target validation remains available. Do not bypass this block with direct Wrangler commands; the actual current release is the pinned guard artifact. A later Free-compatible authentication release needs fresh hosted acceptance and an explicit checkpoint update.
