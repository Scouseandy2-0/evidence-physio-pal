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

# Optional owner enrollment rollout — 4 December 2026

Status: prepared; main unchanged. Default source promotion remains blocked.
This is a specific two-stage immutable-artifact plan, not a default source deploy
or global authentication cutover. Never run all migrations, 0009, or 0012 here.

## Accepted preparation

- Owner wrapper R2: 20/20 hosted stages, 20 CPU samples of 1–5 ms, unrelated QA
  state and fixture legacy credentials/recovery/workspace preserved, independent
  cleanup confirmed. Source b1b4d26; QA version ad45f4e0.
- Exact 0010/0011 namespaced hosted D1 interruption/journal/resume/drift rehearsal:
  10/10, one receipt, zero leftover objects. Source 4702138; version c4c0bf5e.
- Main-specific original-name installer: two transaction groups, five bundled
  local workerd/HTTP checks. Each exact migration plus the existing D1 journal
  entry and private hash journal are one D1 batch. Replay no-op. A different
  old journal, unknown checksum, partial schema or any enrollment refuses.
- Compatible maintenance/resumption verified in eight local owner-wrapper
  runtime checks. Keep the exact same RP, policy, epoch, keys and recovery data.
- GitHub Actions passed for 4702138 and 5639356. Owner tests and installer tests
  are wired into the release workflow; no clinical/device/export/Stripe tests
  are repeated by this workflow.

## Exact artifacts

Use the files and SHA-256 values in `qa/deploy/owner-main-migration-manifest.json`,
`owner-transition-manifest.json` and `passkey-maintenance-manifest.json`. All are
verified by `scripts/verify-owner-release.mjs`. Commit 5639356 contains the
installer and current optional owner packages. Later documentation/CI commits
must not silently replace the artifact bytes. Rejected password source is absent
from these packages; the immutable accepted guard digest remains pinned.

The main installer retains accepted guard HTTP behavior, adds only manual
scheduled schema installation, creates no account/key/session and activates
nothing. The owner package adds optional setup routes, keeps accepted legacy
sign-in/recovery until explicit activation, and requires existing owner session
PLUS the saved emergency code. It freezes invitations/admin during transition.
No raw codes or owner secrets belong in receipts, chat, screenshots or GitHub.

## Final live preflight and execution

Before any mutation, recheck unchanged main version 99fc31b1, main DB UUID
c8e0f027-6af8-420a-891d-5a6bd80b1fbd, existing assets/rate-limiter bindings, multi
account mode, expected owner ID, billing flags false, QA-only flag absent and no
cron. Read only aggregate/journal/schema metadata. Existing readback matches:
nine D1 journal rows through 0008, zero passkey objects, one active expected owner
with a configured emergency-code digest. Stored digest does not prove possession.
A provider current bookmark is available; refresh it immediately before migration
and preserve it privately with timestamp. Do not restore a provider backup as QA.

1. Publish only the pinned schema installer to the existing protected Worker,
   preserving every binding, asset, secret, route, preview setting and Free plan.
   Verify accepted guard response and manual scheduled handler. No cron.
2. Invoke manual schedule once. Read back exactly two hash-journal entries and
   matching D1 entries, expected schema, zero enrollment activity, and unchanged
   private non-content continuity baseline. Stop on any mismatch; never repair
   an unexpected journal by deleting or marking rows applied.
3. Before publishing optional owner setup, obtain the specific security-access
   confirmation required for exposing new live sign-in routes. Earlier general
   rollout authority is retained; do not ask for generic project approval again.
   If confirmation is batched before step 1, it must name this exact optional
   live owner setup and the following personal proof requirements.
4. Publish only the pinned owner package, verify protected/no-session boundaries
   and the real setup page without enrolling or reading owner secrets. Then give
   one short personal checklist with the exact browser-verified setup URL.

## Personal actions, once the real setup page is available

The owner needs their already saved emergency code and a current owner session.
Enter the proof privately in the app; create the main-origin passkey with the
phone's own Face ID/device prompt; test passkey sign-in; save the new recovery
code privately; acknowledge it in the app. Explicitly enabling passkey-only
access is a separate owner choice and must never be performed by the assistant.
After the owner says done, independently verify receipt/policy/session/key
metadata and scoped temporary cleanup, without selecting secret values. Save a
sanitized handover. Do not repeat the completed QA iPhone pilot.

If the saved emergency code is unavailable, STOP this self-service path. No
recovery reset or newly supplied contact proves continuity. Assisted setup still
requires the missing independent previously verified delivery channel/sender and
specific sending approval. No SMS service/account/purchase has been created.

## Rollback and limits

During schema-only installation, before any enrollment authority exists, the
accepted guard remains compatible with additive schema; preserve journals.
After ANY enrollment, keep the compatible exact owner package or deploy pinned
fail-closed maintenance. Never deploy a password-only handler or roll back the DB
to discard passkey policy. Maintenance retains data/credentials and pauses access;
it is not a functioning fallback login. Full activation acceptance remains pending
personal main-RP proof. Sampled CPU is not public capacity assurance. Anatomy,
public registration and live Stripe remain off; no real-user messages or records
have been used for QA.
