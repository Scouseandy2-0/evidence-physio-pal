Current work order: [CURRENT-TODO-2026-12-04.md](CURRENT-TODO-2026-12-04.md).
It consolidates completed owner setup and the remaining engineering, operational
and launch gates. Older proposed scrypt integration below is rejected/superseded;
never treat that historical table as an instruction to deploy the failed KDF.

## Completed optional owner setup — 4 December 2026

Owner confirmed generating and privately saving the new recovery code. Independent
read-only main D1 metadata now confirms recovery digest/issue marker present, one
registered and authenticated passkey, and one active verified session. The private
saving is the owner report; no code/hash/key/token/ID/email/content was read.
See owner-optional-setup-complete-2026-12-04.json.

Temporary state is clear: zero active enrollment sessions, zero owner/main-origin
challenges, recovery-resumption fields clear. No cleanup mutation was necessary.
Retain the real passkey and active session. Original emergency recovery remains
configured, original account update metadata unchanged and workspace present.

Optional owner setup is COMPLETE. No personal action is outstanding for this
phase. Policy is still legacy, epoch 0: passkey-only access has NOT been activated
and must never be inferred from completion of optional enrollment. Normal login
and original recovery remain. Main stays version 99f0528e; no deployment in this
readback. Default source/KDF promotion remains blocked. Any later rollback must
preserve existing keys/policy/session semantics (compatible wrapper or maintenance).
Earlier incomplete-recovery notes below are historical and superseded.

## Live optional owner setup enabled — 4 December 2026, 16:22 UTC

Specific publication approval received. Main Worker now runs pinned owner overlay
version 43285992 (artifact source 5639356, SHA c565bd56b4db2ce93498fc4a77e916720d8d83ef8a3f3066c36859bb5e16e540).
Schema installer fd9c97d7 applied only 0010/0011 in reviewed atomic batches; both
hash journals match, D1 journal has 11 entries, neither 0009 nor 0012 applied.
Non-content account/session/workspace baseline unchanged; zero enrollment state
at publication. Assets/bindings/flags unchanged, no cron, paid upgrade or sending.
See owner-optional-live-2026-12-04.json. Default source promotion stays BLOCKED.

The setup address redirects to the existing protected gate with the correct next
path. No owner secrets were entered or read. Main-origin Face ID enrollment and
recovery saving await the owner. Normal account login/recovery remain until an
explicit owner activation. After ANY enrollment use only compatible owner code or
pinned fail-closed maintenance; never roll back to password-only code.
After the owner says done, inspect policy/credential/last-used/session metadata
and temporary state WITHOUT secret values, then save a sanitized handover.
Earlier statements that main is unchanged are historical below this checkpoint.

## Latest: hosted schema rehearsal passed; exact main installer prepared

Read OWNER-MIGRATION-REHEARSAL-2026-12-04.md, the hosted migration receipt and
main read-only inventory. Hosted namespaced 0010/0011 interruption/retry/drift/
cleanup: 10/10. Main-specific atomic D1+hash journal installer: 2 Node transaction
groups and 5 local packaged runtime checks. Main unchanged; optional enrollment
still undeployed, main source block retained. Active QA is now schema-only 503
version c4c0bf5e, not the earlier recipient or owner controller.

## Latest: R2 hosted owner transition accepted within sampled Free CPU

R2 source b1b4d26 deployed only to existing disposable QA as version ad45f4e0
at 15:34 UTC on 4 December. All 20 stages and client semantics passed; all 20
CPU samples were 1–5 ms. See owner-transition-hosted-r2-2026-12-04.json.
Independent D1 readback confirms R1/R2 reports saved, execution capabilities
cleared, and zero fixture keys, unrevoked sessions or tracked challenges.
Unrelated QA state and fixture legacy credentials/recovery/workspace preserved.
Real-time logs paused; no cron. This bounded result is not a capacity guarantee.
Main remains guard-only and default source promotion blocked. Exact migration
journal/preflight and safe optional owner rollout remain unfinished. The active
QA Worker now serves the R2 controlled owner harness, superseding the earlier
closed recipient build; do not send the old recipient checklist.

# PhysioSidekick remaining non-anatomy work — 3 December 2026

Working baseline: e1f6b5c087785ad51f58cacf21d12995f59c6036 on fix/email-recovery-20261202-163755. Read DOT-QA-HANDOVER-2026-12-03.md for authoritative completed QA. This is a work order, not a release approval or a promise that all external evidence can be obtained today.

