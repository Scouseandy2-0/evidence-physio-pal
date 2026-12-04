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

# Continue PhysioSidekick — current passkey application checkpoint

Repository: Scouseandy2-0/evidence-physio-pal
Branch: fix/email-recovery-20261202-163755
App: sidekick/

Inspect the actual remote head and local changes first. Read
DOT-QA-HANDOVER-2026-12-03.md, PASSKEY-INTEGRATION-2026-12-03.md,
passkey-app-hosted-r2-2026-12-03.json and the latest recovery/device receipts.
The old probe-only state is historical.

## Constraints and actual main release

Cloudflare MUST stay Free; no purchases/upgrades, new resources/accounts,
contracts or emails. Anatomy paused, live Stripe off. Owner credentials, old
emergency/email recovery fields, records and sessions must remain intact until a
personally verified migration. Free over-limit records retain read/edit/export;
block additions only. No repeated completed device/clinical/PDF/Word/Stripe or
provider-restore QA. Keep regular updates and GitHub checkpoints. Existing user
authorization includes necessary implementation and disposable QA deployments.

Main remains guard-only version 99fc31b1-db29-4755-a575-495c74aaf98c, migrations
0007/0008 only. Default source promotion remains blocked and must stay blocked:
it includes the rejected KDF candidate and lacks final main-release acceptance.
Do not deploy the default source, apply migration 0009, or silently restore a
password fallback. Do not use the main DB for testing.

## Evidence and implementation

- c44355651c23b932e5984a2bdba55ef0a24c3562: hosted app r2, version e77b3b28.
  45/45 HTTP stages passed. Eight simultaneous assertion requests produced six
  successes/two 429s under the existing approximate limiter. No limiter or IP
  changes. All 42 visible stage costs were 1–7 ms; missing three costs stay null.
  Bootstrap/register/login/recover 4/7/5/4 ms. QA records and fixture legacy
  credentials/recovery matched. Operator codes/challenges cleared, logs paused.
- App r1 failed acceptance: legacy-password bootstrap 37 ms and unpaced options
  were throttled. Preserved in passkey-app-hosted-r1-2026-12-03.json.
- Current bootstrap requires active legacy session + already saved high-entropy
  emergency code. It grants enrollment only, does no password KDF and preserves
  the old hash/code. Do not substitute email or password proof.
- One-use browser/session/account/purpose/epoch-bound challenges; maintained
  pinned ES256 verifier; required UV; global credential ownership; counter CAS;
  recent reauth; rotation/revocation; invite-only onboarding; offline recovery;
  resumable response-loss recovery. Only a random request ID is retained in
  browser session storage, never the recovery secret. Same-operation proof can
  renew a five-minute enrollment grant for 24h until replacement login ends it.
- 17 local integration groups pass, including migration preservation without
  0009, rollback/failure/counter races, null-handle session reauth and recovery
  resumption. 65 existing auth/preview regressions passed; production dependency
  audit had zero reported vulnerabilities. Not an independent security audit.
- QA schemas: 0010 plus 0011 only. Fail-closed maintenance package prepared and
  checked; never roll an activated account back to a password-only Worker.

## Next steps

1. Deploy qa/deploy/passkey-resume-qa.mjs on the EXISTING disposable Worker;
   verify latest source/manifest and exact target. It has 21 local workerd stages
   for response-loss, expired-session recovery, stable epoch and completion
   revocation; also valid null-handle session reauth. Gather hosted CPU. Trigger
   Schedule once after reloading the editor; no cron. Read the one-use code from
   passkey_app_qa_runs for revision passkey-recovery-resume-r1. Use the existing
   native /__qa/passkey-app-control form. Never publish codes or raw traces.
2. qa/deploy/passkey-device-qa.mjs is a manual fictional-device pilot. Eight
   local packaged checks pass; not real-device acceptance. Deploy only after
   independent checks. Schedule once, use passkey_device_pilots operator code at
   /__qa/device-control, and leave actual passkey creation/sign-in/reauthentication
   to the owner. Pilot cannot access other QA accounts, workspace/admin/billing
   or legacy routes. Completion clears test access, keys, sessions and challenges.
3. Keep main promotion blocked until owner real-device confirmation and exact
   main realm/policy/migration/compatible rollback acceptance. QA credentials are
   bound to the exact QA RP and cannot migrate to the main RP. Main policy needs
   a reviewed concrete release; this source flag intentionally enables QA only.
   Passkey self-service account closure is still a release follow-up, not a
   reason to expose legacy password operations.
4. Record receipts and update these instructions after each hosted step.

## Existing disposable resources and tools

Worker: physiosidekick-signin-qa-8762a559982e
DB: physiosidekick-signin-qa-8762a559982e-db
DB ID: 4ba4483b-fd98-4b1b-84d6-269021c1d895
Main DB (FORBIDDEN for tests): c8e0f027-6af8-420a-891d-5a6bd80b1fbd
Reuse existing bindings/secrets. No new pair and no Project Sherlock changes.

Git CLI can read but direct pushes lack authentication. Use connected GitHub
blob/tree/commit/ref tools with expected head, checking blob/tree SHAs. Fetch and
soft-reset local HEAD to the connector-created commit once saved; preserve any
new local changes. Cloudflare uses the already authorized browser editor because
there is no Cloudflare connector/CLI credential. Copy the immutable artifact
through GitHub's Copy raw file, paste into the existing QA editor, verify full
selected character count and deploy. Reload after deploying before Schedule.
Live logs are virtualized: scroll the inner list to recover later traces. Do
not mistake the currently rendered subset for the entire captured list. Extract
only stage/CPU/outcome; do not publish headers or raw client metadata.
