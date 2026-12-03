# Passkey application candidate — 3 December 2026

Engineering candidate, **disposable QA only**. Main preview remains guard version
99fc31b1-db29-4755-a575-495c74aaf98c. No owner credential or real passkey changed.
Main source-promotion block stays in force; the default source still contains the
CPU-failing password KDF candidate. Do not run the default preview deploy script.

## Transition and access policy

- `PASSKEY_INTEGRATION=disposable-v1` also requires the existing disposable QA
  marker, multi-account mode, and both billing flags false. An inconsistent flag
  fails closed. The main configuration contains no passkey flag.
- The outer protected preview gate remains required. Passkey routes execute
  inside that gate, with no client-supplied account identity.
- An existing account needs its active legacy session and a fresh correct
  password to obtain a five-minute **enrollment-only** session. No scrypt upgrade
  is performed. That session cannot read a workspace or account export.
- Registration requires a current enrollment/recovery session or passkey
  reauthentication within five minutes. It does not prove a subsequent login.
- A first passkey assertion issues an opaque, rotated account session. Only then
  may the user generate a separate 256-bit offline recovery code and explicitly
  acknowledge saving it before switching to passkey-only access. Activation
  invalidates previous sessions via an epoch and revocation. Existing password,
  emergency/email-recovery fields and workspace records are preserved in storage.
- This QA candidate blocks **all** legacy password account sign-in, registration,
  password change, self-delete, and native password/email-recovery forms. It never
  invokes the unaccepted KDF on those paths. This is deliberately restrictive;
  passkey self-service account closure still needs implementation before release.
- Invite-only onboarding rechecks/consumes the invitation transactionally after
  verification; new accounts receive no usable password credential. No public
  registration route exists.
- Recovery requires the separate offline random code, not the old emergency
  password-reset code or an email code. Consumption, epoch change, removal of old
  passkeys, session revocation, and a restricted recovery session form one D1
  transaction. Recovery never directly grants workspace access. Replacement
  enrollment and passkey sign-in are required. Issue a fresh offline code after
  successful recovery.

## Verification and races

Pinned maintained verifier `@simplewebauthn/server 14.1.0`, browser helper 14.0.0,
ES256 only, required resident key and user verification. Startup-only parser
priming from the accepted feasibility optimisation is retained. No bespoke
signature verification or provider network request is used.

Server-generated random challenges are short-lived, purpose-bound, browser-bound,
and session/account/epoch-bound when applicable. Atomic DELETE RETURNING consumes
the ceremony before verification. Exact HTTPS origin and exact-host RP are
configured server-side; iframe/cross-origin client data is rejected explicitly.
Discoverable assertions must return the stored opaque user handle. Credential
IDs are globally unique; registrations never upsert or transfer ownership.

Post-verification D1 writes recheck account status, epoch and session authority.
Counter CAS and session creation are transactional. Positive counters must
increase; valid zero-counter synced credentials remain usable concurrently.
Backup eligibility must remain stable. Last-passkey removal is forbidden; other
removal advances the epoch and invalidates sessions. The schema enforces an
eight-credential limit even under concurrent registrations. Security changes and
deletion invalidate ceremony/session authority and clean up passkey records.

No secret, key, email, SQL exception or raw request is logged. Public error
messages are generic. Bodies are bounded at 16 KB, routes require same-origin
POSTs, and the existing provider limiter fails closed. All responses are private
and non-cacheable; browser code is self-hosted under the existing CSP.

## Migration and rollback

Migration `0010_passkey_candidate.sql` is additive and **independent of 0009**.
Do not apply the migrations directory wholesale. Do not apply it to the main
database. Existing account/workspace/session fields are not rewritten by the
migration. Existing mode stays legacy until explicit activation. The schema
blocks changing a passkey-only account back to legacy mode.

After activation, rollback must retain the same passkey policy/tables or serve
maintenance. A historical password-only Worker would ignore these tables and is
**not** an acceptable rollback. The owner migration must wait for real-device
verification, full hosted route/capacity acceptance, and an exact compatible
candidate/rollback package rehearsal. No production readiness is claimed yet.

## Checkpoint validation

Thirteen local passkey application test groups passed with the real preview entry,
real maintained verifier, synthetic software authenticator, SQLite transactions
and migrations 0000–0008 plus 0010 (0009 excluded). They cover preservation,
activation prerequisites, replay/browser/purpose/expiry binding, race consumption,
cryptographic negatives, recovery, reauthentication/session rotation, removal,
counters/eight concurrent synced assertions, invite onboarding, gate/limiter/body
and configuration failure. The existing 69 authentication/preview/KDF tests also
passed. Additional tests verify an additive migration over pre-existing records,
transaction rollback under injected recovery failure, positive-counter races and
disabled-account authority. The exact QA transport/client also passed **45/45
HTTP stages in local workerd/D1**, including 8/8 simultaneous assertions,
post-burst recovery, unchanged legacy/other-account records, once-only setup and
operator-code/session cleanup. See passkey-app-local-2026-12-03.json. These are
local results, **not hosted Free CPU acceptance** or a real Face ID/Touch ID
enrollment. Hosted integration remains in progress.

Anatomy paused; no live Stripe, paid plan, provider changes, email, or repeated
completed device/clinical/export/billing/restore QA. Free over-limit record policy
is unchanged: read/edit/export retained; additions blocked only.

References: https://simplewebauthn.dev/docs/packages/server ;
https://simplewebauthn.dev/docs/packages/browser ; https://www.w3.org/TR/webauthn-3/
