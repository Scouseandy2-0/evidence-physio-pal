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

## Current owner receipt — passkey verified; recovery still missing

After the owner reported done, main D1 status metadata confirmed one registered
passkey, one successful authenticated credential and one active verified session.
Policy remains legacy, epoch 0; no passkey-only activation. Original emergency
code is still configured, account update metadata unchanged, workspace present.
See owner-enrollment-receipt-2026-12-04.json. No secrets were read or printed.

Temporary state is already clear: zero active enrollment sessions, zero owner
or main-origin pending challenges, recovery-resumption state clear. No cleanup
mutation was needed. Keep the real passkey and verified session; do NOT run the
disposable-QA fixture cleanup against this account.

The server has no passkey recovery digest or issue marker recorded. The only
remaining personal step is to sign in with the passkey again to refresh authority,
generate and privately save the new recovery code, and report Saved. Leave
passkey-only activation off. After that, read only presence/issue/session/policy
metadata and update the sanitised receipt. Do not generate/read the code for the
owner, rotate existing recovery, repeat enrollment, or activate access implicitly.

## Current: corrected owner setup entry live — 4 December 2026

Main version 99f0528e from d5a2daf fixes the supplied link losing its destination
after login. Read OWNER-SETUP-ENTRY-FIX-2026-12-04.md and
owner-setup-entry-live-2026-12-04.json. Use the stable /owner-setup entry, which
survives both original sign-in forms without relaxing either safeNext restriction.
Six package groups and eight local bundled navigation checks passed; GitHub CI
passed. Live anonymous navigation preserves the stable next path at the preview
gate. No owner credentials were entered, no migrations/data changes, no paid
change, no repeated device/clinical/export/Stripe or full assistance checks.
Owner's personal enrollment remains pending. Five-minute enrollment starts when
the emergency proof succeeds, not when the link is opened. Keep activation off
until the server receipt is reviewed after the owner says done.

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

## Current handover: optional owner rollout prepared, main unchanged

Read OWNER-OPTIONAL-ROLLOUT-2026-12-04.md for the exact two-stage immutable
installer/owner package plan, release evidence, fresh live preflight and rollback
rules. Main remains 99fc31b1; all main inspection was read-only. GitHub Actions
passed at 5639356. The only personal proof is the saved existing emergency code
(privately in app), Face ID/new main-origin passkey and privately saved recovery.
New live setup routes need specific security-access confirmation when ready to
publish; do not mistake this for a request to repeat generic rollout authority.
Do not send an iPhone checklist until the real setup URL is deployed and verified.
QA currently serves the schema-only rehearsal 503 build c4c0bf5e, not enrollment.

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

## Current owner-transition continuation — 4 December afternoon

Read [owner transition preparation](OWNER-TRANSITION-PREPARATION-2026-12-04.md)
and its R1 hosted/R2 local receipts. Production read-only continuity inventory
found one active owner, a configured emergency-code digest and an active session;
actual possession still requires private user proof. SMS is not necessarily needed
for this self-service path. No owner records or credentials changed.
The separate accepted-guard-based wrapper preserves original login/recovery until
explicit verified passkey activation; it excludes rejected KDF code and migration
0009. R1 hosted 20/20 functional, CPU 1–10 ms: HOLD (first sign-in at the limit).
R2 optimized wrapper: 5 package groups, 8 bundled runtime checks including rollback,
20 controlled local HTTP stages passed; new hosted measurement pending.
Current live main remains guard-only 99fc31b1. Default source promotion stays blocked.
Continue authorized autonomous work and batch unavoidable personal steps at the end.
Earlier worklists below are historical when superseded by this checkpoint.

## Latest: main rollout requested; release-workflow integration completed

Read [main integration request](MAIN-INTEGRATION-REQUEST-2026-12-04.md). The owner
has requested rollout; do not seek generic permission again once acceptance is
complete. Main runtime is still UNCHANGED because delivery, continuity and exact
main-release acceptance remain incomplete and rejected KDF source cannot ship.
Operator/artifact checks are wired into GitHub CI and the actual deploy entry;
10/10 targeted tests pass. Wholesale migration application was removed. No owner
records, main bindings, sessions or billing changed. Real delivery/enrollment
involvement remains separate and must be batched when preparation is ready.

## Latest autonomous batch — 4 December: five offline operator safeguards

Read [operator safeguards](PASSKEY-OPERATOR-SAFEGUARDS-2026-12-04.md): persistent
job locking, expiry/reissue reconciliation, server receipt validation, continuity
assessment and pinned artifact checks. 8/8 new tests passed; actual pinned-file
integrity verified. These are offline candidates, not a live issuer or actual
recipient/contact evidence. No hosted/app change or completed QA repeated.
Existing recipient page remains CLOSED, closure undeployed, SMS OFF, main blocked.

