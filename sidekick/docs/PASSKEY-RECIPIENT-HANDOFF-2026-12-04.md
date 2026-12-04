# Fictional recipient handoff — 4 December 2026

Base inspected: 42375d55adf884d07258bbea8e2b2d78475680b1. This is an isolated QA
recipient wrapper, not main authentication promotion or live delivery acceptance.

## Hosted page preflight completed

[Hosted receipt](passkey-recipient-hosted-2026-12-04.json): deployed source
849b04c2e532525650badeca9c92c433a6ca373f as active QA version prefix fdfd084c.
The exact pinned artifact contains 379778 characters, matched before deployment.
The browser verified the recipient page and its self-hosted client at:

https://physiosidekick-signin-qa-8762a559982e.theconfidentphysio.workers.dev/__qa/setup

It displays “Setup is not open yet. Wait for your operator to confirm both
deliveries.” Code verification and enrollment buttons are disabled. A one-off
manual initialization created one waiting fictional account and QA bookkeeping
only. D1 readback: zero grants, zero fixture sessions; unrelated aggregate counts
unchanged. No cron after reload. No codes issued or sent. CPU was not sampled;
this is page/closed-state preflight, not recipient delivery/enrollment acceptance.

The later account-closure source candidate is NOT in this pinned deployment.
Do not rebuild a new artifact and label it as this accepted version.

## Candidate and boundaries

`qa/deploy/passkey-recipient-qa.mjs` is built from the recipient entry/client and
the existing maintained passkey router. Its manifest pins the SHA-256, exact
existing QA Worker/database and compressed size. It has no app import/route on
the normal preview, no live issuer, messaging adapter, public registration,
password fallback, workspace, invitation, billing or anatomy route.

The dedicated page path is `/__qa/setup`, distinct from the automated controller.
The hosted receipt above now verifies this URL in its closed state.
The wrapper fixes the fictional account server-side; callers cannot select an
email or another account. An exact-origin, JSON-only, bounded POST is required.
Actual two-code redemption grants enrollment only using the existing app handler.
Assertions from other-account credentials are rejected before verification.
Recovery generation and activation retain the app's verified-passkey requirements.

A one-off Schedule initializes one fictional `@example.invalid` member and two
QA bookkeeping tables only. It creates NO setup codes, migration grant, preview
cookie or session. It is idempotent and has no cron. Code entry stays closed until
a future private operator preflight opens a bounded readiness interval AND issues
a separately approved real grant. No public route can do either operation.
A readiness flag does not verify contacts or authorize delivery by itself.

The page guides two-code entry, adding a passkey, sign-in verification, saving QA
recovery, activation, a fresh sign-in and completion. The client clears setup
fields before sending, stores no codes in browser storage/URLs, starts no device
prompt automatically and clears secrets on pagehide. Native form submission is
blocked by CSP; all responses are no-store, no-referrer and noindex. A user must
explicitly show the masked QA recovery value. No analytics/external scripts.

Completion needs a fresh verified passkey session, passkey-only mode, recovery
present, explicit confirmation and no remaining setup grant. It atomically saves
a sanitized receipt, closes the handoff, revokes only fixture sessions, deletes
fixture credentials/grants and both account-bound and tracked anonymous challenges,
and invalidates its remaining recovery authority. Cancellation/expiry have the
same scoped cleanup. A challenge finishing after closure is discarded. Closure
does not reopen on Schedule; a future attempt needs explicit operator review.
Device-side QA credential entries may remain after server cleanup.

Expiry denies requests immediately. Scheduled cleanup occurs only when invoked;
there is deliberately no recurring scheduler. An operator must reconcile/clean an
abandoned attempt. If delivered codes expire or enrollment is interrupted, follow
fresh identity/revocation/reissue rules; do not add an enrollment refresh bypass.

## New verification only

- `node --test tests/passkey-recipient.test.js`: 7/7 package tests, including one
  synthetic journey through this new handoff, preservation of unrelated account/
  workspace and legacy fixture fields, origin/body/account boundaries, cancellation,
  expiry and challenge/closure race cleanup. Not a repeat real-device test.
- `node --test tests/passkey-recipient-ui.test.js`: 1/1 DOM/client test, checking
  proof clearing before POST, no automatic prompts and pagehide secret clearing.
- `node scripts/check-passkey-recipient-runtime.mjs`: 8/8 new wrapper checks in
  local workerd/D1 using the exact built artifact and no external network access.
  Initialization, self-hosted page/client, closed delivery, origin protection and
  blocked direct APIs were exercised. Local runtime setup issues were corrected
  before this pass; no hosted or CPU acceptance is inferred from it.

Previously passed hosted 17/17 assistance runs and iPhone pilot were not repeated.
No live delivery, identity verification or real recipient enrollment is claimed.
Main preview, source-promotion guard, credentials, recovery and records unchanged.

## Remaining operator sequence

Deployment, exact QA binding verification, one-off initialization and closed-page
verification are COMPLETE in the hosted receipt above. Do not redeploy or trigger
Schedule merely to resume. The existing fixture has a 24-hour window and no code
or session authority; expiry requires scoped operator cleanup/review, not silent
reopening. Keep the exact deployed artifact and its receipt distinct from later
undeployed source changes.

Before issuing any codes: resolve the already verified email and independent
second channel, exact fixture/contact binding, identity evidence, sender privacy,
serialized issuance and exact sending approval. SMS remains OFF/deferred. These
are still blockers; the recipient page does not waive them. Batch any actual
owner involvement into one short checklist only after preparation is ready.

After an approved recipient says done, independently inspect the server receipt,
fixture cleanup and unrelated-state preservation. Main rollout needs its own
exact candidate, same-realm migration/continuity and compatible rollback checks.
Do not restore the password-only guard after activating any passkey-only account.
