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

## Latest: revised owner wrapper r2 awaiting hosted measurement

R1 passed 20/20 hosted stages with all 20 CPU samples visible (1–10 ms). The
first sign-in reached 10 ms, so CPU headroom was NOT accepted. See
owner-transition-hosted-r1-2026-12-04.json. Main remains unchanged.
R2 combines the owner/session lookup and removes redundant body parsing. The
fixed owner restriction is enforced inside credential lookup in the separate
staging build, with fail-closed source anchors and an additional foreign-key test.
Five package groups, eight local bundled/runtime checks (including compatible
maintenance/resumption), and 20 local controlled HTTP stages pass for R2.
R2 uses a fresh fictional QA fixture and job; R1 is not overwritten or rerun.

# Owner transition preparation — 4 December 2026

Current work is a separately built candidate, not main deployment or completion.
Owner permits autonomous implementation and deployment after necessary acceptance,
with one consolidated personal action list at the end. No routine approval or
retesting of completed device/clinical/export/Stripe/restore checks is required.

## New aggregate continuity evidence

A read-only production continuity inventory (not QA/testing) returned one active
account, one active owner, one configured emergency-code digest, one account with
an active unrevoked/unexpired session, and one owner meeting both configured-code
and session conditions. Only counts were selected: no IDs, emails, hashes, raw
codes, session tokens, workspace contents or records were read or changed.
Configured-code presence does not prove the owner possesses the saved secret.
The existing session-plus-emergency-code route is a potential self-service path;
SMS/two-channel assistance need not block this owner if possession is proved.

## Integrated grant issuer

`qa/operator-grants.js` now couples durable job ownership and actual app migration
grant insertion in one D1 batch. Concurrent issue creates one job/grant. Unknown
existing grants cannot be overwritten. Revocation transactionally clears only the
current grant and current-epoch enrollment authority, preserving legacy sessions,
account fields and any verified access. Old callbacks cannot revoke a later issue;
expired jobs retain their lock until reconciliation/revocation. Audit faults roll
back the batch. Raw proofs are returned solely to the private ephemeral caller;
receipts omit proofs, hashes and account IDs. No HTTP issuer or sender is exposed.
This is fictional-QA only; tables are outside drizzle and not applied remotely.

Two new Node test groups pass, containing the eight-stage integrated journey plus
rollback/input negatives. The same eight-stage journey passed in a bundled local
workerd/D1 runtime with outbound access refused. This includes one new issuer-to-
actual-handler redemption; it is not another run of the completed assistance suite.
It does not prove live sender/identity/provider acceptance or hosted CPU.

## Separately pinned optional owner candidate

`build-owner-transition.mjs` produces distinct QA and main-address artifacts.
Both reuse the exact accepted guard digest. The new policy is substituted ONLY
by this build; default source/promotion flags and main configuration are unchanged.
Rejected KDF functions are tree-shaken out; an unused frozen parameter declaration
is marked pure in the staging build so the unused module is removed. The build
refuses rejected KDF markers and over-limit compressed size. It never substitutes
another password KDF or changes the legacy password/recovery implementation.

The wrapper verifies the existing preview gate, isolates the expected owner,
blocks invitations/administration during this narrow transition, and permits
existing guard sign-in/recovery before explicit passkey-only activation. The
existing session + emergency-code proof grants enrollment only. Activation also
checks the single-account inventory inside its mutation. After activation old
password/native recovery routes are refused, unverified/old-epoch sessions cannot
open workspaces, and verified owner account export stays available. Assisted
issuance and public registration are unavailable in these owner artifacts.

QA inventory is scoped to the owner-transition fixture cohort to preserve other
pre-existing disposable fixtures. Main inventory checks ALL active accounts. This
intentional difference must remain explicit in acceptance. Main-address requests
in local tests are synthetic only; no traffic was sent to main in those tests.

Four package test groups pass for gate protection, original recovery preservation,
synthetic QA and modeled-main enrollment/activation, export, legacy fallback refusal,
account/workspace byte preservation, additional-account refusal and exact origin.
Real-device acceptance remains the earlier QA RP only; it cannot certify a new RP.

## Still required before publication/cutover

The new wrapper passed 8 local workerd/HTTP checks, including maintenance and
compatible resumption, and its controlled transport passed 20 local HTTP stages
with cleanup. Hosted QA per-route CPU and exact build review are still pending; compatible rollback/maintenance and journal/preflight checks; then a safe
optional owner enrollment on the real RP with private proof of saved emergency
code and personally performed device prompts. Never force activation or replace
owner credentials to finish a test. After any enrollment, use a compatible wrapper
or fail-closed maintenance; do not restore a password-only handler while enrollment
sessions could be accepted as ordinary sessions. No provider restore is authorized.

Main deployment is unchanged. The recipient QA page remains the previous closed
build until a separately verified QA deployment. SMS off, billing off, anatomy
paused, Cloudflare Free. This checkpoint is intermediate work, not an assertion
that all autonomous engineering has finished.