## Current continuation — 4 December: recipient page deployed; closure candidate ready

The [recipient hosted receipt](passkey-recipient-hosted-2026-12-04.json) records
QA version fdfd084c from 849b04c. `/__qa/setup` is now verified in its CLOSED state;
one waiting fictional fixture, no grant/session or cron. Do not issue/send codes
until channel/identity/sender/approval blockers are resolved. The later
[closure candidate](PASSKEY-ACCOUNT-CLOSURE-2026-12-04.md) passed 7 handler + 1 UI
+ 6 local workerd checks and 17 affected local auth groups. It is NOT deployed.
Read [release gates](PASSKEY-RELEASE-GATES-2026-12-04.md) before any further rollout.
Main promotion remains blocked; sourceBuildAllowed stays false. No normal-preview
or contact changes.

## Previous local preparation checkpoint

Read [recipient handoff](PASSKEY-RECIPIENT-HANDOFF-2026-12-04.md) and its latest
local/hosted receipts first. New recipient wrapper: 7 package tests, 1 browser-DOM
test and 8 local workerd checks passed. Delivery is CLOSED by default. It cannot
issue codes or access workspaces. Optional [SMS preparation](SMS-RECOVERY-PREPARATION-2026-12-04.md)
remains disabled/deferred. Independent verified contact mappings, sender and real
delivery approval remain blocked. Do not rerun completed assistance/device QA or
promote main. Earlier next-step instructions below are historical where superseded.

## Latest: hosted assisted passkey setup passed

[Hosted receipt](passkey-assistance-hosted-2026-12-04.json): 17/17 twice on disposable Cloudflare Free; measured CPU 3–7 ms across 16/17 stages, including 4 ms successful redemption. The existing preview remains unchanged. Real delivery/identity verification and the separate main release decision are still pending. Earlier instructions below to run this hosted QA are historical.

## Latest: assisted setup implemented and verified locally

See [PASSKEY-ASSISTANCE-2026-12-03.md](PASSKEY-ASSISTANCE-2026-12-03.md). The signed-out owner/member path uses two independent operator-provided codes and grants enrollment only. Local bundled workerd/D1 passed. Main release remains blocked pending disposable hosted Free-plan verification and approval of the real identity/issuance procedure. No actual account, preview, or Cloudflare setting changed.

## Latest: local passkey cutover and rollback rehearsal passed

Read [PASSKEY-CUTOVER-REHEARSAL-2026-12-03.md](PASSKEY-CUTOVER-REHEARSAL-2026-12-03.md). The fictional two-account rehearsal preserved credentials, recovery fields and learning records, and the compatible candidate resumed after maintenance. **Do not promote**: a legacy account without an active session or saved emergency code has no transition path in the current QA build. Next design a distinct continuity policy and review a scoped main candidate on disposable hosting. No remote deployment or schema change was made.

## Latest continuation: hosted recovery and iPhone pilot passed

See [PASSKEY-HOSTED-DEVICE-CHECKPOINT-2026-12-03.md](PASSKEY-HOSTED-DEVICE-CHECKPOINT-2026-12-03.md). The disposable hosted recovery report passed 21/21. An iPhone completed the real-device passkey pilot and the disposable database confirmed one sign-in, one reauthentication, and server-side cleanup. Main promotion remains blocked pending exact main-realm policy, migration and compatible rollback acceptance. Earlier QA deployment and pilot instructions below are historical.

## Latest passkey application checkpoint — 3 December 2026 evening

Read [PASSKEY-INTEGRATION-2026-12-03.md](PASSKEY-INTEGRATION-2026-12-03.md) and
[passkey-app-hosted-r2-2026-12-03.json](passkey-app-hosted-r2-2026-12-03.json) first.
Hosted full-app QA r2 passed **45/45 HTTP stages**. Eight simultaneous assertions
returned six successes and two expected 429s with the existing limiter unchanged.
All 42 visible stage CPU traces were **1–7 ms**; three missing costs stay null.
First bootstrap/registration/login/recovery were 4/7/5/4 ms. Legacy-password
bootstrap in r1 used 37 ms and is rejected. Bootstrap now requires an active
legacy session plus its existing offline emergency code, without changing either
stored credential. Main preview remains guard version 99fc31b1, no promotion.

Source contains 17 passing passkey test groups, a fail-closed maintenance package
(five packaged checks), the existing 65 passing auth/preview regressions, and a
manual fictional-device pilot with eight local packaged checks. Real-device
acceptance is still unfinished. A targeted 21-stage recovery-resumption package
passes local workerd: it deliberately drops the first recovery cookie, expires
the enrollment session, verifies same-operation resumption without another epoch
change, blocks replay and closes resumption after replacement login. Hosted
resumption and manual device deployment are the next autonomous checks. The
source also handles standards-valid null user handles on session-identified
reauthentication while requiring a matching handle for discoverable login.