The owner can remain on an iPhone while repository work, disposable automated tests and available authenticated dashboard checks continue. Mac Terminal availability is not a prerequisite for those tasks. Fresh physical-device acceptance, unavailable account access and business decisions still require the relevant evidence or owner input.

Current source/configuration progress: [research/operations checkpoint](RESEARCH-HARDENING-2026-12-03.md) and [actual preview configuration](OPERATIONS-READINESS-2026-12-03.md). Signed-in quotas and safe outage signals are implemented and locally verified; the new hosted quota/crypto probe passed 11/11, and temporary-trigger removal was saved and verified after reload. Hosted scrypt support is established; authentication integration and HTTP capacity remain open. No main-preview deployment occurred.

## Work to continue

| Priority | Remaining work | Completion evidence |
|---|---|---|
| 1 | Integrate and verify the hosted-supported scrypt candidate: versioned storage, legacy-account compatibility, recovery and bounded HTTP/concurrent runtime cost on a disposable target | Hosted known-answer and failure tests; no silent weak fallback or owner password/reset change. Existing PBKDF2-SHA-256 remains 100000 iterations. Hosted 600000 WebCrypto and node:crypto PBKDF2 probes were unsupported; scrypt N32768/r8/p3 passed its hosted known answer. That is runtime support evidence, not migration/capacity acceptance. MFA and compromised-password screening need an explicit supported design, not an unsupported completion claim |
| 2 | Candidate complete: shared authenticated research quotas; later promotion remains separate | 172 relevant Node tests, 11 packaged checks and 11 new hosted quota/runtime checks passed. Main preview is unchanged. Aggregate provider rates, anonymous abuse resistance and public-scale cost controls still require assessment |
| 3 | Safe outage signals and incident sequence prepared; verify operational alert delivery next | Local outage drill passes and actual preview logging settings are recorded. Retention, destination and delivery remain open; no external notification was sent |
| 4 | Close actual supplier/account evidence | Inspect applicable Cloudflare jurisdiction, processing/log/backup settings; Resend plan/DPA/settings; support mailbox ownership, access, retention and deletion. Published policies and disposable QA settings do not prove the existing app configuration |
| 5 | Finalise operator/support/consumer information | Confirm merchant identity and contact details, chosen business mailbox arrangements and the final terms. Record actual decisions; do not purchase a domain/service, accept a contract or send supplier questions by implication |
| 6 | Review the final candidate against remaining release gates | Run checks affected by new changes, preserve completed acceptance evidence, arrange any outstanding qualified independent reviews and targeted device checks. Obtain an explicit release decision separately |

For authentication changes, preserve old credentials until compatibility and recovery are demonstrated. Provider/platform constraints are a reason to test another supported approach, not to increase an iteration count blindly or invent a custom KDF.

## Already closed — do not repeat just to resume

- Hosted disposable sign-in checks: 18/18; fixed sixth-attempt rejection and separate-identity access. Temporary cron removed, saved absence verified. Evidence: signin-hosted-r3-2026-12-03.json.
- Relevant local sign-in checks: 70 focused tests, 8 native Chromium checks, 18 local Workers checks, syntax/build/package guards. These are the recorded results for their source revision, not a fresh whole-app test count.
- Workspace isolation: local 17/17 and hosted 13/13; disposable provider restore passed.
- Owner-confirmed ICO update, physical-device acceptance, PDF/Word arrival and opening, BESS acceptance and clinical/security owner sign-offs. These do not stand in for an external independent review or penetration test.
- Completed sandbox work: price verification, monthly Stripe-hosted payment/cancellation, simulated app cases and 9/9 real sandbox webhook-to-local-app checks. Deployment-specific and app-initiated browser payment acceptance remains separate; do not repeat the closed tests.

## Protected boundaries

The existing preview and owner records stay untouched. Authentication fixes are source candidates and have been deployed only to the disposable sign-in QA target. Migration 0007 must precede any later candidate promotion; that promotion is outside this work order's current boundary.

Both app billing flags remain false and live Stripe billing stays off. Remaining sandbox-only payment acceptance may be considered separately; it does not justify enabling live payments or changing the existing preview.

Keep the confirmed Free downgrade rule: existing records remain readable and exportable above Free limits, while additions above the allowance are blocked. Anatomy remains paused and is not part of this work order. No public rollout, external messages, provider switch or purchase follows from preparing the app.
