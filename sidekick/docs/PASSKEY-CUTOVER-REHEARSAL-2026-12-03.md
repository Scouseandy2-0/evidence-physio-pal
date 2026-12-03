# Passkey cutover and rollback rehearsal — 3 December 2026

**Result: local rehearsal passed; main release remains blocked.** No request was sent to the main preview, no remote schema or Worker was changed, and no real account or learning records were read. This is a two-account fictional exercise, not an approval to deploy.

## Reproducible evidence

Run from `sidekick/` with Node 24 and the project's locked dependencies installed:

```sh
node --test tests/passkey-cutover-rehearsal.test.js
```

The cutover run passed seven named stages. The combined targeted passkey, deploy-runner, preview-auth, preview-entry and accounts regression run passed **95/95** (includes the cutover suite).

The test uses local in-memory SQLite with the committed SQL through 0008 and synthetic requests passed straight to the Worker handlers. The HTTPS origin/RP string matches the intended preview hostname, but no HTTP traffic leaves the test and no main-origin device was enrolled. The starting guard artifact matches the deployed release's recorded SHA-256; the rollback artifact matches its maintenance manifest.

1. The current guard recognizes the fictional owner's existing session. The actual committed source-promotion flag remains blocked.
2. Applying only 0010 then 0011 leaves both accounts, preserved login/recovery fields, current sessions and workspace bytes/revisions unchanged. The same guard continues serving both legacy fixtures. No 0009.
3. Interrupting the local transaction partway through the second migration rolls back the local schema changes. This checks SQLite only; it is **not** a claim about Cloudflare D1 journal or partial-deployment behavior.
4. The QA-mode candidate grants enrollment-only access, enrolls a synthetic device at the modeled RP, and verifies it against the intended RP string.
5. Activation requires passkey verification and offline-recovery acknowledgement, invalidates the prior owner session, and leaves the original credential/recovery columns and both workspaces intact. The unrelated member's state does not change.
6. The packaged maintenance artifact returns 503 without reading any binding, changing cookies or touching state. The compatible candidate resumes with the existing passkey session, and a fresh assertion with the same credential works.
7. The unchanged production configuration cannot enable the QA candidate. The current candidate cannot bootstrap a legacy member with no code or an owner with no current session; it blocks legacy login and recovery globally.

## Release stop and next work

**Do not deploy the QA candidate to the main preview.** The owner-only sequence worked with a valid session and an existing high-entropy emergency code; that is not a continuity plan for an expired session, members without that code, or preservation of owner email-recovery behavior. The prior iPhone pass is for the disposable hostname only; that credential cannot be moved to the main RP.

The next release engineering step is to design and test a distinct, explicitly scoped transition with a verified way for every existing invited account to retain or regain access, including the owner with a lost session. Do not introduce email-only authentication, weaken passwords, use the rejected KDF, or grant access merely to avoid a lockout. Keep invite-only gating, live billing disabled, Free hosting and the existing downgrade rules. Build and pin a separate main candidate and its compatible recovery/maintenance artifact; rehearse that exact release on disposable hosted resources with per-route CPU measurements, verify the selected schema/journal steps and only then seek a release decision. Passkey-safe account closure remains a separate follow-up.

Before any later approved rollout:
- Verify target and release hashes, a recoverable provider backup point, and a private, non-content state baseline. Verify 0010/0011 and journal entries step by step; do not run the migrations directory wholesale. Any unexpected schema or preservation result stops rollout.
- Before activation, a return to the original guard is only considered if no account has entered passkey-only mode and the candidate's authority/state transition has been reviewed; leaving additive schema does not itself force activation.
- After any passkey-only activation, never route traffic to the password-only guard or restore a pre-activation database as routine rollback. Use the reviewed same-realm passkey-compatible artifact, or fail-closed maintenance while fixing the release. Maintenance is a service pause, not a functioning sign-in fallback. Verify no data/cookie clears and resume with the same RP and intact credential state. A provider-wide database restore would require a separate explicit decision.

The prior disposable hosted application/recovery receipts and iPhone acceptance remain valid and need not be repeated. This local run does not establish exact new hosted build behavior, Cloudflare CPU, operator sequencing, or a production sign-off.