Only disposable QA migrations 0010/0011 are added; 0009 is not required. Keep the
main source-promotion block, owner records/recovery/sessions, Free plan, anatomy
pause and disabled live billing. Previous feasibility-only notes below are
historical. Do not repeat completed unrelated QA.

# PhysioSidekick QA handover — 3 December 2026

Latest afternoon continuation: [guard-only release](GUARD-RELEASE-2026-12-03.md). Hosted stronger-password HTTP acceptance FAILED with confirmed CPU exhaustion on the account's existing Workers Free plan (10 ms/request). No scrypt promotion, migration 0009, plan purchase or owner-credential change is authorised by that failure. The separate guard-only release is DEPLOYED at version 99fc31b1-db29-4755-a575-495c74aaf98c, rollout-history allocation 100%, with ONLY migrations 0007/0008. Existing owner credential/recovery/session and workspace metadata comparisons matched. Anonymous live-origin checks passed 6/6 at 16:00:09 UTC (guard-release-hosted-2026-12-03.json). See guard-release-deployed-2026-12-03.json. The stronger-password candidate and local checks remain engineering work; they are not hosted acceptance. Prior preview-untouched statements below are historical once the guard release document records an actual promotion. The owner requires Cloudflare to stay Free until the project becomes very successful. Assess secure no-cost sign-in using existing services; do not treat a paid plan as the routine next step. Current disposable public-key feasibility work is in FREE-SIGNIN-PREFLIGHT-2026-12-03.md; no real passkey enrollment or authentication change is claimed. Public-key r1 passed 13/13 functional checks but cold CPU reached 13 ms. Startup-only parser priming then passed r2 and fresh-deployment r3: each 13/13 with 8/8 simultaneous requests. First registration/authentication were 6/7 ms in r2 and 3/3 ms in r3; nine of eighteen case CPU traces were visible per run, so missing costs are not inferred. Bounded public-key feasibility is encouraging; full-app authentication integration and total route CPU remain unaccepted. Start the next thread with CONTINUE-NEW-THREAD-2026-12-03.md; latest hosted evidence is public-key-runtime-hosted-r3-2026-12-03.json. Anatomy/live billing stay off; Free downgrade/data preservation and completed owner acceptance remain unchanged.

Current autonomous batch: [research/operations hardening checkpoint](RESEARCH-HARDENING-2026-12-03.md). Shared signed-in quotas and safe outage signals are implemented/tested in source. The NEW disposable security-qa-r1 probe passed 11/11 hosted checks; its temporary trigger was removed, saved and verified absent after reload. Hosted scrypt passed its known answer; 600000 node:crypto PBKDF2 was unsupported. Password policy is unchanged pending integration/request-cost checks. This is separate from the completed 18-check sign-in QA below. Existing preview/owner records remain untouched.

Latest 3 December morning: **18/18 hosted sign-in QA passed; temporary QA cron removed and saved absence verified.** See SIGNIN-ATOMIC-CHECKPOINT-2026-12-03.md and signin-hosted-r3-2026-12-03.json. The hosted 600000-iteration WebCrypto probe was unsupported; existing hashing is unchanged. The main preview and owner records remain untouched. Earlier active-cron/pending-result notes below are historical.

Current work order: [remaining non-anatomy work](NON-ANATOMY-NEXT-STEPS-2026-12-03.md). The atomic account limit and logout/origin changes passed hosted QA on the disposable target. They have not been promoted to the existing preview. Migration 0007 is required before any later promotion; do not deploy code alone. Do not recreate the QA pair, re-add the removed cron or repeat completed acceptance checks.

Start here when resuming in Work. This records testing, not release approval. No application code or deployed preview changed during the QA pass.

## Source and constraints

- Repository: `Scouseandy2-0/evidence-physio-pal`, app directory `sidekick/`, branch `fix/email-recovery-20261202-163755`. Inspect the current branch head and local working tree before modifying anything. The new app rehearsals used pinned source `dccb08d4da2a8e289b59f1884b39cc9601caebd5`.
- The existing protected preview remains on its previously verified BESS release. The newer support and storage copy is committed but was not deployed as part of this work. No need to redeploy or ask for the owner approvals again just to record this checkpoint.
- Preserve the owner's records, account recovery, invite-only access and both disabled billing flags. The existing preview unconditionally disables billing endpoints. Use a separate sandbox-only runtime for any further billing tests.
- Anatomy remains paused while the replacement is evaluated. No public registration, real payments, provider changes or wider rollout follow from these results.

## What passed

| Check | Evidence and scope |
|---|---|
| Local disposable workspaces and restore | 17/17. Real app handlers and migrations with two fictional members and temporary SQLite. Separate saves, account exports and Markdown portfolios; isolated app and synthetic database restore. No hosted records used. |
| Hosted disposable workspaces | 13/13, recorded from the Mac Terminal receipt. Separate password-protected Cloudflare Worker and disposable D1; both fictional members saved and reloaded only their own records, and each export stayed scoped. Restoring one member's app backup left the other member unchanged. Original preview not used. |
| Cloudflare provider restore | Cloudflare D1 Time Travel completed on the disposable database. Changed one of two fictional rows, restored to the captured test point, then queried and confirmed both baseline values and revisions. No provider restore was run on the existing preview. |
| Stripe sandbox prices and monthly Checkout | Mac Stripe CLI verified test mode and the intended sandbox. Both recurring GBP prices (£7.99 monthly, £79 yearly; inclusive pricing as expected by the verifier) were checked. Monthly Stripe-hosted test Checkout paid and activated the fixture subscription; cancellation was then read back from Stripe as canceled. No real payment. Annual price verification is not annual Checkout acceptance. |
| App billing and exports, simulated | 20/20 against the actual handlers, temporary SQLite and signed simulated Stripe events. Both downgrade cases preserved the exact workspace and its revision. |
| Actual Stripe sandbox to local app | 9/9, recorded from the Mac Terminal receipt. Stripe CLI forwarded real **sandbox** events to the isolated localhost app handlers. The application verified the signature and reconciled the current Stripe subscription using the sandbox. A paid invoice unlocked Sidekick+, a renewal extended it, and cancellation and failed renewal returned the respective fixtures to Free. This was not a deployed webhook endpoint or a browser Checkout initiated by the app. |

**Confirmed downgrade rule:** Keep existing records readable and exportable on Free even when they exceed Free limits. The real webhook rehearsal retained all 11 saved papers and the CPD reflection for each fixture. It blocked adding a new paper above the allowance. JSON backup, Markdown, PDF and Word exports stayed available. Do not replace this rule with data deletion or lockout.

The existing owner sign-offs, ICO update, device acceptance, PDF and Word download/open checks and BESS acceptance remain recorded in [current status](NON-ANATOMY-STATUS.md) and [owner sign-offs](owner-signoffs-2026-12-02.md). This work does not substitute for an independent external review, penetration test or detailed accessibility certification.

## Recommended next sequence

1. Continue the remaining sign-in hardening for wider access and verify changes on a disposable hosted target before promoting them. See [review follow-up](review-follow-up-2026-12-02.md) and its outstanding authentication/monitoring evidence.
2. Close the remaining payment acceptance in a dedicated sandbox-only app deployment if required for launch: app-initiated browser Checkout at both intervals, including annual payment, return URL, Customer Portal, and deployment-specific signed webhook delivery. Explicitly check any refund/dispute flows still required by the [Stripe runbook](stripe-sandbox-runbook.md). Do not repeat the completed Stripe-only monthly payment or localhost renewal/downgrade checks merely to reconfirm them.
3. Finish actual supplier/account evidence (Cloudflare jurisdiction and logs; Resend agreement and account settings; mailbox ownership and deletion), support handling, and remaining detailed cross-device/accessibility checks. Published supplier policies are not account evidence.
4. Record the final merchant/consumer terms, resolve outstanding independent review requirements and request an explicit owner release decision before enabling sales. Do not unpause anatomy without direction.

## Rehearsal and cleanup notes

- The Mac CLI sandbox session and the Cloudflare disposable Worker/database already exist. Verify account, test mode, worker and database target before reuse; never substitute the live Stripe context or the original preview. The Dot Stripe connection did not expose that sandbox; the Mac CLI did. A Work session may need its own authorized sign-in.
- Current Stripe CLI uses `--stripe-version` for a pinned API version. For an authorized cancellation of a verified fixture subscription in a non-interactive CLI run, generic `stripe delete` needs `--confirm`. The original checkout had already succeeded when the first cancellation prompt returned EOF; the separate guarded cancellation subsequently passed.
- The QA Worker was left password-protected, with fictional records for review. Any cleanup should target only the verified disposable resources and should not alter the existing preview. Keep temporary credentials, provider identifiers, raw terminal output and account-specific artefacts private. This public repository records the results, not those items.

Hosted sign-in attempt follow-up: owner reported HTML parsed as JSON after setup started. No hosted pass recorded. The corrected runner resumes the validated disposable pair, checks readiness and gives safe HTTP/provider diagnostics; see SIGNIN-HARDENING-2026-12-03.md. Do not recreate the existing preview or repeat completed billing/restore QA to investigate this runner failure.
